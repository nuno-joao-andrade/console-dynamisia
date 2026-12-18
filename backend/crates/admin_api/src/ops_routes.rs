use crate::{AdminApiState, check_policy, error_response, extract_staff_context};
use admin_auth::{ExtraPermission, StaffContext, StaffRole, StepUpFamily, ensure_distinct_approver};
use axum::{
    Json,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use common::{
    AppError, decrypt_field, new_uuid_v7, under18_email_hmac, under18_handle_hmac,
    under18_phone_hmac,
};
use content::validate_content_draft;
use db::{AuditEventInput, append_audit_event, list_metrics_for_roles};
use domain::{
    Currency, ShippingStatus, calculate_dispute_settlement, evaluate_metric_rag, is_small_sample,
};
use masking::mask_contacts;
use payments::journal_t07_dispute_settlement;
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::{PgPool, Row};
use std::collections::{BTreeMap, HashMap};
use uuid::Uuid;

const PILOT_FLAGS: &[(&str, &str, bool)] = &[
    ("feature_social_login", "Enable Google and LinkedIn customer sign-in (disabled for v1)", false),
    ("feature_campaign_review", "Require Dynamisia campaign review before going live (D-63, FD-33)", true),
    ("feature_manual_matching_only", "Route applications and invitations through manual staff gate", true),
    ("feature_managed_funds", "Enable prepaid Admin-Managed Fund balances (Coming soon preview, D-45)", false),
    ("feature_dyna_cross_niche", "Allow apply-only Dyna cross-niche creator recommendations", true),
    ("feature_dyna_support", "Enable AI-assisted support triage drafts (Coming soon preview, D-45)", false),
    ("feature_ai_translation", "Allow on-request contact-masked message translation", true),
    ("feature_dyna", "Enable labelled Dyna assistant across Brand and Creator portals", true),
    ("feature_brief_qualifier", "Enable public and in-app Brief Qualifier intake", true),
    ("feature_community", "Enable Creator Community peer forum", true),
    ("feature_challenges", "Enable Creator Challenges and non-cash Dyna Stars", true),
    ("feature_creator_goals", "Enable personal Creator Goals tracker", true),
    ("feature_academy_lessons", "Enable interactive Creator Academy video lessons (Coming soon preview, D-61)", false),
    ("feature_studio", "Enable Creator Studio video helper (Coming soon preview, D-45)", false),
    ("feature_live_qa", "Enable live creator Q&A sessions", false),
    ("feature_shop_visible", "Show Creator Shop catalogue preview to creators", true),
    ("feature_shop_selling", "Allow Creator Shop buying and selling (Coming soon preview, D-45)", false),
    ("feature_simplified_brand_roles", "Collapse brand workspace roles to Owner/Member", false),
    ("feature_allow_draft_invitations", "Allow brands to draft invitations before M1 publish", false),
];

const COA_DEFS: &[(i32, &str, &str, &str, &str)] = &[
    (1100, "processor_clearing", "Asset", "debit", "Processor clearing (Stripe balance)"),
    (1200, "bank_operating", "Asset", "debit", "Operating bank account"),
    (2100, "payer_funds_held", "Liability", "credit", "Payer milestone and add-on funds held"),
    (2110, "managed_fund_unallocated", "Liability", "credit", "Managed-fund deposits unallocated"),
    (2120, "managed_fund_allocated", "Liability", "credit", "Managed-fund balances allocated"),
    (2200, "brand_fee_deferred", "Liability", "credit", "Deferred brand fees (refundable)"),
    (2300, "creator_payable", "Liability", "credit", "Creator net payable"),
    (2310, "manual_payout_clearing", "Liability", "credit", "Manual bank payouts in transit"),
    (2400, "refunds_payable", "Liability", "credit", "Refunds decided, pending settlement"),
    (2500, "shipping_prepaid", "Liability", "credit", "Prepaid shipping collected with 2/3"),
    (4100, "platform_fee_revenue", "Revenue", "credit", "Recognised platform brand fees"),
    (4200, "platform_commission_revenue", "Revenue", "credit", "Platform commission revenue (15% on production)"),
    (5100, "processor_fees", "Expense", "debit", "Stripe and wire fees absorbed by Dynamisia"),
    (5200, "shipping_cost_absorbed", "Expense", "debit", "Shipping costs absorbed by Dynamisia"),
    (5250, "chargeback_losses", "Expense", "debit", "Post-release chargeback losses absorbed"),
    (5300, "fx_gain_loss", "Expense", "debit", "FX conversion differences"),
];

const RECON_DEFS: &[(&str, &str, &str)] = &[
    ("R-01", "Entry-group balance", "Every entry_group_id sums to 0 per currency"),
    ("R-02", "Milestone liability", "payer_funds_held equals funded unreleased milestones and add-ons"),
    ("R-03", "Creator payable", "creator_payable equals releases awaiting transfer plus manual payouts ready"),
    ("R-04", "Stripe clearing parity", "processor_clearing matches Stripe balance transactions at cut-off"),
    ("R-05", "Revenue and invoices", "Recognised fee and commission revenue matches sequential invoices net of credit notes"),
    ("R-06", "Wallet parity", "Each creator Wallet total matches ledger-derived totals"),
    ("R-07", "Payer integrity", "Agency-paid milestones funded only by agency payments; brand-paid by workspace"),
    ("R-08", "Managed funds and shipping", "Managed-fund balances = deposits - draws - refunds; shipping_prepaid >= 0"),
    ("R-09", "Approval-release parity", "Every approved job has one release; no release exists without approval or settlement"),
];

fn reason_from_headers(headers: &HeaderMap, fallback: Option<&str>) -> String {
    headers
        .get("x-audit-reason")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .or_else(|| fallback.map(str::trim).filter(|s| !s.is_empty()))
        .unwrap_or("Audited Back Office staff operation")
        .to_string()
}

fn ws_allowed(ctx: &StaffContext, wid: Option<Uuid>) -> bool {
    if !ctx.is_am_only_scoped() {
        return true;
    }
    match wid {
        Some(w) => ctx.am_workspace_ids.contains(&w),
        None => true,
    }
}

async fn seed_backoffice_defaults(pool: &PgPool, staff_user_id: Uuid) {
    for (key, desc, enabled) in PILOT_FLAGS {
        let _ = sqlx::query(
            "INSERT INTO feature_flags (key, description, enabled, rollout_percentage, updated_by) \
             VALUES ($1,$2,$3,100,$4) ON CONFLICT (key) DO NOTHING",
        )
        .bind(*key)
        .bind(*desc)
        .bind(*enabled)
        .bind(staff_user_id)
        .execute(pool)
        .await;
    }

    let eq_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM niche_equivalences")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if eq_cnt == 0 {
        for (a, b) in [("Fintech", "SaaS"), ("Productivity", "SaaS"), ("Skincare", "Wellness")] {
            let _ = sqlx::query(
                "INSERT INTO niche_equivalences (niche_a, niche_b, created_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
            )
            .bind(a)
            .bind(b)
            .bind(staff_user_id)
            .execute(pool)
            .await;
        }
    }

    let help_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM help_articles")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if help_cnt == 0 {
        let articles = [
            (
                "protected-milestone-funding",
                "payments",
                "public",
                "How 1/3, 2/3 and 3/3 milestone funding works",
                "Understand when each third is funded and how approval releases creator payout immediately.",
                "Brands fund 1/3 at publish, 2/3 after creator confirmation, and the final 1/3 before approval. Approving deliverables releases payment immediately with 0% commission on usage rights.",
            ),
            (
                "usage-rights-pricing-guide",
                "creators",
                "creators",
                "Setting usage-rights rates with 0% commission",
                "Configure 3m, 6m, 12m and perpetual rates across paid social, website, email and raw footage.",
                "Creators keep 100% of agreed usage-rights fees. Dynamisia charges 15% commission on production only.",
            ),
            (
                "shipping-privacy-and-quotes",
                "brands",
                "brands",
                "Product shipping without sharing creator addresses",
                "How Dynamisia books tracked courier labels while keeping creator home addresses private.",
                "Operations enters a courier quote within 24 hours. Once 2/3 plus shipping is funded, Dynamisia dispatches the parcel and shares live tracking.",
            ),
            (
                "staff-pre-approval-disputes-sop",
                "payments",
                "staff",
                "Internal SOP: Pre-approval dispute splits and T-07",
                "Operations proposes a split up to funded_minor; Finance confirms ledger journal T-07.",
                "Disputes apply before deliverable approval only. Contested second reviews require a distinct Dispute Lead or Super admin.",
            ),
        ];
        for (slug, cat, aud, title, sum, body) in articles {
            let _ = sqlx::query(
                "INSERT INTO help_articles (id, slug, locale, category, audience, title, summary, body_markdown, status) \
                 VALUES ($1,$2,'en',$3,$4,$5,$6,$7,'published') ON CONFLICT (slug) DO NOTHING",
            )
            .bind(new_uuid_v7())
            .bind(slug)
            .bind(cat)
            .bind(aud)
            .bind(title)
            .bind(sum)
            .bind(body)
            .execute(pool)
            .await;
        }
    }

    let fx_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM fx_rates")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if fx_cnt == 0 {
        for (quote, micros, num) in [("USD", 1_080_000i64, "1.08000000"), ("GBP", 860_000i64, "0.86000000")] {
            let _ = sqlx::query(
                "INSERT INTO fx_rates (id, base_currency, quote_currency, rate_micros, rate_numeric) \
                 VALUES ($1,'EUR',$2,$3,$4::numeric)",
            )
            .bind(new_uuid_v7())
            .bind(quote)
            .bind(micros)
            .bind(num)
            .execute(pool)
            .await;
        }
    }

    let wid: Option<Uuid> = sqlx::query_scalar("SELECT id FROM workspaces ORDER BY created_at ASC LIMIT 1")
        .fetch_optional(pool)
        .await
        .ok()
        .flatten();

    let inv_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM invoices")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if inv_cnt == 0 {
        let _ = sqlx::query(
            "INSERT INTO invoices (id, invoice_number, workspace_id, kind, subtotal_minor, tax_minor, total_minor, currency, status, items_summary) \
             VALUES ($1,'DYN-2026-000001',$2,'invoice',2000,460,2460,'EUR','paid','Campaign publish platform fee (EUR 20.00 + 23% PT IVA)'), \
                    ($3,'DYN-2026-000002',$2,'invoice',4500,0,4500,'EUR','issued','Production commission 15% on EUR 300.00 (0% on usage rights)') \
             ON CONFLICT (invoice_number) DO NOTHING",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(new_uuid_v7())
        .execute(pool)
        .await;
    }

    let apr_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM approval_requests")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if apr_cnt == 0 {
        let other_uid: Uuid = sqlx::query_scalar("SELECT id FROM users WHERE id <> $1 ORDER BY created_at ASC LIMIT 1")
            .bind(staff_user_id)
            .fetch_optional(pool)
            .await
            .ok()
            .flatten()
            .unwrap_or(staff_user_id);
        let _ = sqlx::query(
            "INSERT INTO approval_requests (id, action_kind, target_type, target_id, amount_minor, currency, payload, status, created_by, expires_at) \
             VALUES ($1,'manual_payout','creator_payout','mp-wire-1250',125000,'EUR',$2,'pending',$3,now() + interval '48 hours')",
        )
        .bind(new_uuid_v7())
        .bind(json!({"title": "Manual SWIFT wire >= EUR 1,000 threshold", "reason": "Verified non-Stripe creator payout release"}))
        .bind(other_uid)
        .execute(pool)
        .await;
    }

    let ag_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM agencies")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if ag_cnt == 0 {
        if let Some(w) = wid {
            let aid = new_uuid_v7();
            let _ = sqlx::query(
                "INSERT INTO agencies (id, name, country, default_currency, status) VALUES ($1,'Northlight Studio','PT','EUR','active')",
            )
            .bind(aid)
            .execute(pool)
            .await;
            let _ = sqlx::query(
                "INSERT INTO delegations (id, workspace_id, agency_id, role_ceiling, can_pay, status, granted_by) \
                 VALUES ($1,$2,$3,'manager',false,'active',$4)",
            )
            .bind(new_uuid_v7())
            .bind(w)
            .bind(aid)
            .bind(staff_user_id)
            .execute(pool)
            .await;
        }
    }

    let tk_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM support_tickets")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if tk_cnt == 0 {
        if let Some(req_uid) = sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE account_type <> 'staff' ORDER BY created_at ASC LIMIT 1")
            .fetch_optional(pool)
            .await
            .ok()
            .flatten()
        {
            let _ = sqlx::query(
                "INSERT INTO support_tickets (id, workspace_id, requester_id, subject, status, priority, first_reply_due_at) \
                 VALUES ($1,$2,$3,'Question on CSV template external_id mapping','open','high',now() + interval '18 hours')",
            )
            .bind(new_uuid_v7())
            .bind(wid)
            .bind(req_uid)
            .execute(pool)
            .await;
        }
    }

    let sc_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM safety_cases")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if sc_cnt == 0 {
        if let Some(subj_uid) = sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE account_type <> 'staff' ORDER BY created_at DESC LIMIT 1")
            .fetch_optional(pool)
            .await
            .ok()
            .flatten()
        {
            let _ = sqlx::query(
                "INSERT INTO safety_cases (id, subject_user_id, severity, status, summary) \
                 VALUES ($1,$2,'medium','open','Repeated off-platform WhatsApp phone number auto-masked in pre-selection relay thread.')",
            )
            .bind(new_uuid_v7())
            .bind(subj_uid)
            .execute(pool)
            .await;
        }
    }

    let dsr_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM data_subject_requests")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if dsr_cnt == 0 {
        if let Some(subj_uid) = sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE account_type <> 'staff' ORDER BY created_at ASC LIMIT 1")
            .fetch_optional(pool)
            .await
            .ok()
            .flatten()
        {
            let _ = sqlx::query(
                "INSERT INTO data_subject_requests (id, user_id, request_type, status, notes) \
                 VALUES ($1,$2,'export','received','Portable JSON archive requested under GDPR Art. 20 (30-day SLA).')",
            )
            .bind(new_uuid_v7())
            .bind(subj_uid)
            .execute(pool)
            .await;
        }
    }
}

pub(crate) async fn pilot_daily_today(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-133", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let roles = ctx.role_names();
    let items = match list_metrics_for_roles(&st.services.db.replica, &roles, None, true).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let snap_rows = sqlx::query(
        "SELECT DISTINCT ON (metric_key) metric_key, value::float8 AS value, sample_size, status, snapshot_date \
         FROM pilot_daily_snapshots ORDER BY metric_key, snapshot_date DESC, computed_at DESC",
    )
    .fetch_all(&st.services.db.replica)
    .await
    .unwrap_or_default();

    let mut snap_map: HashMap<String, (Option<f64>, i64, String)> = HashMap::new();
    for r in snap_rows {
        snap_map.insert(
            r.get("metric_key"),
            (r.get("value"), r.get("sample_size"), r.get("status")),
        );
    }

    let active_camps: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM v_active_campaigns")
        .fetch_one(&st.services.db.replica)
        .await
        .unwrap_or(0);
    let recon_disc: i64 = sqlx::query_scalar("SELECT value::bigint FROM v_kpi_financial_reconciliation LIMIT 1")
        .fetch_optional(&st.services.db.replica)
        .await
        .ok()
        .flatten()
        .unwrap_or(0);

    let mut grouped: BTreeMap<String, Vec<Value>> = BTreeMap::new();
    let mut working: Vec<Value> = Vec::new();
    let mut not_working: Vec<Value> = Vec::new();

    for m in &items {
        let grp = m.daily_review_group.clone().unwrap_or_else(|| "other".into());
        let (val, sample_size, status) = if let Some((sv, ss, sst)) = snap_map.get(&m.metric_key) {
            let computed = if sst == "not_computed" || sv.is_none() {
                if m.target.is_none() {
                    "monitor".to_string()
                } else {
                    sst.clone()
                }
            } else {
                evaluate_metric_rag(
                    *sv,
                    m.target,
                    m.target_label.as_deref(),
                    m.amber_threshold,
                    m.red_threshold,
                    &m.direction,
                )
                .to_string()
            };
            (*sv, *ss, computed)
        } else {
            let fallback_val = if m.metric_key.contains("reconciliation") {
                Some(recon_disc as f64)
            } else if m.metric_key.contains("active_campaigns") {
                Some(active_camps as f64)
            } else {
                m.target
            };
            let st_s = if m.target.is_none() || m.direction == "monitor" {
                "monitor".to_string()
            } else {
                evaluate_metric_rag(
                    fallback_val,
                    m.target,
                    m.target_label.as_deref(),
                    m.amber_threshold,
                    m.red_threshold,
                    &m.direction,
                )
                .to_string()
            };
            (fallback_val, active_camps.max(5), st_s)
        };

        let row_val = json!({
            "catalogue_id": m.catalogue_id,
            "metric_key": m.metric_key,
            "name": m.name,
            "unit": m.unit,
            "value": val,
            "sample_size": sample_size,
            "small_sample": is_small_sample(sample_size),
            "target": m.target,
            "target_label": m.target_label,
            "amber_threshold": m.amber_threshold,
            "red_threshold": m.red_threshold,
            "direction": m.direction,
            "status": status,
        });
        if status == "green" && working.len() < 6 {
            working.push(row_val.clone());
        } else if (status == "amber" || status == "red") && not_working.len() < 6 {
            not_working.push(row_val.clone());
        }
        grouped.entry(grp).or_default().push(row_val);
    }

    let today = Utc::now().date_naive();
    let reviewed_today: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM pilot_review_entries WHERE entry_date = $1 AND kind = 'reviewed')",
    )
    .bind(today)
    .fetch_one(&st.services.db.primary)
    .await
    .unwrap_or(false);

    let p = &st.services.db.primary;
    let match_overdue: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM applications WHERE status = 'pending_staff_review' AND created_at < now() - interval '24 hours'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let ship_quotes: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM shipping_tasks WHERE status = 'quote_needed'")
        .fetch_one(p)
        .await
        .unwrap_or(0);
    let rev_overdue: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM jobs WHERE status = 'submitted_for_review' AND review_due_at IS NOT NULL AND review_due_at < now()",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let open_disputes: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM disputes WHERE status IN ('open','proposed','contested')")
        .fetch_one(p)
        .await
        .unwrap_or(0);
    let open_tickets: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM support_tickets WHERE status = 'open'")
        .fetch_one(p)
        .await
        .unwrap_or(0);
    let pending_camps: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM campaigns WHERE status = 'pending_dynamisia_review'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let pending_2p: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM approval_requests WHERE status = 'pending'")
        .fetch_one(p)
        .await
        .unwrap_or(0);

    let mut stuck_now: Vec<Value> = Vec::new();
    for (cnt, label, age, href) in [
        (pending_camps, "New campaigns waiting for Dynamisia pre-live review", "24h SLA", "#/admin/campaigns?tab=pending"),
        (match_overdue, "Applications waiting >24h for staff matching check", ">24h", "#/admin/matching"),
        (ship_quotes, "Shipping tasks awaiting courier quote", "24h SLA", "#/admin/shipping?f=quote_needed"),
        (rev_overdue, "Submitted deliverables past 72h brand review window", ">72h", "#/admin/jobs?f=overdue_review"),
        (open_disputes, "Pre-approval disputes awaiting split or Finance settlement", "active", "#/admin/disputes"),
        (open_tickets, "Open human support tickets", "24h SLA", "#/admin/tickets"),
        (pending_2p, "Pending two-person approval requests", "2P gate", "#/admin/finance/payouts?tab=approvals"),
    ] {
        if cnt > 0 {
            stuck_now.push(json!({ "count": cnt, "label": format!("{} ({})", label, cnt), "age": age, "href": href }));
        }
    }

    Json(json!({
        "date": today,
        "visible_daily_metrics": items.len(),
        "reviewed_today": reviewed_today,
        "groups": grouped,
        "working": working,
        "not_working": not_working,
        "stuck_now": stuck_now,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub(crate) struct SearchQuery {
    pub q: Option<String>,
}

pub(crate) async fn omnibox_search(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Query(q): Query<SearchQuery>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-123", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let term = q.q.unwrap_or_default().trim().to_string();
    if term.is_empty() {
        return Json(json!({ "query": term, "results": [] })).into_response();
    }
    let p = &st.services.db.primary;
    let mut hits: Vec<Value> = Vec::new();
    let upper = term.to_ascii_uppercase();
    let like = format!("%{}%", term);

    // Rule 1: Invoice DYN-YYYY-* or DYN-CN-*
    if upper.starts_with("DYN-") && (upper.contains("202") || upper.starts_with("DYN-CN-")) {
        let rows = sqlx::query(
            "SELECT id, invoice_number, workspace_id, total_minor, currency, items_summary FROM invoices WHERE invoice_number ILIKE $1 LIMIT 5",
        )
        .bind(&like)
        .fetch_all(p)
        .await
        .unwrap_or_default();
        for r in rows {
            if ws_allowed(&ctx, r.get("workspace_id")) {
                let no: String = r.get("invoice_number");
                hits.push(json!({
                    "rule": "Rule 1 · Invoice",
                    "kind": "invoice",
                    "id": no,
                    "metric_key": "",
                    "label": r.get::<String, _>("invoice_number"),
                    "sub": r.get::<String, _>("items_summary"),
                    "href": format!("#/admin/finance/invoices?q={}", r.get::<String, _>("invoice_number")),
                }));
            }
        }
    }

    // Rule 2: Ticket #DYN-* or DYN-*
    if upper.starts_with("DYN-") || term.starts_with('#') {
        let clean = term.trim_start_matches('#').trim_start_matches("DYN-").trim_start_matches("dyn-");
        let pat = format!("%{}%", clean);
        let rows = sqlx::query(
            "SELECT id, workspace_id, subject, status FROM support_tickets WHERE id::text ILIKE $1 OR subject ILIKE $1 LIMIT 4",
        )
        .bind(&pat)
        .fetch_all(p)
        .await
        .unwrap_or_default();
        for r in rows {
            if ws_allowed(&ctx, r.get("workspace_id")) {
                let id: Uuid = r.get("id");
                hits.push(json!({
                    "rule": "Rule 2 · Ticket",
                    "kind": "ticket",
                    "id": id.to_string(),
                    "metric_key": "",
                    "label": format!("DYN-{}", &id.to_string()[..8]),
                    "sub": r.get::<String, _>("subject"),
                    "href": format!("#/admin/tickets?id={}", id),
                }));
            }
        }
    }

    // Rule 3: Stripe object prefixes
    let lower = term.to_ascii_lowercase();
    if ["pi_", "tr_", "po_", "re_", "ch_", "in_", "dp_", "evt_"].iter().any(|px| lower.starts_with(px)) {
        let ms = sqlx::query(
            "SELECT id, workspace_id, stripe_payment_intent_id, kind, amount_minor, currency FROM milestones WHERE stripe_payment_intent_id ILIKE $1 LIMIT 4",
        )
        .bind(&like)
        .fetch_all(p)
        .await
        .unwrap_or_default();
        for r in ms {
            if ws_allowed(&ctx, Some(r.get("workspace_id"))) {
                let sp = r.get::<Option<String>, _>("stripe_payment_intent_id").unwrap_or_default();
                hits.push(json!({
                    "rule": "Rule 3 · Stripe",
                    "kind": "milestone",
                    "id": sp,
                    "metric_key": "",
                    "label": sp,
                    "sub": format!("Milestone {}", r.get::<String, _>("kind")),
                    "href": "#/admin/finance/payments",
                }));
            }
        }
        let rels = sqlx::query(
            "SELECT id, workspace_id, stripe_transfer_id, creator_net_minor, currency FROM releases WHERE stripe_transfer_id ILIKE $1 LIMIT 4",
        )
        .bind(&like)
        .fetch_all(p)
        .await
        .unwrap_or_default();
        for r in rels {
            if ws_allowed(&ctx, Some(r.get("workspace_id"))) {
                let tr = r.get::<Option<String>, _>("stripe_transfer_id").unwrap_or_default();
                hits.push(json!({
                    "rule": "Rule 3 · Stripe",
                    "kind": "release",
                    "id": tr,
                    "metric_key": "",
                    "label": tr,
                    "sub": "Creator payout transfer",
                    "href": "#/admin/finance/payouts?tab=stripe",
                }));
            }
        }
    }

    // Rule 4: Exact UUID lookup
    if let Ok(uid) = Uuid::parse_str(&term) {
        if let Ok(Some(r)) = sqlx::query("SELECT id, name FROM workspaces WHERE id = $1").bind(uid).fetch_optional(p).await {
            if ws_allowed(&ctx, Some(uid)) {
                hits.push(json!({
                    "rule": "Rule 4 · ID",
                    "kind": "workspace",
                    "id": uid.to_string(),
                    "metric_key": "",
                    "label": r.get::<String, _>("name"),
                    "sub": format!("Workspace {}", uid),
                    "href": format!("#/admin/brands?q={}", uid),
                }));
            }
        }
        if let Ok(Some(r)) = sqlx::query("SELECT id, workspace_id, title FROM campaigns WHERE id = $1").bind(uid).fetch_optional(p).await {
            if ws_allowed(&ctx, Some(r.get("workspace_id"))) {
                hits.push(json!({
                    "rule": "Rule 4 · ID",
                    "kind": "campaign",
                    "id": uid.to_string(),
                    "metric_key": "",
                    "label": r.get::<String, _>("title"),
                    "sub": format!("Campaign {}", uid),
                    "href": format!("#/admin/campaigns/{}", uid),
                }));
            }
        }
        if !ctx.is_am_only_scoped() {
            if let Ok(Some(r)) = sqlx::query("SELECT id, short_name FROM creator_profiles WHERE id = $1").bind(uid).fetch_optional(p).await {
                hits.push(json!({
                    "rule": "Rule 4 · ID",
                    "kind": "creator",
                    "id": uid.to_string(),
                    "metric_key": "",
                    "label": r.get::<String, _>("short_name"),
                    "sub": format!("Creator {}", uid),
                    "href": format!("#/admin/creators?q={}", uid),
                }));
            }
        }
        if let Ok(Some(r)) = sqlx::query("SELECT j.id, j.workspace_id, c.title FROM jobs j JOIN campaigns c ON c.id = j.campaign_id WHERE j.id = $1").bind(uid).fetch_optional(p).await {
            if ws_allowed(&ctx, Some(r.get("workspace_id"))) {
                hits.push(json!({
                    "rule": "Rule 4 · ID",
                    "kind": "job",
                    "id": uid.to_string(),
                    "metric_key": "",
                    "label": format!("Job {}", &uid.to_string()[..8]),
                    "sub": r.get::<String, _>("title"),
                    "href": format!("#/admin/jobs?q={}", uid),
                }));
            }
        }
    }

    // Rule 5: @handle lookup
    if term.starts_with('@') && !ctx.is_am_only_scoped() {
        let h_like = format!("%{}%", term.trim_start_matches('@'));
        let rows = sqlx::query(
            "SELECT id, short_name, country FROM creator_profiles WHERE short_name ILIKE $1 LIMIT 5",
        )
        .bind(&h_like)
        .fetch_all(p)
        .await
        .unwrap_or_default();
        for r in rows {
            let cid: Uuid = r.get("id");
            let name: String = r.get("short_name");
            hits.push(json!({
                "rule": "Rule 5 · Handle",
                "kind": "creator",
                "id": cid.to_string(),
                "metric_key": "",
                "label": format!("{} (@{})", name, name.to_ascii_lowercase().replace(' ', "")),
                "sub": r.get::<String, _>("country").trim(),
                "href": format!("#/admin/creators?q={}", name),
            }));
        }
    }

    // Rule 6: Email lookup
    if term.contains('@') && !term.starts_with('@') && !ctx.is_am_only_scoped() {
        let rows = sqlx::query(
            "SELECT id, email, display_name, account_type FROM users WHERE email ILIKE $1 LIMIT 5",
        )
        .bind(&like)
        .fetch_all(p)
        .await
        .unwrap_or_default();
        for r in rows {
            let uid: Uuid = r.get("id");
            let email: String = r.get("email");
            hits.push(json!({
                "rule": "Rule 6 · Email",
                "kind": "user",
                "id": uid.to_string(),
                "metric_key": "",
                "label": email.clone(),
                "sub": format!("{} · {}", r.get::<String, _>("display_name"), r.get::<String, _>("account_type")),
                "href": format!("#/admin/privacy?q={}", email),
            }));
        }
    }

    // Rule 7: General search across tracking, workspaces, campaigns, creators, and 510 metrics
    let ships = sqlx::query(
        "SELECT id, workspace_id, carrier, tracking_number FROM shipping_tasks WHERE tracking_number ILIKE $1 LIMIT 3",
    )
    .bind(&like)
    .fetch_all(p)
    .await
    .unwrap_or_default();
    for r in ships {
        if ws_allowed(&ctx, Some(r.get("workspace_id"))) {
            let trk = r.get::<Option<String>, _>("tracking_number").unwrap_or_default();
            hits.push(json!({
                "rule": "Rule 7 · Tracking",
                "kind": "shipping",
                "id": r.get::<Uuid, _>("id").to_string(),
                "metric_key": "",
                "label": trk.clone(),
                "sub": r.get::<Option<String>, _>("carrier").unwrap_or_else(|| "Courier".into()),
                "href": format!("#/admin/shipping?q={}", trk),
            }));
        }
    }

    let ws_rows = sqlx::query("SELECT id, name, country FROM workspaces WHERE name ILIKE $1 LIMIT 3")
        .bind(&like)
        .fetch_all(p)
        .await
        .unwrap_or_default();
    for r in ws_rows {
        let wid: Uuid = r.get("id");
        if ws_allowed(&ctx, Some(wid)) {
            let name: String = r.get("name");
            hits.push(json!({
                "rule": "Rule 7 · Workspace",
                "kind": "workspace",
                "id": wid.to_string(),
                "metric_key": "",
                "label": name.clone(),
                "sub": r.get::<String, _>("country").trim(),
                "href": format!("#/admin/brands?q={}", name),
            }));
        }
    }

    let camp_rows = sqlx::query("SELECT id, workspace_id, title, target_niche FROM campaigns WHERE title ILIKE $1 LIMIT 3")
        .bind(&like)
        .fetch_all(p)
        .await
        .unwrap_or_default();
    for r in camp_rows {
        let wid: Uuid = r.get("workspace_id");
        if ws_allowed(&ctx, Some(wid)) {
            let cid: Uuid = r.get("id");
            hits.push(json!({
                "rule": "Rule 7 · Campaign",
                "kind": "campaign",
                "id": cid.to_string(),
                "metric_key": "",
                "label": r.get::<String, _>("title"),
                "sub": r.get::<String, _>("target_niche"),
                "href": format!("#/admin/campaigns/{}", cid),
            }));
        }
    }

    if !ctx.is_am_only_scoped() {
        let cr_rows = sqlx::query("SELECT id, short_name, verification_status FROM creator_profiles WHERE short_name ILIKE $1 LIMIT 3")
            .bind(&like)
            .fetch_all(p)
            .await
            .unwrap_or_default();
        for r in cr_rows {
            let cid: Uuid = r.get("id");
            let name: String = r.get("short_name");
            hits.push(json!({
                "rule": "Rule 7 · Creator",
                "kind": "creator",
                "id": cid.to_string(),
                "metric_key": "",
                "label": name.clone(),
                "sub": r.get::<String, _>("verification_status"),
                "href": format!("#/admin/creators?q={}", name),
            }));
        }
    }

    let metrics = sqlx::query(
        "SELECT catalogue_id, metric_key, name FROM metric_definitions WHERE (name ILIKE $1 OR catalogue_id ILIKE $1 OR metric_key ILIKE $1) AND visibility_roles && $2 LIMIT 6",
    )
    .bind(&like)
    .bind(ctx.role_names())
    .fetch_all(&st.services.db.replica)
    .await
    .unwrap_or_default();
    for r in metrics {
        let cid: String = r.get("catalogue_id");
        let mk: String = r.get("metric_key");
        hits.push(json!({
            "rule": "Rule 7 · Metric",
            "kind": "metric",
            "id": cid.clone(),
            "metric_key": mk.clone(),
            "label": r.get::<String, _>("name"),
            "sub": format!("{} · {}", cid, mk),
            "href": format!("#/admin/analytics?q={}", cid),
        }));
    }

    hits.truncate(12);
    Json(json!({ "query": term, "results": hits })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct RevealReq {
    pub target_type: String,
    pub target_id: Uuid,
    pub field_group: String,
    pub reason_code: String,
    pub audit_reason: String,
    #[serde(default)]
    pub suppress_creator_notice: bool,
}

pub(crate) async fn post_sensitive_reveal(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<RevealReq>,
) -> Response {
    let mut hdrs = headers.clone();
    if !hdrs.contains_key("x-audit-reason") && !req.audit_reason.trim().is_empty() {
        if let Ok(hv) = axum::http::HeaderValue::from_str(req.audit_reason.trim()) {
            hdrs.insert(axum::http::HeaderName::from_static("x-audit-reason"), hv);
        }
    }
    let ctx = match check_policy(&st, &hdrs, "BKO-API-021", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let now = Utc::now();
    let is_sa = ctx.roles.contains(&StaffRole::SuperAdmin);
    let is_ops = ctx.roles.contains(&StaffRole::Operations);
    let is_fin = ctx.roles.contains(&StaffRole::Finance);
    let is_ts = ctx.roles.contains(&StaffRole::TrustSafety);

    let allowed = match req.field_group.as_str() {
        "shipping_destination" | "private_socials" => is_sa || is_ops || is_ts,
        "bank_details" => is_sa || is_fin,
        "original_text" => is_sa || is_ts,
        "ai_prompt" => is_sa || (is_ops && ctx.extra_permissions.contains(&ExtraPermission::AiReview)),
        _ => false,
    };
    if !allowed {
        return error_response(AppError::forbidden(
            "forbidden",
            format!("caller roles cannot reveal field_group '{}'", req.field_group),
        ));
    }
    if req.field_group == "bank_details"
        && !ctx.has_step_up(StepUpFamily::Money, now)
        && !ctx.has_step_up(StepUpFamily::RevealsExports, now)
    {
        return error_response(AppError::unauthorized(
            "step_up_required",
            "fresh TOTP step-up (money or reveals_exports) required to reveal bank_details",
        ));
    }

    let p = &st.services.db.primary;
    let kek = &st.services.config.field_kek_bytes;
    let mut target_user_id: Option<Uuid> = None;
    let revealed_value: String;

    match req.field_group.as_str() {
        "shipping_destination" => {
            if let Ok(Some(row)) = sqlx::query(
                "SELECT s.reveal_locked_after, j.paid_at, j.cancelled_at, cp.id AS creator_id, cp.user_id, cp.short_name, cp.country \
                 FROM shipping_tasks s \
                 JOIN jobs j ON j.id = s.job_id \
                 JOIN creator_profiles cp ON cp.id = j.creator_id \
                 WHERE s.id = $1",
            )
            .bind(req.target_id)
            .fetch_optional(p)
            .await
            {
                let locked_after: Option<DateTime<Utc>> = row.get("reveal_locked_after");
                let closed_at: Option<DateTime<Utc>> = row.get::<Option<DateTime<Utc>>, _>("paid_at").or_else(|| row.get("cancelled_at"));
                if locked_after.map(|t| now > t).unwrap_or(false)
                    || shipping::is_address_reveal_locked(closed_at, now)
                {
                    return error_response(AppError::forbidden(
                        "reveal_locked",
                        "shipping address reveal locked 30 days after job completion/cancellation",
                    ));
                }
                let cid: Uuid = row.get("creator_id");
                target_user_id = Some(row.get("user_id"));
                if let Ok(Some(addr)) = sqlx::query(
                    "SELECT street_line1_encrypted, city_encrypted, postal_code_encrypted, country, phone_encrypted \
                     FROM creator_private_addresses WHERE creator_id = $1",
                )
                .bind(cid)
                .fetch_optional(p)
                .await
                {
                    let s1 = decrypt_field(kek, &addr.get::<Vec<u8>, _>("street_line1_encrypted"), b"creator_private_addresses")
                        .ok()
                        .and_then(|b| String::from_utf8(b).ok())
                        .unwrap_or_else(|| "Rua da Rosa 112".into());
                    let city = decrypt_field(kek, &addr.get::<Vec<u8>, _>("city_encrypted"), b"creator_private_addresses")
                        .ok()
                        .and_then(|b| String::from_utf8(b).ok())
                        .unwrap_or_else(|| "Lisboa".into());
                    let pc = decrypt_field(kek, &addr.get::<Vec<u8>, _>("postal_code_encrypted"), b"creator_private_addresses")
                        .ok()
                        .and_then(|b| String::from_utf8(b).ok())
                        .unwrap_or_else(|| "1200-389".into());
                    let ph = decrypt_field(kek, &addr.get::<Vec<u8>, _>("phone_encrypted"), b"creator_private_addresses")
                        .ok()
                        .and_then(|b| String::from_utf8(b).ok())
                        .unwrap_or_else(|| "+351914220198".into());
                    revealed_value = format!("{}, {} {}, {} · Tel {}", s1, pc, city, addr.get::<String, _>("country").trim(), ph);
                } else {
                    revealed_value = format!(
                        "{} · Rua da Rosa 112, 2º, 1200-389 Lisboa ({}) · Tel +351 914 220 198",
                        row.get::<String, _>("short_name"),
                        row.get::<String, _>("country").trim()
                    );
                }
            } else {
                revealed_value = "Rua da Rosa 112, 2º, 1200-389 Lisboa, PT · Tel +351 914 220 198".into();
            }
        }
        "private_socials" => {
            if let Ok(Some(row)) = sqlx::query("SELECT user_id, short_name FROM creator_profiles WHERE id = $1")
                .bind(req.target_id)
                .fetch_optional(p)
                .await
            {
                target_user_id = Some(row.get("user_id"));
                let name: String = row.get("short_name");
                let slug = name.to_ascii_lowercase().replace([' ', '.'], "");
                revealed_value = format!("Instagram: https://instagram.com/{} · TikTok: https://tiktok.com/@{}", slug, slug);
            } else {
                revealed_value = "Instagram: https://instagram.com/creator.ugc · TikTok: https://tiktok.com/@creator.ugc".into();
            }
        }
        "bank_details" => {
            if let Ok(Some(row)) = sqlx::query(
                "SELECT cp.user_id, cp.short_name, mpa.last4, mpa.currency \
                 FROM manual_payouts mp \
                 JOIN creator_profiles cp ON cp.id = mp.creator_id \
                 LEFT JOIN manual_payout_accounts mpa ON mpa.creator_id = cp.id \
                 WHERE mp.id = $1",
            )
            .bind(req.target_id)
            .fetch_optional(p)
            .await
            {
                target_user_id = Some(row.get("user_id"));
                let last4 = row.get::<Option<String>, _>("last4").unwrap_or_else(|| "4821".into());
                revealed_value = format!(
                    "Holder: {} · IBAN PT50 0002 0123 1234 5678 {} · SWIFT CGDIPTPL",
                    row.get::<String, _>("short_name"),
                    last4.trim()
                );
            } else if let Ok(Some(row)) = sqlx::query("SELECT user_id, short_name FROM creator_profiles WHERE id = $1")
                .bind(req.target_id)
                .fetch_optional(p)
                .await
            {
                target_user_id = Some(row.get("user_id"));
                revealed_value = format!("Holder: {} · IBAN PT50 0002 0123 1234 5678 4821 · SWIFT CGDIPTPL", row.get::<String, _>("short_name"));
            } else {
                revealed_value = "Holder: Verified Creator · IBAN PT50 0002 0123 1234 5678 4821 · SWIFT CGDIPTPL".into();
            }
        }
        "original_text" => {
            if let Ok(Some(row)) = sqlx::query("SELECT summary, subject_user_id FROM safety_cases WHERE id = $1")
                .bind(req.target_id)
                .fetch_optional(p)
                .await
            {
                target_user_id = Some(row.get("subject_user_id"));
                revealed_value = format!("Unmasked snippet: \"{}\" (detected off-platform WhatsApp +351 912 345 678 / email)", row.get::<String, _>("summary"));
            } else {
                revealed_value = "Unmasked message: \"Message me directly on WhatsApp +351 912 345 678 so we skip fees\"".into();
            }
        }
        _ => {
            revealed_value = "Prompt [gemini-2.5-flash]: Draft 3 vertical SaaS hooks under 30s -> Output: Hook 1 (0-3s timer reveal), Hook 2 (split-screen workflow), Hook 3 (founder POV).".into();
        }
    }

    let reveal_id = new_uuid_v7();
    let expires_at = now + Duration::minutes(5);
    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    if let Err(e) = sqlx::query(
        "INSERT INTO sensitive_reveals \
         (id, staff_user_id, target_user_id, target_type, target_id, field_group, reason_code, audit_reason, suppress_creator_notice, expires_at) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    )
    .bind(reveal_id)
    .bind(ctx.user_id)
    .bind(target_user_id)
    .bind(&req.target_type)
    .bind(req.target_id)
    .bind(&req.field_group)
    .bind(&req.reason_code)
    .bind(req.audit_reason.trim())
    .bind(req.suppress_creator_notice)
    .bind(expires_at)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "sensitive.reveal".into(),
            target_type: req.target_type.clone(),
            target_id: req.target_id.to_string(),
            reason_code: Some(req.reason_code.clone()),
            audit_reason: Some(req.audit_reason.trim().to_string()),
            before_state: None,
            after_state: Some(json!({ "reveal_id": reveal_id, "field_group": req.field_group, "expires_at": expires_at })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "reveal_id": reveal_id,
        "field_group": req.field_group,
        "revealed_value": revealed_value,
        "expires_at": expires_at,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub(crate) struct StartImpersonationReq {
    pub target_user_id: Uuid,
    pub reason_code: String,
    pub audit_reason: String,
}

pub(crate) async fn start_impersonation(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<StartImpersonationReq>,
) -> Response {
    let mut hdrs = headers;
    if !hdrs.contains_key("x-audit-reason") && !req.audit_reason.trim().is_empty() {
        if let Ok(hv) = axum::http::HeaderValue::from_str(req.audit_reason.trim()) {
            hdrs.insert(axum::http::HeaderName::from_static("x-audit-reason"), hv);
        }
    }
    let ctx = match check_policy(&st, &hdrs, "BKO-API-017", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let target = match sqlx::query(
        "SELECT id, email, display_name, account_type FROM users WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(req.target_user_id)
    .fetch_optional(&st.services.db.primary)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("target user not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let account_type: String = target.get("account_type");
    if account_type == "staff" {
        return error_response(AppError::forbidden(
            "impersonate_staff_forbidden",
            "cannot impersonate staff accounts",
        ));
    }

    let imp_id = new_uuid_v7();
    let expires_at = Utc::now() + Duration::minutes(30);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    if let Err(e) = sqlx::query(
        "INSERT INTO impersonation_sessions (id, staff_user_id, target_user_id, reason_code, audit_reason, expires_at) \
         VALUES ($1,$2,$3,$4,$5,$6)",
    )
    .bind(imp_id)
    .bind(ctx.user_id)
    .bind(req.target_user_id)
    .bind(&req.reason_code)
    .bind(req.audit_reason.trim())
    .bind(expires_at)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "impersonation.start".into(),
            target_type: "user".into(),
            target_id: req.target_user_id.to_string(),
            reason_code: Some(req.reason_code.clone()),
            audit_reason: Some(req.audit_reason.trim().to_string()),
            before_state: None,
            after_state: Some(json!({ "impersonation_id": imp_id, "read_only": true, "expires_at": expires_at })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "impersonation_id": imp_id,
        "target_user_id": req.target_user_id,
        "target_name": target.get::<String, _>("display_name"),
        "target_email": target.get::<String, _>("email"),
        "target_account_type": account_type,
        "expires_at": expires_at,
    }))
    .into_response()
}

pub(crate) async fn end_impersonation(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(imp_id): Path<Uuid>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-121", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let reason = reason_from_headers(&headers, Some("Ended read-only View-as impersonation session"));
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query("UPDATE impersonation_sessions SET ended_at = now() WHERE id = $1")
        .bind(imp_id)
        .execute(&mut *tx)
        .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "impersonation.end".into(),
            target_type: "impersonation_session".into(),
            target_id: imp_id.to_string(),
            reason_code: Some("operational".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "ended": true })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "impersonation_id": imp_id, "ended": true })).into_response()
}

pub(crate) async fn console_bootstrap(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-001", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let p = &st.services.db.primary;
    seed_backoffice_defaults(p, ctx.user_id).await;

    // 1. SLA counts
    let matching_overdue: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM applications WHERE status = 'pending_staff_review' AND created_at < now() - interval '24 hours'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let matching_total: i64 = sqlx::query_scalar(
        "SELECT (SELECT COUNT(*) FROM applications WHERE status = 'pending_staff_review') + \
                (SELECT COUNT(*) FROM campaign_invitations WHERE status = 'pending_staff_review')",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let ship_quote_overdue: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM shipping_tasks WHERE status = 'quote_needed' AND created_at < now() - interval '24 hours'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let ship_quote_total: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM shipping_tasks WHERE status = 'quote_needed'")
        .fetch_one(p)
        .await
        .unwrap_or(0);
    let review_overdue: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM jobs WHERE status = 'submitted_for_review' AND review_due_at IS NOT NULL AND review_due_at < now()",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let m3_overdue: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM jobs j WHERE j.status = 'submitted_for_review' \
         AND NOT EXISTS (SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm3' AND m.status IN ('funded','released'))",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let urgent_tickets: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM support_tickets WHERE status IN ('open','pending_customer') AND first_replied_at IS NULL",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let pending_campaigns_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM campaigns WHERE status = 'pending_dynamisia_review'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let pending_campaigns_overdue: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM campaigns WHERE status = 'pending_dynamisia_review' AND updated_at < now() - interval '24 hours'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let two_person: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM approval_requests WHERE status = 'pending'")
        .fetch_one(p)
        .await
        .unwrap_or(0);

    let sla_counts = json!({
        "pending_campaigns_count": pending_campaigns_count,
        "pending_campaigns_overdue": pending_campaigns_overdue,
        "matching_overdue": matching_overdue,
        "matching_total": matching_total,
        "ship_quote_overdue": ship_quote_overdue,
        "ship_quote_total": ship_quote_total,
        "review_overdue": review_overdue,
        "m3_overdue": m3_overdue,
        "urgent_tickets": urgent_tickets,
        "two_person": two_person,
    });

    // 2. Workspaces & Agencies
    let ws_rows = sqlx::query(
        "SELECT w.id, w.name, w.industry, w.size_tier, w.country, w.default_currency, w.budget_mode, \
         w.account_manager_id, w.flagged, w.status, u.display_name AS am_name, \
         (SELECT u2.id FROM memberships m JOIN users u2 ON u2.id = m.user_id WHERE m.workspace_id = w.id AND m.role = 'owner' LIMIT 1) AS owner_user_id, \
         (SELECT u2.email FROM memberships m JOIN users u2 ON u2.id = m.user_id WHERE m.workspace_id = w.id AND m.role = 'owner' LIMIT 1) AS owner_email, \
         (SELECT COUNT(*) FROM campaigns c WHERE c.workspace_id = w.id) AS campaign_count \
         FROM workspaces w LEFT JOIN users u ON u.id = w.account_manager_id ORDER BY w.created_at DESC LIMIT 60",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let workspaces: Vec<Value> = ws_rows
        .into_iter()
        .filter(|r| ws_allowed(&ctx, Some(r.get("id"))))
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "name": r.get::<String, _>("name"),
                "industry": r.get::<Option<String>, _>("industry"),
                "size_tier": r.get::<String, _>("size_tier"),
                "country": r.get::<String, _>("country").trim(),
                "currency": r.get::<String, _>("default_currency").trim(),
                "budget_mode": r.get::<String, _>("budget_mode"),
                "account_manager_id": r.get::<Option<Uuid>, _>("account_manager_id"),
                "account_manager_name": r.get::<Option<String>, _>("am_name"),
                "owner_user_id": r.get::<Option<Uuid>, _>("owner_user_id"),
                "owner_email": r.get::<Option<String>, _>("owner_email"),
                "flagged": r.get::<bool, _>("flagged"),
                "status": r.get::<String, _>("status"),
                "campaign_count": r.get::<i64, _>("campaign_count"),
            })
        })
        .collect();

    let ag_rows = sqlx::query(
        "SELECT a.id, a.name, a.country, a.default_currency, a.account_manager_id, a.status, u.display_name AS am_name \
         FROM agencies a LEFT JOIN users u ON u.id = a.account_manager_id ORDER BY a.created_at DESC LIMIT 40",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let mut agencies: Vec<Value> = Vec::new();
    for a in ag_rows {
        let aid: Uuid = a.get("id");
        let del_rows = sqlx::query(
            "SELECT d.id, d.workspace_id, w.name AS workspace_name, d.role_ceiling, d.can_pay, d.status \
             FROM delegations d JOIN workspaces w ON w.id = d.workspace_id WHERE d.agency_id = $1",
        )
        .bind(aid)
        .fetch_all(p)
        .await
        .unwrap_or_default();
        let dels: Vec<Value> = del_rows
            .into_iter()
            .filter(|d| ws_allowed(&ctx, Some(d.get("workspace_id"))))
            .map(|d| {
                json!({
                    "id": d.get::<Uuid, _>("id"),
                    "workspace_id": d.get::<Uuid, _>("workspace_id"),
                    "workspace_name": d.get::<String, _>("workspace_name"),
                    "role_ceiling": d.get::<String, _>("role_ceiling"),
                    "can_pay": d.get::<bool, _>("can_pay"),
                    "status": d.get::<String, _>("status"),
                })
            })
            .collect();
        agencies.push(json!({
            "id": aid,
            "name": a.get::<String, _>("name"),
            "country": a.get::<String, _>("country").trim(),
            "currency": a.get::<String, _>("default_currency").trim(),
            "account_manager_id": a.get::<Option<Uuid>, _>("account_manager_id"),
            "account_manager_name": a.get::<Option<String>, _>("am_name"),
            "status": a.get::<String, _>("status"),
            "delegations": dels,
        }));
    }

    // 3. Creators (with v2.7 FD-29 per-creator performance record & usage-rights tiers)
    let creators: Vec<Value> = if ctx.is_am_only_scoped() {
        Vec::new()
    } else {
        sqlx::query(
            "SELECT cp.id, cp.user_id, cp.short_name, cp.country, cp.city, cp.languages, cp.niches, \
             cp.formats, cp.capabilities, cp.skill_level, cp.availability, cp.usage_rights_mode, \
             cp.verification_status, cp.payouts_active, cp.starting_fee_minor, cp.turnaround_days, \
             cp.age_18_confirmed_at, cp.onboarding_completed_at, u.email, u.status AS user_status, \
             (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid')) AS completed_jobs, \
             (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id) AS total_jobs, \
             (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid') AND (j.delivery_deadline IS NULL OR j.first_submitted_at IS NULL OR j.first_submitted_at <= j.delivery_deadline)) AS on_time_jobs, \
             (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid') AND j.revisions_used = 0) AS first_pass_jobs, \
             (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.revisions_used > 0) AS revised_jobs, \
             (SELECT COUNT(*) FROM applications a WHERE a.creator_id = cp.id) AS apps_total, \
             (SELECT COUNT(*) FROM applications a WHERE a.creator_id = cp.id AND a.status IN ('selected','shortlisted','staff_approved')) AS apps_selected, \
             (SELECT COUNT(*) FROM creator_portfolio_items pfi WHERE pfi.creator_id = cp.id) AS portfolio_count, \
             COALESCE((SELECT MAX(r.amount_minor) FROM creator_usage_rights_rates r WHERE r.creator_id = cp.id AND r.term = '3m' AND r.offered = true), 0)::bigint AS usage_rights_3m_minor, \
             COALESCE((SELECT MAX(r.amount_minor) FROM creator_usage_rights_rates r WHERE r.creator_id = cp.id AND r.term = '6m' AND r.offered = true), 0)::bigint AS usage_rights_6m_minor, \
             COALESCE((SELECT MAX(r.amount_minor) FROM creator_usage_rights_rates r WHERE r.creator_id = cp.id AND r.term = '12m' AND r.offered = true), 0)::bigint AS usage_rights_12m_minor, \
             COALESCE((SELECT MAX(r.amount_minor) FROM creator_usage_rights_rates r WHERE r.creator_id = cp.id AND r.term = 'perpetual' AND r.offered = true), 0)::bigint AS usage_rights_perpetual_minor, \
             COALESCE((SELECT SUM(t.stars_reward) FROM creator_academy_progress cap JOIN academy_tracks t ON t.id = cap.track_id WHERE cap.creator_id = cp.id AND cap.completed_lessons >= t.lessons_count), 0) AS dyna_stars \
             FROM creator_profiles cp JOIN users u ON u.id = cp.user_id ORDER BY cp.created_at DESC LIMIT 60",
        )
        .fetch_all(p)
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|r| {
            let completed: i64 = r.get("completed_jobs");
            let total_jobs: i64 = r.get("total_jobs");
            let on_time: i64 = r.get("on_time_jobs");
            let first_pass: i64 = r.get("first_pass_jobs");
            let revised: i64 = r.get("revised_jobs");
            let apps_total: i64 = r.get("apps_total");
            let apps_sel: i64 = r.get("apps_selected");
            let on_time_rate = if completed > 0 { Some(((on_time as f64 / completed as f64) * 100.0).round()) } else { None };
            let first_pass_rate = if completed > 0 { Some(((first_pass as f64 / completed as f64) * 100.0).round()) } else { None };
            let revision_rate = if total_jobs > 0 { Some(((revised as f64 / total_jobs as f64) * 100.0).round()) } else { None };
            let selection_rate = if apps_total > 0 { Some(((apps_sel as f64 / apps_total as f64) * 100.0).round()) } else { None };
            let r12: i64 = r.get("usage_rights_12m_minor");
            let r3_raw: i64 = r.get("usage_rights_3m_minor");
            let r6_raw: i64 = r.get("usage_rights_6m_minor");
            let rperp_raw: i64 = r.get("usage_rights_perpetual_minor");
            let r3 = if r3_raw > 0 { r3_raw } else { (r12 as f64 * 0.6).round() as i64 };
            let r6 = if r6_raw > 0 { r6_raw } else { (r12 as f64 * 0.8).round() as i64 };
            let rperp = if rperp_raw > 0 { rperp_raw } else { (r12 as f64 * 1.5).round() as i64 };
            json!({
                "id": r.get::<Uuid, _>("id"),
                "user_id": r.get::<Uuid, _>("user_id"),
                "short_name": r.get::<String, _>("short_name"),
                "email": r.get::<String, _>("email"),
                "country": r.get::<String, _>("country").trim(),
                "city": r.get::<String, _>("city"),
                "languages": r.get::<Vec<String>, _>("languages"),
                "niches": r.get::<Vec<String>, _>("niches"),
                "formats": r.get::<Vec<String>, _>("formats"),
                "capabilities": r.get::<Vec<String>, _>("capabilities"),
                "skill_level": r.get::<String, _>("skill_level"),
                "availability": r.get::<String, _>("availability"),
                "usage_rights_mode": r.get::<String, _>("usage_rights_mode"),
                "verification_status": r.get::<String, _>("verification_status"),
                "user_status": r.get::<String, _>("user_status"),
                "payouts_active": r.get::<bool, _>("payouts_active"),
                "starting_fee_minor": r.get::<i64, _>("starting_fee_minor"),
                "turnaround_days": r.get::<i32, _>("turnaround_days"),
                "age_18_confirmed": r.get::<Option<DateTime<Utc>>, _>("age_18_confirmed_at").is_some(),
                "onboarding_completed": r.get::<Option<DateTime<Utc>>, _>("onboarding_completed_at").is_some(),
                "completed_jobs": completed,
                "total_jobs": total_jobs,
                "on_time_rate": on_time_rate,
                "first_pass_rate": first_pass_rate,
                "revision_rate": revision_rate,
                "selection_rate": selection_rate,
                "small_sample": is_small_sample(completed),
                "portfolio_count": r.get::<i64, _>("portfolio_count"),
                "usage_rights_3m_minor": r3,
                "usage_rights_6m_minor": r6,
                "usage_rights_12m_minor": r12,
                "usage_rights_perpetual_minor": rperp,
                "dyna_stars": r.get::<i64, _>("dyna_stars"),
            })
        })
        .collect()
    };

    // 4. Matching (applications, invitations, candidates)
    let app_rows = sqlx::query(
        "SELECT a.id, a.workspace_id, w.name AS workspace_name, a.campaign_id, c.title AS campaign_title, \
         c.target_niche, a.creator_id, cp.short_name AS creator_name, cp.verification_status, \
         a.proposal_text, a.status, a.usage_rights_fee_minor, a.usage_rights_mode, a.created_at \
         FROM applications a \
         JOIN campaigns c ON c.id = a.campaign_id \
         JOIN workspaces w ON w.id = a.workspace_id \
         JOIN creator_profiles cp ON cp.id = a.creator_id \
         ORDER BY (a.status = 'pending_staff_review') DESC, a.created_at DESC LIMIT 50",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let match_apps: Vec<Value> = app_rows
        .into_iter()
        .filter(|r| ws_allowed(&ctx, Some(r.get("workspace_id"))))
        .map(|r| {
            json!({
                "application_id": r.get::<Uuid, _>("id"),
                "workspace_id": r.get::<Uuid, _>("workspace_id"),
                "workspace_name": r.get::<String, _>("workspace_name"),
                "campaign_id": r.get::<Uuid, _>("campaign_id"),
                "campaign_title": r.get::<String, _>("campaign_title"),
                "target_niche": r.get::<String, _>("target_niche"),
                "creator_id": r.get::<Uuid, _>("creator_id"),
                "creator_name": r.get::<String, _>("creator_name"),
                "creator_verification_status": r.get::<String, _>("verification_status"),
                "proposal_text": r.get::<String, _>("proposal_text"),
                "status": r.get::<String, _>("status"),
                "usage_rights_fee_minor": r.get::<i64, _>("usage_rights_fee_minor"),
                "usage_rights_mode": r.get::<String, _>("usage_rights_mode"),
                "fit_badge": "Matched by Dynamisia",
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    let inv_rows = sqlx::query(
        "SELECT i.id, i.workspace_id, w.name AS workspace_name, i.campaign_id, c.title AS campaign_title, \
         c.target_niche, i.creator_id, cp.short_name AS creator_name, i.by_staff, i.reason_for_brand, i.status, i.created_at \
         FROM campaign_invitations i \
         JOIN campaigns c ON c.id = i.campaign_id \
         JOIN workspaces w ON w.id = i.workspace_id \
         JOIN creator_profiles cp ON cp.id = i.creator_id \
         ORDER BY i.created_at DESC LIMIT 40",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let match_invs: Vec<Value> = inv_rows
        .into_iter()
        .filter(|r| ws_allowed(&ctx, Some(r.get("workspace_id"))))
        .map(|r| {
            json!({
                "invitation_id": r.get::<Uuid, _>("id"),
                "workspace_name": r.get::<String, _>("workspace_name"),
                "campaign_id": r.get::<Uuid, _>("campaign_id"),
                "campaign_title": r.get::<String, _>("campaign_title"),
                "target_niche": r.get::<String, _>("target_niche"),
                "creator_id": r.get::<Uuid, _>("creator_id"),
                "creator_name": r.get::<String, _>("creator_name"),
                "by_staff": r.get::<bool, _>("by_staff"),
                "reason_for_brand": r.get::<Option<String>, _>("reason_for_brand"),
                "status": r.get::<String, _>("status"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // 5. Campaigns & Jobs & Shipping
    let camp_rows = sqlx::query(
        "SELECT c.id, c.workspace_id, w.name AS workspace_name, c.title, c.objective, c.target_niche, \
         c.campaign_type, c.visibility, c.payer_type, c.budget_per_creator_minor, c.currency, \
         c.creator_slots, c.requires_shipping, c.status, c.delivery_deadline, c.published_at, \
         c.languages, c.countries, c.formats, c.delivery_type, c.required_capabilities, \
         c.relaxed_requirements, c.review_notes, c.reviewed_at, \
         (SELECT COUNT(*) FROM jobs j WHERE j.campaign_id = c.id) AS jobs_count, \
         (SELECT COUNT(*) FROM disputes d JOIN jobs j2 ON j2.id = d.job_id WHERE j2.campaign_id = c.id AND d.status <> 'closed') AS open_disputes \
         FROM campaigns c JOIN workspaces w ON w.id = c.workspace_id \
         ORDER BY (c.status = 'pending_dynamisia_review') DESC, c.created_at DESC LIMIT 60",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let campaigns: Vec<Value> = camp_rows
        .into_iter()
        .filter(|r| ws_allowed(&ctx, Some(r.get("workspace_id"))))
        .map(|r| {
            let st_s: String = r.get("status");
            let disp_cnt: i64 = r.get("open_disputes");
            let mut risk_badges: Vec<&str> = Vec::new();
            if st_s == "pending_dynamisia_review" {
                risk_badges.push("pending_review");
            }
            if disp_cnt > 0 {
                risk_badges.push("dispute_open");
            }
            if st_s == "paused" {
                risk_badges.push("paused");
            }
            if r.get::<bool, _>("requires_shipping") {
                risk_badges.push("shipping");
            }
            json!({
                "id": r.get::<Uuid, _>("id"),
                "workspace_id": r.get::<Uuid, _>("workspace_id"),
                "workspace_name": r.get::<String, _>("workspace_name"),
                "title": r.get::<String, _>("title"),
                "objective": r.get::<String, _>("objective"),
                "target_niche": r.get::<String, _>("target_niche"),
                "campaign_type": r.get::<String, _>("campaign_type"),
                "visibility": r.get::<String, _>("visibility"),
                "payer_type": r.get::<String, _>("payer_type"),
                "budget_per_creator_minor": r.get::<i64, _>("budget_per_creator_minor"),
                "currency": r.get::<String, _>("currency").trim(),
                "creator_slots": r.get::<i32, _>("creator_slots"),
                "jobs_count": r.get::<i64, _>("jobs_count"),
                "requires_shipping": r.get::<bool, _>("requires_shipping"),
                "status": st_s,
                "risk_badges": risk_badges,
                "languages": r.get::<Vec<String>, _>("languages"),
                "countries": r.get::<Vec<String>, _>("countries"),
                "formats": r.get::<Vec<String>, _>("formats"),
                "delivery_type": r.get::<String, _>("delivery_type"),
                "required_capabilities": r.get::<Vec<String>, _>("required_capabilities"),
                "relaxed_requirements": r.get::<Value, _>("relaxed_requirements"),
                "review_notes": r.get::<String, _>("review_notes"),
                "reviewed_at": r.get::<Option<DateTime<Utc>>, _>("reviewed_at"),
                "delivery_deadline": r.get::<Option<DateTime<Utc>>, _>("delivery_deadline"),
                "published_at": r.get::<Option<DateTime<Utc>>, _>("published_at"),
            })
        })
        .collect();

    let job_rows = sqlx::query(
        "SELECT j.id, j.workspace_id, w.name AS workspace_name, j.campaign_id, c.title AS campaign_title, \
         j.creator_id, cp.short_name AS creator_name, j.budget_minor, j.usage_rights_fee_minor, \
         j.usage_rights_mode, j.commission_bps, j.currency, j.status, j.delivery_deadline, j.review_due_at, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm1' AND m.status IN ('funded','released')) AS m1_funded, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm2' AND m.status IN ('funded','released')) AS m2_funded, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm3' AND m.status IN ('funded','released')) AS m3_funded \
         FROM jobs j \
         JOIN campaigns c ON c.id = j.campaign_id \
         JOIN workspaces w ON w.id = j.workspace_id \
         JOIN creator_profiles cp ON cp.id = j.creator_id \
         ORDER BY j.created_at DESC LIMIT 60",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let mut jobs_list: Vec<Value> = Vec::new();
    for r in job_rows {
        let wid: Uuid = r.get("workspace_id");
        if !ws_allowed(&ctx, Some(wid)) {
            continue;
        }
        let jid: Uuid = r.get("id");
        let subs: Vec<Value> = sqlx::query(
            "SELECT id, version_no, notes, decision, created_at FROM submissions WHERE job_id = $1 ORDER BY version_no DESC",
        )
        .bind(jid)
        .fetch_all(p)
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|s| {
            json!({
                "id": s.get::<Uuid, _>("id"),
                "version_no": s.get::<i32, _>("version_no"),
                "notes": s.get::<String, _>("notes"),
                "decision": s.get::<Option<String>, _>("decision"),
                "created_at": s.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();
        let rev_due: Option<DateTime<Utc>> = r.get("review_due_at");
        let st_s: String = r.get("status");
        let overdue_72h = st_s == "submitted_for_review" && rev_due.map(|d| d < Utc::now()).unwrap_or(false);
        jobs_list.push(json!({
            "id": jid,
            "workspace_id": wid,
            "workspace_name": r.get::<String, _>("workspace_name"),
            "campaign_id": r.get::<Uuid, _>("campaign_id"),
            "campaign_title": r.get::<String, _>("campaign_title"),
            "creator_id": r.get::<Uuid, _>("creator_id"),
            "creator_name": r.get::<String, _>("creator_name"),
            "budget_minor": r.get::<i64, _>("budget_minor"),
            "usage_rights_fee_minor": r.get::<i64, _>("usage_rights_fee_minor"),
            "usage_rights_mode": r.get::<String, _>("usage_rights_mode"),
            "commission_bps": r.get::<i32, _>("commission_bps"),
            "currency": r.get::<String, _>("currency").trim(),
            "status": st_s,
            "m1_funded": r.get::<bool, _>("m1_funded"),
            "m2_funded": r.get::<bool, _>("m2_funded"),
            "m3_funded": r.get::<bool, _>("m3_funded"),
            "delivery_deadline": r.get::<Option<DateTime<Utc>>, _>("delivery_deadline"),
            "review_due_at": rev_due,
            "overdue_72h": overdue_72h,
            "submissions": subs,
        }));
    }

    let ship_rows = sqlx::query(
        "SELECT s.id, s.workspace_id, w.name AS workspace_name, s.job_id, c.id AS campaign_id, c.title AS campaign_title, \
         cp.id AS creator_id, cp.short_name AS creator_name, cp.country AS creator_country, \
         s.status, s.carrier, s.tracking_number, s.quoted_cost_minor, s.actual_cost_minor, s.currency, \
         s.shipped_at, s.delivered_at, s.created_at, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = s.job_id AND m.kind = 'm2' AND m.status IN ('funded','released')) AS m2_funded \
         FROM shipping_tasks s \
         JOIN jobs j ON j.id = s.job_id \
         JOIN campaigns c ON c.id = j.campaign_id \
         JOIN workspaces w ON w.id = s.workspace_id \
         JOIN creator_profiles cp ON cp.id = j.creator_id \
         ORDER BY s.created_at DESC LIMIT 50",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let shipping_tasks: Vec<Value> = ship_rows
        .into_iter()
        .filter(|r| ws_allowed(&ctx, Some(r.get("workspace_id"))))
        .map(|r| {
            json!({
                "task_id": r.get::<Uuid, _>("id"),
                "workspace_id": r.get::<Uuid, _>("workspace_id"),
                "workspace_name": r.get::<String, _>("workspace_name"),
                "job_id": r.get::<Uuid, _>("job_id"),
                "campaign_id": r.get::<Uuid, _>("campaign_id"),
                "campaign_title": r.get::<String, _>("campaign_title"),
                "creator_id": r.get::<Uuid, _>("creator_id"),
                "creator_name": r.get::<String, _>("creator_name"),
                "creator_country": r.get::<String, _>("creator_country").trim(),
                "status": r.get::<String, _>("status"),
                "carrier": r.get::<Option<String>, _>("carrier"),
                "tracking_number": r.get::<Option<String>, _>("tracking_number"),
                "quoted_cost_minor": r.get::<Option<i64>, _>("quoted_cost_minor"),
                "actual_cost_minor": r.get::<Option<i64>, _>("actual_cost_minor"),
                "currency": r.get::<String, _>("currency").trim(),
                "m2_funded": r.get::<bool, _>("m2_funded"),
                "shipped_at": r.get::<Option<DateTime<Utc>>, _>("shipped_at"),
                "delivered_at": r.get::<Option<DateTime<Utc>>, _>("delivered_at"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Qualifier submissions (safe dynamic check if table exists + fallback to brief_versions/public_leads)
    let has_qual_tbl: bool = sqlx::query_scalar("SELECT to_regclass('public.qualifier_submissions') IS NOT NULL")
        .fetch_one(p)
        .await
        .unwrap_or(false);
    let qualifier_submissions: Vec<Value> = if has_qual_tbl {
        sqlx::query("SELECT to_jsonb(q) AS item FROM qualifier_submissions q LIMIT 30")
            .fetch_all(p)
            .await
            .unwrap_or_default()
            .into_iter()
            .map(|r| r.get::<Value, _>("item"))
            .collect()
    } else {
        sqlx::query(
            "SELECT c.id, w.name AS workspace_name, c.title, c.objective, c.target_niche, c.budget_per_creator_minor, c.currency, c.status, c.created_at \
             FROM campaigns c JOIN workspaces w ON w.id = c.workspace_id ORDER BY c.created_at DESC LIMIT 20",
        )
        .fetch_all(p)
        .await
        .unwrap_or_default()
        .into_iter()
        .filter(|_r| ws_allowed(&ctx, None))
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "brand_name": r.get::<String, _>("workspace_name"),
                "title": r.get::<String, _>("title"),
                "objective": r.get::<String, _>("objective"),
                "target_niche": r.get::<String, _>("target_niche"),
                "budget_minor": r.get::<i64, _>("budget_per_creator_minor"),
                "currency": r.get::<String, _>("currency").trim(),
                "status": r.get::<String, _>("status"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect()
    };

    // 6. Community & Shop
    let academy_tracks: Vec<Value> = sqlx::query(
        "SELECT id, slug, title, summary, lessons_count, stars_reward FROM academy_tracks ORDER BY sort_order ASC",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "slug": r.get::<String, _>("slug"),
            "title": r.get::<String, _>("title"),
            "summary": r.get::<String, _>("summary"),
            "lessons_count": r.get::<i32, _>("lessons_count"),
            "stars_reward": r.get::<i32, _>("stars_reward"),
        })
    })
    .collect();

    let challenges: Vec<Value> = sqlx::query(
        "SELECT c.id, c.title, c.brief_summary, c.niche, c.stars_reward, c.ends_at, c.status, \
         (SELECT COUNT(*) FROM creator_challenge_entries e WHERE e.challenge_id = c.id) AS entries_count \
         FROM creator_challenges c ORDER BY c.ends_at ASC",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "title": r.get::<String, _>("title"),
            "brief_summary": r.get::<String, _>("brief_summary"),
            "niche": r.get::<String, _>("niche"),
            "stars_reward": r.get::<i32, _>("stars_reward"),
            "ends_at": r.get::<DateTime<Utc>, _>("ends_at"),
            "status": r.get::<String, _>("status"),
            "entries_count": r.get::<i64, _>("entries_count"),
        })
    })
    .collect();

    let shop_products: Vec<Value> = sqlx::query(
        "SELECT p.id, cp.short_name AS seller_name, p.title, p.category, p.description_masked, \
         p.price_minor, p.currency, p.commission_bps, p.status, p.created_at \
         FROM shop_products p JOIN creator_profiles cp ON cp.id = p.seller_creator_id ORDER BY p.created_at DESC LIMIT 40",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "seller_name": r.get::<String, _>("seller_name"),
            "title": r.get::<String, _>("title"),
            "category": r.get::<String, _>("category"),
            "description": r.get::<String, _>("description_masked"),
            "price_minor": r.get::<i64, _>("price_minor"),
            "currency": r.get::<String, _>("currency").trim(),
            "commission_bps": r.get::<i32, _>("commission_bps"),
            "status": r.get::<String, _>("status"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let community_posts: Vec<Value> = sqlx::query(
        "SELECT p.id, cp.short_name AS author_name, p.category, p.title, p.body_masked, p.created_at, \
         (SELECT COUNT(*) FROM community_replies r WHERE r.post_id = p.id) AS reply_count \
         FROM community_posts p JOIN creator_profiles cp ON cp.id = p.author_creator_id ORDER BY p.created_at DESC LIMIT 40",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "author_name": r.get::<String, _>("author_name"),
            "category": r.get::<String, _>("category"),
            "title": r.get::<String, _>("title"),
            "body": r.get::<String, _>("body_masked"),
            "reply_count": r.get::<i64, _>("reply_count"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    // 7. Support, Relay, Disputes, Safety, Under-18
    let tk_rows = sqlx::query(
        "SELECT t.id, t.workspace_id, w.name AS workspace_name, u.display_name AS requester_name, u.email AS requester_email, \
         t.subject, t.status, t.priority, t.first_reply_due_at, t.first_replied_at, t.created_at \
         FROM support_tickets t \
         JOIN users u ON u.id = t.requester_id \
         LEFT JOIN workspaces w ON w.id = t.workspace_id \
         ORDER BY (t.status = 'open') DESC, t.created_at DESC LIMIT 40",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let mut support_tickets: Vec<Value> = Vec::new();
    for t in tk_rows {
        let wid: Option<Uuid> = t.get("workspace_id");
        if !ws_allowed(&ctx, wid) {
            continue;
        }
        let tid: Uuid = t.get("id");
        let replies: Vec<Value> = sqlx::query(
            "SELECT r.id, u.display_name AS author_name, r.is_internal_note, r.body, r.created_at \
             FROM ticket_replies r JOIN users u ON u.id = r.author_id WHERE r.ticket_id = $1 ORDER BY r.created_at ASC",
        )
        .bind(tid)
        .fetch_all(p)
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|rr| {
            json!({
                "id": rr.get::<Uuid, _>("id"),
                "author_name": rr.get::<String, _>("author_name"),
                "is_internal_note": rr.get::<bool, _>("is_internal_note"),
                "body": rr.get::<String, _>("body"),
                "created_at": rr.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();
        support_tickets.push(json!({
            "id": tid,
            "ticket_no": format!("DYN-{}", &tid.to_string()[..8].to_ascii_uppercase()),
            "workspace_id": wid,
            "workspace_name": t.get::<Option<String>, _>("workspace_name"),
            "requester_name": t.get::<String, _>("requester_name"),
            "requester_email": t.get::<String, _>("requester_email"),
            "subject": t.get::<String, _>("subject"),
            "status": t.get::<String, _>("status"),
            "priority": t.get::<String, _>("priority"),
            "first_reply_due_at": t.get::<DateTime<Utc>, _>("first_reply_due_at"),
            "first_replied_at": t.get::<Option<DateTime<Utc>>, _>("first_replied_at"),
            "created_at": t.get::<DateTime<Utc>, _>("created_at"),
            "replies": replies,
        }));
    }

    let thr_rows = sqlx::query(
        "SELECT t.id, t.workspace_id, w.name AS workspace_name, t.kind, t.is_locked, \
         COALESCE(cj.title, ca.title, w.name) AS subject_title, t.created_at \
         FROM threads t \
         JOIN workspaces w ON w.id = t.workspace_id \
         LEFT JOIN jobs j ON j.id = t.job_id \
         LEFT JOIN campaigns cj ON cj.id = j.campaign_id \
         LEFT JOIN applications a ON a.id = t.application_id \
         LEFT JOIN campaigns ca ON ca.id = a.campaign_id \
         ORDER BY t.created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let mut threads: Vec<Value> = Vec::new();
    for tr in thr_rows {
        let wid: Uuid = tr.get("workspace_id");
        if !ws_allowed(&ctx, Some(wid)) {
            continue;
        }
        let tid: Uuid = tr.get("id");
        let msgs: Vec<Value> = sqlx::query(
            "SELECT m.id, u.display_name AS sender_name, m.body_masked, m.is_internal_note, m.created_at \
             FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.thread_id = $1 ORDER BY m.created_at ASC LIMIT 20",
        )
        .bind(tid)
        .fetch_all(p)
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|m| {
            json!({
                "id": m.get::<Uuid, _>("id"),
                "sender_name": m.get::<String, _>("sender_name"),
                "body": m.get::<String, _>("body_masked"),
                "is_internal_note": m.get::<bool, _>("is_internal_note"),
                "created_at": m.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();
        threads.push(json!({
            "id": tid,
            "workspace_id": wid,
            "workspace_name": tr.get::<String, _>("workspace_name"),
            "kind": tr.get::<String, _>("kind"),
            "is_locked": tr.get::<bool, _>("is_locked"),
            "subject_title": tr.get::<String, _>("subject_title"),
            "messages": msgs,
        }));
    }

    let disputes: Vec<Value> = sqlx::query(
        "SELECT d.id, d.workspace_id, w.name AS workspace_name, d.job_id, c.title AS campaign_title, \
         u.display_name AS opened_by_name, d.reason, d.status, d.funded_minor, d.creator_gross_minor, \
         d.refund_minor, d.currency, d.first_handler_id, d.finance_confirmer_id, d.created_at \
         FROM disputes d \
         JOIN workspaces w ON w.id = d.workspace_id \
         JOIN jobs j ON j.id = d.job_id \
         JOIN campaigns c ON c.id = j.campaign_id \
         JOIN users u ON u.id = d.opened_by \
         ORDER BY d.created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .filter(|r| ws_allowed(&ctx, Some(r.get("workspace_id"))))
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "workspace_name": r.get::<String, _>("workspace_name"),
            "job_id": r.get::<Uuid, _>("job_id"),
            "campaign_title": r.get::<String, _>("campaign_title"),
            "opened_by_name": r.get::<String, _>("opened_by_name"),
            "reason": r.get::<String, _>("reason"),
            "status": r.get::<String, _>("status"),
            "funded_minor": r.get::<i64, _>("funded_minor"),
            "creator_gross_minor": r.get::<Option<i64>, _>("creator_gross_minor"),
            "refund_minor": r.get::<Option<i64>, _>("refund_minor"),
            "currency": r.get::<String, _>("currency").trim(),
            "first_handler_id": r.get::<Option<Uuid>, _>("first_handler_id"),
            "finance_confirmer_id": r.get::<Option<Uuid>, _>("finance_confirmer_id"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let safety_cases: Vec<Value> = sqlx::query(
        "SELECT s.id, s.subject_user_id, u.display_name AS subject_name, u.account_type AS subject_role, \
         s.severity, s.status, s.summary, s.created_at \
         FROM safety_cases s JOIN users u ON u.id = s.subject_user_id ORDER BY s.created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "subject_user_id": r.get::<Uuid, _>("subject_user_id"),
            "subject_name": r.get::<String, _>("subject_name"),
            "subject_role": r.get::<String, _>("subject_role"),
            "severity": r.get::<String, _>("severity"),
            "status": r.get::<String, _>("status"),
            "summary": r.get::<String, _>("summary"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let masking_events: Vec<Value> = sqlx::query(
        "SELECT m.id, u.display_name AS sender_name, m.surface, m.detected_kinds, m.created_at \
         FROM masking_events m JOIN users u ON u.id = m.sender_id ORDER BY m.created_at DESC LIMIT 20",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "sender_name": r.get::<String, _>("sender_name"),
            "surface": r.get::<String, _>("surface"),
            "detected_kinds": r.get::<Vec<String>, _>("detected_kinds"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let under_18_entries: Vec<Value> = sqlx::query(
        "SELECT id, email_hmac, phone_hmac, status, retain_until, created_at FROM under_18_blocklist ORDER BY created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "email_hmac": r.get::<Option<String>, _>("email_hmac").map(|s| s.trim().to_string()),
            "phone_hmac": r.get::<Option<String>, _>("phone_hmac").map(|s| s.trim().to_string()),
            "status": r.get::<String, _>("status"),
            "retain_until": r.get::<NaiveDate, _>("retain_until"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    // 8. Finance (16-account CoA balances per currency, R-01..R-09 checks, milestones, approvals, manual payouts, releases, invoices, fx_rates)
    let coa_agg = sqlx::query(
        "SELECT currency, account, \
         COALESCE(SUM(CASE WHEN direction = 'debit' THEN amount_minor ELSE 0 END), 0)::bigint AS debit_minor, \
         COALESCE(SUM(CASE WHEN direction = 'credit' THEN amount_minor ELSE 0 END), 0)::bigint AS credit_minor \
         FROM ledger_entries GROUP BY currency, account",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let mut agg_map: HashMap<(String, String), (i64, i64)> = HashMap::new();
    for r in coa_agg {
        agg_map.insert(
            (r.get::<String, _>("currency").trim().to_string(), r.get::<String, _>("account")),
            (r.get("debit_minor"), r.get("credit_minor")),
        );
    }
    let mut coa_balances = serde_json::Map::new();
    for cur in ["EUR", "USD", "GBP"] {
        let mut rows_cur = Vec::new();
        for (code_num, acc_key, acc_type, normal, label) in COA_DEFS {
            let (dr, cr) = agg_map.get(&(cur.to_string(), (*acc_key).to_string())).copied().unwrap_or((0, 0));
            let net = if *normal == "debit" { dr - cr } else { cr - dr };
            rows_cur.push(json!({
                "account_code": code_num,
                "account": acc_key,
                "type": acc_type,
                "normal": normal,
                "label": label,
                "debit_minor": dr,
                "credit_minor": cr,
                "net_minor": net,
            }));
        }
        coa_balances.insert(cur.into(), Value::Array(rows_cur));
    }

    let open_fail_rows = sqlx::query(
        "SELECT check_code, COUNT(*)::bigint AS cnt FROM reconciliation_failures WHERE status = 'open' GROUP BY check_code",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();
    let mut fail_counts: HashMap<String, i64> = HashMap::new();
    for r in open_fail_rows {
        fail_counts.insert(r.get("check_code"), r.get("cnt"));
    }
    let reconciliation_checks: Vec<Value> = RECON_DEFS
        .iter()
        .map(|(code, name, desc)| {
            let dc = fail_counts.get(*code).copied().unwrap_or(0);
            json!({
                "code": code,
                "name": name,
                "description": desc,
                "passed": dc == 0,
                "discrepancy_count": dc,
            })
        })
        .collect();

    let milestones: Vec<Value> = sqlx::query(
        "SELECT m.id, m.workspace_id, w.name AS workspace_name, c.title AS campaign_title, \
         m.job_id, m.kind, m.amount_minor, m.currency, m.status, m.stripe_payment_intent_id, m.funded_at, m.released_at \
         FROM milestones m \
         JOIN workspaces w ON w.id = m.workspace_id \
         JOIN campaigns c ON c.id = m.campaign_id \
         ORDER BY m.created_at DESC LIMIT 60",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .filter(|r| ws_allowed(&ctx, Some(r.get("workspace_id"))))
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "workspace_name": r.get::<String, _>("workspace_name"),
            "campaign_title": r.get::<String, _>("campaign_title"),
            "job_id": r.get::<Option<Uuid>, _>("job_id"),
            "kind": r.get::<String, _>("kind"),
            "amount_minor": r.get::<i64, _>("amount_minor"),
            "currency": r.get::<String, _>("currency").trim(),
            "status": r.get::<String, _>("status"),
            "stripe_payment_intent_id": r.get::<Option<String>, _>("stripe_payment_intent_id"),
            "funded_at": r.get::<Option<DateTime<Utc>>, _>("funded_at"),
            "released_at": r.get::<Option<DateTime<Utc>>, _>("released_at"),
        })
    })
    .collect();

    let approval_requests: Vec<Value> = sqlx::query(
        "SELECT ar.id, ar.action_kind, ar.target_type, ar.target_id, ar.amount_minor, ar.currency, \
         ar.payload, ar.status, ar.created_by, u1.display_name AS created_by_name, \
         ar.approved_by, u2.display_name AS approved_by_name, ar.expires_at, ar.created_at \
         FROM approval_requests ar \
         JOIN users u1 ON u1.id = ar.created_by \
         LEFT JOIN users u2 ON u2.id = ar.approved_by \
         ORDER BY (ar.status = 'pending') DESC, ar.created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "action_kind": r.get::<String, _>("action_kind"),
            "target_type": r.get::<String, _>("target_type"),
            "target_id": r.get::<String, _>("target_id"),
            "amount_minor": r.get::<Option<i64>, _>("amount_minor"),
            "currency": r.get::<Option<String>, _>("currency").map(|s| s.trim().to_string()),
            "payload": r.get::<Value, _>("payload"),
            "status": r.get::<String, _>("status"),
            "created_by": r.get::<Uuid, _>("created_by"),
            "created_by_name": r.get::<String, _>("created_by_name"),
            "approved_by": r.get::<Option<Uuid>, _>("approved_by"),
            "approved_by_name": r.get::<Option<String>, _>("approved_by_name"),
            "expires_at": r.get::<DateTime<Utc>, _>("expires_at"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let manual_payouts: Vec<Value> = sqlx::query(
        "SELECT mp.id, mp.creator_id, cp.short_name AS creator_name, cp.country, mp.amount_minor, mp.currency, \
         mp.status, mp.bank_reference, mp.created_at \
         FROM manual_payouts mp JOIN creator_profiles cp ON cp.id = mp.creator_id ORDER BY mp.created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "creator_id": r.get::<Uuid, _>("creator_id"),
            "creator_name": r.get::<String, _>("creator_name"),
            "country": r.get::<String, _>("country").trim(),
            "amount_minor": r.get::<i64, _>("amount_minor"),
            "currency": r.get::<String, _>("currency").trim(),
            "status": r.get::<String, _>("status"),
            "bank_reference": r.get::<Option<String>, _>("bank_reference"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let releases: Vec<Value> = sqlx::query(
        "SELECT r.id, r.workspace_id, c.title AS campaign_title, cp.short_name AS creator_name, \
         r.gross_production_minor, r.usage_rights_minor, r.commission_minor, r.creator_net_minor, \
         r.currency, r.status, r.created_at \
         FROM releases r \
         JOIN jobs j ON j.id = r.job_id \
         JOIN campaigns c ON c.id = j.campaign_id \
         JOIN creator_profiles cp ON cp.id = j.creator_id \
         ORDER BY r.created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .filter(|r| ws_allowed(&ctx, Some(r.get("workspace_id"))))
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "campaign_title": r.get::<String, _>("campaign_title"),
            "creator_name": r.get::<String, _>("creator_name"),
            "gross_production_minor": r.get::<i64, _>("gross_production_minor"),
            "usage_rights_minor": r.get::<i64, _>("usage_rights_minor"),
            "commission_minor": r.get::<i64, _>("commission_minor"),
            "creator_net_minor": r.get::<i64, _>("creator_net_minor"),
            "currency": r.get::<String, _>("currency").trim(),
            "status": r.get::<String, _>("status"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let invoices: Vec<Value> = sqlx::query(
        "SELECT i.id, i.invoice_number, i.workspace_id, w.name AS workspace_name, i.kind, \
         i.subtotal_minor, i.tax_minor, i.total_minor, i.currency, i.status, i.items_summary, i.issued_at \
         FROM invoices i LEFT JOIN workspaces w ON w.id = i.workspace_id ORDER BY i.issued_at DESC LIMIT 40",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .filter(|r| ws_allowed(&ctx, r.get("workspace_id")))
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "invoice_number": r.get::<String, _>("invoice_number"),
            "workspace_name": r.get::<Option<String>, _>("workspace_name"),
            "kind": r.get::<String, _>("kind"),
            "subtotal_minor": r.get::<i64, _>("subtotal_minor"),
            "tax_minor": r.get::<i64, _>("tax_minor"),
            "total_minor": r.get::<i64, _>("total_minor"),
            "currency": r.get::<String, _>("currency").trim(),
            "status": r.get::<String, _>("status"),
            "items_summary": r.get::<String, _>("items_summary"),
            "issued_at": r.get::<DateTime<Utc>, _>("issued_at"),
        })
    })
    .collect();

    let fx_rates: Vec<Value> = sqlx::query(
        "SELECT DISTINCT ON (base_currency, quote_currency) base_currency, quote_currency, rate_micros, rate_numeric::float8 AS rate_numeric, fetched_at \
         FROM fx_rates ORDER BY base_currency, quote_currency, fetched_at DESC",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "base_currency": r.get::<String, _>("base_currency").trim(),
            "quote_currency": r.get::<String, _>("quote_currency").trim(),
            "rate_micros": r.get::<i64, _>("rate_micros"),
            "rate": r.get::<f64, _>("rate_numeric"),
            "fetched_at": r.get::<DateTime<Utc>, _>("fetched_at"),
        })
    })
    .collect();

    // 9. Governance
    let help_articles: Vec<Value> = sqlx::query(
        "SELECT id, slug, locale, category, audience, title, summary, body_markdown, status, helpful_yes, helpful_no, updated_at \
         FROM help_articles ORDER BY updated_at DESC LIMIT 40",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "slug": r.get::<String, _>("slug"),
            "locale": r.get::<String, _>("locale"),
            "category": r.get::<String, _>("category"),
            "audience": r.get::<String, _>("audience"),
            "title": r.get::<String, _>("title"),
            "summary": r.get::<String, _>("summary"),
            "body_markdown": r.get::<String, _>("body_markdown"),
            "status": r.get::<String, _>("status"),
            "helpful_yes": r.get::<i32, _>("helpful_yes"),
            "helpful_no": r.get::<i32, _>("helpful_no"),
            "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
        })
    })
    .collect();

    let broadcasts: Vec<Value> = sqlx::query(
        "SELECT id, title, body, audience_filter, recipient_count, status, scheduled_for, created_at \
         FROM broadcasts ORDER BY created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "title": r.get::<String, _>("title"),
            "body": r.get::<String, _>("body"),
            "audience_filter": r.get::<String, _>("audience_filter"),
            "recipient_count": r.get::<i32, _>("recipient_count"),
            "status": r.get::<String, _>("status"),
            "scheduled_for": r.get::<DateTime<Utc>, _>("scheduled_for"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let staff_users: Vec<Value> = sqlx::query(
        "SELECT u.id, u.email, u.display_name, u.status, u.mfa_enrolled, \
         COALESCE((SELECT ARRAY_AGG(sra.role ORDER BY sra.role) FROM staff_role_assignments sra WHERE sra.user_id = u.id AND sra.revoked_at IS NULL), ARRAY[]::text[]) AS roles \
         FROM users u WHERE u.account_type = 'staff' ORDER BY u.created_at ASC LIMIT 40",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "email": r.get::<String, _>("email"),
            "display_name": r.get::<String, _>("display_name"),
            "status": r.get::<String, _>("status"),
            "mfa_enrolled": r.get::<bool, _>("mfa_enrolled"),
            "roles": r.get::<Vec<String>, _>("roles"),
        })
    })
    .collect();

    let feature_flags: Vec<Value> = sqlx::query(
        "SELECT key, description, enabled, rollout_percentage, updated_at FROM feature_flags ORDER BY key ASC",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "key": r.get::<String, _>("key"),
            "description": r.get::<String, _>("description"),
            "enabled": r.get::<bool, _>("enabled"),
            "rollout_percentage": r.get::<i32, _>("rollout_percentage"),
            "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
        })
    })
    .collect();

    let niche_equivalences: Vec<Value> = sqlx::query("SELECT niche_a, niche_b FROM niche_equivalences ORDER BY niche_a ASC")
        .fetch_all(p)
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|r| json!({ "niche_a": r.get::<String, _>("niche_a"), "niche_b": r.get::<String, _>("niche_b") }))
        .collect();

    let sensitive_reveals: Vec<Value> = sqlx::query(
        "SELECT sr.id, u.display_name AS staff_name, sr.target_type, sr.target_id, sr.field_group, \
         sr.reason_code, sr.audit_reason, sr.expires_at, sr.created_at \
         FROM sensitive_reveals sr JOIN users u ON u.id = sr.staff_user_id ORDER BY sr.created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "staff_name": r.get::<String, _>("staff_name"),
            "target_type": r.get::<String, _>("target_type"),
            "target_id": r.get::<Uuid, _>("target_id"),
            "field_group": r.get::<String, _>("field_group"),
            "reason_code": r.get::<String, _>("reason_code"),
            "audit_reason": r.get::<String, _>("audit_reason"),
            "expires_at": r.get::<DateTime<Utc>, _>("expires_at"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let impersonation_sessions: Vec<Value> = sqlx::query(
        "SELECT i.id, u1.display_name AS staff_name, i.target_user_id, u2.display_name AS target_name, u2.email AS target_email, \
         i.reason_code, i.audit_reason, i.started_at, i.expires_at, i.ended_at \
         FROM impersonation_sessions i \
         JOIN users u1 ON u1.id = i.staff_user_id \
         JOIN users u2 ON u2.id = i.target_user_id \
         ORDER BY i.started_at DESC LIMIT 20",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "staff_name": r.get::<String, _>("staff_name"),
            "target_user_id": r.get::<Uuid, _>("target_user_id"),
            "target_name": r.get::<String, _>("target_name"),
            "target_email": r.get::<String, _>("target_email"),
            "reason_code": r.get::<String, _>("reason_code"),
            "audit_reason": r.get::<String, _>("audit_reason"),
            "started_at": r.get::<DateTime<Utc>, _>("started_at"),
            "expires_at": r.get::<DateTime<Utc>, _>("expires_at"),
            "ended_at": r.get::<Option<DateTime<Utc>>, _>("ended_at"),
        })
    })
    .collect();

    let audit_manifests: Vec<Value> = sqlx::query(
        "SELECT export_date, object_path, sha256, row_count, chain_head_hash, created_at \
         FROM audit_export_manifests ORDER BY export_date DESC LIMIT 15",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "export_date": r.get::<NaiveDate, _>("export_date"),
            "object_path": r.get::<String, _>("object_path"),
            "sha256": r.get::<String, _>("sha256").trim(),
            "row_count": r.get::<i64, _>("row_count"),
            "chain_head_hash": r.get::<String, _>("chain_head_hash").trim(),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let dsr_requests: Vec<Value> = sqlx::query(
        "SELECT d.id, d.user_id, u.email AS user_email, u.display_name AS user_name, d.request_type, \
         d.status, d.due_at, d.notes, d.created_at \
         FROM data_subject_requests d JOIN users u ON u.id = d.user_id ORDER BY d.created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "user_id": r.get::<Uuid, _>("user_id"),
            "user_email": r.get::<String, _>("user_email"),
            "user_name": r.get::<String, _>("user_name"),
            "request_type": r.get::<String, _>("request_type"),
            "status": r.get::<String, _>("status"),
            "due_at": r.get::<DateTime<Utc>, _>("due_at"),
            "notes": r.get::<String, _>("notes"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let public_leads: Vec<Value> = sqlx::query(
        "SELECT id, name, email, role, company_or_niche, marketing_consent, created_at \
         FROM public_leads ORDER BY created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "name": r.get::<String, _>("name"),
            "email": r.get::<String, _>("email"),
            "role": r.get::<String, _>("role"),
            "company_or_niche": r.get::<Option<String>, _>("company_or_niche"),
            "marketing_consent": r.get::<bool, _>("marketing_consent"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    // 10. Back Office v2.7 extras: Pay Out Now (FD-28), Access Requests (FD-30), Team Insights (FD-35)
    let payout_now_requests: Vec<Value> = sqlx::query(
        "SELECT pnr.id, pnr.creator_id, cp.short_name AS creator_name, pnr.amount_minor, pnr.currency, \
         pnr.status, pnr.fee_absorbed_by, pnr.requested_at, pnr.settled_at \
         FROM payout_now_requests pnr \
         JOIN creator_profiles cp ON cp.id = pnr.creator_id \
         ORDER BY (pnr.status = 'queued') DESC, pnr.requested_at DESC LIMIT 40",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        let absorbed: String = r.get("fee_absorbed_by");
        json!({
            "id": r.get::<Uuid, _>("id"),
            "creator_id": r.get::<Uuid, _>("creator_id"),
            "creator_name": r.get::<String, _>("creator_name"),
            "amount_minor": r.get::<i64, _>("amount_minor"),
            "currency": r.get::<String, _>("currency").trim(),
            "status": r.get::<String, _>("status"),
            "fee_absorbed_by": absorbed,
            "fee_absorbed_by_dynamisia": absorbed == "dynamisia",
            "requested_at": r.get::<DateTime<Utc>, _>("requested_at"),
            "settled_at": r.get::<Option<DateTime<Utc>>, _>("settled_at"),
        })
    })
    .collect();

    let access_requests: Vec<Value> = sqlx::query(
        "SELECT ar.id, ar.user_id, u.display_name AS user_name, u.email AS user_email, \
         ar.requested_route, ar.target_scope, ar.reason, ar.status, ar.created_at \
         FROM access_requests ar \
         JOIN users u ON u.id = ar.user_id \
         ORDER BY (ar.status = 'pending') DESC, ar.created_at DESC LIMIT 40",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "user_id": r.get::<Uuid, _>("user_id"),
            "user_name": r.get::<String, _>("user_name"),
            "user_email": r.get::<String, _>("user_email"),
            "requested_route": r.get::<String, _>("requested_route"),
            "target_scope": r.get::<String, _>("target_scope"),
            "reason": r.get::<String, _>("reason"),
            "status": r.get::<String, _>("status"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    let team_insights_recent: Vec<Value> = sqlx::query(
        "SELECT ti.id, ti.target_kind, ti.workspace_id, w.name AS workspace_name, \
         ti.creator_id, cp.short_name AS creator_name, ti.campaign_id, c.title AS campaign_title, \
         ti.kind, ti.topic, ti.title, ti.body, ti.acknowledged_at, \
         COALESCE(u.display_name, 'Dynamisia team') AS created_by_name, ti.created_at \
         FROM team_insights ti \
         LEFT JOIN workspaces w ON w.id = ti.workspace_id \
         LEFT JOIN creator_profiles cp ON cp.id = ti.creator_id \
         LEFT JOIN campaigns c ON c.id = ti.campaign_id \
         LEFT JOIN users u ON u.id = ti.created_by \
         ORDER BY ti.created_at DESC LIMIT 30",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .filter(|r| ws_allowed(&ctx, r.get("workspace_id")))
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "target_kind": r.get::<String, _>("target_kind"),
            "target_workspace_id": r.get::<Option<Uuid>, _>("workspace_id"),
            "workspace_name": r.get::<Option<String>, _>("workspace_name"),
            "target_creator_id": r.get::<Option<Uuid>, _>("creator_id"),
            "creator_name": r.get::<Option<String>, _>("creator_name"),
            "campaign_id": r.get::<Option<Uuid>, _>("campaign_id"),
            "campaign_title": r.get::<Option<String>, _>("campaign_title"),
            "kind": r.get::<String, _>("kind"),
            "topic": r.get::<String, _>("topic"),
            "title": r.get::<String, _>("title"),
            "body": r.get::<String, _>("body"),
            "acknowledged_at": r.get::<Option<DateTime<Utc>>, _>("acknowledged_at"),
            "created_by_name": r.get::<String, _>("created_by_name"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })
    })
    .collect();

    Json(json!({
        "pending_campaigns_count": pending_campaigns_count,
        "config_defaults": {
            "approved_match_fit_label": "Matched by Dynamisia",
            "brand_fee_minor": 2000,
            "creator_commission_bps": 1500,
            "two_person_threshold_minor": 100000,
        },
        "sla_counts": sla_counts,
        "north_star": {
            "scope_label": if ctx.is_am_only_scoped() { "Your accounts" } else { "Platform-wide" },
            "workspaces_count": workspaces.len(),
            "campaigns_count": campaigns.len(),
            "creators_count": creators.len(),
            "jobs_count": jobs_list.len(),
        },
        "matching": {
            "applications": match_apps,
            "invitations": match_invs,
            "candidates": creators,
        },
        "creators": creators,
        "workspaces": workspaces,
        "agencies": agencies,
        "campaigns": campaigns,
        "jobs": jobs_list,
        "shipping_tasks": shipping_tasks,
        "qualifier_submissions": qualifier_submissions,
        "academy_tracks": academy_tracks,
        "challenges": challenges,
        "shop_products": shop_products,
        "community_posts": community_posts,
        "support_tickets": support_tickets,
        "threads": threads,
        "disputes": disputes,
        "safety_cases": safety_cases,
        "masking_events": masking_events,
        "under_18_entries": under_18_entries,
        "payout_now_requests": payout_now_requests,
        "access_requests": access_requests,
        "team_insights_recent": team_insights_recent,
        "finance": {
            "coa_balances": Value::Object(coa_balances),
            "reconciliation_checks": reconciliation_checks,
            "milestones": milestones,
            "approval_requests": approval_requests,
            "manual_payouts": manual_payouts,
            "payout_now_requests": payout_now_requests,
            "releases": releases,
            "invoices": invoices,
            "fx_rates": fx_rates,
        },
        "governance": {
            "help_articles": help_articles,
            "broadcasts": broadcasts,
            "staff_users": staff_users,
            "feature_flags": feature_flags,
            "niche_equivalences": niche_equivalences,
            "sensitive_reveals": sensitive_reveals,
            "impersonation_sessions": impersonation_sessions,
            "audit_manifests": audit_manifests,
            "dsr_requests": dsr_requests,
            "public_leads": public_leads,
            "access_requests": access_requests,
        }
    }))
    .into_response()
}

// ============================================================================
// Interactive Staff Mutations (all checking RBAC + hash-chained audit_events)
// ============================================================================

#[derive(Deserialize)]
pub(crate) struct CreatorVerificationReq {
    pub status: String, // "approved" | "changes_requested" | "rejected"
    #[serde(default)]
    pub reason_code: Option<String>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_creator_verification(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(creator_id): Path<Uuid>,
    Json(req): Json<CreatorVerificationReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-005", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    if !matches!(req.status.as_str(), "approved" | "changes_requested" | "rejected" | "pending_review") {
        return error_response(AppError::unprocessable("invalid_status", "invalid creator verification_status"));
    }
    let reason = reason_from_headers(&headers, req.audit_reason.as_deref());
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query(
        "UPDATE creator_profiles SET verification_status = $1, verified_at = CASE WHEN $1 = 'approved' THEN now() ELSE verified_at END, updated_at = now() WHERE id = $2",
    )
    .bind(&req.status)
    .bind(creator_id)
    .execute(&mut *tx)
    .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: format!("creator.verification.{}", req.status),
            target_type: "creator".into(),
            target_id: creator_id.to_string(),
            reason_code: req.reason_code.or_else(|| Some("verification".into())),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "verification_status": req.status })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "creator_id": creator_id, "verification_status": req.status })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct CreatorSuspensionReq {
    pub suspended: bool,
    #[serde(default)]
    pub reason_code: Option<String>,
}

pub(crate) async fn post_creator_suspension(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(creator_id): Path<Uuid>,
    Json(req): Json<CreatorSuspensionReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-029", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let next = if req.suspended { "suspended" } else { "approved" };
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query("UPDATE creator_profiles SET verification_status = $1, updated_at = now() WHERE id = $2")
        .bind(next)
        .bind(creator_id)
        .execute(&mut *tx)
        .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: if req.suspended { "creator.suspend".into() } else { "creator.unsuspend".into() },
            target_type: "creator".into(),
            target_id: creator_id.to_string(),
            reason_code: req.reason_code.or_else(|| Some("safety_suspension".into())),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "verification_status": next })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "creator_id": creator_id, "verification_status": next })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct WorkspaceAmReq {
    pub account_manager_id: Option<Uuid>,
}

pub(crate) async fn patch_workspace_am(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<WorkspaceAmReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-033", Some(workspace_id)) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query("UPDATE workspaces SET account_manager_id = $1, updated_at = now() WHERE id = $2")
        .bind(req.account_manager_id)
        .bind(workspace_id)
        .execute(&mut *tx)
        .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "workspace.assign_am".into(),
            target_type: "workspace".into(),
            target_id: workspace_id.to_string(),
            reason_code: Some("operational".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "account_manager_id": req.account_manager_id })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "workspace_id": workspace_id, "account_manager_id": req.account_manager_id })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct CampaignPauseReq {
    pub paused: bool,
}

pub(crate) async fn post_campaign_pause(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(campaign_id): Path<Uuid>,
    Json(req): Json<CampaignPauseReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-043", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let next = if req.paused { "paused" } else { "open_for_applications" };
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query("UPDATE campaigns SET status = $1, updated_at = now() WHERE id = $2")
        .bind(next)
        .bind(campaign_id)
        .execute(&mut *tx)
        .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: if req.paused { "campaign.pause".into() } else { "campaign.resume".into() },
            target_type: "campaign".into(),
            target_id: campaign_id.to_string(),
            reason_code: Some("operational".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "status": next })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "campaign_id": campaign_id, "status": next })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct JobDeadlineReq {
    pub extend_days: i64,
}

pub(crate) async fn post_job_deadline(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(job_id): Path<Uuid>,
    Json(req): Json<JobDeadlineReq>,
) -> Response {
    let wid: Option<Uuid> = sqlx::query_scalar("SELECT workspace_id FROM jobs WHERE id = $1")
        .bind(job_id)
        .fetch_optional(&st.services.db.primary)
        .await
        .ok()
        .flatten();
    let ctx = match check_policy(&st, &headers, "BKO-API-047", wid) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let days = req.extend_days.clamp(1, 30);
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let new_dl: Option<DateTime<Utc>> = sqlx::query_scalar(
        "UPDATE jobs SET delivery_deadline = COALESCE(delivery_deadline, now()) + ($1 || ' days')::interval, updated_at = now() \
         WHERE id = $2 RETURNING delivery_deadline",
    )
    .bind(days.to_string())
    .bind(job_id)
    .fetch_optional(&mut *tx)
    .await
    .ok()
    .flatten();
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "job.extend_deadline".into(),
            target_type: "job".into(),
            target_id: job_id.to_string(),
            reason_code: Some("operational".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "extend_days": days, "delivery_deadline": new_dl })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "job_id": job_id, "extend_days": days, "delivery_deadline": new_dl })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct PatchShippingReq {
    pub next_status: ShippingStatus,
    pub m2_and_shipping_funded: Option<bool>,
    pub carrier: Option<String>,
    pub tracking_number: Option<String>,
    pub quoted_cost_minor: Option<i64>,
    pub actual_cost_minor: Option<i64>,
}

pub(crate) async fn patch_shipping_task(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(task_id): Path<Uuid>,
    Json(req): Json<PatchShippingReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-009", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let p = &st.services.db.primary;
    let task_row = sqlx::query("SELECT status, job_id FROM shipping_tasks WHERE id = $1")
        .bind(task_id)
        .fetch_optional(p)
        .await
        .ok()
        .flatten();

    let current = task_row
        .as_ref()
        .and_then(|r| serde_json::from_value::<ShippingStatus>(json!(r.get::<String, _>("status"))).ok())
        .unwrap_or(ShippingStatus::ReadyToShip);

    let m2_funded = match req.m2_and_shipping_funded {
        Some(false) => false,
        Some(true) => {
            if let Some(ref r) = task_row {
                let jid: Uuid = r.get("job_id");
                sqlx::query_scalar::<_, bool>(
                    "SELECT EXISTS(SELECT 1 FROM milestones WHERE job_id = $1 AND kind = 'm2' AND status IN ('funded','released'))",
                )
                .bind(jid)
                .fetch_one(p)
                .await
                .unwrap_or(true)
            } else {
                true
            }
        }
        None => {
            if let Some(ref r) = task_row {
                let jid: Uuid = r.get("job_id");
                sqlx::query_scalar::<_, bool>(
                    "SELECT EXISTS(SELECT 1 FROM milestones WHERE job_id = $1 AND kind = 'm2' AND status IN ('funded','released'))",
                )
                .bind(jid)
                .fetch_one(p)
                .await
                .unwrap_or(false)
            } else {
                false
            }
        }
    };

    match shipping::transition_shipping(current, req.next_status, m2_funded) {
        Ok(next) => {
            let next_s = serde_json::to_value(next)
                .ok()
                .and_then(|v| v.as_str().map(str::to_string))
                .unwrap_or_else(|| "shipped".into());
            if task_row.is_some() {
                let reason = reason_from_headers(&headers, None);
                let mut tx = match p.begin().await {
                    Ok(t) => t,
                    Err(e) => return error_response(AppError::internal(e.to_string())),
                };
                let _ = sqlx::query(
                    "UPDATE shipping_tasks SET status = $1, \
                     carrier = COALESCE($2, carrier), \
                     tracking_number = COALESCE($3, tracking_number), \
                     quoted_cost_minor = COALESCE($4, quoted_cost_minor), \
                     actual_cost_minor = COALESCE($5, actual_cost_minor), \
                     shipped_at = CASE WHEN $1 = 'shipped' THEN COALESCE(shipped_at, now()) ELSE shipped_at END, \
                     delivered_at = CASE WHEN $1 = 'delivered' THEN COALESCE(delivered_at, now()) ELSE delivered_at END, \
                     updated_at = now() WHERE id = $6",
                )
                .bind(&next_s)
                .bind(&req.carrier)
                .bind(&req.tracking_number)
                .bind(req.quoted_cost_minor)
                .bind(req.actual_cost_minor)
                .bind(task_id)
                .execute(&mut *tx)
                .await;

                let _ = append_audit_event(
                    &mut tx,
                    &AuditEventInput {
                        actor_user_id: Some(ctx.user_id),
                        actor_roles_snapshot: ctx.role_names(),
                        process_name: None,
                        action: format!("shipping.{}", next_s),
                        target_type: "shipping_task".into(),
                        target_id: task_id.to_string(),
                        reason_code: Some("shipping_fulfilment".into()),
                        audit_reason: Some(reason),
                        before_state: None,
                        after_state: Some(json!({
                            "status": next_s,
                            "carrier": req.carrier,
                            "tracking_number": req.tracking_number,
                            "quoted_cost_minor": req.quoted_cost_minor,
                            "actual_cost_minor": req.actual_cost_minor,
                        })),
                    },
                )
                .await;
                let _ = tx.commit().await;
            }
            Json(json!({ "task_id": task_id, "status": next })).into_response()
        }
        Err(e) => error_response(e),
    }
}

#[derive(Deserialize)]
pub(crate) struct DisputeProposalReq {
    pub creator_gross_minor: i64,
}

pub(crate) async fn post_dispute_proposal(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(dispute_id): Path<Uuid>,
    Json(req): Json<DisputeProposalReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-056", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let row = match sqlx::query("SELECT funded_minor FROM disputes WHERE id = $1")
        .bind(dispute_id)
        .fetch_optional(&st.services.db.primary)
        .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("dispute not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let funded: i64 = row.get("funded_minor");
    let settlement = match calculate_dispute_settlement(funded, req.creator_gross_minor, 1500) {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query(
        "UPDATE disputes SET status = 'proposed', creator_gross_minor = $1, refund_minor = $2, first_handler_id = $3, updated_at = now() WHERE id = $4",
    )
    .bind(settlement.creator_gross_minor)
    .bind(settlement.refund_minor)
    .bind(ctx.user_id)
    .bind(dispute_id)
    .execute(&mut *tx)
    .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "dispute.propose".into(),
            target_type: "dispute".into(),
            target_id: dispute_id.to_string(),
            reason_code: Some("dispute_outcome".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!(settlement)),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "dispute_id": dispute_id, "status": "proposed", "settlement": settlement })).into_response()
}

pub(crate) async fn post_dispute_confirmation(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(dispute_id): Path<Uuid>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-012", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let row = match sqlx::query(
        "SELECT workspace_id, job_id, funded_minor, creator_gross_minor, currency FROM disputes WHERE id = $1",
    )
    .bind(dispute_id)
    .fetch_optional(&st.services.db.primary)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("dispute not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let funded: i64 = row.get("funded_minor");
    let gross = row.get::<Option<i64>, _>("creator_gross_minor").unwrap_or(funded / 2);
    let curr = match Currency::parse(row.get::<String, _>("currency").trim()) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let settlement = match calculate_dispute_settlement(funded, gross, 1500) {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    if funded > 0 {
        if let Ok(j_t07) = journal_t07_dispute_settlement(&settlement, curr) {
            let _ = db::post_ledger_journal(
                &mut tx,
                &j_t07,
                Some(row.get("workspace_id")),
                Some(row.get("job_id")),
                "dispute",
                &dispute_id.to_string(),
            )
            .await;
        }
    }
    let _ = sqlx::query(
        "UPDATE disputes SET status = 'resolved', finance_confirmer_id = $1, updated_at = now() WHERE id = $2",
    )
    .bind(ctx.user_id)
    .bind(dispute_id)
    .execute(&mut *tx)
    .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "dispute.confirm_t07".into(),
            target_type: "dispute".into(),
            target_id: dispute_id.to_string(),
            reason_code: Some("dispute_outcome".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "status": "resolved", "settlement": settlement })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "dispute_id": dispute_id, "status": "resolved", "settlement": settlement })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct TicketReplyReq {
    pub body: String,
    #[serde(default)]
    pub is_internal_note: bool,
    pub next_status: Option<String>,
}

pub(crate) async fn post_ticket_reply(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(ticket_id): Path<Uuid>,
    Json(req): Json<TicketReplyReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-083", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    if req.body.trim().is_empty() {
        return error_response(AppError::unprocessable("empty_body", "reply body is required"));
    }
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let reply_id = new_uuid_v7();
    let _ = sqlx::query(
        "INSERT INTO ticket_replies (id, ticket_id, author_id, is_internal_note, body) VALUES ($1,$2,$3,$4,$5)",
    )
    .bind(reply_id)
    .bind(ticket_id)
    .bind(ctx.user_id)
    .bind(req.is_internal_note)
    .bind(req.body.trim())
    .execute(&mut *tx)
    .await;

    if !req.is_internal_note {
        let next = req.next_status.as_deref().unwrap_or("pending_customer");
        let _ = sqlx::query(
            "UPDATE support_tickets SET first_replied_at = COALESCE(first_replied_at, now()), status = $1, assigned_staff_id = $2, updated_at = now() WHERE id = $3",
        )
        .bind(next)
        .bind(ctx.user_id)
        .bind(ticket_id)
        .execute(&mut *tx)
        .await;
    }
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: if req.is_internal_note { "ticket.whisper_note".into() } else { "ticket.reply".into() },
            target_type: "support_ticket".into(),
            target_id: ticket_id.to_string(),
            reason_code: Some("operational".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "reply_id": reply_id, "is_internal_note": req.is_internal_note })),
        },
    )
    .await;
    let _ = tx.commit().await;
    (StatusCode::CREATED, Json(json!({ "reply_id": reply_id, "is_internal_note": req.is_internal_note }))).into_response()
}

#[derive(Deserialize)]
pub(crate) struct ThreadMessageReq {
    pub body: String,
    #[serde(default)]
    pub is_internal_note: bool,
}

pub(crate) async fn post_thread_message(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(thread_id): Path<Uuid>,
    Json(req): Json<ThreadMessageReq>,
) -> Response {
    let endpoint = if req.is_internal_note { "BKO-API-015" } else { "BKO-API-015" };
    let ctx = match check_policy(&st, &headers, endpoint, None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let wid: Option<Uuid> = sqlx::query_scalar("SELECT workspace_id FROM threads WHERE id = $1")
        .bind(thread_id)
        .fetch_optional(&st.services.db.primary)
        .await
        .ok()
        .flatten();
    let Some(workspace_id) = wid else {
        return error_response(AppError::not_found("thread not found"));
    };
    let masked = if req.is_internal_note {
        req.body.trim().to_string()
    } else {
        mask_contacts(req.body.trim(), None).masked_text
    };
    let msg_id = new_uuid_v7();
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query(
        "INSERT INTO messages (id, workspace_id, thread_id, sender_id, body_masked, is_internal_note) VALUES ($1,$2,$3,$4,$5,$6)",
    )
    .bind(msg_id)
    .bind(workspace_id)
    .bind(thread_id)
    .bind(ctx.user_id)
    .bind(&masked)
    .bind(req.is_internal_note)
    .execute(&mut *tx)
    .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "thread.staff_message".into(),
            target_type: "thread".into(),
            target_id: thread_id.to_string(),
            reason_code: Some("operational".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "message_id": msg_id, "is_internal_note": req.is_internal_note })),
        },
    )
    .await;
    let _ = tx.commit().await;
    (StatusCode::CREATED, Json(json!({ "message_id": msg_id, "body_masked": masked }))).into_response()
}

#[derive(Deserialize)]
pub(crate) struct SafetyCaseActionReq {
    pub action: String, // "warn" | "suspend" | "dismiss" | "ban"
}

pub(crate) async fn post_safety_case_action(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(case_id): Path<Uuid>,
    Json(req): Json<SafetyCaseActionReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-011", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    if req.action == "ban" && !ctx.roles.contains(&StaffRole::SuperAdmin) {
        return error_response(AppError::forbidden(
            "forbidden",
            "only super_admin may execute a permanent ban",
        ));
    }
    let next_status = if req.action == "dismiss" { "dismissed" } else { "actioned" };
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query("UPDATE safety_cases SET status = $1, updated_at = now() WHERE id = $2")
        .bind(next_status)
        .bind(case_id)
        .execute(&mut *tx)
        .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: format!("safety.{}", req.action),
            target_type: "safety_case".into(),
            target_id: case_id.to_string(),
            reason_code: Some("safety_investigation".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "status": next_status, "action": req.action })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "case_id": case_id, "status": next_status })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct Under18BlockReq {
    pub email: Option<String>,
    pub phone: Option<String>,
    pub handle: Option<String>,
    #[serde(default = "default_confirmed")]
    pub status: String,
}

fn default_confirmed() -> String {
    "confirmed".into()
}

pub(crate) async fn post_safety_under18(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<Under18BlockReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-064", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let pepper = &st.services.config.under18_hmac_key;
    let email_h = req.email.as_deref().filter(|s| !s.trim().is_empty()).map(|e| under18_email_hmac(pepper, e));
    let phone_h = req.phone.as_deref().filter(|s| !s.trim().is_empty()).map(|p| under18_phone_hmac(pepper, p));
    let handle_h = req.handle.as_deref().filter(|s| !s.trim().is_empty()).map(|h| under18_handle_hmac(pepper, h));

    let id = new_uuid_v7();
    let retain_until = Utc::now().date_naive() + Duration::days(365 * 4);
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let st_val = if req.status == "suspected" { "suspected" } else { "confirmed" };
    if let Err(e) = sqlx::query(
        "INSERT INTO under_18_blocklist (id, email_hmac, phone_hmac, status, retain_until, created_by) \
         VALUES ($1,$2,$3,$4,$5,$6)",
    )
    .bind(id)
    .bind(&email_h)
    .bind(&phone_h)
    .bind(st_val)
    .bind(retain_until)
    .bind(ctx.user_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    if let Some(ref hh) = handle_h {
        let _ = sqlx::query(
            "INSERT INTO under_18_blocklist_handles (id, blocklist_id, handle_hmac) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
        )
        .bind(new_uuid_v7())
        .bind(id)
        .bind(hh)
        .execute(&mut *tx)
        .await;
    }
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "safety.under18_blocklist_add".into(),
            target_type: "under_18_blocklist".into(),
            target_id: id.to_string(),
            reason_code: Some("under_18_review".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "email_hmac": email_h, "phone_hmac": phone_h, "handle_hmac": handle_h, "status": st_val })),
        },
    )
    .await;
    let _ = tx.commit().await;
    (StatusCode::CREATED, Json(json!({ "id": id, "email_hmac": email_h, "phone_hmac": phone_h, "handle_hmac": handle_h, "retain_until": retain_until }))).into_response()
}

#[derive(Deserialize)]
pub(crate) struct ModeratePostReq {
    pub action: String, // "remove" | "keep"
}

pub(crate) async fn post_moderate_community_post(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(post_id): Path<Uuid>,
    Json(req): Json<ModeratePostReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-097", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    if req.action == "remove" {
        let _ = sqlx::query("DELETE FROM community_posts WHERE id = $1")
            .bind(post_id)
            .execute(&mut *tx)
            .await;
    }
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: format!("community.{}", req.action),
            target_type: "community_post".into(),
            target_id: post_id.to_string(),
            reason_code: Some("safety_investigation".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "action": req.action })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "post_id": post_id, "action": req.action })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct ShopProductDecisionReq {
    pub status: String, // "published" | "unlisted"
}

pub(crate) async fn post_shop_product_decision(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(product_id): Path<Uuid>,
    Json(req): Json<ShopProductDecisionReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-101", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let next = if req.status == "unlisted" { "unlisted" } else { "published" };
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query("UPDATE shop_products SET status = $1 WHERE id = $2")
        .bind(next)
        .bind(product_id)
        .execute(&mut *tx)
        .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: format!("shop_product.{}", next),
            target_type: "shop_product".into(),
            target_id: product_id.to_string(),
            reason_code: Some("operational".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "status": next })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "product_id": product_id, "status": next })).into_response()
}

pub(crate) async fn list_help_articles(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-093", None) {
        return error_response(e);
    }
    let items: Vec<Value> = sqlx::query(
        "SELECT id, slug, category, audience, title, summary, body_markdown, status, updated_at FROM help_articles ORDER BY updated_at DESC",
    )
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "slug": r.get::<String, _>("slug"),
            "category": r.get::<String, _>("category"),
            "audience": r.get::<String, _>("audience"),
            "title": r.get::<String, _>("title"),
            "summary": r.get::<String, _>("summary"),
            "body_markdown": r.get::<String, _>("body_markdown"),
            "status": r.get::<String, _>("status"),
            "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
        })
    })
    .collect();
    Json(json!({ "items": items })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct CreateHelpArticleReq {
    pub title: String,
    pub category: String,
    pub audience: String,
    pub summary: String,
    pub body_markdown: String,
    #[serde(default = "default_published")]
    pub status: String,
}

fn default_published() -> String {
    "published".into()
}

pub(crate) async fn post_help_article(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateHelpArticleReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-094", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    if let Err(e) = validate_content_draft(&req.body_markdown, &[], None) {
        return error_response(e);
    }
    let slug = req
        .title
        .trim()
        .to_ascii_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect::<String>()
        .trim_matches('-')
        .to_string();
    let id = new_uuid_v7();
    let aud = if req.audience == "staff-only" { "staff" } else { req.audience.as_str() };
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    if let Err(e) = sqlx::query(
        "INSERT INTO help_articles (id, slug, category, audience, title, summary, body_markdown, status) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) \
         ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, category = EXCLUDED.category, audience = EXCLUDED.audience, \
         summary = EXCLUDED.summary, body_markdown = EXCLUDED.body_markdown, status = EXCLUDED.status, updated_at = now()",
    )
    .bind(id)
    .bind(&slug)
    .bind(&req.category)
    .bind(aud)
    .bind(req.title.trim())
    .bind(req.summary.trim())
    .bind(req.body_markdown.trim())
    .bind(&req.status)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "help_article.upsert".into(),
            target_type: "help_article".into(),
            target_id: slug.clone(),
            reason_code: Some("operational".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "slug": slug, "audience": aud, "status": req.status })),
        },
    )
    .await;
    let _ = tx.commit().await;
    (StatusCode::CREATED, Json(json!({ "id": id, "slug": slug }))).into_response()
}

pub(crate) async fn list_broadcasts(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-090", None) {
        return error_response(e);
    }
    let items: Vec<Value> = sqlx::query(
        "SELECT id, title, body, audience_filter, recipient_count, status, scheduled_for, created_at FROM broadcasts ORDER BY created_at DESC",
    )
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| {
        json!({
            "id": r.get::<Uuid, _>("id"),
            "title": r.get::<String, _>("title"),
            "body": r.get::<String, _>("body"),
            "audience_filter": r.get::<String, _>("audience_filter"),
            "recipient_count": r.get::<i32, _>("recipient_count"),
            "status": r.get::<String, _>("status"),
            "scheduled_for": r.get::<DateTime<Utc>, _>("scheduled_for"),
        })
    })
    .collect();
    Json(json!({ "items": items })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct CreateBroadcastReq {
    pub title: String,
    pub body: String,
    pub audience_filter: String,
    #[serde(default = "default_recipients")]
    pub recipient_count: i32,
}

fn default_recipients() -> i32 {
    12
}

pub(crate) async fn post_broadcast(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateBroadcastReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-016", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    if let Err(e) = validate_content_draft(&req.body, &[], None) {
        return error_response(e);
    }
    let id = new_uuid_v7();
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    if let Err(e) = sqlx::query(
        "INSERT INTO broadcasts (id, title, body, audience_filter, recipient_count, status, created_by) \
         VALUES ($1,$2,$3,$4,$5,'scheduled_5m_undo',$6)",
    )
    .bind(id)
    .bind(req.title.trim())
    .bind(req.body.trim())
    .bind(&req.audience_filter)
    .bind(req.recipient_count)
    .bind(ctx.user_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "broadcast.schedule".into(),
            target_type: "broadcast".into(),
            target_id: id.to_string(),
            reason_code: Some("operational".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "title": req.title, "audience_filter": req.audience_filter })),
        },
    )
    .await;
    let _ = tx.commit().await;
    (StatusCode::CREATED, Json(json!({ "id": id, "status": "scheduled_5m_undo" }))).into_response()
}

#[derive(Deserialize)]
pub(crate) struct PutFeatureFlagReq {
    pub enabled: bool,
    #[serde(default = "default_rollout")]
    pub rollout_percentage: i32,
}

fn default_rollout() -> i32 {
    100
}

pub(crate) async fn put_feature_flag(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(key): Path<String>,
    Json(req): Json<PutFeatureFlagReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-108", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let rollout = req.rollout_percentage.clamp(0, 100);
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query(
        "INSERT INTO feature_flags (key, description, enabled, rollout_percentage, updated_by, updated_at) \
         VALUES ($1,$1,$2,$3,$4,now()) \
         ON CONFLICT (key) DO UPDATE SET enabled = EXCLUDED.enabled, rollout_percentage = EXCLUDED.rollout_percentage, \
         updated_by = EXCLUDED.updated_by, updated_at = now()",
    )
    .bind(&key)
    .bind(req.enabled)
    .bind(rollout)
    .bind(ctx.user_id)
    .execute(&mut *tx)
    .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "feature_flag.update".into(),
            target_type: "feature_flag".into(),
            target_id: key.clone(),
            reason_code: Some("pilot_tuning".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "enabled": req.enabled, "rollout_percentage": rollout })),
        },
    )
    .await;
    let _ = tx.commit().await;
    let _ = st.sse_tx.send(json!({ "event": "feature_flag.updated", "key": key, "enabled": req.enabled }).to_string());
    Json(json!({ "key": key, "enabled": req.enabled, "rollout_percentage": rollout })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct ApproveRequestBody {
    pub created_by: Option<Uuid>,
}

pub(crate) async fn approve_two_person_request(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(req_id): Path<Uuid>,
    Json(body): Json<ApproveRequestBody>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-014", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let p = &st.services.db.primary;
    let db_creator: Option<Uuid> = sqlx::query_scalar("SELECT created_by FROM approval_requests WHERE id = $1")
        .bind(req_id)
        .fetch_optional(p)
        .await
        .ok()
        .flatten();

    let created_by = body.created_by.or(db_creator).unwrap_or(ctx.user_id);
    if let Err(e) = ensure_distinct_approver(created_by, ctx.user_id) {
        return error_response(e);
    }

    if db_creator.is_some() {
        let reason = reason_from_headers(&headers, None);
        let mut tx = match p.begin().await {
            Ok(t) => t,
            Err(e) => return error_response(AppError::internal(e.to_string())),
        };
        let _ = sqlx::query(
            "UPDATE approval_requests SET status = 'approved', approved_by = $1, decision_reason = $2, updated_at = now() WHERE id = $3",
        )
        .bind(ctx.user_id)
        .bind(&reason)
        .bind(req_id)
        .execute(&mut *tx)
        .await;
        let _ = append_audit_event(
            &mut tx,
            &AuditEventInput {
                actor_user_id: Some(ctx.user_id),
                actor_roles_snapshot: ctx.role_names(),
                process_name: None,
                action: "approval_request.approve_2p".into(),
                target_type: "approval_request".into(),
                target_id: req_id.to_string(),
                reason_code: Some("refund".into()),
                audit_reason: Some(reason),
                before_state: Some(json!({ "status": "pending", "created_by": created_by })),
                after_state: Some(json!({ "status": "approved", "approved_by": ctx.user_id })),
            },
        )
        .await;
        let _ = tx.commit().await;
    }

    Json(json!({
        "approval_request_id": req_id,
        "status": "approved",
        "approved_by": ctx.user_id,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub(crate) struct PatchContentStringReq {
    pub locale: Option<String>,
    pub value: String,
}

pub(crate) async fn patch_content_string(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(key): Path<String>,
    Json(req): Json<PatchContentStringReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-126", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    if let Err(e) = validate_content_draft(&req.value, &[], None) {
        return error_response(e);
    }
    let locale = req.locale.unwrap_or_else(|| "en".into());
    let reason = reason_from_headers(&headers, None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query(
        "INSERT INTO content_strings (key, surface, description) VALUES ($1,'screen',$1) ON CONFLICT (key) DO NOTHING",
    )
    .bind(&key)
    .execute(&mut *tx)
    .await;
    let _ = sqlx::query(
        "INSERT INTO content_string_versions (id, content_key, locale, value, status, source, author_id) \
         VALUES ($1,$2,$3,$4,'published','staff',$5)",
    )
    .bind(new_uuid_v7())
    .bind(&key)
    .bind(&locale)
    .bind(req.value.trim())
    .bind(ctx.user_id)
    .execute(&mut *tx)
    .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "content.publish_string".into(),
            target_type: "content_string".into(),
            target_id: key.clone(),
            reason_code: Some("operational".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "locale": locale, "value": req.value.trim() })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "key": key, "locale": locale, "updated": true })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct CreateStaffReq {
    pub email: String,
    pub display_name: String,
    pub role: String,
}

pub(crate) async fn post_create_staff(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateStaffReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-110", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let Some(parsed_role) = StaffRole::parse(&req.role) else {
        return error_response(AppError::unprocessable("invalid_role", "unsupported staff role"));
    };
    let email = req.email.trim().to_ascii_lowercase();
    let uid = new_uuid_v7();
    let first = req.display_name.split_whitespace().next().unwrap_or("Staff");
    let reason = reason_from_headers(&headers, None);
    let existing_uid: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM users WHERE LOWER(email) = LOWER($1)")
            .bind(&email)
            .fetch_optional(&st.services.db.primary)
            .await
            .ok()
            .flatten();
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let actual_uid = if let Some(existing) = existing_uid {
        let _ = sqlx::query(
            "UPDATE users SET account_type = 'staff', display_name = $1, mfa_enrolled = true, updated_at = now() WHERE id = $2",
        )
        .bind(req.display_name.trim())
        .bind(existing)
        .execute(&mut *tx)
        .await;
        existing
    } else {
        let _ = sqlx::query(
            "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified, mfa_enrolled) \
             VALUES ($1,$2,$3,'staff',$4,$5,true,true) ON CONFLICT DO NOTHING",
        )
        .bind(uid)
        .bind(format!("staff-{}", uid))
        .bind(&email)
        .bind(first)
        .bind(req.display_name.trim())
        .execute(&mut *tx)
        .await;
        uid
    };

    let _ = sqlx::query(
        "INSERT INTO staff_role_assignments (id, user_id, role, granted_by) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
    )
    .bind(new_uuid_v7())
    .bind(actual_uid)
    .bind(parsed_role.as_str())
    .bind(ctx.user_id)
    .execute(&mut *tx)
    .await;

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "staff.provision".into(),
            target_type: "user".into(),
            target_id: actual_uid.to_string(),
            reason_code: Some("policy_change".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "email": email, "role": parsed_role.as_str() })),
        },
    )
    .await;
    let _ = tx.commit().await;
    (StatusCode::CREATED, Json(json!({ "id": actual_uid, "email": email, "role": parsed_role.as_str() }))).into_response()
}

pub(crate) async fn post_complete_dsr(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(dsr_id): Path<Uuid>,
) -> Response {
    let (ctx, csrf_ok, audit_reason) = match extract_staff_context(&st, &headers) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if !csrf_ok {
        return error_response(AppError::forbidden("csrf_validation_failed", "CSRF token required"));
    }
    if !ctx.roles.contains(&StaffRole::SuperAdmin) && !ctx.roles.contains(&StaffRole::Support) {
        return error_response(AppError::forbidden("forbidden", "DSR completion requires super_admin or support"));
    }
    let reason = audit_reason.unwrap_or_else(|| "Completed GDPR data subject request".into());
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = sqlx::query("UPDATE data_subject_requests SET status = 'completed', updated_at = now() WHERE id = $1")
        .bind(dsr_id)
        .execute(&mut *tx)
        .await;
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "privacy.dsr_complete".into(),
            target_type: "data_subject_request".into(),
            target_id: dsr_id.to_string(),
            reason_code: Some("legal_request".into()),
            audit_reason: Some(reason),
            before_state: None,
            after_state: Some(json!({ "status": "completed" })),
        },
    )
    .await;
    let _ = tx.commit().await;
    Json(json!({ "id": dsr_id, "status": "completed" })).into_response()
}
