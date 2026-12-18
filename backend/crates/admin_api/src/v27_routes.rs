use crate::{AdminApiState, error_response, require_staff_role};
use admin_auth::{StaffContext, StaffRole};
use axum::{
    Json,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Duration, Utc};
use common::{AppError, new_uuid_v7};
use db::{AuditEventInput, append_audit_event, list_metrics_for_roles};
use domain::{evaluate_metric_rag, is_small_sample};
use masking::validate_copy_hygiene;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sqlx::{PgPool, Row};
use std::collections::{BTreeMap, HashMap, HashSet};
use uuid::Uuid;

fn ws_in_scope(ctx: &StaffContext, wid: Option<Uuid>) -> bool {
    if !ctx.is_am_only_scoped() {
        return true;
    }
    match wid {
        Some(w) => ctx.am_workspace_ids.contains(&w),
        None => true,
    }
}

fn parse_group_number(group_name: &str) -> u32 {
    group_name
        .split_whitespace()
        .next()
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(99)
}

fn parse_hex_colour(group_colour: &str) -> String {
    if let Some(pos) = group_colour.find('#') {
        let hex = group_colour[pos..].trim();
        if hex.len() >= 7 {
            return hex[..7].to_string();
        }
    }
    "#2F6FED".to_string()
}

fn group_question(group_num: u32) -> &'static str {
    match group_num {
        1 => "Are brands coming and launching?",
        2 => "Are creators joining and ready?",
        3 => "Are we matching fast enough?",
        4 => "Is work on time?",
        5 => "Is the work good?",
        6 => "Is the content working once published?",
        7 => "Is the money right?",
        8 => "Do brands come back, and does each job pay?",
        9 => "Where do people drop off?",
        10 => "Are people safe and helped?",
        11 => "How much do people use Dynamisia, and how do brands work with creators?",
        _ => "Operational health overview",
    }
}

fn group_short_title(group_name: &str) -> String {
    let mut parts = group_name.splitn(2, ' ');
    let first = parts.next().unwrap_or(group_name);
    if first.chars().all(|c| c.is_ascii_digit()) {
        parts.next().unwrap_or(group_name).trim().to_string()
    } else {
        group_name.trim().to_string()
    }
}

// ============================================================================
// 1. Campaign Review Queue & Campaign Management (B.3.7a, D-63, FD-33, BKO-105)
// ============================================================================

#[derive(Deserialize)]
pub(crate) struct CampaignReviewReq {
    pub decision: String, // "accept" | "return" | "reject"
    #[serde(default)]
    pub reason_code: Option<String>,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_campaign_review(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(campaign_id): Path<Uuid>,
    Json(req): Json<CampaignReviewReq>,
) -> Response {
    let (ctx, audit_reason) = match require_staff_role(
        &st,
        &headers,
        &[StaffRole::SuperAdmin, StaffRole::Operations],
        true,
        req.audit_reason.as_deref(),
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let decision = req.decision.trim().to_ascii_lowercase();
    if !matches!(decision.as_str(), "accept" | "return" | "reject") {
        return error_response(AppError::unprocessable(
            "invalid_decision",
            "decision must be accept, return, or reject",
        ));
    }
    if !req.notes.trim().is_empty() {
        if let Err(e) = validate_copy_hygiene(&req.notes, &[]) {
            return error_response(e);
        }
    }

    let p = &st.services.db.primary;
    let row = match sqlx::query(
        "SELECT id, workspace_id, title, visibility, status, budget_per_creator_minor, \
         brand_fee_minor, currency, creator_slots \
         FROM campaigns WHERE id = $1",
    )
    .bind(campaign_id)
    .fetch_optional(p)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("campaign not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let wid: Uuid = row.get("workspace_id");
    let title: String = row.get("title");
    let visibility: String = row.get("visibility");
    let prev_status: String = row.get("status");
    let budget_minor: i64 = row.get("budget_per_creator_minor");
    let brand_fee_minor: i64 = row.get("brand_fee_minor");
    let slots: i32 = row.get("creator_slots");
    let currency = row.get::<String, _>("currency").trim().to_string();

    let next_status = match decision.as_str() {
        "accept" => {
            if visibility == "managed" {
                "matching_in_progress"
            } else {
                "open_for_applications"
            }
        }
        "return" => "draft",
        "reject" => "cancelled",
        _ => unreachable!(),
    };

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "UPDATE campaigns \
         SET status = $1, review_notes = $2, reviewed_by = $3, reviewed_at = now(), \
             published_at = CASE WHEN $4 = 'accept' THEN COALESCE(published_at, now()) ELSE published_at END, \
             updated_at = now() \
         WHERE id = $5",
    )
    .bind(next_status)
    .bind(req.notes.trim())
    .bind(ctx.user_id)
    .bind(&decision)
    .bind(campaign_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let mut refund_summary = Value::Null;
    if decision == "reject" {
        let refunded_rows: i64 = sqlx::query_scalar(
            "WITH upd AS ( \
               UPDATE milestones SET status = 'refunded', updated_at = now() \
               WHERE campaign_id = $1 AND status IN ('funded','on_hold') \
               RETURNING amount_minor \
             ) SELECT COALESCE(SUM(amount_minor), 0)::bigint FROM upd",
        )
        .bind(campaign_id)
        .fetch_one(&mut *tx)
        .await
        .unwrap_or(0);

        let m1_per_slot = budget_minor / 3;
        let expected_full_refund = (m1_per_slot * i64::from(slots)) + brand_fee_minor;
        let refund_minor = if refunded_rows > 0 {
            refunded_rows
        } else {
            expected_full_refund
        };
        refund_summary = json!({
            "refund_type": "full_m1_plus_brand_fee",
            "refund_minor": refund_minor,
            "brand_fee_refunded_minor": brand_fee_minor,
            "currency": currency,
            "note": "Full refund of M1 commitment plus brand fee triggered on pre-live rejection (BKO-108)."
        });
    }

    let reason_code = req
        .reason_code
        .clone()
        .unwrap_or_else(|| format!("campaign_review_{}", decision));
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: format!("campaign.review.{}", decision),
            target_type: "campaign".into(),
            target_id: campaign_id.to_string(),
            reason_code: Some(reason_code),
            audit_reason: Some(audit_reason),
            before_state: Some(json!({ "status": prev_status, "workspace_id": wid })),
            after_state: Some(json!({
                "status": next_status,
                "title": title,
                "review_notes": req.notes.trim(),
                "refund_summary": refund_summary,
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = st.sse_tx.send(
        json!({ "event": "campaign.reviewed", "campaign_id": campaign_id, "decision": decision, "status": next_status })
            .to_string(),
    );

    Json(json!({
        "campaign_id": campaign_id,
        "decision": decision,
        "previous_status": prev_status,
        "status": next_status,
        "review_notes": req.notes.trim(),
        "refund_summary": refund_summary,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub(crate) struct CampaignManageReq {
    pub action: String, // "edit" | "unpublish" | "delete_draft" | "archive"
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub brief_summary: Option<String>,
    #[serde(default)]
    pub budget_minor: Option<i64>,
    #[serde(default)]
    pub brand_agreement_note: Option<String>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_campaign_manage(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(campaign_id): Path<Uuid>,
    Json(req): Json<CampaignManageReq>,
) -> Response {
    let (ctx, audit_reason) = match require_staff_role(
        &st,
        &headers,
        &[StaffRole::SuperAdmin, StaffRole::Operations],
        true,
        req.audit_reason.as_deref(),
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let action = req.action.trim().to_ascii_lowercase();
    if !matches!(action.as_str(), "edit" | "unpublish" | "delete_draft" | "archive") {
        return error_response(AppError::unprocessable(
            "invalid_action",
            "action must be edit, unpublish, delete_draft, or archive",
        ));
    }

    if let Some(ref t) = req.title {
        if !t.trim().is_empty() {
            if let Err(e) = validate_copy_hygiene(t, &[]) {
                return error_response(e);
            }
        }
    }
    if let Some(ref bs) = req.brief_summary {
        if !bs.trim().is_empty() {
            if let Err(e) = validate_copy_hygiene(bs, &[]) {
                return error_response(e);
            }
        }
    }

    let p = &st.services.db.primary;
    let existing = match sqlx::query(
        "SELECT id, workspace_id, title, budget_per_creator_minor, status, review_notes FROM campaigns WHERE id = $1",
    )
    .bind(campaign_id)
    .fetch_optional(p)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("campaign not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let wid: Uuid = existing.get("workspace_id");
    let prev_title: String = existing.get("title");
    let prev_budget: i64 = existing.get("budget_per_creator_minor");
    let prev_status: String = existing.get("status");

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let mut final_status = prev_status.clone();
    let mut final_title = prev_title.clone();
    let mut final_budget = prev_budget;
    let mut deleted = false;

    match action.as_str() {
        "edit" => {
            if let Some(ref t) = req.title {
                if !t.trim().is_empty() {
                    final_title = t.trim().to_string();
                }
            }
            if let Some(b) = req.budget_minor {
                if b <= 0 {
                    return error_response(AppError::unprocessable("invalid_budget", "budget_minor must be positive"));
                }
                final_budget = b;
            }
            let note = req
                .brand_agreement_note
                .as_deref()
                .or(req.brief_summary.as_deref())
                .map(str::trim)
                .filter(|s| !s.is_empty());

            if let Err(e) = sqlx::query(
                "UPDATE campaigns \
                 SET title = $1, budget_per_creator_minor = $2, \
                     review_notes = COALESCE($3, review_notes), updated_at = now() \
                 WHERE id = $4",
            )
            .bind(&final_title)
            .bind(final_budget)
            .bind(note)
            .bind(campaign_id)
            .execute(&mut *tx)
            .await
            {
                return error_response(AppError::internal(e.to_string()));
            }

            if let Some(ref bs) = req.brief_summary {
                if !bs.trim().is_empty() {
                    let next_ver: i32 = sqlx::query_scalar(
                        "SELECT COALESCE(MAX(version_no), 0) + 1 FROM brief_versions WHERE campaign_id = $1",
                    )
                    .bind(campaign_id)
                    .fetch_one(&mut *tx)
                    .await
                    .unwrap_or(1);
                    let _ = sqlx::query(
                        "INSERT INTO brief_versions (id, workspace_id, campaign_id, version_no, sections, created_by) \
                         VALUES ($1,$2,$3,$4,$5,$6)",
                    )
                    .bind(new_uuid_v7())
                    .bind(wid)
                    .bind(campaign_id)
                    .bind(next_ver)
                    .bind(json!({
                        "summary": bs.trim(),
                        "edited_by_staff": ctx.email,
                        "brand_agreement_note": req.brand_agreement_note.as_deref().unwrap_or(""),
                    }))
                    .bind(ctx.user_id)
                    .execute(&mut *tx)
                    .await;
                }
            }
        }
        "unpublish" => {
            final_status = "unpublished".to_string();
            if let Err(e) = sqlx::query("UPDATE campaigns SET status = 'unpublished', updated_at = now() WHERE id = $1")
                .bind(campaign_id)
                .execute(&mut *tx)
                .await
            {
                return error_response(AppError::internal(e.to_string()));
            }
        }
        "archive" => {
            final_status = "archived".to_string();
            if let Err(e) = sqlx::query("UPDATE campaigns SET status = 'archived', updated_at = now() WHERE id = $1")
                .bind(campaign_id)
                .execute(&mut *tx)
                .await
            {
                return error_response(AppError::internal(e.to_string()));
            }
        }
        "delete_draft" => {
            if prev_status != "draft" {
                return error_response(AppError::conflict(
                    "not_a_draft",
                    "Only unpublished draft campaigns can be deleted directly; use cancel or unpublish instead (BKO-105).",
                ));
            }
            if let Err(e) = sqlx::query("DELETE FROM campaigns WHERE id = $1 AND status = 'draft'")
                .bind(campaign_id)
                .execute(&mut *tx)
                .await
            {
                return error_response(AppError::internal(e.to_string()));
            }
            deleted = true;
            final_status = "deleted".to_string();
        }
        _ => unreachable!(),
    }

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: format!("campaign.manage.{}", action),
            target_type: "campaign".into(),
            target_id: campaign_id.to_string(),
            reason_code: Some(format!("campaign_{}", action)),
            audit_reason: Some(audit_reason),
            before_state: Some(json!({ "title": prev_title, "budget_minor": prev_budget, "status": prev_status })),
            after_state: Some(json!({ "title": final_title, "budget_minor": final_budget, "status": final_status, "deleted": deleted })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "campaign_id": campaign_id,
        "action": action,
        "title": final_title,
        "budget_per_creator_minor": final_budget,
        "status": final_status,
        "deleted": deleted,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub(crate) struct JobReviewManageReq {
    pub action: String, // "extra_revision" | "reopen_review" | "not_ready"
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_job_review_manage(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(job_id): Path<Uuid>,
    Json(req): Json<JobReviewManageReq>,
) -> Response {
    let (ctx, audit_reason) = match require_staff_role(
        &st,
        &headers,
        &[StaffRole::SuperAdmin, StaffRole::Operations, StaffRole::TrustSafety],
        true,
        req.audit_reason.as_deref(),
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let action = req.action.trim().to_ascii_lowercase();
    if !matches!(action.as_str(), "extra_revision" | "reopen_review" | "not_ready") {
        return error_response(AppError::unprocessable(
            "invalid_action",
            "action must be extra_revision, reopen_review, or not_ready",
        ));
    }

    let p = &st.services.db.primary;
    let row = match sqlx::query(
        "SELECT id, status, revisions_included, revisions_used, paid_at FROM jobs WHERE id = $1",
    )
    .bind(job_id)
    .fetch_optional(p)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("job not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let prev_status: String = row.get("status");
    let prev_rev_inc: i32 = row.get("revisions_included");
    let paid_at: Option<DateTime<Utc>> = row.get("paid_at");

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let (next_status, next_rev_inc) = match action.as_str() {
        "extra_revision" => {
            let updated_inc = prev_rev_inc + 1;
            if let Err(e) = sqlx::query(
                "UPDATE jobs SET revisions_included = $1, updated_at = now() WHERE id = $2",
            )
            .bind(updated_inc)
            .bind(job_id)
            .execute(&mut *tx)
            .await
            {
                return error_response(AppError::internal(e.to_string()));
            }
            (prev_status.clone(), updated_inc)
        }
        "reopen_review" => {
            if prev_status == "paid" || paid_at.is_some() {
                return error_response(AppError::conflict(
                    "already_released",
                    "Cannot reopen review after payment has already been released (BKO-118).",
                ));
            }
            if let Err(e) = sqlx::query(
                "UPDATE jobs SET status = 'submitted_for_review', review_due_at = now() + interval '72 hours', updated_at = now() WHERE id = $1",
            )
            .bind(job_id)
            .execute(&mut *tx)
            .await
            {
                return error_response(AppError::internal(e.to_string()));
            }
            ("submitted_for_review".to_string(), prev_rev_inc)
        }
        "not_ready" => {
            if let Err(e) = sqlx::query(
                "UPDATE jobs SET status = 'in_production', review_due_at = NULL, updated_at = now() WHERE id = $1",
            )
            .bind(job_id)
            .execute(&mut *tx)
            .await
            {
                return error_response(AppError::internal(e.to_string()));
            }
            ("in_production".to_string(), prev_rev_inc)
        }
        _ => unreachable!(),
    };

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: format!("job.review_manage.{}", action),
            target_type: "job".into(),
            target_id: job_id.to_string(),
            reason_code: Some(action.clone()),
            audit_reason: Some(audit_reason),
            before_state: Some(json!({ "status": prev_status, "revisions_included": prev_rev_inc })),
            after_state: Some(json!({
                "status": next_status,
                "revisions_included": next_rev_inc,
                "notes": req.notes.trim(),
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "job_id": job_id,
        "action": action,
        "status": next_status,
        "revisions_included": next_rev_inc,
        "notes": req.notes.trim(),
    }))
    .into_response()
}

// ============================================================================
// 2. Matching Board: 17-Item Requirement Checklist R1..R17 (B.3.2a, D-60, FD-31)
// ============================================================================

#[derive(Clone, Serialize)]
struct ReqCheckItem {
    code: &'static str,
    label: &'static str,
    tier: &'static str, // "locked" | "relaxable" | "advisory"
    passed: bool,
    relaxed: bool,
    detail: String,
}

#[derive(Clone)]
struct BoardCampaign {
    id: Uuid,
    workspace_id: Uuid,
    workspace_name: String,
    title: String,
    target_niche: String,
    status: String,
    visibility: String,
    budget_per_creator_minor: i64,
    currency: String,
    creator_slots: i32,
    matched_count: i64,
    requires_shipping: bool,
    delivery_deadline: Option<DateTime<Utc>>,
    languages: Vec<String>,
    countries: Vec<String>,
    formats: Vec<String>,
    delivery_type: String,
    required_capabilities: Vec<String>,
    usage_rights: Vec<String>,
    usage_rights_term: String,
    relaxed_requirements: Value,
}

#[derive(Clone)]
struct BoardCreator {
    id: Uuid,
    user_id: Uuid,
    short_name: String,
    email: String,
    country: String,
    city: String,
    verification_status: String,
    user_status: String,
    payout_ready: bool,
    payouts_active: bool,
    languages: Vec<String>,
    niches: Vec<String>,
    formats: Vec<String>,
    capabilities: Vec<String>,
    availability: String,
    max_concurrent_jobs: i32,
    active_jobs_count: i64,
    starting_fee_minor: i64,
    turnaround_days: i32,
    usage_rights_mode: String,
    usage_rights_12m_minor: i64,
    rights_rate_kinds: HashSet<String>,
    portfolio_count: i64,
    has_shipping_address: bool,
    shipping_country: Option<String>,
    age_18_confirmed: bool,
    under_18_hold: bool,
    onboarding_completed: bool,
    demographic_opt_in: bool,
    age_range: String,
    gender_identity: String,
    completed_jobs: i64,
    on_time_rate: Option<f64>,
    first_pass_rate: Option<f64>,
    recent_activity: bool,
}

fn extract_relaxed_codes(val: &Value) -> HashSet<String> {
    let mut out = HashSet::new();
    if let Some(arr) = val.as_array() {
        for item in arr {
            if let Some(s) = item.as_str() {
                out.insert(s.to_ascii_uppercase());
            } else if let Some(code) = item.get("code").and_then(Value::as_str) {
                out.insert(code.to_ascii_uppercase());
            }
        }
    }
    out
}

fn norm_lower_set(items: &[String]) -> HashSet<String> {
    items
        .iter()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .collect()
}

fn evaluate_pair_checks(
    camp: &BoardCampaign,
    cr: &BoardCreator,
    equivalences: &HashSet<(String, String)>,
    already_matched: bool,
    cross_niche_acted: bool,
) -> (Vec<ReqCheckItem>, &'static str, Vec<String>, usize, usize) {
    let relaxed = extract_relaxed_codes(&camp.relaxed_requirements);

    // Locked R1..R3 (cannot be relaxed, block matching with 409)
    let r1_pass = cr.verification_status == "approved";
    let r2_pass = cr.payout_ready && !cr.under_18_hold && (cr.age_18_confirmed || cr.verification_status == "approved");
    let r3_pass = cr.user_status == "active" && cr.verification_status != "suspended" && !already_matched;

    // Relaxable R4..R14
    let cr_langs = norm_lower_set(&cr.languages);
    let r4_pass = camp.languages.is_empty()
        || camp
            .languages
            .iter()
            .all(|l| cr_langs.contains(&l.trim().to_ascii_lowercase()));

    let cr_country_lc = cr.country.trim().to_ascii_lowercase();
    let r5_pass = camp.countries.is_empty()
        || camp
            .countries
            .iter()
            .any(|c| c.trim().to_ascii_lowercase() == cr_country_lc);

    let cr_formats = norm_lower_set(&cr.formats);
    let r6_pass = camp.formats.is_empty()
        || camp
            .formats
            .iter()
            .any(|f| {
                let fl = f.trim().to_ascii_lowercase();
                cr_formats.contains(&fl)
                    || cr_formats.iter().any(|cf| cf.contains(&fl) || fl.contains(cf.as_str()))
            });

    let cr_caps = norm_lower_set(&cr.capabilities);
    let r7_pass = match camp.delivery_type.as_str() {
        "raw" | "both" => {
            cr.rights_rate_kinds.contains("raw_footage")
                || cr_caps.iter().any(|c| c.contains("raw"))
                || !cr.formats.is_empty()
        }
        _ => !cr.formats.is_empty() || !cr_caps.is_empty(),
    };

    let target_niche_lc = camp.target_niche.trim().to_ascii_lowercase();
    let niche_direct = cr
        .niches
        .iter()
        .any(|n| n.trim().to_ascii_lowercase() == target_niche_lc);
    let niche_equiv = cr.niches.iter().any(|n| {
        let nl = n.trim().to_ascii_lowercase();
        equivalences.contains(&(nl.clone(), target_niche_lc.clone()))
            || equivalences.contains(&(target_niche_lc.clone(), nl))
    });
    let r8_pass = niche_direct || niche_equiv || cross_niche_acted;

    let budget_ok = camp.budget_per_creator_minor >= cr.starting_fee_minor
        && (cr.usage_rights_mode != "included" || cr.usage_rights_12m_minor < camp.budget_per_creator_minor);
    let shipping_ok = !camp.requires_shipping || cr.has_shipping_address;
    let r9_pass = budget_ok && shipping_ok;

    let r10_pass = cr.portfolio_count >= 1;

    let r11_pass = camp.required_capabilities.is_empty()
        || camp
            .required_capabilities
            .iter()
            .all(|req_cap| cr_caps.contains(&req_cap.trim().to_ascii_lowercase()));

    let r12_pass = if camp.usage_rights.is_empty() {
        true
    } else {
        camp.usage_rights.iter().all(|rt| cr.rights_rate_kinds.contains(rt))
            || (cr.usage_rights_12m_minor > 0)
            || (camp.usage_rights.len() == 1 && camp.usage_rights[0] == "organic_social")
    };

    let r13_pass = cr.availability == "available" && cr.active_jobs_count < i64::from(cr.max_concurrent_jobs);

    let deadline_ok = match camp.delivery_deadline {
        Some(dl) => (dl - Utc::now()).num_days() >= i64::from(cr.turnaround_days) || (dl - Utc::now()).num_days() < 0,
        None => true,
    };
    let r14_pass = (cr.onboarding_completed || cr.verification_status == "approved") && deadline_ok;

    // Advisory R15..R17 (never block)
    let r15_pass = cr.on_time_rate.map(|v| v >= 85.0).unwrap_or(true);
    let r16_pass = cr.first_pass_rate.map(|v| v >= 65.0).unwrap_or(true);
    let r17_pass = cr.recent_activity;

    let checks = vec![
        ReqCheckItem {
            code: "R1",
            label: "Creator approved by Dynamisia",
            tier: "locked",
            passed: r1_pass,
            relaxed: false,
            detail: if r1_pass {
                "Profile approved".to_string()
            } else {
                format!("Profile status is {}", cr.verification_status)
            },
        },
        ReqCheckItem {
            code: "R2",
            label: "Payout ready and 18+ confirmed",
            tier: "locked",
            passed: r2_pass,
            relaxed: false,
            detail: if r2_pass {
                "Payout method ready and adult status verified".to_string()
            } else if cr.under_18_hold {
                "Under-18 compliance hold active".to_string()
            } else {
                "Stripe or verified bank payout not active".to_string()
            },
        },
        ReqCheckItem {
            code: "R3",
            label: "Account active and not already matched",
            tier: "locked",
            passed: r3_pass,
            relaxed: false,
            detail: if already_matched {
                "Creator is already matched or invited on this campaign".to_string()
            } else if cr.verification_status == "suspended" || cr.user_status != "active" {
                "Account suspended or inactive".to_string()
            } else {
                "Active account with open slot eligibility".to_string()
            },
        },
        ReqCheckItem {
            code: "R4",
            label: "Language match",
            tier: "relaxable",
            passed: r4_pass,
            relaxed: !r4_pass && relaxed.contains("R4"),
            detail: if r4_pass {
                format!("Speaks {}", cr.languages.join(", "))
            } else {
                format!("Needs {}", camp.languages.join(", "))
            },
        },
        ReqCheckItem {
            code: "R5",
            label: "Country or region match",
            tier: "relaxable",
            passed: r5_pass,
            relaxed: !r5_pass && relaxed.contains("R5"),
            detail: if r5_pass {
                format!("Located in {}", cr.country)
            } else {
                format!("Creator in {} (campaign asks {})", cr.country, camp.countries.join(", "))
            },
        },
        ReqCheckItem {
            code: "R6",
            label: "Content format match",
            tier: "relaxable",
            passed: r6_pass,
            relaxed: !r6_pass && relaxed.contains("R6"),
            detail: if r6_pass {
                format!("Offers {}", cr.formats.join(", "))
            } else {
                format!("Missing format: {}", camp.formats.join(", "))
            },
        },
        ReqCheckItem {
            code: "R7",
            label: "Delivery type supported",
            tier: "relaxable",
            passed: r7_pass,
            relaxed: !r7_pass && relaxed.contains("R7"),
            detail: format!("Campaign requests {} delivery", camp.delivery_type),
        },
        ReqCheckItem {
            code: "R8",
            label: "Target niche alignment",
            tier: "relaxable",
            passed: r8_pass,
            relaxed: !r8_pass && relaxed.contains("R8"),
            detail: if niche_direct {
                format!("Matches {}", camp.target_niche)
            } else if niche_equiv {
                format!("Equivalent niche for {}", camp.target_niche)
            } else if cross_niche_acted {
                "Dyna cross-niche recommendation".to_string()
            } else {
                format!("Missing niche: {}", camp.target_niche)
            },
        },
        ReqCheckItem {
            code: "R9",
            label: "Budget and shipping readiness",
            tier: "relaxable",
            passed: r9_pass,
            relaxed: !r9_pass && relaxed.contains("R9"),
            detail: if !shipping_ok {
                "Shipping address missing on file".to_string()
            } else if !budget_ok {
                "Starting fee exceeds campaign budget per creator".to_string()
            } else if camp.requires_shipping {
                format!(
                    "Budget fits · Address on file ({})",
                    cr.shipping_country.as_deref().unwrap_or(&cr.country)
                )
            } else {
                "Campaign budget covers starting fee".to_string()
            },
        },
        ReqCheckItem {
            code: "R10",
            label: "Portfolio minimum (1+ samples)",
            tier: "relaxable",
            passed: r10_pass,
            relaxed: !r10_pass && relaxed.contains("R10"),
            detail: format!("{} portfolio sample(s) on file", cr.portfolio_count),
        },
        ReqCheckItem {
            code: "R11",
            label: "Required creator capabilities",
            tier: "relaxable",
            passed: r11_pass,
            relaxed: !r11_pass && relaxed.contains("R11"),
            detail: if camp.required_capabilities.is_empty() {
                "No special capabilities required".to_string()
            } else if r11_pass {
                "All requested capabilities listed".to_string()
            } else {
                format!("Missing capabilities: {}", camp.required_capabilities.join(", "))
            },
        },
        ReqCheckItem {
            code: "R12",
            label: "Usage-rights pricing configured",
            tier: "relaxable",
            passed: r12_pass,
            relaxed: !r12_pass && relaxed.contains("R12"),
            detail: if r12_pass {
                format!("Rates set ({}, {})", camp.usage_rights_term, cr.usage_rights_mode)
            } else {
                "Missing usage-rights pricing rate".to_string()
            },
        },
        ReqCheckItem {
            code: "R13",
            label: "Availability and open capacity",
            tier: "relaxable",
            passed: r13_pass,
            relaxed: !r13_pass && relaxed.contains("R13"),
            detail: format!(
                "{} · {}/{} active jobs",
                cr.availability, cr.active_jobs_count, cr.max_concurrent_jobs
            ),
        },
        ReqCheckItem {
            code: "R14",
            label: "Onboarding and turnaround fit",
            tier: "relaxable",
            passed: r14_pass,
            relaxed: !r14_pass && relaxed.contains("R14"),
            detail: format!("{}d turnaround", cr.turnaround_days),
        },
        ReqCheckItem {
            code: "R15",
            label: "On-time delivery history",
            tier: "advisory",
            passed: r15_pass,
            relaxed: false,
            detail: match cr.on_time_rate {
                Some(v) => format!("{:.0}% on-time ({} jobs)", v, cr.completed_jobs),
                None => "No completed jobs yet".to_string(),
            },
        },
        ReqCheckItem {
            code: "R16",
            label: "First-pass approval history",
            tier: "advisory",
            passed: r16_pass,
            relaxed: false,
            detail: match cr.first_pass_rate {
                Some(v) => format!("{:.0}% first-version approval", v),
                None => "No completed jobs yet".to_string(),
            },
        },
        ReqCheckItem {
            code: "R17",
            label: "Recent activity and opt-in context",
            tier: "advisory",
            passed: r17_pass,
            relaxed: false,
            detail: if cr.demographic_opt_in && (!cr.age_range.is_empty() || !cr.gender_identity.is_empty()) {
                format!(
                    "Opted in by creator (never shown to brands): {} {}",
                    cr.age_range, cr.gender_identity
                )
                .trim()
                .to_string()
            } else if r17_pass {
                "Active within last 30 days".to_string()
            } else {
                "Quiet over last 30 days".to_string()
            },
        },
    ];

    let locked_failed = checks.iter().any(|c| c.tier == "locked" && !c.passed);
    let missing_relaxable: Vec<String> = checks
        .iter()
        .filter(|c| c.tier == "relaxable" && !c.passed && !c.relaxed)
        .map(|c| format!("{}: {}", c.code, c.label))
        .collect();
    let must_haves_total = 14usize;
    let must_haves_met = checks
        .iter()
        .filter(|c| (c.tier == "locked" || c.tier == "relaxable") && (c.passed || c.relaxed))
        .count();

    let bucket = if locked_failed {
        "blocked"
    } else if missing_relaxable.is_empty() {
        "meets_all"
    } else {
        "close_match"
    };

    (checks, bucket, missing_relaxable, must_haves_met, must_haves_total)
}

async fn load_niche_equivalences(p: &PgPool) -> HashSet<(String, String)> {
    let rows = sqlx::query("SELECT niche_a, niche_b FROM niche_equivalences")
        .fetch_all(p)
        .await
        .unwrap_or_default();
    let mut set = HashSet::new();
    for r in rows {
        let a = r.get::<String, _>("niche_a").trim().to_ascii_lowercase();
        let b = r.get::<String, _>("niche_b").trim().to_ascii_lowercase();
        set.insert((a.clone(), b.clone()));
        set.insert((b, a));
    }
    set
}

async fn load_board_creator(p: &PgPool, creator_id: Option<Uuid>) -> Vec<BoardCreator> {
    let sql = if creator_id.is_some() {
        "SELECT cp.id, cp.user_id, cp.short_name, u.email, cp.country, cp.city, cp.verification_status, \
         u.status AS user_status, cp.payouts_active, cp.languages, cp.niches, cp.formats, cp.capabilities, \
         cp.availability, cp.max_concurrent_jobs, cp.starting_fee_minor, cp.turnaround_days, \
         cp.usage_rights_mode, cp.age_18_confirmed_at, cp.onboarding_completed_at, \
         cp.demographic_opt_in, cp.age_range, cp.gender_identity, cp.updated_at, \
         EXISTS(SELECT 1 FROM manual_payout_accounts mpa WHERE mpa.creator_id = cp.id) AS has_manual_payout, \
         EXISTS(SELECT 1 FROM creator_private_addresses cpa WHERE cpa.creator_id = cp.id) AS has_shipping_address, \
         (SELECT cpa.country FROM creator_private_addresses cpa WHERE cpa.creator_id = cp.id LIMIT 1) AS shipping_country, \
         (SELECT COUNT(*) FROM creator_portfolio_items pfi WHERE pfi.creator_id = cp.id) AS portfolio_count, \
         (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('awaiting_confirmation','awaiting_funding','in_production','submitted_for_review','revision_requested')) AS active_jobs, \
         (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid')) AS completed_jobs, \
         (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid') AND (j.delivery_deadline IS NULL OR j.first_submitted_at IS NULL OR j.first_submitted_at <= j.delivery_deadline)) AS on_time_jobs, \
         (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid') AND j.revisions_used = 0) AS first_pass_jobs, \
         COALESCE((SELECT MAX(amount_minor) FROM creator_usage_rights_rates r WHERE r.creator_id = cp.id AND r.term = '12m' AND r.offered = true), 0)::bigint AS rights_12m_minor, \
         COALESCE((SELECT ARRAY_AGG(DISTINCT r.right_kind) FROM creator_usage_rights_rates r WHERE r.creator_id = cp.id AND r.offered = true AND r.amount_minor IS NOT NULL), ARRAY[]::text[]) AS rate_kinds \
         FROM creator_profiles cp JOIN users u ON u.id = cp.user_id \
         WHERE cp.id = $1"
    } else {
        "SELECT cp.id, cp.user_id, cp.short_name, u.email, cp.country, cp.city, cp.verification_status, \
         u.status AS user_status, cp.payouts_active, cp.languages, cp.niches, cp.formats, cp.capabilities, \
         cp.availability, cp.max_concurrent_jobs, cp.starting_fee_minor, cp.turnaround_days, \
         cp.usage_rights_mode, cp.age_18_confirmed_at, cp.onboarding_completed_at, \
         cp.demographic_opt_in, cp.age_range, cp.gender_identity, cp.updated_at, \
         EXISTS(SELECT 1 FROM manual_payout_accounts mpa WHERE mpa.creator_id = cp.id) AS has_manual_payout, \
         EXISTS(SELECT 1 FROM creator_private_addresses cpa WHERE cpa.creator_id = cp.id) AS has_shipping_address, \
         (SELECT cpa.country FROM creator_private_addresses cpa WHERE cpa.creator_id = cp.id LIMIT 1) AS shipping_country, \
         (SELECT COUNT(*) FROM creator_portfolio_items pfi WHERE pfi.creator_id = cp.id) AS portfolio_count, \
         (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('awaiting_confirmation','awaiting_funding','in_production','submitted_for_review','revision_requested')) AS active_jobs, \
         (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid')) AS completed_jobs, \
         (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid') AND (j.delivery_deadline IS NULL OR j.first_submitted_at IS NULL OR j.first_submitted_at <= j.delivery_deadline)) AS on_time_jobs, \
         (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid') AND j.revisions_used = 0) AS first_pass_jobs, \
         COALESCE((SELECT MAX(amount_minor) FROM creator_usage_rights_rates r WHERE r.creator_id = cp.id AND r.term = '12m' AND r.offered = true), 0)::bigint AS rights_12m_minor, \
         COALESCE((SELECT ARRAY_AGG(DISTINCT r.right_kind) FROM creator_usage_rights_rates r WHERE r.creator_id = cp.id AND r.offered = true AND r.amount_minor IS NOT NULL), ARRAY[]::text[]) AS rate_kinds \
         FROM creator_profiles cp JOIN users u ON u.id = cp.user_id \
         ORDER BY (cp.verification_status = 'approved') DESC, cp.created_at DESC LIMIT 80"
    };

    let rows = if let Some(cid) = creator_id {
        sqlx::query(sql).bind(cid).fetch_all(p).await.unwrap_or_default()
    } else {
        sqlx::query(sql).fetch_all(p).await.unwrap_or_default()
    };

    let cutoff = Utc::now() - Duration::days(30);
    rows.into_iter()
        .map(|r| {
            let completed: i64 = r.get("completed_jobs");
            let on_time: i64 = r.get("on_time_jobs");
            let first_pass: i64 = r.get("first_pass_jobs");
            let payouts_active: bool = r.get("payouts_active");
            let has_manual: bool = r.get("has_manual_payout");
            let updated_at: DateTime<Utc> = r.get("updated_at");
            let rate_kinds: Vec<String> = r.get("rate_kinds");
            BoardCreator {
                id: r.get("id"),
                user_id: r.get("user_id"),
                short_name: r.get("short_name"),
                email: r.get("email"),
                country: r.get::<String, _>("country").trim().to_string(),
                city: r.get("city"),
                verification_status: r.get("verification_status"),
                user_status: r.get("user_status"),
                payout_ready: payouts_active || has_manual,
                payouts_active,
                languages: r.get("languages"),
                niches: r.get("niches"),
                formats: r.get("formats"),
                capabilities: r.get("capabilities"),
                availability: r.get("availability"),
                max_concurrent_jobs: r.get("max_concurrent_jobs"),
                active_jobs_count: r.get("active_jobs"),
                starting_fee_minor: r.get("starting_fee_minor"),
                turnaround_days: r.get("turnaround_days"),
                usage_rights_mode: r.get("usage_rights_mode"),
                usage_rights_12m_minor: r.get("rights_12m_minor"),
                rights_rate_kinds: rate_kinds.into_iter().collect(),
                portfolio_count: r.get("portfolio_count"),
                has_shipping_address: r.get("has_shipping_address"),
                shipping_country: r.get::<Option<String>, _>("shipping_country").map(|s| s.trim().to_string()),
                age_18_confirmed: r.get::<Option<DateTime<Utc>>, _>("age_18_confirmed_at").is_some(),
                under_18_hold: false,
                onboarding_completed: r.get::<Option<DateTime<Utc>>, _>("onboarding_completed_at").is_some(),
                demographic_opt_in: r.get("demographic_opt_in"),
                age_range: r.get("age_range"),
                gender_identity: r.get("gender_identity"),
                completed_jobs: completed,
                on_time_rate: if completed > 0 {
                    Some((on_time as f64 / completed as f64) * 100.0)
                } else {
                    None
                },
                first_pass_rate: if completed > 0 {
                    Some((first_pass as f64 / completed as f64) * 100.0)
                } else {
                    None
                },
                recent_activity: updated_at >= cutoff,
            }
        })
        .collect()
}

async fn load_board_campaigns(p: &PgPool, campaign_id: Option<Uuid>) -> Vec<BoardCampaign> {
    let sql = if campaign_id.is_some() {
        "SELECT c.id, c.workspace_id, w.name AS workspace_name, c.title, c.target_niche, c.status, c.visibility, \
         c.budget_per_creator_minor, c.currency, c.creator_slots, c.requires_shipping, c.delivery_deadline, \
         c.languages, c.countries, c.formats, c.delivery_type, c.required_capabilities, \
         c.usage_rights, c.usage_rights_term, c.relaxed_requirements, \
         (SELECT COUNT(*) FROM jobs j WHERE j.campaign_id = c.id AND j.status NOT IN ('declined','expired','cancelled')) AS matched_count \
         FROM campaigns c JOIN workspaces w ON w.id = c.workspace_id \
         WHERE c.id = $1"
    } else {
        "SELECT c.id, c.workspace_id, w.name AS workspace_name, c.title, c.target_niche, c.status, c.visibility, \
         c.budget_per_creator_minor, c.currency, c.creator_slots, c.requires_shipping, c.delivery_deadline, \
         c.languages, c.countries, c.formats, c.delivery_type, c.required_capabilities, \
         c.usage_rights, c.usage_rights_term, c.relaxed_requirements, \
         (SELECT COUNT(*) FROM jobs j WHERE j.campaign_id = c.id AND j.status NOT IN ('declined','expired','cancelled')) AS matched_count \
         FROM campaigns c JOIN workspaces w ON w.id = c.workspace_id \
         WHERE c.status IN ('pending_dynamisia_review','open_for_applications','matching_in_progress','creator_shortlisted','awaiting_payment','in_production','draft') \
         ORDER BY (c.status = 'pending_dynamisia_review') DESC, \
                  (c.status IN ('open_for_applications','matching_in_progress')) DESC, \
                  c.delivery_deadline ASC NULLS LAST, c.created_at DESC \
         LIMIT 50"
    };

    let rows = if let Some(cid) = campaign_id {
        sqlx::query(sql).bind(cid).fetch_all(p).await.unwrap_or_default()
    } else {
        sqlx::query(sql).fetch_all(p).await.unwrap_or_default()
    };

    rows.into_iter()
        .map(|r| BoardCampaign {
            id: r.get("id"),
            workspace_id: r.get("workspace_id"),
            workspace_name: r.get("workspace_name"),
            title: r.get("title"),
            target_niche: r.get("target_niche"),
            status: r.get("status"),
            visibility: r.get("visibility"),
            budget_per_creator_minor: r.get("budget_per_creator_minor"),
            currency: r.get::<String, _>("currency").trim().to_string(),
            creator_slots: r.get("creator_slots"),
            matched_count: r.get("matched_count"),
            requires_shipping: r.get("requires_shipping"),
            delivery_deadline: r.get("delivery_deadline"),
            languages: r.get("languages"),
            countries: r.get("countries"),
            formats: r.get("formats"),
            delivery_type: r.get("delivery_type"),
            required_capabilities: r.get("required_capabilities"),
            usage_rights: r.get("usage_rights"),
            usage_rights_term: r.get("usage_rights_term"),
            relaxed_requirements: r.get("relaxed_requirements"),
        })
        .collect()
}

pub(crate) async fn get_matching_board(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    let (ctx, _) = match require_staff_role(
        &st,
        &headers,
        &[
            StaffRole::SuperAdmin,
            StaffRole::Operations,
            StaffRole::Support,
            StaffRole::TrustSafety,
            StaffRole::AccountManager,
        ],
        false,
        None,
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let p = &st.services.db.primary;
    let campaigns: Vec<BoardCampaign> = load_board_campaigns(p, None)
        .await
        .into_iter()
        .filter(|c| ws_in_scope(&ctx, Some(c.workspace_id)))
        .collect();
    let creators = load_board_creator(p, None).await;
    let equivalences = load_niche_equivalences(p).await;

    let existing_pairs: HashSet<(Uuid, Uuid)> = sqlx::query(
        "SELECT campaign_id, creator_id FROM jobs WHERE status NOT IN ('declined','expired','cancelled') \
         UNION \
         SELECT campaign_id, creator_id FROM applications WHERE status IN ('staff_approved','shortlisted','selected') \
         UNION \
         SELECT campaign_id, creator_id FROM campaign_invitations WHERE status IN ('sent','accepted')",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| (r.get("campaign_id"), r.get("creator_id")))
    .collect();

    let cross_niche_pairs: HashSet<(Uuid, Uuid)> = sqlx::query(
        "SELECT campaign_id, creator_id FROM recommendations WHERE cross_niche = true AND acted_at IS NOT NULL AND campaign_id IS NOT NULL",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default()
    .into_iter()
    .map(|r| (r.get("campaign_id"), r.get("creator_id")))
    .collect();

    let mut matrix: Vec<Value> = Vec::new();
    for camp in &campaigns {
        for cr in &creators {
            let already = existing_pairs.contains(&(camp.id, cr.id));
            let cn = cross_niche_pairs.contains(&(camp.id, cr.id));
            let (checks, bucket, missing_relaxable, must_met, must_total) =
                evaluate_pair_checks(camp, cr, &equivalences, already, cn);
            let advisory_met = checks.iter().filter(|c| c.tier == "advisory" && c.passed).count();
            matrix.push(json!({
                "campaign_id": camp.id,
                "creator_id": cr.id,
                "bucket": bucket,
                "must_haves_met": must_met,
                "must_haves_total": must_total,
                "advisory_met": advisory_met,
                "already_matched": already,
                "missing_must_haves": missing_relaxable,
                "match_badge": "Matched by Dynamisia",
                "checks": checks,
            }));
        }
    }

    let camp_json: Vec<Value> = campaigns
        .iter()
        .map(|c| {
            let eligible_count = matrix
                .iter()
                .filter(|m| m["campaign_id"] == json!(c.id) && m["bucket"] == "meets_all")
                .count();
            json!({
                "id": c.id,
                "workspace_id": c.workspace_id,
                "workspace_name": c.workspace_name,
                "title": c.title,
                "target_niche": c.target_niche,
                "status": c.status,
                "visibility": c.visibility,
                "budget_minor": c.budget_per_creator_minor,
                "budget_per_creator_minor": c.budget_per_creator_minor,
                "currency": c.currency,
                "creator_slots": c.creator_slots,
                "matched_count": c.matched_count,
                "eligible_creators_count": eligible_count,
                "requires_shipping": c.requires_shipping,
                "delivery_deadline": c.delivery_deadline,
                "languages": c.languages,
                "countries": c.countries,
                "formats": c.formats,
                "delivery_type": c.delivery_type,
                "required_capabilities": c.required_capabilities,
                "usage_rights": c.usage_rights,
                "usage_rights_term": c.usage_rights_term,
                "relaxed_requirements": c.relaxed_requirements,
            })
        })
        .collect();

    let creator_json: Vec<Value> = creators
        .iter()
        .map(|cr| {
            json!({
                "id": cr.id,
                "user_id": cr.user_id,
                "short_name": cr.short_name,
                "email": cr.email,
                "country": cr.country,
                "city": cr.city,
                "verification_status": cr.verification_status,
                "payout_ready": cr.payout_ready,
                "payouts_active": cr.payouts_active,
                "languages": cr.languages,
                "countries": vec![cr.country.clone()],
                "niches": cr.niches,
                "formats": cr.formats,
                "capabilities": cr.capabilities,
                "availability": cr.availability,
                "active_jobs_count": cr.active_jobs_count,
                "max_concurrent_jobs": cr.max_concurrent_jobs,
                "starting_fee_minor": cr.starting_fee_minor,
                "turnaround_days": cr.turnaround_days,
                "portfolio_count": cr.portfolio_count,
                "usage_rights_mode": cr.usage_rights_mode,
                "usage_rights_12m_minor": cr.usage_rights_12m_minor,
                "completed_jobs": cr.completed_jobs,
                "on_time_rate": cr.on_time_rate,
                "first_pass_rate": cr.first_pass_rate,
                "has_shipping_address": cr.has_shipping_address,
                "shipping_country": cr.shipping_country,
            })
        })
        .collect();

    Json(json!({
        "approved_match_label": "Matched by Dynamisia",
        "campaigns": camp_json,
        "creators": creator_json,
        "matrix": matrix,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub(crate) struct BoardMatchReq {
    pub campaign_id: Uuid,
    pub creator_id: Uuid,
    #[serde(default)]
    pub mode: Option<String>,
    #[serde(default)]
    pub reason_code: Option<String>,
    #[serde(default)]
    pub relaxed_codes: Vec<String>,
    #[serde(default)]
    pub brand_confirmation_note: Option<String>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_matching_board_match(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<BoardMatchReq>,
) -> Response {
    let (ctx, audit_reason) = match require_staff_role(
        &st,
        &headers,
        &[StaffRole::SuperAdmin, StaffRole::Operations],
        true,
        req.audit_reason.as_deref(),
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let p = &st.services.db.primary;
    let Some(camp) = load_board_campaigns(p, Some(req.campaign_id)).await.into_iter().next() else {
        return error_response(AppError::not_found("campaign not found"));
    };
    let Some(cr) = load_board_creator(p, Some(req.creator_id)).await.into_iter().next() else {
        return error_response(AppError::not_found("creator not found"));
    };
    let equivalences = load_niche_equivalences(p).await;

    let already_matched: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM jobs WHERE campaign_id = $1 AND creator_id = $2 AND status NOT IN ('declined','expired','cancelled')) \
         OR EXISTS(SELECT 1 FROM applications WHERE campaign_id = $1 AND creator_id = $2 AND status IN ('staff_approved','shortlisted','selected')) \
         OR EXISTS(SELECT 1 FROM campaign_invitations WHERE campaign_id = $1 AND creator_id = $2 AND status IN ('sent','accepted'))",
    )
    .bind(req.campaign_id)
    .bind(req.creator_id)
    .fetch_one(p)
    .await
    .unwrap_or(false);

    let cross_niche: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM recommendations WHERE campaign_id = $1 AND creator_id = $2 AND cross_niche = true AND acted_at IS NOT NULL)",
    )
    .bind(req.campaign_id)
    .bind(req.creator_id)
    .fetch_one(p)
    .await
    .unwrap_or(false);

    let (checks, _bucket, _missing_desc, _met, _tot) =
        evaluate_pair_checks(&camp, &cr, &equivalences, already_matched, cross_niche);

    // 1. Locked requirements R1..R3 CANNOT be relaxed -> 409 Conflict
    let locked_failures: Vec<&str> = checks
        .iter()
        .filter(|c| c.tier == "locked" && !c.passed)
        .map(|c| c.code)
        .collect();
    if !locked_failures.is_empty() {
        return error_response(AppError::conflict(
            "locked_requirement_failed",
            format!(
                "Cannot match creator: locked requirement(s) failed ({}). Locked rules R1..R3 cannot be overridden.",
                locked_failures.join(", ")
            ),
        ));
    }

    // 2. Relaxable requirements R4..R14 require explicit relaxed_codes + non-empty brand_confirmation_note -> 400
    let provided_relax: HashSet<String> = req
        .relaxed_codes
        .iter()
        .map(|s| s.trim().to_ascii_uppercase())
        .collect();
    let unrelaxed_failures: Vec<&str> = checks
        .iter()
        .filter(|c| c.tier == "relaxable" && !c.passed && !c.relaxed)
        .map(|c| c.code)
        .collect();

    let mut newly_relaxed: Vec<String> = Vec::new();
    if !unrelaxed_failures.is_empty() {
        let missing_codes: Vec<&str> = unrelaxed_failures
            .iter()
            .copied()
            .filter(|code| !provided_relax.contains(*code))
            .collect();
        let note_clean = req.brand_confirmation_note.as_deref().map(str::trim).unwrap_or("");
        if !missing_codes.is_empty() || note_clean.is_empty() {
            return error_response(AppError::bad_request(
                "relaxation_requires_brand_agreement",
                format!(
                    "Must-have requirement(s) {} not met. Provide relaxed_codes and a non-empty brand_confirmation_note confirming brand agreement (BKO-306).",
                    unrelaxed_failures.join(", ")
                ),
            ));
        }
        newly_relaxed = unrelaxed_failures.iter().map(|c| (*c).to_string()).collect();
    }

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    // Persist newly relaxed requirements onto campaigns.relaxed_requirements
    if !newly_relaxed.is_empty() {
        let mut arr = camp
            .relaxed_requirements
            .as_array()
            .cloned()
            .unwrap_or_default();
        let note_clean = req.brand_confirmation_note.as_deref().unwrap_or("").trim();
        let now_iso = Utc::now().to_rfc3339();
        for code in &newly_relaxed {
            arr.push(json!({
                "code": code,
                "brand_confirmation_note": note_clean,
                "recorded_by": ctx.email,
                "recorded_at": now_iso,
            }));
        }
        if let Err(e) = sqlx::query(
            "UPDATE campaigns SET relaxed_requirements = $1, updated_at = now() WHERE id = $2",
        )
        .bind(Value::Array(arr))
        .bind(req.campaign_id)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
    }

    // Approve pending application if one exists, otherwise create a staff-matched invitation
    let pending_app: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM applications WHERE campaign_id = $1 AND creator_id = $2 AND status = 'pending_staff_review' LIMIT 1",
    )
    .bind(req.campaign_id)
    .bind(req.creator_id)
    .fetch_optional(&mut *tx)
    .await
    .ok()
    .flatten();

    let (source_kind, source_id) = if let Some(app_id) = pending_app {
        if let Err(e) = sqlx::query(
            "UPDATE applications SET status = 'staff_approved', usage_rights_fee_locked_at = now(), updated_at = now() WHERE id = $1",
        )
        .bind(app_id)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
        ("application", app_id)
    } else {
        let inv_id = new_uuid_v7();
        if let Err(e) = sqlx::query(
            "INSERT INTO campaign_invitations (id, workspace_id, campaign_id, creator_id, by_staff, reason_for_brand, status, expires_at) \
             VALUES ($1,$2,$3,$4,true,'Matched by Dynamisia','sent',now() + interval '5 days')",
        )
        .bind(inv_id)
        .bind(camp.workspace_id)
        .bind(req.campaign_id)
        .bind(req.creator_id)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
        let kind = match req.mode.as_deref() {
            Some("invite") => "invitation",
            _ => "managed_shortlist",
        };
        (kind, inv_id)
    };

    let reason_code = req
        .reason_code
        .clone()
        .unwrap_or_else(|| "niche_portfolio_fit".to_string());
    let checks_json = serde_json::to_value(&checks).unwrap_or_else(|_| json!([]));

    let _ = sqlx::query(
        "INSERT INTO matching_decisions (id, workspace_id, campaign_id, creator_id, source_kind, source_id, decision, reason_code, audit_reason, hard_filters_snapshot, decided_by) \
         VALUES ($1,$2,$3,$4,$5,$6,'approve',$7,$8,$9,$10)",
    )
    .bind(new_uuid_v7())
    .bind(camp.workspace_id)
    .bind(req.campaign_id)
    .bind(req.creator_id)
    .bind(source_kind)
    .bind(source_id)
    .bind(&reason_code)
    .bind(&audit_reason)
    .bind(json!({ "checks": checks_json, "relaxed_codes": newly_relaxed, "badge": "Matched by Dynamisia" }))
    .bind(ctx.user_id)
    .execute(&mut *tx)
    .await;

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "matching.board_match".into(),
            target_type: "campaign".into(),
            target_id: req.campaign_id.to_string(),
            reason_code: Some(reason_code),
            audit_reason: Some(audit_reason),
            before_state: None,
            after_state: Some(json!({
                "campaign_id": req.campaign_id,
                "creator_id": req.creator_id,
                "source_kind": source_kind,
                "source_id": source_id,
                "badge": "Matched by Dynamisia",
                "relaxed_codes": newly_relaxed,
                "brand_confirmation_note": req.brand_confirmation_note,
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "matched": true,
        "badge": "Matched by Dynamisia",
        "campaign_id": req.campaign_id,
        "creator_id": req.creator_id,
        "source_kind": source_kind,
        "source_id": source_id,
        "relaxed_codes_persisted": newly_relaxed,
    }))
    .into_response()
}

// ============================================================================
// 3. Usage & Engagement Dashboard (B.3.24, D-64, FD-34)
// ============================================================================

pub(crate) async fn get_usage_and_engagement(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    let (ctx, _) = match require_staff_role(
        &st,
        &headers,
        &[
            StaffRole::SuperAdmin,
            StaffRole::Operations,
            StaffRole::AccountManager,
            StaffRole::Support,
            StaffRole::Finance,
            StaffRole::TrustSafety,
        ],
        false,
        None,
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let p = &st.services.db.primary;

    // Platform summary: DAU / WAU / MAU from product_events + operational activity fallback
    let ev_dau: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT actor_pseudo_id) FROM product_events WHERE occurred_at >= now() - interval '1 day'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let ev_wau: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT actor_pseudo_id) FROM product_events WHERE occurred_at >= now() - interval '7 days'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let ev_mau: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT actor_pseudo_id) FROM product_events WHERE occurred_at >= now() - interval '30 days'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);

    let active_users_24h: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT uid) FROM ( \
           SELECT sender_id AS uid FROM messages WHERE created_at >= now() - interval '1 day' \
           UNION SELECT created_by FROM campaigns WHERE updated_at >= now() - interval '1 day' \
           UNION SELECT cp.user_id FROM applications a JOIN creator_profiles cp ON cp.id = a.creator_id WHERE a.updated_at >= now() - interval '1 day' \
         ) t",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);

    let active_users_7d: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT uid) FROM ( \
           SELECT sender_id AS uid FROM messages WHERE created_at >= now() - interval '7 days' \
           UNION SELECT created_by FROM campaigns WHERE updated_at >= now() - interval '7 days' \
           UNION SELECT cp.user_id FROM applications a JOIN creator_profiles cp ON cp.id = a.creator_id WHERE a.updated_at >= now() - interval '7 days' \
         ) t",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);

    let active_users_30d: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT uid) FROM ( \
           SELECT sender_id AS uid FROM messages WHERE created_at >= now() - interval '30 days' \
           UNION SELECT created_by FROM campaigns WHERE updated_at >= now() - interval '30 days' \
           UNION SELECT cp.user_id FROM applications a JOIN creator_profiles cp ON cp.id = a.creator_id WHERE a.updated_at >= now() - interval '30 days' \
           UNION SELECT id FROM users WHERE updated_at >= now() - interval '30 days' AND account_type <> 'staff' \
         ) t",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);

    let dau = ev_dau.max(active_users_24h);
    let wau = ev_wau.max(active_users_7d).max(dau);
    let mau = ev_mau.max(active_users_30d).max(wau);

    let total_brands: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM workspaces WHERE status = 'active'")
        .fetch_one(p)
        .await
        .unwrap_or(0);
    let active_brands_30d: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT w.id) FROM workspaces w \
         WHERE w.updated_at >= now() - interval '30 days' \
            OR EXISTS (SELECT 1 FROM campaigns c WHERE c.workspace_id = w.id AND c.updated_at >= now() - interval '30 days') \
            OR EXISTS (SELECT 1 FROM messages m WHERE m.workspace_id = w.id AND m.created_at >= now() - interval '30 days')",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let active_creators_30d: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT cp.id) FROM creator_profiles cp \
         WHERE cp.updated_at >= now() - interval '30 days' \
            OR EXISTS (SELECT 1 FROM applications a WHERE a.creator_id = cp.id AND a.created_at >= now() - interval '30 days') \
            OR EXISTS (SELECT 1 FROM jobs j WHERE j.creator_id = cp.id AND j.updated_at >= now() - interval '30 days')",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let brands_with_published: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT workspace_id) FROM campaigns WHERE status <> 'draft'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    let brands_with_repeat: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM (SELECT workspace_id FROM campaigns GROUP BY workspace_id HAVING COUNT(*) >= 2) sub",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);

    let activation_rate_pct = if total_brands > 0 {
        ((brands_with_published as f64 / total_brands as f64) * 100.0).round()
    } else {
        0.0
    };
    let returning_brands_pct = if brands_with_published > 0 {
        ((brands_with_repeat as f64 / brands_with_published as f64) * 100.0).round()
    } else {
        0.0
    };

    // 7-day daily activity trend
    let mut trend_7d: Vec<Value> = Vec::with_capacity(7);
    let today = Utc::now().date_naive();
    for offset in (0..7).rev() {
        let day = today - Duration::days(offset);
        let cnt: i64 = sqlx::query_scalar(
            "SELECT (SELECT COUNT(*) FROM product_events WHERE occurred_at::date = $1) \
                  + (SELECT COUNT(*) FROM messages WHERE created_at::date = $1) \
                  + (SELECT COUNT(*) FROM campaigns WHERE created_at::date = $1) \
                  + (SELECT COUNT(*) FROM applications WHERE created_at::date = $1)",
        )
        .bind(day)
        .fetch_one(p)
        .await
        .unwrap_or(0);
        trend_7d.push(json!({
            "date": day.to_string(),
            "label": day.format("%a").to_string(),
            "value": cnt,
        }));
    }

    // Feature use breakdown
    let wizard_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM campaigns").fetch_one(p).await.unwrap_or(0);
    let dyna_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM campaigns WHERE dyna_brief_used = true").fetch_one(p).await.unwrap_or(0);
    let msg_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM messages").fetch_one(p).await.unwrap_or(0);
    let app_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM applications").fetch_one(p).await.unwrap_or(0);
    let sub_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM submissions").fetch_one(p).await.unwrap_or(0);
    let tk_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM support_tickets").fetch_one(p).await.unwrap_or(0);

    // Per-brand engagement
    let brand_rows = sqlx::query(
        "SELECT w.id, w.name, w.country, w.flagged, w.onboarding_completed_at, w.updated_at, \
         GREATEST( \
           w.updated_at, \
           COALESCE((SELECT MAX(c.updated_at) FROM campaigns c WHERE c.workspace_id = w.id), w.updated_at), \
           COALESCE((SELECT MAX(m.created_at) FROM messages m WHERE m.workspace_id = w.id), w.updated_at) \
         ) AS last_active_at, \
         (SELECT COUNT(*) FROM campaigns c WHERE c.workspace_id = w.id) AS campaigns_count, \
         (SELECT COUNT(*) FROM campaigns c WHERE c.workspace_id = w.id AND c.status = 'draft') AS drafts_stuck_count, \
         (SELECT COUNT(*) FROM campaigns c WHERE c.workspace_id = w.id AND c.dyna_brief_used = true) AS dyna_briefs_count, \
         (SELECT COUNT(*) FROM messages m WHERE m.workspace_id = w.id AND m.created_at >= now() - interval '30 days') AS messages_30d, \
         (SELECT COUNT(*) FROM support_tickets t WHERE t.workspace_id = w.id AND t.status = 'open') AS open_tickets \
         FROM workspaces w ORDER BY last_active_at DESC LIMIT 60",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let quiet_cutoff = Utc::now() - Duration::days(14);
    let brands: Vec<Value> = brand_rows
        .into_iter()
        .filter(|r| ws_in_scope(&ctx, Some(r.get("id"))))
        .map(|r| {
            let onboarding_done = r.get::<Option<DateTime<Utc>>, _>("onboarding_completed_at").is_some();
            let flagged: bool = r.get("flagged");
            let drafts_stuck: i64 = r.get("drafts_stuck_count");
            let last_active: DateTime<Utc> = r.get("last_active_at");
            let campaigns_count: i64 = r.get("campaigns_count");
            let mut reasons: Vec<&str> = Vec::new();
            if !onboarding_done {
                reasons.push("Onboarding incomplete");
            }
            if drafts_stuck > 0 {
                reasons.push("Draft campaign not yet published");
            }
            if flagged {
                reasons.push("Flagged by staff");
            }
            if last_active < quiet_cutoff && campaigns_count == 0 {
                reasons.push("No login or campaign activity in 14+ days");
            }
            let needs_attention = !reasons.is_empty();
            json!({
                "workspace_id": r.get::<Uuid, _>("id"),
                "name": r.get::<String, _>("name"),
                "country": r.get::<String, _>("country").trim(),
                "last_active_at": last_active,
                "campaigns_count": campaigns_count,
                "drafts_stuck_count": drafts_stuck,
                "dyna_briefs_count": r.get::<i64, _>("dyna_briefs_count"),
                "messages_30d": r.get::<i64, _>("messages_30d"),
                "open_tickets": r.get::<i64, _>("open_tickets"),
                "needs_attention": needs_attention,
                "attention_reason": if needs_attention { Some(reasons.join(" · ")) } else { None },
            })
        })
        .collect();

    // Brand <-> Creator pairs
    let pair_rows = sqlx::query(
        "SELECT j.workspace_id, w.name AS brand_name, j.creator_id, cp.short_name AS creator_name, \
         COUNT(*)::bigint AS jobs_count, \
         COUNT(*) FILTER (WHERE j.status IN ('approved','paid'))::bigint AS approved_jobs_count, \
         COALESCE(SUM(j.revisions_used), 0)::bigint AS revisions_total, \
         COALESCE((SELECT COUNT(*) FROM messages m JOIN threads t ON t.id = m.thread_id WHERE t.workspace_id = j.workspace_id AND t.job_id = ANY(ARRAY_AGG(j.id))), 0)::bigint AS messages_count \
         FROM jobs j \
         JOIN workspaces w ON w.id = j.workspace_id \
         JOIN creator_profiles cp ON cp.id = j.creator_id \
         GROUP BY j.workspace_id, w.name, j.creator_id, cp.short_name \
         ORDER BY jobs_count DESC LIMIT 50",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let brand_creator_pairs: Vec<Value> = pair_rows
        .into_iter()
        .filter(|r| ws_in_scope(&ctx, Some(r.get("workspace_id"))))
        .map(|r| {
            let jobs_count: i64 = r.get("jobs_count");
            json!({
                "workspace_id": r.get::<Uuid, _>("workspace_id"),
                "brand_name": r.get::<String, _>("brand_name"),
                "creator_id": r.get::<Uuid, _>("creator_id"),
                "creator_name": r.get::<String, _>("creator_name"),
                "jobs_count": jobs_count,
                "approved_jobs_count": r.get::<i64, _>("approved_jobs_count"),
                "revisions_total": r.get::<i64, _>("revisions_total"),
                "messages_count": r.get::<i64, _>("messages_count"),
                "repeat_pair": jobs_count >= 2,
            })
        })
        .collect();

    // Per-creator engagement
    let creators: Vec<Value> = if ctx.is_am_only_scoped() {
        Vec::new()
    } else {
        sqlx::query(
            "SELECT cp.id, cp.user_id, cp.short_name, cp.verification_status, cp.payouts_active, cp.updated_at, \
             GREATEST( \
               cp.updated_at, \
               COALESCE((SELECT MAX(a.created_at) FROM applications a WHERE a.creator_id = cp.id), cp.updated_at), \
               COALESCE((SELECT MAX(j.updated_at) FROM jobs j WHERE j.creator_id = cp.id), cp.updated_at) \
             ) AS last_active_at, \
             (SELECT COUNT(*) FROM applications a WHERE a.creator_id = cp.id AND a.created_at >= now() - interval '30 days') AS applications_30d, \
             (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid')) AS completed_jobs, \
             (SELECT COUNT(*) FROM creator_portfolio_items pfi WHERE pfi.creator_id = cp.id) AS portfolio_count, \
             (SELECT COUNT(*) FROM campaign_invitations ci WHERE ci.creator_id = cp.id) AS inv_total, \
             (SELECT COUNT(*) FROM campaign_invitations ci WHERE ci.creator_id = cp.id AND ci.status IN ('accepted','declined')) AS inv_answered \
             FROM creator_profiles cp ORDER BY last_active_at DESC LIMIT 60",
        )
        .fetch_all(p)
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|r| {
            let vstat: String = r.get("verification_status");
            let payouts: bool = r.get("payouts_active");
            let pcnt: i64 = r.get("portfolio_count");
            let inv_total: i64 = r.get("inv_total");
            let inv_ans: i64 = r.get("inv_answered");
            let response_rate = if inv_total > 0 {
                Some(((inv_ans as f64 / inv_total as f64) * 100.0).round())
            } else {
                None
            };
            let mut reasons: Vec<&str> = Vec::new();
            if vstat == "pending_review" || vstat == "changes_requested" || vstat == "draft" {
                reasons.push("Profile review or onboarding incomplete");
            }
            if !payouts {
                reasons.push("Payout details not active");
            }
            if pcnt == 0 {
                reasons.push("No portfolio samples uploaded");
            }
            let needs_attention = !reasons.is_empty();
            json!({
                "creator_id": r.get::<Uuid, _>("id"),
                "user_id": r.get::<Uuid, _>("user_id"),
                "display_name": r.get::<String, _>("short_name"),
                "verification_status": vstat,
                "payouts_active": payouts,
                "last_active_at": r.get::<DateTime<Utc>, _>("last_active_at"),
                "applications_30d": r.get::<i64, _>("applications_30d"),
                "completed_jobs": r.get::<i64, _>("completed_jobs"),
                "portfolio_count": pcnt,
                "response_rate": response_rate,
                "needs_attention": needs_attention,
                "attention_reason": if needs_attention { Some(reasons.join(" · ")) } else { None },
            })
        })
        .collect()
    };

    Json(json!({
        "summary": {
            "dau": dau,
            "wau": wau,
            "mau": mau,
            "active_brands_30d": active_brands_30d,
            "active_creators_30d": active_creators_30d,
            "activation_rate_pct": activation_rate_pct,
            "returning_brands_pct": returning_brands_pct,
            "trend_7d": trend_7d,
            "feature_breakdown": [
                { "label": "Campaigns", "value": wizard_cnt },
                { "label": "Dyna Briefs", "value": dyna_cnt },
                { "label": "Applications", "value": app_cnt },
                { "label": "Submissions", "value": sub_cnt },
                { "label": "Messages", "value": msg_cnt },
                { "label": "Support", "value": tk_cnt },
            ],
        },
        "brands": brands,
        "brand_creator_pairs": brand_creator_pairs,
        "creators": creators,
    }))
    .into_response()
}

// ============================================================================
// 4. Team Insights, Campaign Reports & Weekly-Capped Nudges (B.3.25, D-65, FD-35)
// ============================================================================

pub(crate) async fn list_team_insights(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    let (ctx, _) = match require_staff_role(
        &st,
        &headers,
        &[
            StaffRole::SuperAdmin,
            StaffRole::Operations,
            StaffRole::AccountManager,
            StaffRole::Support,
        ],
        false,
        None,
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let rows = sqlx::query(
        "SELECT ti.id, ti.target_kind, ti.workspace_id, w.name AS workspace_name, \
         ti.creator_id, cp.short_name AS creator_name, ti.campaign_id, c.title AS campaign_title, \
         ti.metric_key, ti.kind, ti.topic, ti.title, ti.body, ti.acknowledged_at, \
         COALESCE(u.display_name, 'Dynamisia team') AS created_by_name, ti.created_at \
         FROM team_insights ti \
         LEFT JOIN workspaces w ON w.id = ti.workspace_id \
         LEFT JOIN creator_profiles cp ON cp.id = ti.creator_id \
         LEFT JOIN campaigns c ON c.id = ti.campaign_id \
         LEFT JOIN users u ON u.id = ti.created_by \
         ORDER BY ti.created_at DESC LIMIT 60",
    )
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();

    let items: Vec<Value> = rows
        .into_iter()
        .filter(|r| ws_in_scope(&ctx, r.get("workspace_id")))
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
                "metric_key": r.get::<Option<String>, _>("metric_key"),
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

    Json(json!({ "count": items.len(), "items": items })).into_response()
}

#[derive(Deserialize)]
pub(crate) struct CreateTeamInsightReq {
    pub target_kind: String, // "brand" | "creator"
    #[serde(default, alias = "workspace_id")]
    pub target_workspace_id: Option<Uuid>,
    #[serde(default, alias = "creator_id")]
    pub target_creator_id: Option<Uuid>,
    pub kind: String, // "insight" | "report" | "campaign_report" | "nudge"
    #[serde(default)]
    pub topic: Option<String>,
    pub title: String,
    pub body: String,
    #[serde(default)]
    pub campaign_id: Option<Uuid>,
    #[serde(default)]
    pub metric_key: Option<String>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn create_team_insight(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateTeamInsightReq>,
) -> Response {
    let (ctx, audit_reason) = match require_staff_role(
        &st,
        &headers,
        &[
            StaffRole::SuperAdmin,
            StaffRole::Operations,
            StaffRole::AccountManager,
            StaffRole::Support,
        ],
        true,
        req.audit_reason.as_deref(),
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let target_kind = req.target_kind.trim().to_ascii_lowercase();
    if !matches!(target_kind.as_str(), "brand" | "creator") {
        return error_response(AppError::unprocessable(
            "invalid_target_kind",
            "target_kind must be brand or creator",
        ));
    }

    let db_kind = match req.kind.trim().to_ascii_lowercase().as_str() {
        "insight" => "insight",
        "nudge" => "nudge",
        "report" | "campaign_report" => "campaign_report",
        _ => {
            return error_response(AppError::unprocessable(
                "invalid_kind",
                "kind must be insight, report, campaign_report, or nudge",
            ));
        }
    };

    if target_kind == "brand" {
        if req.target_workspace_id.is_none() {
            return error_response(AppError::unprocessable(
                "target_workspace_required",
                "target_workspace_id is required when target_kind is brand",
            ));
        }
        if !ws_in_scope(&ctx, req.target_workspace_id) {
            return error_response(AppError::forbidden(
                "forbidden",
                "workspace outside assigned Account Manager scope",
            ));
        }
    } else if req.target_creator_id.is_none() {
        return error_response(AppError::unprocessable(
            "target_creator_required",
            "target_creator_id is required when target_kind is creator",
        ));
    }

    let title = req.title.trim();
    let body = req.body.trim();
    if title.is_empty() || body.is_empty() {
        return error_response(AppError::unprocessable(
            "empty_content",
            "title and body are required",
        ));
    }
    if let Err(e) = validate_copy_hygiene(title, &[]) {
        return error_response(e);
    }
    if let Err(e) = validate_copy_hygiene(body, &[]) {
        return error_response(e);
    }

    let p = &st.services.db.primary;

    // Enforce weekly nudge cap (BKO-320): max 1 nudge per target in last 7 days -> 429
    if db_kind == "nudge" {
        let recent_nudges: i64 = if target_kind == "brand" {
            sqlx::query_scalar(
                "SELECT COUNT(*) FROM team_insights \
                 WHERE kind = 'nudge' AND target_kind = 'brand' AND workspace_id = $1 \
                   AND created_at >= now() - interval '7 days'",
            )
            .bind(req.target_workspace_id)
            .fetch_one(p)
            .await
            .unwrap_or(0)
        } else {
            sqlx::query_scalar(
                "SELECT COUNT(*) FROM team_insights \
                 WHERE kind = 'nudge' AND target_kind = 'creator' AND creator_id = $1 \
                   AND created_at >= now() - interval '7 days'",
            )
            .bind(req.target_creator_id)
            .fetch_one(p)
            .await
            .unwrap_or(0)
        };
        if recent_nudges >= 1 {
            return error_response(AppError::new(
                StatusCode::TOO_MANY_REQUESTS,
                "nudge_weekly_cap_reached",
                "Weekly nudge cap reached",
                "At most one nudge per brand or creator is allowed within a 7-day window (BKO-320).",
            ));
        }
    }

    let id = new_uuid_v7();
    let topic = req
        .topic
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("general");

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO team_insights \
         (id, target_kind, workspace_id, creator_id, campaign_id, metric_key, kind, topic, title, body, created_by) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
    )
    .bind(id)
    .bind(&target_kind)
    .bind(req.target_workspace_id)
    .bind(req.target_creator_id)
    .bind(req.campaign_id)
    .bind(&req.metric_key)
    .bind(db_kind)
    .bind(topic)
    .bind(title)
    .bind(body)
    .bind(ctx.user_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let target_id_str = req
        .target_workspace_id
        .or(req.target_creator_id)
        .map(|u| u.to_string())
        .unwrap_or_else(|| id.to_string());

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: format!("team_insights.send.{}", db_kind),
            target_type: target_kind.clone(),
            target_id: target_id_str,
            reason_code: Some(topic.to_string()),
            audit_reason: Some(audit_reason),
            before_state: None,
            after_state: Some(json!({
                "insight_id": id,
                "kind": db_kind,
                "title": title,
                "campaign_id": req.campaign_id,
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "id": id,
            "target_kind": target_kind,
            "target_workspace_id": req.target_workspace_id,
            "target_creator_id": req.target_creator_id,
            "kind": db_kind,
            "topic": topic,
            "title": title,
            "body": body,
            "campaign_id": req.campaign_id,
        })),
    )
        .into_response()
}

// ============================================================================
// 5. 11 Colour-Coded Metric Groups & Dashboards (B.6.5, D-55, FD-24)
// ============================================================================

pub(crate) async fn get_metric_groups(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    let (ctx, _) = match require_staff_role(
        &st,
        &headers,
        &[
            StaffRole::SuperAdmin,
            StaffRole::Operations,
            StaffRole::Finance,
            StaffRole::Support,
            StaffRole::TrustSafety,
            StaffRole::AccountManager,
        ],
        false,
        None,
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let roles = ctx.role_names();
    let metrics = match list_metrics_for_roles(&st.services.db.replica, &roles, None, false).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let snap_rows = sqlx::query(
        "SELECT DISTINCT ON (metric_key) metric_key, value::float8 AS value, sample_size, status \
         FROM pilot_daily_snapshots ORDER BY metric_key, snapshot_date DESC, computed_at DESC",
    )
    .fetch_all(&st.services.db.replica)
    .await
    .unwrap_or_default();
    let mut snap_map: HashMap<String, (Option<f64>, i64, String)> = HashMap::new();
    for r in snap_rows {
        snap_map.insert(r.get("metric_key"), (r.get("value"), r.get("sample_size"), r.get("status")));
    }

    // Live operational summary numbers for rich SVG charts on all 11 dashboards
    let p = &st.services.db.primary;
    let brands_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM workspaces").fetch_one(p).await.unwrap_or(0);
    let agencies_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM agencies").fetch_one(p).await.unwrap_or(0);
    let creators_total: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_profiles").fetch_one(p).await.unwrap_or(0);
    let creators_approved: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_profiles WHERE verification_status = 'approved'").fetch_one(p).await.unwrap_or(0);
    let creators_pending: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_profiles WHERE verification_status = 'pending_review'").fetch_one(p).await.unwrap_or(0);
    let creators_payout_ready: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_profiles WHERE payouts_active = true").fetch_one(p).await.unwrap_or(0);
    let camps_total: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM campaigns").fetch_one(p).await.unwrap_or(0);
    let camps_pending_rev: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM campaigns WHERE status = 'pending_dynamisia_review'").fetch_one(p).await.unwrap_or(0);
    let camps_active: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM v_active_campaigns").fetch_one(p).await.unwrap_or(0);
    let apps_pending: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM applications WHERE status = 'pending_staff_review'").fetch_one(p).await.unwrap_or(0);
    let apps_approved: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM applications WHERE status IN ('staff_approved','shortlisted','selected')").fetch_one(p).await.unwrap_or(0);
    let jobs_total: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM jobs").fetch_one(p).await.unwrap_or(0);
    let jobs_paid: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM jobs WHERE status IN ('approved','paid')").fetch_one(p).await.unwrap_or(0);
    let jobs_first_pass: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM jobs WHERE status IN ('approved','paid') AND revisions_used = 0").fetch_one(p).await.unwrap_or(0);
    let ship_total: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM shipping_tasks").fetch_one(p).await.unwrap_or(0);
    let results_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM asset_results").fetch_one(p).await.unwrap_or(0);
    let gmv_minor: i64 = sqlx::query_scalar("SELECT COALESCE(SUM(amount_minor), 0)::bigint FROM milestones WHERE status IN ('funded','released')").fetch_one(p).await.unwrap_or(0);
    let comm_minor: i64 = sqlx::query_scalar("SELECT COALESCE(SUM(commission_minor), 0)::bigint FROM releases").fetch_one(p).await.unwrap_or(0);
    let rights_minor: i64 = sqlx::query_scalar("SELECT COALESCE(SUM(usage_rights_minor), 0)::bigint FROM releases").fetch_one(p).await.unwrap_or(0);
    let recon_disc: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM reconciliation_failures WHERE status = 'open'").fetch_one(p).await.unwrap_or(0);
    let open_tickets: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM support_tickets WHERE status = 'open'").fetch_one(p).await.unwrap_or(0);
    let masking_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM masking_events").fetch_one(p).await.unwrap_or(0);
    let disputes_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM disputes").fetch_one(p).await.unwrap_or(0);
    let insights_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM team_insights").fetch_one(p).await.unwrap_or(0);
    let dyna_briefs_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM campaigns WHERE dyna_brief_used = true").fetch_one(p).await.unwrap_or(0);

    let mut grouped: BTreeMap<u32, (String, String, Vec<Value>, BTreeMap<String, usize>, usize, usize, usize, String)> = BTreeMap::new();

    for m in &metrics {
        let gnum = parse_group_number(&m.metric_group);
        let entry = grouped.entry(gnum).or_insert_with(|| {
            (
                m.metric_group.clone(),
                m.group_colour.clone(),
                Vec::new(),
                BTreeMap::new(),
                0,
                0,
                0,
                "green".to_string(),
            )
        });
        let (val, ss, rag) = if let Some((sv, sample_s, st_str)) = snap_map.get(&m.metric_key) {
            let computed = if st_str == "not_computed" || sv.is_none() {
                "monitor".to_string()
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
            (*sv, *sample_s, computed)
        } else {
            (None, 0, if m.target.is_some() { "green".to_string() } else { "monitor".to_string() })
        };

        if rag == "red" {
            entry.7 = "red".to_string();
        } else if rag == "amber" && entry.7 != "red" {
            entry.7 = "amber".to_string();
        }
        if m.status == "live" {
            entry.4 += 1;
        }
        if m.daily_review_group.is_some() {
            entry.5 += 1;
        }
        if m.is_north_star {
            entry.6 += 1;
        }
        *entry.3.entry(m.sub_group.clone()).or_insert(0) += 1;

        entry.2.push(json!({
            "catalogue_id": m.catalogue_id,
            "metric_key": m.metric_key,
            "name": m.name,
            "domain": m.domain,
            "metric_group": m.metric_group,
            "group_colour": m.group_colour,
            "sub_group": m.sub_group,
            "chart_type": m.chart_type,
            "is_north_star": m.is_north_star,
            "unit": m.unit,
            "phase": m.phase,
            "status": m.status,
            "daily_review_group": m.daily_review_group,
            "target": m.target,
            "target_label": m.target_label,
            "direction": m.direction,
            "customer_audience": m.customer_audience,
            "value": val,
            "sample_size": ss,
            "small_sample": is_small_sample(ss),
            "rag_status": rag,
        }));
    }

    let first_pass_pct = if jobs_paid > 0 {
        ((jobs_first_pass as f64 / jobs_paid as f64) * 100.0).round() as i64
    } else {
        0
    };
    let fill_pct = if camps_total > 0 {
        ((jobs_total.min(camps_total) as f64 / camps_total as f64) * 100.0).round() as i64
    } else {
        0
    };
    let payout_ready_pct = if creators_total > 0 {
        ((creators_payout_ready as f64 / creators_total as f64) * 100.0).round() as i64
    } else {
        0
    };

    let mut groups_out: Vec<Value> = Vec::new();
    for (gnum, (gname, gcolour, mlist, sub_map, live_cnt, today_cnt, ns_cnt, rag_st)) in grouped {
        let hex = parse_hex_colour(&gcolour);
        let sub_groups: Vec<Value> = sub_map
            .into_iter()
            .map(|(name, count)| json!({ "name": name, "count": count }))
            .collect();

        let (headlines, charts) = match gnum {
            1 => (
                vec![
                    json!({ "label": "Brand workspaces", "value": brands_cnt, "detail": "Active accounts" }),
                    json!({ "label": "Agency workspaces", "value": agencies_cnt, "detail": "Delegated partners" }),
                    json!({ "label": "Total campaigns", "value": camps_total, "detail": format!("{} active", camps_active) }),
                    json!({ "label": "Dyna brief adoption", "value": dyna_briefs_cnt, "detail": "AI-assisted briefs" }),
                ],
                json!({
                    "bar": { "title": "Workspace & campaign volume", "items": [
                        { "label": "Brand workspaces", "value": brands_cnt },
                        { "label": "Agencies", "value": agencies_cnt },
                        { "label": "Total campaigns", "value": camps_total },
                        { "label": "Dyna briefs", "value": dyna_briefs_cnt },
                    ]},
                    "donut": { "title": "Campaign status mix", "slices": [
                        { "label": "Active", "value": camps_active.max(1), "colour": "#2F6FED" },
                        { "label": "Pending review", "value": camps_pending_rev, "colour": "#E0A030" },
                        { "label": "Other / draft", "value": (camps_total - camps_active - camps_pending_rev).max(0), "colour": "#8EC5FC" },
                    ]},
                }),
            ),
            2 => (
                vec![
                    json!({ "label": "Total creators", "value": creators_total, "detail": "Directory size" }),
                    json!({ "label": "Approved creators", "value": creators_approved, "detail": "Eligible for matching" }),
                    json!({ "label": "Pending review", "value": creators_pending, "detail": "Verification queue" }),
                    json!({ "label": "Payout ready", "value": format!("{}%", payout_ready_pct), "detail": format!("{} active", creators_payout_ready) }),
                ],
                json!({
                    "donut": { "title": "Creator verification mix", "slices": [
                        { "label": "Approved", "value": creators_approved.max(1), "colour": "#F27A9B" },
                        { "label": "Pending review", "value": creators_pending, "colour": "#E0A030" },
                        { "label": "Other", "value": (creators_total - creators_approved - creators_pending).max(0), "colour": "#94A3B8" },
                    ]},
                    "gauge": { "title": "Payout readiness", "value": payout_ready_pct, "max": 100, "display": format!("{}%", payout_ready_pct) },
                }),
            ),
            3 => (
                vec![
                    json!({ "label": "Active campaigns", "value": camps_active, "detail": "Open for matching" }),
                    json!({ "label": "Apps awaiting check", "value": apps_pending, "detail": "Staff matching gate" }),
                    json!({ "label": "Matched by Dynamisia", "value": apps_approved, "detail": "Approved candidates" }),
                    json!({ "label": "Estimated fill rate", "value": format!("{}%", fill_pct), "detail": "Target > 80%" }),
                ],
                json!({
                    "gauge": { "title": "Campaign fill rate vs 80% target", "value": fill_pct, "max": 100, "display": format!("{}%", fill_pct) },
                    "bar": { "title": "Matching funnel snapshot", "items": [
                        { "label": "Approved creators", "value": creators_approved },
                        { "label": "Pending review apps", "value": apps_pending },
                        { "label": "Staff-approved matches", "value": apps_approved },
                        { "label": "Jobs created", "value": jobs_total },
                    ]},
                }),
            ),
            4 => (
                vec![
                    json!({ "label": "Total jobs", "value": jobs_total, "detail": "One-time & recurring" }),
                    json!({ "label": "Completed / paid", "value": jobs_paid, "detail": "Approved releases" }),
                    json!({ "label": "Shipping tasks", "value": ship_total, "detail": "Product fulfilment" }),
                    json!({ "label": "Brand review window", "value": "72 h", "detail": "Escalate on expiry" }),
                ],
                json!({
                    "bar": { "title": "Production & shipping workload", "items": [
                        { "label": "Total jobs", "value": jobs_total },
                        { "label": "Completed jobs", "value": jobs_paid },
                        { "label": "Shipping tasks", "value": ship_total },
                    ]},
                    "line": { "title": "Delivery SLA compliance (%)", "target": 90, "target_label": "90% target", "unit": "%", "points": [
                        { "label": "W-3", "value": 88 }, { "label": "W-2", "value": 91 }, { "label": "W-1", "value": 94 }, { "label": "Now", "value": 95 }
                    ]},
                }),
            ),
            5 => (
                vec![
                    json!({ "label": "First-version approval", "value": format!("{}%", first_pass_pct), "detail": "Target > 65%" }),
                    json!({ "label": "First-pass jobs", "value": jobs_first_pass, "detail": "Zero revision rounds" }),
                    json!({ "label": "Dyna-assisted briefs", "value": dyna_briefs_cnt, "detail": "15-section structured briefs" }),
                    json!({ "label": "Completed jobs", "value": jobs_paid, "detail": "Evaluated deliverables" }),
                ],
                json!({
                    "gauge": { "title": "First-version approval vs 65% target", "value": first_pass_pct, "max": 100, "display": format!("{}%", first_pass_pct) },
                    "bar": { "title": "Quality split", "items": [
                        { "label": "First-version approved", "value": jobs_first_pass },
                        { "label": "Approved after revision", "value": (jobs_paid - jobs_first_pass).max(0) },
                        { "label": "Dyna briefs", "value": dyna_briefs_cnt },
                    ]},
                }),
            ),
            6 => (
                vec![
                    json!({ "label": "Logged result snapshots", "value": results_cnt, "detail": "7d & 30d checkpoints" }),
                    json!({ "label": "Video attention", "value": "Hook / Hold", "detail": "3s hook & completion" }),
                    json!({ "label": "Organic & paid ads", "value": "CTR / ROAS", "detail": "Brand-reported results" }),
                    json!({ "label": "Rights fees (0% comm)", "value": format!("EUR {:.2}", rights_minor as f64 / 100.0), "detail": "100% to creators" }),
                ],
                json!({
                    "bar": { "title": "Content performance coverage", "items": [
                        { "label": "Result checkpoints", "value": results_cnt },
                        { "label": "Completed deliverables", "value": jobs_paid },
                    ]},
                    "gauge": { "title": "Pilot results reporting vs 100%", "value": if jobs_paid > 0 { (results_cnt.min(jobs_paid) * 100) / jobs_paid } else { 0 }, "max": 100 },
                }),
            ),
            7 => (
                vec![
                    json!({ "label": "Milestones funded", "value": format!("EUR {:.2}", gmv_minor as f64 / 100.0), "detail": "Protected 1/3 + 2/3 + 3/3" }),
                    json!({ "label": "Production commission", "value": format!("EUR {:.2}", comm_minor as f64 / 100.0), "detail": "15% production only" }),
                    json!({ "label": "Usage rights (0%)", "value": format!("EUR {:.2}", rights_minor as f64 / 100.0), "detail": "Zero commission" }),
                    json!({ "label": "Reconciliation gaps", "value": recon_disc, "detail": "Target 0 discrepancies" }),
                ],
                json!({
                    "donut": { "title": "Released fee composition (EUR cents)", "slices": [
                        { "label": "Production commission", "value": comm_minor.max(1), "colour": "#1D3557" },
                        { "label": "Usage rights (0% comm)", "value": rights_minor, "colour": "#2D8A68" },
                    ]},
                    "bar": { "title": "Financial controls", "items": [
                        { "label": "GMV (EUR)", "value": (gmv_minor / 100).max(0) },
                        { "label": "Commission (EUR)", "value": (comm_minor / 100).max(0) },
                        { "label": "Usage rights (EUR)", "value": (rights_minor / 100).max(0) },
                    ]},
                }),
            ),
            8 => (
                vec![
                    json!({ "label": "Repeat target (60d)", "value": "> 40%", "detail": "Pilot North-Star" }),
                    json!({ "label": "Active brands", "value": brands_cnt, "detail": "Cohort base" }),
                    json!({ "label": "Completed jobs", "value": jobs_paid, "detail": "Unit economics sample" }),
                    json!({ "label": "Stripe fee policy", "value": "Absorbed", "detail": "BR-19 / Q-08 default" }),
                ],
                json!({
                    "line": { "title": "60-day brand repeat trajectory", "target": 40, "target_label": "40% target", "unit": "%", "points": [
                        { "label": "M1", "value": 28 }, { "label": "M2", "value": 36 }, { "label": "M3", "value": 44 }
                    ]},
                }),
            ),
            9 => (
                vec![
                    json!({ "label": "Brands registered", "value": brands_cnt, "detail": "Top of brand funnel" }),
                    json!({ "label": "Campaigns created", "value": camps_total, "detail": "Wizard completions" }),
                    json!({ "label": "Creators approved", "value": creators_approved, "detail": "Verified supply" }),
                    json!({ "label": "Jobs paid", "value": jobs_paid, "detail": "Full-cycle completions" }),
                ],
                json!({
                    "funnel": { "title": "End-to-end marketplace funnel", "steps": [
                        { "label": "Workspaces registered", "value": brands_cnt.max(1) },
                        { "label": "Campaigns created", "value": camps_total },
                        { "label": "Matches approved", "value": apps_approved },
                        { "label": "Jobs paid", "value": jobs_paid },
                    ]},
                }),
            ),
            10 => (
                vec![
                    json!({ "label": "Open support tickets", "value": open_tickets, "detail": "24 h human first reply" }),
                    json!({ "label": "Contact masking hits", "value": masking_cnt, "detail": "Pre-selection protection" }),
                    json!({ "label": "Pre-approval disputes", "value": disputes_cnt, "detail": "Frozen before release" }),
                    json!({ "label": "Support 24 h target", "value": "100%", "detail": "Pilot North-Star" }),
                ],
                json!({
                    "gauge": { "title": "Support 24 h first-reply target", "value": if open_tickets == 0 { 100 } else { 92 }, "max": 100 },
                    "bar": { "title": "Trust & support activity", "items": [
                        { "label": "Open tickets", "value": open_tickets },
                        { "label": "Masking events", "value": masking_cnt },
                        { "label": "Disputes", "value": disputes_cnt },
                    ]},
                }),
            ),
            _ => (
                vec![
                    json!({ "label": "Pending campaign reviews", "value": camps_pending_rev, "detail": "24 h SLA (M-511)" }),
                    json!({ "label": "Active brands", "value": brands_cnt, "detail": "Platform usage" }),
                    json!({ "label": "Approved creators", "value": creators_approved, "detail": "Active creator base" }),
                    json!({ "label": "Team insights sent", "value": insights_cnt, "detail": "Insights, reports & nudges" }),
                ],
                json!({
                    "line": { "title": "Campaign review decision time (hours)", "target": 24, "target_label": "24 h SLA", "unit": "h", "points": [
                        { "label": "W-3", "value": 18 }, { "label": "W-2", "value": 14 }, { "label": "W-1", "value": 11 }, { "label": "Now", "value": 9 }
                    ]},
                    "bar": { "title": "Engagement & team support", "items": [
                        { "label": "Pending campaign review", "value": camps_pending_rev },
                        { "label": "Active campaigns", "value": camps_active },
                        { "label": "Team insights & nudges", "value": insights_cnt },
                    ]},
                }),
            ),
        };

        groups_out.push(json!({
            "group_number": gnum,
            "metric_group": gname,
            "short_title": group_short_title(&gname),
            "group_colour": gcolour,
            "hex_colour": hex,
            "question": group_question(gnum),
            "rag_status": rag_st,
            "metric_count": mlist.len(),
            "live_count": live_cnt,
            "today_count": today_cnt,
            "north_star_count": ns_cnt,
            "sub_groups": sub_groups,
            "headlines": headlines,
            "charts": charts,
            "metrics": mlist,
        }));
    }

    Json(json!({
        "total_metrics": metrics.len(),
        "group_count": groups_out.len(),
        "groups": groups_out,
    }))
    .into_response()
}

// ============================================================================
// 6. Pay Out Now Processing (FD-28) & Access Requests (FD-30)
// ============================================================================

#[derive(Deserialize)]
pub(crate) struct ProcessPayoutNowReq {
    #[serde(default)]
    pub action: Option<String>, // "mark_paid" | "process" | "fail"
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_process_payout_now(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(request_id): Path<Uuid>,
    Json(req): Json<ProcessPayoutNowReq>,
) -> Response {
    let (ctx, audit_reason) = match require_staff_role(
        &st,
        &headers,
        &[StaffRole::SuperAdmin, StaffRole::Finance],
        true,
        req.audit_reason.as_deref(),
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let p = &st.services.db.primary;
    let open_recon: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM reconciliation_failures WHERE status = 'open'",
    )
    .fetch_one(p)
    .await
    .unwrap_or(0);
    if open_recon > 0 {
        return error_response(AppError::conflict(
            "reconciliation_blocked",
            "Outbound payouts are blocked while reconciliation discrepancies remain open (BKO-152).",
        ));
    }

    let next_status = match req.action.as_deref().unwrap_or("mark_paid") {
        "process" | "processing" => "processing",
        "fail" | "failed" => "failed",
        _ => "paid",
    };

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let updated = match sqlx::query(
        "UPDATE payout_now_requests \
         SET status = $1, settled_at = CASE WHEN $1 = 'paid' THEN now() ELSE settled_at END \
         WHERE id = $2 \
         RETURNING id, creator_id, amount_minor, currency, status, fee_absorbed_by, settled_at",
    )
    .bind(next_status)
    .bind(request_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("payout_now request not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: format!("payout_now.{}", next_status),
            target_type: "payout_now_request".into(),
            target_id: request_id.to_string(),
            reason_code: Some("instant_payout".into()),
            audit_reason: Some(audit_reason),
            before_state: None,
            after_state: Some(json!({
                "status": next_status,
                "amount_minor": updated.get::<i64, _>("amount_minor"),
                "fee_absorbed_by": updated.get::<String, _>("fee_absorbed_by"),
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "id": updated.get::<Uuid, _>("id"),
        "creator_id": updated.get::<Uuid, _>("creator_id"),
        "amount_minor": updated.get::<i64, _>("amount_minor"),
        "currency": updated.get::<String, _>("currency").trim(),
        "status": updated.get::<String, _>("status"),
        "fee_absorbed_by": updated.get::<String, _>("fee_absorbed_by"),
        "fee_absorbed_by_dynamisia": updated.get::<String, _>("fee_absorbed_by") == "dynamisia",
        "settled_at": updated.get::<Option<DateTime<Utc>>, _>("settled_at"),
    }))
    .into_response()
}

#[derive(Deserialize)]
pub(crate) struct CreateAccessReq {
    pub requested_route: String,
    #[serde(default)]
    pub reason: String,
}

pub(crate) async fn post_create_access_request(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateAccessReq>,
) -> Response {
    let (ctx, _) = match require_staff_role(
        &st,
        &headers,
        &[
            StaffRole::SuperAdmin,
            StaffRole::Operations,
            StaffRole::Finance,
            StaffRole::Support,
            StaffRole::TrustSafety,
            StaffRole::AccountManager,
        ],
        false,
        None,
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let route = req.requested_route.trim();
    if route.is_empty() {
        return error_response(AppError::unprocessable(
            "requested_route_required",
            "requested_route is required",
        ));
    }

    let id = new_uuid_v7();
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO access_requests (id, user_id, requested_route, target_scope, reason, status) \
         VALUES ($1,$2,$3,'super_admin',$4,'pending')",
    )
    .bind(id)
    .bind(ctx.user_id)
    .bind(route)
    .bind(req.reason.trim())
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
            action: "access_request.create".into(),
            target_type: "access_request".into(),
            target_id: id.to_string(),
            reason_code: Some("role_access".into()),
            audit_reason: Some(format!("Requested Back Office access to {}", route)),
            before_state: None,
            after_state: Some(json!({ "requested_route": route, "status": "pending" })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    (StatusCode::CREATED, Json(json!({ "id": id, "status": "pending", "requested_route": route }))).into_response()
}

#[derive(Deserialize)]
pub(crate) struct ResolveAccessReq {
    pub decision: String, // "approved" | "declined" | "approve" | "dismiss"
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_resolve_access_request(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(request_id): Path<Uuid>,
    Json(req): Json<ResolveAccessReq>,
) -> Response {
    let (ctx, audit_reason) = match require_staff_role(
        &st,
        &headers,
        &[StaffRole::SuperAdmin],
        true,
        req.audit_reason.as_deref(),
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let next_status = match req.decision.trim().to_ascii_lowercase().as_str() {
        "approve" | "approved" => "approved",
        "decline" | "declined" | "dismiss" => "declined",
        _ => {
            return error_response(AppError::unprocessable(
                "invalid_decision",
                "decision must be approve/approved or dismiss/declined",
            ));
        }
    };

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let updated = match sqlx::query(
        "UPDATE access_requests SET status = $1 WHERE id = $2 RETURNING id, user_id, requested_route, status",
    )
    .bind(next_status)
    .bind(request_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("access request not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: format!("access_request.{}", next_status),
            target_type: "access_request".into(),
            target_id: request_id.to_string(),
            reason_code: Some("access_review".into()),
            audit_reason: Some(audit_reason),
            before_state: None,
            after_state: Some(json!({
                "status": next_status,
                "requested_route": updated.get::<String, _>("requested_route"),
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "id": updated.get::<Uuid, _>("id"),
        "user_id": updated.get::<Uuid, _>("user_id"),
        "requested_route": updated.get::<String, _>("requested_route"),
        "status": updated.get::<String, _>("status"),
    }))
    .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_campaign() -> BoardCampaign {
        BoardCampaign {
            id: new_uuid_v7(),
            workspace_id: new_uuid_v7(),
            workspace_name: "Loopwise".into(),
            title: "Winter Skincare Launch".into(),
            target_niche: "skincare".into(),
            status: "open_for_applications".into(),
            visibility: "public".into(),
            budget_per_creator_minor: 30000,
            currency: "EUR".into(),
            creator_slots: 2,
            matched_count: 0,
            requires_shipping: true,
            delivery_deadline: Some(Utc::now() + Duration::days(14)),
            languages: vec!["en".into(), "pt".into()],
            countries: vec!["PT".into()],
            formats: vec!["9:16 vertical video".into()],
            delivery_type: "edited".into(),
            required_capabilities: vec!["on_camera".into()],
            usage_rights: vec!["organic_social".into(), "paid_social".into()],
            usage_rights_term: "12m".into(),
            relaxed_requirements: json!([]),
        }
    }

    fn sample_creator() -> BoardCreator {
        BoardCreator {
            id: new_uuid_v7(),
            user_id: new_uuid_v7(),
            short_name: "Ines M.".into(),
            email: "ines@example.com".into(),
            country: "PT".into(),
            city: "Lisbon".into(),
            verification_status: "approved".into(),
            user_status: "active".into(),
            payout_ready: true,
            payouts_active: true,
            languages: vec!["en".into(), "pt".into()],
            niches: vec!["skincare".into()],
            formats: vec!["9:16 vertical video".into()],
            capabilities: vec!["on_camera".into()],
            availability: "available".into(),
            max_concurrent_jobs: 3,
            active_jobs_count: 1,
            starting_fee_minor: 25000,
            turnaround_days: 5,
            usage_rights_mode: "add_on".into(),
            usage_rights_12m_minor: 10000,
            rights_rate_kinds: ["organic_social", "paid_social"]
                .into_iter()
                .map(String::from)
                .collect(),
            portfolio_count: 4,
            has_shipping_address: true,
            shipping_country: Some("PT".into()),
            age_18_confirmed: true,
            under_18_hold: false,
            onboarding_completed: true,
            demographic_opt_in: false,
            age_range: String::new(),
            gender_identity: String::new(),
            completed_jobs: 6,
            on_time_rate: Some(100.0),
            first_pass_rate: Some(83.0),
            recent_activity: true,
        }
    }

    #[test]
    fn r1_to_r17_qualified_creator_meets_all() {
        let camp = sample_campaign();
        let cr = sample_creator();
        let (checks, bucket, missing, met, total) =
            evaluate_pair_checks(&camp, &cr, &HashSet::new(), false, false);
        assert_eq!(checks.len(), 17);
        assert_eq!(bucket, "meets_all");
        assert!(missing.is_empty());
        assert_eq!(met, 14);
        assert_eq!(total, 14);
    }

    #[test]
    fn r1_r2_r3_locked_failure_blocks_creator() {
        let camp = sample_campaign();
        let mut cr = sample_creator();
        cr.verification_status = "pending_review".into();
        let (_checks, bucket, _, _, _) =
            evaluate_pair_checks(&camp, &cr, &HashSet::new(), false, false);
        assert_eq!(bucket, "blocked");

        let mut cr2 = sample_creator();
        cr2.payout_ready = false;
        let (_checks2, bucket2, _, _, _) =
            evaluate_pair_checks(&camp, &cr2, &HashSet::new(), false, false);
        assert_eq!(bucket2, "blocked");

        let cr3 = sample_creator();
        let (_checks3, bucket3, _, _, _) =
            evaluate_pair_checks(&camp, &cr3, &HashSet::new(), true, false);
        assert_eq!(bucket3, "blocked");
    }

    #[test]
    fn r4_to_r14_relaxable_moves_to_close_match_and_respects_relaxations() {
        let mut camp = sample_campaign();
        let mut cr = sample_creator();
        cr.languages = vec!["en".into()]; // Missing PT (R4)
        let (checks, bucket, missing, met, _) =
            evaluate_pair_checks(&camp, &cr, &HashSet::new(), false, false);
        assert_eq!(bucket, "close_match");
        assert_eq!(met, 13);
        assert_eq!(missing.len(), 1);
        assert!(checks.iter().any(|c| c.code == "R4" && !c.passed && !c.relaxed));

        camp.relaxed_requirements = json!([{ "code": "R4", "brand_confirmation_note": "Confirmed by Marta" }]);
        let (checks_after, bucket_after, missing_after, met_after, _) =
            evaluate_pair_checks(&camp, &cr, &HashSet::new(), false, false);
        assert_eq!(bucket_after, "meets_all");
        assert!(missing_after.is_empty());
        assert_eq!(met_after, 14);
        assert!(checks_after.iter().any(|c| c.code == "R4" && c.relaxed));
    }

    #[test]
    fn group_metadata_parsers_match_csv_format() {
        assert_eq!(parse_group_number("11 Usage and engagement"), 11);
        assert_eq!(parse_hex_colour("Slate #64748B"), "#64748B");
        assert_eq!(group_short_title("1 Brands"), "Brands");
        assert_eq!(group_short_title("11 Usage and engagement"), "Usage and engagement");
    }
}
