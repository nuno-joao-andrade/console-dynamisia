use crate::{
    ApiState, CustomerSessionView, ensure_not_impersonating, error_response,
    extract_customer_cookie, resolve_customer_session,
};
use ai::DynaBriefInput;
use auth::verify_customer_cookie;
use axum::{
    Json,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use common::{AppError, new_uuid_v7};
use db::{AuditEventInput, append_audit_event, post_ledger_journal};
use domain::{Currency, UsageRightsMode, calculate_job_pricing};
use masking::mask_contacts;
use payments::journal_t02_m2_and_shipping;
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::{PgPool, Row};
use std::collections::BTreeSet;
use uuid::Uuid;

pub(crate) async fn verify_workspace_access(
    pool: &PgPool,
    workspace_id: Uuid,
    user_id: Uuid,
) -> Result<String, AppError> {
    let direct_role = sqlx::query_scalar::<_, String>(
        "SELECT role FROM memberships WHERE workspace_id = $1 AND user_id = $2 AND status = 'active'",
    )
    .bind(workspace_id)
    .bind(user_id)
    .fetch_optional(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    if let Some(ref role) = direct_role {
        if matches!(role.as_str(), "owner" | "admin" | "brand_owner") {
            return Ok(role.clone());
        }
    }

    let delegation_row = sqlx::query(
        "SELECT d.role_ceiling, d.can_pay, am.role AS agency_role \
         FROM delegations d \
         JOIN agency_members am ON am.agency_id = d.agency_id \
         WHERE d.workspace_id = $1 AND am.user_id = $2 AND d.status = 'active' AND am.status = 'active' \
         ORDER BY d.created_at ASC LIMIT 1",
    )
    .bind(workspace_id)
    .bind(user_id)
    .fetch_optional(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    if let Some(dr) = delegation_row {
        let ceiling: String = dr.get("role_ceiling");
        let can_pay: bool = dr.get("can_pay");
        let agency_role: String = dr.get("agency_role");
        if agency_role == "agency_owner" && (can_pay || direct_role.is_none() || direct_role.as_deref() == Some("manager")) {
            return Ok("agency_owner".to_string());
        }
        if agency_role == "agency_admin" && (can_pay || direct_role.is_none()) {
            return Ok("agency_admin".to_string());
        }
        if let Some(role) = direct_role {
            return Ok(role);
        }
        return Ok(format!("agency_{}", ceiling));
    }

    if let Some(role) = direct_role {
        return Ok(role);
    }

    Err(AppError::forbidden(
        "workspace_access_denied",
        "you do not have active access to this workspace",
    ))
}

/// Resolve an accessible workspace for a brand/agency user, gracefully falling back
/// from stale or cross-session `requested_wid` values to the user's active workspace.
pub(crate) async fn resolve_accessible_workspace(
    pool: &PgPool,
    view: &CustomerSessionView,
    requested_wid: Option<Uuid>,
) -> Result<(Uuid, String), AppError> {
    if let Some(req_wid) = requested_wid {
        if let Ok(role) = verify_workspace_access(pool, req_wid, view.user_id).await {
            return Ok((req_wid, role));
        }
    }

    if let Some(sess_wid) = view.workspace_id {
        if Some(sess_wid) != requested_wid {
            if let Ok(role) = verify_workspace_access(pool, sess_wid, view.user_id).await {
                return Ok((sess_wid, role));
            }
        }
    }

    if let Some(first_mem_wid) = sqlx::query_scalar::<_, Uuid>(
        "SELECT m.workspace_id FROM memberships m \
         JOIN workspaces w ON w.id = m.workspace_id \
         WHERE m.user_id = $1 AND m.status = 'active' AND w.status = 'active' \
         ORDER BY m.created_at ASC LIMIT 1",
    )
    .bind(view.user_id)
    .fetch_optional(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?
    {
        if let Ok(role) = verify_workspace_access(pool, first_mem_wid, view.user_id).await {
            return Ok((first_mem_wid, role));
        }
    }

    if let Some(first_del_wid) = sqlx::query_scalar::<_, Uuid>(
        "SELECT d.workspace_id FROM delegations d \
         JOIN agency_members am ON am.agency_id = d.agency_id \
         JOIN workspaces w ON w.id = d.workspace_id \
         WHERE am.user_id = $1 AND am.status = 'active' AND d.status = 'active' AND w.status = 'active' \
         ORDER BY d.created_at ASC LIMIT 1",
    )
    .bind(view.user_id)
    .fetch_optional(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?
    {
        if let Ok(role) = verify_workspace_access(pool, first_del_wid, view.user_id).await {
            return Ok((first_del_wid, role));
        }
    }

    Err(AppError::forbidden(
        "workspace_access_denied",
        "no accessible workspace found for this account",
    ))
}

pub(crate) async fn require_workspace_session(
    st: &ApiState,
    headers: &HeaderMap,
    workspace_id: Uuid,
) -> Result<(CustomerSessionView, String), AppError> {
    let view = resolve_customer_session(st, headers, None).await?;
    if view.account_type != "brand_user" && view.impersonation.is_none() {
        return Err(AppError::forbidden(
            "forbidden",
            "brand or agency account required",
        ));
    }
    let role = verify_workspace_access(&st.services.db.primary, workspace_id, view.user_id).await?;
    Ok((view, role))
}

async fn next_invoice_number(pool: &PgPool) -> String {
    let cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM invoices")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    format!("DYN-2026-{:06}", cnt + 1)
}

// ============================================================================
// 1. Public Dynamisia Guide (PUB-13)
// ============================================================================

#[derive(Deserialize, Default)]
pub struct PublicHelpQuery {
    pub category: Option<String>,
    pub q: Option<String>,
}

pub async fn list_public_help(
    State(st): State<ApiState>,
    Query(query): Query<PublicHelpQuery>,
) -> Response {
    let pool = &st.services.db.primary;
    let rows = match sqlx::query(
        "SELECT id, slug, locale, category, audience, title, summary, body_markdown, helpful_yes, helpful_no, updated_at \
         FROM help_articles WHERE status = 'published' ORDER BY category ASC, title ASC",
    )
    .fetch_all(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let cat_filter = query.category.as_deref().map(str::trim).filter(|s| !s.is_empty() && *s != "all");
    let q_filter = query.q.as_deref().map(|s| s.trim().to_ascii_lowercase()).filter(|s| !s.is_empty());

    let items: Vec<Value> = rows
        .into_iter()
        .filter_map(|r| {
            let category: String = r.get("category");
            let title: String = r.get("title");
            let summary: String = r.get("summary");
            let body_markdown: String = r.get("body_markdown");
            if let Some(cf) = cat_filter {
                if category != cf {
                    return None;
                }
            }
            if let Some(ref qf) = q_filter {
                let hay = format!("{} {} {}", title, summary, body_markdown).to_ascii_lowercase();
                if !hay.contains(qf) {
                    return None;
                }
            }
            Some(json!({
                "id": r.get::<Uuid, _>("id"),
                "slug": r.get::<String, _>("slug"),
                "locale": r.get::<String, _>("locale"),
                "category": category,
                "audience": r.get::<String, _>("audience"),
                "title": title,
                "summary": summary,
                "body_markdown": body_markdown,
                "helpful_yes": r.get::<i32, _>("helpful_yes"),
                "helpful_no": r.get::<i32, _>("helpful_no"),
                "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
            }))
        })
        .collect();

    Json(json!({ "items": items })).into_response()
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct HelpFeedbackReq {
    pub helpful: bool,
}

pub async fn vote_public_help_feedback(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(slug): Path<String>,
    Json(req): Json<HelpFeedbackReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let sql = if req.helpful {
        "UPDATE help_articles SET helpful_yes = helpful_yes + 1, updated_at = now() WHERE slug = $1 RETURNING helpful_yes, helpful_no"
    } else {
        "UPDATE help_articles SET helpful_no = helpful_no + 1, updated_at = now() WHERE slug = $1 RETURNING helpful_yes, helpful_no"
    };
    match sqlx::query(sql)
        .bind(slug.trim())
        .fetch_optional(&st.services.db.primary)
        .await
    {
        Ok(Some(r)) => Json(json!({
            "slug": slug,
            "helpful_yes": r.get::<i32, _>("helpful_yes"),
            "helpful_no": r.get::<i32, _>("helpful_no"),
        }))
        .into_response(),
        Ok(None) => error_response(AppError::not_found("help article not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

// ============================================================================
// 2. Brand & Agency Bootstrap (`GET /api/v1/brand/bootstrap`)
// ============================================================================

#[derive(Deserialize, Default)]
pub struct BrandBootstrapQuery {
    pub workspace_id: Option<Uuid>,
}

async fn load_feature_flags_map(
    pool: &PgPool,
    cfg_flags: &common::FeatureFlags,
) -> serde_json::Map<String, Value> {
    let ff_rows = sqlx::query("SELECT key, enabled FROM feature_flags")
        .fetch_all(pool)
        .await
        .unwrap_or_default();
    let mut map = serde_json::Map::new();
    for ff in ff_rows {
        map.insert(
            ff.get::<String, _>("key"),
            Value::Bool(ff.get::<bool, _>("enabled")),
        );
    }
    // Authoritative v1 launch config flags (correction_v9 §3)
    map.insert("feature_social_login".into(), Value::Bool(cfg_flags.social_login));
    map.insert("social_login".into(), Value::Bool(cfg_flags.social_login));
    map.insert("feature_moodboard".into(), Value::Bool(cfg_flags.moodboard));
    map.insert("moodboard".into(), Value::Bool(cfg_flags.moodboard));
    map.insert("feature_gcal_sync".into(), Value::Bool(cfg_flags.gcal_sync));
    map.insert("gcal_sync".into(), Value::Bool(cfg_flags.gcal_sync));
    map.insert("feature_notion_sync".into(), Value::Bool(cfg_flags.notion_sync));
    map.insert("notion_sync".into(), Value::Bool(cfg_flags.notion_sync));
    map.insert("feature_gmail_followup".into(), Value::Bool(cfg_flags.gmail_followup));
    map.insert("gmail_followup".into(), Value::Bool(cfg_flags.gmail_followup));
    map
}

async fn load_agency_overview(pool: &PgPool, view: &CustomerSessionView) -> Value {
    let Some(aid) = view.agency_id else {
        return Value::Null;
    };

    let client_rows = sqlx::query(
        "SELECT w.id AS workspace_id, w.name AS workspace_name, w.industry, w.country, w.default_currency, \
         d.role_ceiling, d.can_pay, d.status AS delegation_status, \
         (SELECT COUNT(*) FROM v_active_campaigns c WHERE c.workspace_id = w.id) AS active_campaigns, \
         (SELECT COUNT(*) FROM jobs j WHERE j.workspace_id = w.id AND j.status = 'submitted_for_review') AS pending_reviews, \
         (SELECT COUNT(*) FROM applications a WHERE a.workspace_id = w.id AND a.status IN ('staff_approved','shortlisted')) AS pending_apps, \
         (SELECT COALESCE(SUM(c.budget_per_creator_minor * c.creator_slots), 0)::bigint FROM campaigns c WHERE c.workspace_id = w.id AND c.status NOT IN ('draft','cancelled')) AS monthly_spend_minor, \
         EXISTS(SELECT 1 FROM memberships m WHERE m.workspace_id = w.id AND m.role = 'owner' AND m.status = 'active') AS has_brand_owner, \
         EXISTS(SELECT 1 FROM audit_events ae WHERE ae.action = 'agency.request_billing_authority' AND ae.target_id = w.id::text) AS billing_requested \
         FROM delegations d JOIN workspaces w ON w.id = d.workspace_id \
         WHERE d.agency_id = $1 AND d.status = 'active' ORDER BY w.name ASC",
    )
    .bind(aid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let clients: Vec<Value> = client_rows
        .into_iter()
        .map(|cr| {
            let pending_reviews: i64 = cr.get("pending_reviews");
            let pending_apps: i64 = cr.get("pending_apps");
            let has_brand_owner: bool = cr.get("has_brand_owner");
            json!({
                "workspace_id": cr.get::<Uuid, _>("workspace_id"),
                "workspace_name": cr.get::<String, _>("workspace_name"),
                "industry": cr.get::<Option<String>, _>("industry").unwrap_or_else(|| "Ecommerce".into()),
                "country": cr.get::<String, _>("country").trim(),
                "currency": cr.get::<String, _>("default_currency").trim(),
                "role_ceiling": cr.get::<String, _>("role_ceiling"),
                "can_pay": cr.get::<bool, _>("can_pay"),
                "delegation_status": cr.get::<String, _>("delegation_status"),
                "active_campaigns": cr.get::<i64, _>("active_campaigns"),
                "pending_reviews": pending_reviews,
                "needs_action_count": pending_reviews + pending_apps,
                "monthly_spend_minor": cr.get::<i64, _>("monthly_spend_minor"),
                "ownership": if has_brand_owner { "brand_owned" } else { "agency_created" },
                "billing_requested": cr.get::<bool, _>("billing_requested"),
            })
        })
        .collect();

    let team_rows = sqlx::query(
        "SELECT am.id, u.display_name, u.email, am.role, am.status, am.created_at \
         FROM agency_members am JOIN users u ON u.id = am.user_id \
         WHERE am.agency_id = $1 AND am.status = 'active' ORDER BY am.created_at ASC",
    )
    .bind(aid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let team: Vec<Value> = team_rows
        .into_iter()
        .map(|tr| {
            json!({
                "id": tr.get::<Uuid, _>("id"),
                "display_name": tr.get::<String, _>("display_name"),
                "email": tr.get::<String, _>("email"),
                "role": tr.get::<String, _>("role"),
                "status": tr.get::<String, _>("status"),
            })
        })
        .collect();

    // B2 / AGD-007: STRICT invoice isolation - agencies ONLY see invoices where i.agency_id = $1!
    let ag_inv_rows = sqlx::query(
        "SELECT i.id, i.invoice_number, w.name AS workspace_name, i.kind, i.subtotal_minor, i.tax_minor, \
         i.total_minor, i.currency, i.status, i.items_summary, i.issued_at \
         FROM invoices i LEFT JOIN workspaces w ON w.id = i.workspace_id \
         WHERE i.agency_id = $1 \
         ORDER BY i.issued_at DESC",
    )
    .bind(aid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let ag_invoices: Vec<Value> = ag_inv_rows
        .into_iter()
        .map(|iv| {
            let summary: String = iv.get("items_summary");
            let issuer_label = if summary.to_ascii_lowercase().contains("brand fee") {
                "Dynamisia (platform & milestone billing)"
            } else {
                "Creator production & usage rights"
            };
            json!({
                "id": iv.get::<Uuid, _>("id"),
                "invoice_number": iv.get::<String, _>("invoice_number"),
                "workspace_name": iv.get::<Option<String>, _>("workspace_name").unwrap_or_else(|| "Agency".into()),
                "kind": iv.get::<String, _>("kind"),
                "subtotal_minor": iv.get::<i64, _>("subtotal_minor"),
                "tax_minor": iv.get::<i64, _>("tax_minor"),
                "total_minor": iv.get::<i64, _>("total_minor"),
                "currency": iv.get::<String, _>("currency").trim(),
                "status": iv.get::<String, _>("status"),
                "items_summary": summary,
                "issuer_label": issuer_label,
                "payer_label": "Agency",
                "issued_at": iv.get::<DateTime<Utc>, _>("issued_at"),
            })
        })
        .collect();

    json!({
        "agency_id": aid,
        "agency_name": view.agency_name,
        "clients": clients,
        "team": team,
        "invoices": ag_invoices,
    })
}

pub async fn get_brand_bootstrap(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Query(query): Query<BrandBootstrapQuery>,
) -> Response {
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if view.account_type != "brand_user" && view.impersonation.is_none() {
        return error_response(AppError::forbidden(
            "forbidden",
            "brand or agency account required",
        ));
    }
    let pool = &st.services.db.primary;
    let feature_flags = load_feature_flags_map(pool, &st.services.config.feature_flags).await;

    // Notifications (shared across brand & 0-client agency accounts)
    let notif_rows = sqlx::query(
        "SELECT id, code, title, body, deep_link, read_at, created_at \
         FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30",
    )
    .bind(view.user_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let notifications: Vec<Value> = notif_rows
        .into_iter()
        .map(|n| {
            json!({
                "id": n.get::<Uuid, _>("id"),
                "code": n.get::<String, _>("code"),
                "title": n.get::<String, _>("title"),
                "body": n.get::<String, _>("body"),
                "deep_link": n.get::<Option<String>, _>("deep_link"),
                "read": n.get::<Option<DateTime<Utc>>, _>("read_at").is_some(),
                "created_at": n.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    let agency_overview = load_agency_overview(pool, &view).await;

    // Y2 / AGS-001 + v4 stale-workspace fallback:
    // If query.workspace_id fails access check (e.g. stale ID from prior session or role switch),
    // fall back cleanly to view.workspace_id or first accessible workspace instead of returning 403!
    let (wid, effective_role) = match resolve_accessible_workspace(pool, &view, query.workspace_id).await {
        Ok(pair) => pair,
        Err(e) => {
            if view.agency_id.is_some() || view.impersonation.is_some() {
                return Json(json!({
                    "workspace": Value::Null,
                    "brand_profile": Value::Null,
                    "budget_settings": Value::Null,
                    "goals": [],
                    "campaigns": [],
                    "applications": [],
                    "invitations": [],
                    "jobs": [],
                    "creators_directory": [],
                    "saved_creator_ids": [],
                    "assets": [],
                    "shipping_tasks": [],
                    "threads": [],
                    "members": [],
                    "delegations": [],
                    "invoices": [],
                    "calendar": [],
                    "calendar_notes": [],
                    "dynabrain_items": [],
                    "activity_log": [],
                    "team_insights": [],
                    "feature_flags": feature_flags,
                    "notifications": notifications,
                    "agency_overview": agency_overview,
                }))
                .into_response();
            }
            return error_response(e);
        }
    };

    let ws_row = match sqlx::query(
        "SELECT id, name, industry, size_tier, country, default_currency, time_zone, budget_mode, status \
         FROM workspaces WHERE id = $1",
    )
    .bind(wid)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("workspace not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    // Brand profile
    let bp_row = sqlx::query(
        "SELECT website, linkedin_url, description, differentiator, tone_of_voice, guidelines, completion_steps, \
         currency, iban_masked, vat_validation_status, vat_validated_at, saved_payment_methods, \
         social_handles, ein_number, tax_mode, default_payment_method_type, auto_pay_enabled \
         FROM brand_profiles WHERE workspace_id = $1",
    )
    .bind(wid)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);

    let (vat_validation_status, vat_validated_at, brand_profile) = match bp_row {
        Some(r) => {
            let vstat: String = r.get("vat_validation_status");
            let vdt: Option<DateTime<Utc>> = r.get("vat_validated_at");
            let bp = json!({
                "website": r.get::<Option<String>, _>("website").unwrap_or_default(),
                "linkedin_url": r.get::<Option<String>, _>("linkedin_url").unwrap_or_default(),
                "description": r.get::<Option<String>, _>("description").unwrap_or_default(),
                "differentiator": r.get::<Option<String>, _>("differentiator").unwrap_or_default(),
                "tone_of_voice": r.get::<Option<String>, _>("tone_of_voice").unwrap_or_default(),
                "guidelines": r.get::<Option<String>, _>("guidelines").unwrap_or_default(),
                "completion_steps": r.get::<i32, _>("completion_steps"),
                "currency": r.get::<String, _>("currency").trim(),
                "iban_masked": r.get::<String, _>("iban_masked"),
                "vat_validation_status": vstat,
                "vat_validated_at": vdt,
                "saved_payment_methods": r.get::<Value, _>("saved_payment_methods"),
                "social_handles": r.get::<Value, _>("social_handles"),
                "ein_number": r.get::<String, _>("ein_number"),
                "tax_mode": r.get::<String, _>("tax_mode"),
                "default_payment_method_type": r.get::<String, _>("default_payment_method_type"),
                "auto_pay_enabled": r.get::<bool, _>("auto_pay_enabled"),
            });
            (vstat, vdt, bp)
        }
        None => (
            "unverified".to_string(),
            None,
            json!({
                "website": "",
                "linkedin_url": "",
                "description": "",
                "differentiator": "",
                "tone_of_voice": "",
                "guidelines": "",
                "completion_steps": 2,
                "currency": ws_row.get::<String, _>("default_currency").trim(),
                "iban_masked": "",
                "vat_validation_status": "unverified",
                "vat_validated_at": Value::Null,
                "saved_payment_methods": [],
                "social_handles": [],
                "ein_number": "",
                "tax_mode": "us_ein_pending",
                "default_payment_method_type": "card",
                "auto_pay_enabled": true,
            }),
        ),
    };

    // Budget & settings
    let bmb_row = sqlx::query(
        "SELECT monthly_budget_minor, approval_workflow, vat_number, legal_entity_name, billing_address, \
         positioning_statement, product_summary, target_audience, monthly_assets_target, monthly_hooks_target \
         FROM brand_monthly_budgets WHERE workspace_id = $1",
    )
    .bind(wid)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);

    let budget_settings = match bmb_row {
        Some(r) => json!({
            "monthly_budget_minor": r.get::<i64, _>("monthly_budget_minor"),
            "approval_workflow": r.get::<String, _>("approval_workflow"),
            "vat_number": r.get::<String, _>("vat_number"),
            "vat_validation_status": vat_validation_status,
            "vat_validated_at": vat_validated_at,
            "legal_entity_name": r.get::<String, _>("legal_entity_name"),
            "billing_address": r.get::<String, _>("billing_address"),
            "positioning_statement": r.get::<String, _>("positioning_statement"),
            "product_summary": r.get::<String, _>("product_summary"),
            "target_audience": r.get::<String, _>("target_audience"),
            "monthly_assets_target": r.get::<i32, _>("monthly_assets_target"),
            "monthly_hooks_target": r.get::<i32, _>("monthly_hooks_target"),
        }),
        None => json!({
            "monthly_budget_minor": 180000,
            "approval_workflow": "single_approver",
            "vat_number": "PT514889201",
            "vat_validation_status": vat_validation_status,
            "vat_validated_at": vat_validated_at,
            "legal_entity_name": ws_row.get::<String, _>("name"),
            "billing_address": "Avenida da Liberdade 110, 1250-146 Lisboa, Portugal",
            "positioning_statement": "",
            "product_summary": "",
            "target_audience": "",
            "monthly_assets_target": 6,
            "monthly_hooks_target": 12,
        }),
    };

    // SMART goals
    let goal_rows = sqlx::query(
        "SELECT id, title, kpi_name, baseline_value::float8 AS baseline_value, \
         target_value::float8 AS target_value, current_value::float8 AS current_value, \
         checklist, deadline, status \
         FROM goals WHERE workspace_id = $1 ORDER BY deadline ASC",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut calendar: Vec<Value> = Vec::new();
    let goals: Vec<Value> = goal_rows
        .into_iter()
        .map(|r| {
            let gid: Uuid = r.get("id");
            let title: String = r.get("title");
            let dl: NaiveDate = r.get("deadline");
            let st_s: String = r.get("status");
            calendar.push(json!({
                "id": format!("goal-{}", gid),
                "kind": "goal_deadline",
                "title": title,
                "due_date": dl,
                "status": st_s,
            }));
            json!({
                "id": gid,
                "title": r.get::<String, _>("title"),
                "kpi_name": r.get::<String, _>("kpi_name"),
                "baseline_value": r.get::<f64, _>("baseline_value"),
                "current_value": r.get::<f64, _>("current_value"),
                "target_value": r.get::<f64, _>("target_value"),
                "checklist": r.get::<Value, _>("checklist"),
                "deadline": dl,
                "status": r.get::<String, _>("status"),
            })
        })
        .collect();

    // Campaigns + brief_versions + applications + invitations
    let camp_rows = sqlx::query(
        "SELECT c.id, c.title, c.objective, c.objectives, c.target_niche, c.campaign_type, c.recurring_cycles, \
         c.recurring_monthly_volume, c.product_reference_url, c.shipping_pickup_address, \
         c.shipping_package_weight_grams, c.shipping_package_dimensions, c.shipping_dhl_quote_minor, \
         c.matching_sla_due_at, c.usage_agreement_brand_accepted_at, c.usage_agreement_brand_ip, \
         c.visibility, c.payer_type, c.budget_per_creator_minor, c.currency, c.creator_slots, \
         c.revisions_included, c.usage_rights, c.usage_rights_term, c.portfolio_policy, c.requires_shipping, \
         c.languages, c.countries, c.formats, c.delivery_type, c.required_capabilities, c.review_notes, \
         c.application_deadline, c.delivery_deadline, c.brand_fee_minor, c.commission_bps, c.dyna_brief_used, \
         c.status, c.published_at, c.created_at, \
         (SELECT COUNT(*) FROM campaign_slots cs WHERE cs.campaign_id = c.id AND cs.status = 'filled') AS filled_slots, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.campaign_id = c.id AND m.kind = 'm1' AND m.status IN ('funded','released')) AS m1_funded, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.campaign_id = c.id AND m.kind = 'm2' AND m.status IN ('funded','released')) AS m2_funded, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.campaign_id = c.id AND m.kind = 'm3' AND m.status IN ('funded','released')) AS m3_funded, \
         bv.sections AS brief_sections, bv.version_no AS brief_version_no, \
         bk.creator_name AS booked_creator_name \
         FROM campaigns c \
         LEFT JOIN LATERAL (SELECT sections, version_no FROM brief_versions b WHERE b.campaign_id = c.id ORDER BY b.version_no DESC LIMIT 1) bv ON true \
         LEFT JOIN LATERAL (SELECT cp.short_name AS creator_name FROM jobs j JOIN creator_profiles cp ON cp.id = j.creator_id WHERE j.campaign_id = c.id AND j.status NOT IN ('cancelled','declined','expired') ORDER BY j.created_at DESC LIMIT 1) bk ON true \
         WHERE c.workspace_id = $1 ORDER BY c.created_at DESC",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    // Capture latest campaign criteria (or workspace industry) to score creators_directory dynamically
    let (dir_target_niche, dir_langs, dir_countries, dir_formats, dir_caps) = camp_rows
        .first()
        .map(|r| {
            (
                r.get::<String, _>("target_niche"),
                r.get::<Vec<String>, _>("languages"),
                r.get::<Vec<String>, _>("countries"),
                r.get::<Vec<String>, _>("formats"),
                r.get::<Vec<String>, _>("required_capabilities"),
            )
        })
        .unwrap_or_else(|| {
            (
                ws_row
                    .get::<Option<String>, _>("industry")
                    .unwrap_or_else(|| "SaaS".into()),
                vec!["en".into()],
                vec![ws_row.get::<String, _>("country").trim().to_string()],
                vec!["9:16 vertical video".into()],
                Vec::new(),
            )
        });

    let app_rows = sqlx::query(
        "SELECT a.id, a.campaign_id, c.title AS campaign_title, c.target_niche AS camp_niche, \
         c.languages AS camp_languages, c.countries AS camp_countries, c.formats AS camp_formats, \
         c.required_capabilities AS camp_caps, \
         a.creator_id, cp.short_name AS creator_name, \
         cp.country AS creator_country, cp.niches AS creator_niches, cp.languages AS creator_languages, \
         cp.formats AS creator_formats, cp.capabilities AS creator_caps, cp.skill_level, \
         (SELECT COUNT(*) FROM jobs j2 WHERE j2.creator_id = cp.id AND j2.status IN ('approved','paid')) AS creator_completed_campaigns, \
         a.proposal_text, a.status, a.usage_rights_fee_minor, a.usage_rights_fee_currency, a.usage_rights_mode, a.created_at \
         FROM applications a \
         JOIN campaigns c ON c.id = a.campaign_id \
         JOIN creator_profiles cp ON cp.id = a.creator_id \
         WHERE a.workspace_id = $1 ORDER BY a.created_at DESC",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut staff_matched_creators: BTreeSet<Uuid> = BTreeSet::new();
    let mut campaign_best_match: std::collections::BTreeMap<Uuid, (String, i32, bool)> =
        std::collections::BTreeMap::new();
    let applications: Vec<Value> = app_rows
        .into_iter()
        .map(|r| {
            let status: String = r.get("status");
            let cid: Uuid = r.get("creator_id");
            let camp_id: Uuid = r.get("campaign_id");
            let creator_name: String = r.get("creator_name");
            let creator_country: String = r.get::<String, _>("creator_country").trim().to_string();
            let creator_niches: Vec<String> = r.get("creator_niches");
            let creator_langs: Vec<String> = r.get("creator_languages");
            let creator_formats: Vec<String> = r.get("creator_formats");
            let creator_caps: Vec<String> = r.get("creator_caps");
            let skill_level: String = r.get("skill_level");
            let completed_cnt: i64 = r.get("creator_completed_campaigns");
            let camp_niche: String = r.get("camp_niche");
            let camp_langs: Vec<String> = r.get("camp_languages");
            let camp_countries: Vec<String> = r.get("camp_countries");
            let camp_formats: Vec<String> = r.get("camp_formats");
            let camp_caps: Vec<String> = r.get("camp_caps");

            let (match_pct, match_reasons) = crate::v3_routes::compute_match_pct(
                &camp_niche,
                &camp_langs,
                &camp_countries,
                &camp_formats,
                &camp_caps,
                &creator_niches,
                &creator_langs,
                &creator_country,
                &creator_formats,
                &creator_caps,
                &skill_level,
                completed_cnt,
            );

            let is_selected = status == "selected";
            let replace_best = match campaign_best_match.get(&camp_id) {
                None => !matches!(status.as_str(), "rejected" | "withdrawn" | "staff_declined"),
                Some((_, prev_pct, prev_sel)) => {
                    (is_selected && !*prev_sel)
                        || (!*prev_sel
                            && !matches!(status.as_str(), "rejected" | "withdrawn" | "staff_declined")
                            && match_pct > *prev_pct)
                }
            };
            if replace_best {
                campaign_best_match.insert(camp_id, (creator_name.clone(), match_pct, is_selected));
            }

            let is_staff_match = matches!(status.as_str(), "staff_approved" | "shortlisted" | "selected");
            if is_staff_match {
                staff_matched_creators.insert(cid);
            }
            let match_badge: Option<&str> = if is_staff_match {
                Some("Matched by Dynamisia")
            } else {
                None
            };
            json!({
                "id": r.get::<Uuid, _>("id"),
                "campaign_id": camp_id,
                "campaign_title": r.get::<String, _>("campaign_title"),
                "creator_id": cid,
                "creator_name": creator_name,
                "creator_country": creator_country,
                "creator_niches": creator_niches,
                "skill_level": skill_level,
                "proposal_text": r.get::<String, _>("proposal_text"),
                "status": status,
                "usage_rights_fee_minor": r.get::<i64, _>("usage_rights_fee_minor"),
                "usage_rights_fee_currency": r.get::<String, _>("usage_rights_fee_currency").trim(),
                "usage_rights_mode": r.get::<String, _>("usage_rights_mode"),
                "match_badge": match_badge,
                "match_pct": match_pct,
                "match_reasons": match_reasons,
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    let inv_rows = sqlx::query(
        "SELECT i.id, i.campaign_id, c.title AS campaign_title, i.creator_id, cp.short_name AS creator_name, \
         i.by_staff, i.reason_for_brand, i.status, i.expires_at, i.created_at \
         FROM campaign_invitations i \
         JOIN campaigns c ON c.id = i.campaign_id \
         JOIN creator_profiles cp ON cp.id = i.creator_id \
         WHERE i.workspace_id = $1 ORDER BY i.created_at DESC",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let invitations: Vec<Value> = inv_rows
        .into_iter()
        .map(|r| {
            let by_staff: bool = r.get("by_staff");
            let cid: Uuid = r.get("creator_id");
            let camp_id: Uuid = r.get("campaign_id");
            let creator_name: String = r.get("creator_name");
            if by_staff {
                staff_matched_creators.insert(cid);
            }
            if !campaign_best_match.contains_key(&camp_id) {
                campaign_best_match.insert(camp_id, (creator_name.clone(), 91, false));
            }
            let default_reason = if by_staff {
                "Matched by Dynamisia"
            } else {
                "Workspace invitation"
            };
            json!({
                "id": r.get::<Uuid, _>("id"),
                "campaign_id": camp_id,
                "campaign_title": r.get::<String, _>("campaign_title"),
                "creator_id": cid,
                "creator_name": creator_name,
                "by_staff": by_staff,
                "reason_for_brand": r.get::<Option<String>, _>("reason_for_brand").unwrap_or_else(|| default_reason.into()),
                "status": r.get::<String, _>("status"),
                "expires_at": r.get::<Option<DateTime<Utc>>, _>("expires_at"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    let mut monthly_committed_minor = 0i64;
    let campaigns: Vec<Value> = camp_rows
        .into_iter()
        .map(|r| {
            let cid: Uuid = r.get("id");
            let title: String = r.get("title");
            let status: String = r.get("status");
            let budget: i64 = r.get("budget_per_creator_minor");
            let slots: i32 = r.get("creator_slots");
            if status != "draft" && status != "cancelled" {
                monthly_committed_minor += budget * i64::from(slots);
            }
            if let Some(dd) = r.get::<Option<DateTime<Utc>>, _>("delivery_deadline") {
                calendar.push(json!({
                    "id": format!("camp-del-{}", cid),
                    "kind": "campaign_delivery",
                    "title": title.clone(),
                    "due_date": dd.date_naive(),
                    "status": status.clone(),
                }));
            }
            let m1 = r.get::<bool, _>("m1_funded") || status != "draft";
            let m2 = r.get::<bool, _>("m2_funded");
            let m3 = r.get::<bool, _>("m3_funded") || status == "completed" || status == "payment_released";
            let funding_stage = if m3 {
                3
            } else if m2 {
                2
            } else if m1 {
                1
            } else {
                0
            };
            let booked_name: Option<String> = r.get("booked_creator_name");
            let (matched_creator_name, matched_fit_pct) = if let Some(bname) = booked_name {
                let pct = campaign_best_match
                    .get(&cid)
                    .map(|(_, p, _)| *p)
                    .unwrap_or(94);
                (Some(bname), Some(pct))
            } else if let Some((aname, pct, _)) = campaign_best_match.get(&cid) {
                (Some(aname.clone()), Some(*pct))
            } else {
                (None, None)
            };
            let objective: String = r.get("objective");
            let objectives_raw: Vec<String> = r.get("objectives");
            let (_, objectives) =
                crate::v4_routes::normalize_campaign_objectives(&objective, Some(objectives_raw));
            let target_niche: String = r.get("target_niche");
            let revisions_included: i32 = r.get("revisions_included");
            let usage_rights: Vec<String> = r.get("usage_rights");
            let usage_rights_term: String = r.get("usage_rights_term");
            let languages: Vec<String> = r.get("languages");
            let countries: Vec<String> = r.get("countries");
            let formats: Vec<String> = r.get("formats");
            let delivery_type: String = r.get("delivery_type");
            let raw_brief: Option<Value> = r.get("brief_sections");
            let synth_input = crate::v4_routes::BriefSynthInput {
                title: &title,
                objective: &objective,
                objectives: &objectives,
                target_niche: &target_niche,
                creator_slots: slots,
                revisions_included,
                usage_rights: &usage_rights,
                usage_rights_term: &usage_rights_term,
                formats: &formats,
                delivery_type: &delivery_type,
                languages: &languages,
                countries: &countries,
            };
            let brief_sections = if crate::v4_routes::is_empty_brief_sections(&raw_brief) {
                crate::v4_routes::synthesize_brief_sections(&synth_input, None)
            } else {
                crate::v4_routes::synthesize_brief_sections(&synth_input, raw_brief.as_ref())
            };
            let stored_fee: i64 = r.get("brand_fee_minor");
            let brand_fee_minor = stored_fee.max(crate::v4_routes::calculate_brand_fee_minor(slots));
            json!({
                "id": cid,
                "title": title,
                "objective": objective,
                "objectives": objectives,
                "target_niche": target_niche,
                "campaign_type": r.get::<String, _>("campaign_type"),
                "recurring_cycles": r.get::<Option<i32>, _>("recurring_cycles"),
                "recurring_monthly_volume": r.get::<Option<i32>, _>("recurring_monthly_volume"),
                "product_reference_url": r.get::<String, _>("product_reference_url"),
                "shipping_pickup_address": r.get::<String, _>("shipping_pickup_address"),
                "shipping_package_weight_grams": r.get::<Option<i32>, _>("shipping_package_weight_grams"),
                "shipping_package_dimensions": r.get::<String, _>("shipping_package_dimensions"),
                "shipping_dhl_quote_minor": r.get::<i64, _>("shipping_dhl_quote_minor"),
                "matching_sla_due_at": r.get::<Option<DateTime<Utc>>, _>("matching_sla_due_at"),
                "usage_agreement_brand_accepted_at": r.get::<Option<DateTime<Utc>>, _>("usage_agreement_brand_accepted_at"),
                "usage_agreement_brand_ip": r.get::<String, _>("usage_agreement_brand_ip"),
                "matched_creator_name": matched_creator_name,
                "matched_fit_pct": matched_fit_pct,
                "visibility": r.get::<String, _>("visibility"),
                "payer_type": r.get::<String, _>("payer_type"),
                "budget_per_creator_minor": budget,
                "currency": r.get::<String, _>("currency").trim(),
                "creator_slots": slots,
                "filled_slots": r.get::<i64, _>("filled_slots"),
                "revisions_included": revisions_included,
                "usage_rights": usage_rights,
                "usage_rights_term": usage_rights_term,
                "portfolio_policy": r.get::<String, _>("portfolio_policy"),
                "requires_shipping": r.get::<bool, _>("requires_shipping"),
                "languages": languages,
                "countries": countries,
                "formats": formats,
                "delivery_type": delivery_type,
                "required_capabilities": r.get::<Vec<String>, _>("required_capabilities"),
                "review_notes": r.get::<String, _>("review_notes"),
                "application_deadline": r.get::<Option<DateTime<Utc>>, _>("application_deadline"),
                "delivery_deadline": r.get::<Option<DateTime<Utc>>, _>("delivery_deadline"),
                "brand_fee_minor": brand_fee_minor,
                "commission_bps": r.get::<i32, _>("commission_bps"),
                "dyna_brief_used": r.get::<bool, _>("dyna_brief_used"),
                "status": status,
                "funding_stage": funding_stage,
                "brief_version_no": r.get::<Option<i32>, _>("brief_version_no").unwrap_or(1),
                "brief_sections": brief_sections,
                "published_at": r.get::<Option<DateTime<Utc>>, _>("published_at"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Jobs with milestones, submissions, revision_requests, shipping
    let job_rows = sqlx::query(
        "SELECT j.id, j.campaign_id, c.title AS campaign_title, j.creator_id, cp.short_name AS creator_name, \
         j.budget_minor, j.usage_rights_fee_minor, j.usage_rights_mode, j.commission_bps, j.currency, \
         j.revisions_used, j.revisions_included, j.status, j.delivery_deadline, j.review_due_at, j.created_at, \
         j.usage_agreement_creator_accepted_at, j.creator_shipping_opted_in, j.preview_clip_duration_sec, \
         c.requires_shipping, c.usage_agreement_brand_accepted_at, c.brand_fee_minor, c.creator_slots, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm1' AND m.status IN ('funded','released')) AS m1_funded, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm2' AND m.status IN ('funded','released')) AS m2_funded, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm3' AND m.status IN ('funded','released')) AS m3_funded, \
         EXISTS(SELECT 1 FROM creator_brand_reviews r WHERE r.job_id = j.id) AS has_brand_review, \
         st.status AS shipping_status, st.carrier AS shipping_carrier, st.tracking_number AS shipping_tracking, \
         st.tracking_url AS shipping_tracking_url, st.dhl_quote_minor AS shipping_dhl_quote_minor, \
         st.brand_issue_notified AS shipping_brand_issue_notified, st.shipped_at AS shipping_shipped_at \
         FROM jobs j \
         JOIN campaigns c ON c.id = j.campaign_id \
         JOIN creator_profiles cp ON cp.id = j.creator_id \
         LEFT JOIN LATERAL (SELECT status, carrier, tracking_number, tracking_url, dhl_quote_minor, brand_issue_notified, shipped_at FROM shipping_tasks s WHERE s.job_id = j.id ORDER BY s.created_at DESC LIMIT 1) st ON true \
         WHERE j.workspace_id = $1 ORDER BY j.created_at DESC",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut jobs: Vec<Value> = Vec::new();
    for r in job_rows {
        let jid: Uuid = r.get("id");
        let b: i64 = r.get("budget_minor");
        let rf: i64 = r.get("usage_rights_fee_minor");
        let mode_s: String = r.get("usage_rights_mode");
        let bps: i32 = r.get("commission_bps");
        let req_ship: bool = r.get("requires_shipping");
        let camp_slots: i32 = r.get("creator_slots");
        let camp_fee: i64 = r
            .get::<i64, _>("brand_fee_minor")
            .max(crate::v4_routes::calculate_brand_fee_minor(camp_slots));
        let ship_q = if req_ship { 1290 } else { 0 };
        let mode = if mode_s == "included" {
            UsageRightsMode::Included
        } else {
            UsageRightsMode::AddOn
        };
        let pricing = calculate_job_pricing(b, rf, mode, camp_fee, ship_q, 0, bps).ok();
        let status: String = r.get("status");
        let title: String = r.get("campaign_title");

        if let Some(rd) = r.get::<Option<DateTime<Utc>>, _>("review_due_at") {
            calendar.push(json!({
                "id": format!("rev-{}", jid),
                "kind": "review_due_72h",
                "title": title.clone(),
                "due_date": rd.date_naive(),
                "status": status.clone(),
            }));
        }

        let sub_rows = sqlx::query(
            "SELECT id, version_no, notes, decision, created_at FROM submissions WHERE job_id = $1 ORDER BY version_no DESC",
        )
        .bind(jid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        let submissions: Vec<Value> = sub_rows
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

        let rev_rows = sqlx::query(
            "SELECT id, round_no, items, notes, created_at FROM revision_requests WHERE job_id = $1 ORDER BY round_no DESC",
        )
        .bind(jid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        let revision_requests: Vec<Value> = rev_rows
            .into_iter()
            .map(|rr| {
                json!({
                    "id": rr.get::<Uuid, _>("id"),
                    "round_no": rr.get::<i32, _>("round_no"),
                    "items": rr.get::<Value, _>("items"),
                    "notes": rr.get::<String, _>("notes"),
                    "created_at": rr.get::<DateTime<Utc>, _>("created_at"),
                })
            })
            .collect();

        let raw_ship_status: Option<String> = r.get("shipping_status");
        let ship_issue_notified: bool = r
            .get::<Option<bool>, _>("shipping_brand_issue_notified")
            .unwrap_or(false);
        let ship_shipped_at: Option<DateTime<Utc>> = r.get("shipping_shipped_at");
        let visible_ship_status = raw_ship_status.map(|s| {
            if (s == "incident" || s == "issue") && !ship_issue_notified {
                if ship_shipped_at.is_some() {
                    "shipped".to_string()
                } else {
                    "ready_to_ship".to_string()
                }
            } else {
                s
            }
        });

        let m3_funded: bool = r.get("m3_funded");
        let admin_approved = matches!(status.as_str(), "approved" | "approved_payment_pending" | "paid");
        let full_asset_unlocked = admin_approved && m3_funded;
        let watermarked_preview_only = !full_asset_unlocked;
        let deliverable_access_state = if full_asset_unlocked {
            "unlocked_clean"
        } else if admin_approved {
            "awaiting_m3_payment"
        } else {
            "watermarked_preview_only"
        };

        jobs.push(json!({
            "job_id": jid,
            "campaign_id": r.get::<Uuid, _>("campaign_id"),
            "campaign_title": title,
            "creator_id": r.get::<Uuid, _>("creator_id"),
            "creator_name": r.get::<String, _>("creator_name"),
            "budget_minor": b,
            "usage_rights_fee_minor": rf,
            "usage_rights_mode": mode_s,
            "currency": r.get::<String, _>("currency").trim(),
            "status": status,
            "revisions_used": r.get::<i32, _>("revisions_used"),
            "revisions_included": r.get::<i32, _>("revisions_included"),
            "delivery_deadline": r.get::<Option<DateTime<Utc>>, _>("delivery_deadline"),
            "review_due_at": r.get::<Option<DateTime<Utc>>, _>("review_due_at"),
            "m1_funded": r.get::<bool, _>("m1_funded"),
            "m2_funded": r.get::<bool, _>("m2_funded"),
            "m3_funded": m3_funded,
            "watermarked_preview_only": watermarked_preview_only,
            "full_asset_unlocked": full_asset_unlocked,
            "deliverable_access_state": deliverable_access_state,
            "watermark_label": if watermarked_preview_only { "DYNAMISIA PREVIEW" } else { "" },
            "m1_plus_fee_minor": pricing.as_ref().map(|p| p.m1_plus_brand_fee_minor).unwrap_or(b / 3 + 2000),
            "m2_plus_ship_minor": pricing.as_ref().map(|p| p.m2_plus_shipping_minor).unwrap_or(b / 3 + ship_q),
            "m3_settlement_minor": pricing.as_ref().map(|p| p.m3_settlement_minor).unwrap_or(b - 2 * (b / 3) + rf),
            "creator_net_minor": pricing.as_ref().map(|p| p.creator_net_minor).unwrap_or(b),
            "payer_total_minor": pricing.as_ref().map(|p| p.payer_total_minor).unwrap_or(b + rf + 2000 + ship_q),
            "shipping_status": visible_ship_status,
            "shipping_carrier": r.get::<Option<String>, _>("shipping_carrier"),
            "shipping_tracking": r.get::<Option<String>, _>("shipping_tracking"),
            "shipping_tracking_url": r.get::<Option<String>, _>("shipping_tracking_url"),
            "shipping_dhl_quote_minor": r.get::<Option<i64>, _>("shipping_dhl_quote_minor").unwrap_or(0),
            "creator_shipping_opted_in": r.get::<bool, _>("creator_shipping_opted_in"),
            "usage_agreement_brand_accepted_at": r.get::<Option<DateTime<Utc>>, _>("usage_agreement_brand_accepted_at"),
            "usage_agreement_creator_accepted_at": r.get::<Option<DateTime<Utc>>, _>("usage_agreement_creator_accepted_at"),
            "preview_clip_duration_sec": r.get::<i32, _>("preview_clip_duration_sec"),
            "has_brand_review": r.get::<bool, _>("has_brand_review"),
            "submissions": submissions,
            "revision_requests": revision_requests,
        }));
    }

    // Privacy-safe approved creators directory (B1, R4, corrections_v3 Section 7):
    // STRICTLY approved creators with populated bio; ZERO email/phone/private address/social handles/legal surname
    let cr_rows = sqlx::query(
        "SELECT id, short_name, bio, country, city, legal_first_name, legal_surname, handle, \
         languages, niches, formats, capabilities, equipment, \
         starting_fee_minor, turnaround_days, skill_level, availability, usage_rights_mode, \
         age_range, revisions_policy_count, vetted_for_shipping, payouts_active, age_18_confirmed_at, photo_url, \
         (SELECT COUNT(*) FROM jobs j2 WHERE j2.creator_id = creator_profiles.id AND j2.status IN ('approved','paid')) AS completed_campaigns_count, \
         EXISTS(SELECT 1 FROM creator_social_profiles sp WHERE sp.creator_id = creator_profiles.id) AS has_social, \
         EXISTS(SELECT 1 FROM creator_private_addresses pa WHERE pa.creator_id = creator_profiles.id) AS has_addr \
         FROM creator_profiles \
         WHERE verification_status = 'approved' AND LENGTH(TRIM(bio)) > 0 \
         ORDER BY created_at ASC LIMIT 50",
    )
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let saved_rows = sqlx::query(
        "SELECT creator_id, note FROM saved_creators WHERE workspace_id = $1",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let mut saved_notes = std::collections::BTreeMap::new();
    let mut saved_creator_ids: Vec<Uuid> = Vec::new();
    for sr in saved_rows {
        let cid: Uuid = sr.get("creator_id");
        saved_creator_ids.push(cid);
        saved_notes.insert(cid, sr.get::<String, _>("note"));
    }

    let mut creators_directory: Vec<Value> = Vec::new();
    for cr in cr_rows {
        let cid: Uuid = cr.get("id");
        let port_rows = sqlx::query(
            "SELECT id, title, niche, format, duration_seconds, media_url, width, height, aspect_ratio \
             FROM creator_portfolio_items \
             WHERE creator_id = $1 AND visibility = 'public_profile' ORDER BY created_at DESC LIMIT 6",
        )
        .bind(cid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        let portfolio: Vec<Value> = port_rows
            .into_iter()
            .map(|p| {
                json!({
                    "id": p.get::<Uuid, _>("id"),
                    "title": p.get::<String, _>("title"),
                    "niche": p.get::<String, _>("niche"),
                    "format": p.get::<String, _>("format"),
                    "duration_seconds": p.get::<i32, _>("duration_seconds"),
                    "media_url": p.get::<Option<String>, _>("media_url").unwrap_or_default(),
                    "width": p.get::<Option<i32>, _>("width"),
                    "height": p.get::<Option<i32>, _>("height"),
                    "aspect_ratio": p.get::<Option<String>, _>("aspect_ratio"),
                })
            })
            .collect();

        let rate_rows = sqlx::query(
            "SELECT right_kind, offered, max_term, term, amount_minor, currency \
             FROM creator_usage_rights_rates WHERE creator_id = $1 AND offered = true ORDER BY right_kind ASC",
        )
        .bind(cid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        let rates: Vec<Value> = rate_rows
            .into_iter()
            .map(|rt| {
                json!({
                    "right_kind": rt.get::<String, _>("right_kind"),
                    "offered": rt.get::<bool, _>("offered"),
                    "max_term": rt.get::<String, _>("max_term"),
                    "term": rt.get::<String, _>("term"),
                    "amount_minor": rt.get::<Option<i64>, _>("amount_minor").unwrap_or(0),
                    "currency": rt.get::<String, _>("currency").trim(),
                })
            })
            .collect();

        let short_name: String = cr.get("short_name");
        let bio: String = cr.get("bio");
        let country: String = cr.get::<String, _>("country").trim().to_string();
        let city: String = cr.get("city");
        let legal_first: String = cr.get("legal_first_name");
        let legal_sur: String = cr.get("legal_surname");
        let handle_s: String = cr.get("handle");
        let languages: Vec<String> = cr.get("languages");
        let niches: Vec<String> = cr.get("niches");
        let formats: Vec<String> = cr.get("formats");
        let capabilities: Vec<String> = cr.get("capabilities");
        let equipment: Vec<String> = cr.get("equipment");
        let starting_fee: i64 = cr.get("starting_fee_minor");
        let turnaround: i32 = cr.get("turnaround_days");
        let skill_level: String = cr.get("skill_level");
        let payouts_active: bool = cr.get("payouts_active");
        let age_18 = cr.get::<Option<DateTime<Utc>>, _>("age_18_confirmed_at").is_some();
        let has_social: bool = cr.get("has_social");
        let has_addr: bool = cr.get("has_addr");
        let completed_campaigns_count: i64 = cr.get("completed_campaigns_count");
        let has_demo = !portfolio.is_empty();

        let checks = [
            !short_name.trim().is_empty(),
            !legal_first.trim().is_empty() && !legal_sur.trim().is_empty(),
            !handle_s.trim().is_empty(),
            bio.trim().len() >= 15,
            !country.is_empty() && !city.trim().is_empty(),
            !languages.is_empty(),
            !niches.is_empty(),
            !formats.is_empty(),
            !capabilities.is_empty(),
            !equipment.is_empty(),
            starting_fee > 0 && turnaround > 0,
            !rates.is_empty(),
            has_demo,
            has_social,
            has_addr,
            payouts_active,
            age_18,
        ];
        let done_cnt = checks.iter().filter(|&&b| b).count();
        let profile_completion_pct = ((done_cnt as f64 / 17.0) * 100.0).round() as i32;

        let (match_score, match_reasons) = crate::v3_routes::compute_match_pct(
            &dir_target_niche,
            &dir_langs,
            &dir_countries,
            &dir_formats,
            &dir_caps,
            &niches,
            &languages,
            &country,
            &formats,
            &capabilities,
            &skill_level,
            completed_campaigns_count,
        );

        let mut styles: Vec<String> = Vec::new();
        for f in &formats {
            if !styles.iter().any(|s| s.eq_ignore_ascii_case(f)) {
                styles.push(f.clone());
            }
        }
        for c in &capabilities {
            if styles.len() < 5 && !styles.iter().any(|s| s.eq_ignore_ascii_case(c)) {
                styles.push(c.clone());
            }
        }

        let (brand_reviews, avg_rating, reviews_count) =
            crate::v3_routes::load_creator_brand_reviews(pool, cid).await;

        let match_badge: Option<&str> = if staff_matched_creators.contains(&cid) {
            Some("Matched by Dynamisia")
        } else {
            None
        };

        creators_directory.push(json!({
            "creator_id": cid,
            "short_name": short_name,
            "bio": bio,
            "country": country,
            "languages": languages,
            "niches": niches,
            "formats": formats,
            "capabilities": capabilities,
            "equipment": equipment,
            "styles": styles,
            "starting_fee_minor": starting_fee,
            "turnaround_days": turnaround,
            "skill_level": skill_level,
            "availability": cr.get::<String, _>("availability"),
            "usage_rights_mode": cr.get::<String, _>("usage_rights_mode"),
            "age_range": cr.get::<String, _>("age_range"),
            "completed_campaigns_count": completed_campaigns_count,
            "profile_completion_pct": profile_completion_pct,
            "has_demo": has_demo,
            "match_score": match_score,
            "match_reasons": match_reasons,
            "revisions_policy_count": cr.get::<i32, _>("revisions_policy_count"),
            "vetted_for_shipping": cr.get::<bool, _>("vetted_for_shipping"),
            "brand_reviews": brand_reviews,
            "avg_rating": avg_rating,
            "reviews_count": reviews_count,
            "match_badge": match_badge,
            "saved": saved_notes.contains_key(&cid),
            "saved_note": saved_notes.get(&cid).cloned().unwrap_or_default(),
            "usage_rights_rates": rates,
            "portfolio": portfolio,
        }));
    }

    // Approved assets + usage_rights_agreements + publications/results
    let asset_rows = sqlx::query(
        "SELECT a.id, a.campaign_id, c.title AS campaign_title, a.job_id, a.creator_id, cp.short_name AS creator_name, \
         f.filename, a.format, a.hook_variant, a.download_count, a.approved_at, \
         (j.status IN ('approved', 'approved_payment_pending', 'paid') \
          AND EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = a.job_id AND m.kind = 'm3' AND m.status IN ('funded', 'released'))) AS full_asset_unlocked \
         FROM approved_assets a \
         JOIN files f ON f.id = a.file_id \
         JOIN jobs j ON j.id = a.job_id \
         JOIN campaigns c ON c.id = a.campaign_id \
         JOIN creator_profiles cp ON cp.id = a.creator_id \
         WHERE a.workspace_id = $1 ORDER BY a.approved_at DESC",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut assets: Vec<Value> = Vec::new();
    for ar in asset_rows {
        let aid: Uuid = ar.get("id");
        let agr_rows = sqlx::query(
            "SELECT id, rights, term, starts_at, ends_at, portfolio_allowed, fee_minor, currency \
             FROM usage_rights_agreements WHERE asset_id = $1 ORDER BY created_at DESC",
        )
        .bind(aid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        let agreements: Vec<Value> = agr_rows
            .into_iter()
            .map(|ag| {
                json!({
                    "id": ag.get::<Uuid, _>("id"),
                    "rights": ag.get::<Vec<String>, _>("rights"),
                    "term": ag.get::<String, _>("term"),
                    "starts_at": ag.get::<DateTime<Utc>, _>("starts_at"),
                    "ends_at": ag.get::<Option<DateTime<Utc>>, _>("ends_at"),
                    "portfolio_allowed": ag.get::<bool, _>("portfolio_allowed"),
                    "fee_minor": ag.get::<i64, _>("fee_minor"),
                    "currency": ag.get::<String, _>("currency").trim(),
                })
            })
            .collect();

        let pub_rows = sqlx::query(
            "SELECT p.id, p.platform, p.placement, p.url, p.external_id, p.published_at, \
             r.as_of_date, r.views, r.likes, r.comments, r.shares, r.saves, r.three_second_views, r.complete_views \
             FROM asset_publications p \
             LEFT JOIN LATERAL (SELECT * FROM asset_results ar WHERE ar.publication_id = p.id ORDER BY ar.created_at DESC LIMIT 1) r ON true \
             WHERE p.asset_id = $1 ORDER BY p.created_at DESC",
        )
        .bind(aid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        let pubs: Vec<Value> = pub_rows
            .into_iter()
            .map(|p| {
                let views: Option<i64> = p.get("views");
                let v3s: Option<i64> = p.get("three_second_views");
                let likes: Option<i64> = p.get("likes");
                let comments: Option<i64> = p.get("comments");
                let shares: Option<i64> = p.get("shares");
                let saves: Option<i64> = p.get("saves");
                let hook_pct = views.filter(|&v| v > 0).and_then(|v| v3s.map(|h| (h as f64 / v as f64) * 100.0));
                let eng_pct = views.filter(|&v| v > 0).map(|v| {
                    ((likes.unwrap_or(0) + comments.unwrap_or(0) + shares.unwrap_or(0) + saves.unwrap_or(0)) as f64 / v as f64) * 100.0
                });
                json!({
                    "publication_id": p.get::<Uuid, _>("id"),
                    "platform": p.get::<String, _>("platform"),
                    "placement": p.get::<String, _>("placement"),
                    "url": p.get::<Option<String>, _>("url"),
                    "external_id": p.get::<Option<String>, _>("external_id"),
                    "published_at": p.get::<NaiveDate, _>("published_at"),
                    "as_of_date": p.get::<Option<NaiveDate>, _>("as_of_date"),
                    "views": views,
                    "hook_rate_pct": hook_pct,
                    "engagement_rate_pct": eng_pct,
                })
            })
            .collect();

        let full_asset_unlocked: bool = ar.get("full_asset_unlocked");
        assets.push(json!({
            "asset_id": aid,
            "campaign_id": ar.get::<Uuid, _>("campaign_id"),
            "campaign_title": ar.get::<String, _>("campaign_title"),
            "job_id": ar.get::<Uuid, _>("job_id"),
            "creator_id": ar.get::<Uuid, _>("creator_id"),
            "creator_name": ar.get::<String, _>("creator_name"),
            "filename": ar.get::<String, _>("filename"),
            "format": ar.get::<String, _>("format"),
            "hook_variant": ar.get::<Option<String>, _>("hook_variant"),
            "download_count": ar.get::<i32, _>("download_count"),
            "approved_at": ar.get::<DateTime<Utc>, _>("approved_at"),
            "watermarked_preview_only": !full_asset_unlocked,
            "full_asset_unlocked": full_asset_unlocked,
            "agreements": agreements,
            "publications": pubs,
        }));
    }

    // Shipping tasks (privacy-safe: status, carrier, tracking, quote & two-stage brand pickup info only;
    // HIDE issue/incident status and issue_reason until Back Office sets brand_issue_notified = true!)
    let ship_rows = sqlx::query(
        "SELECT s.id, s.job_id, j.campaign_id, c.title AS campaign_title, cp.short_name AS creator_name, \
         s.status, s.carrier, s.tracking_number, s.tracking_url, s.quoted_cost_minor, s.actual_cost_minor, \
         s.dhl_quote_minor, s.issue_reason, s.brand_issue_notified, s.currency, s.shipped_at, s.delivered_at, \
         c.product_reference_url, c.shipping_pickup_address, c.shipping_package_weight_grams, \
         c.shipping_package_dimensions, c.shipping_dhl_quote_minor \
         FROM shipping_tasks s \
         JOIN jobs j ON j.id = s.job_id \
         JOIN campaigns c ON c.id = j.campaign_id \
         JOIN creator_profiles cp ON cp.id = j.creator_id \
         WHERE s.workspace_id = $1 ORDER BY s.created_at DESC",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let shipping_tasks: Vec<Value> = ship_rows
        .into_iter()
        .map(|s| {
            let raw_status: String = s.get("status");
            let brand_notified: bool = s.get("brand_issue_notified");
            let shipped_at: Option<DateTime<Utc>> = s.get("shipped_at");
            let raw_issue_reason: String = s.get("issue_reason");
            let is_issue = raw_status == "incident" || raw_status == "issue";
            let visible_status = if is_issue && !brand_notified {
                if shipped_at.is_some() {
                    "shipped".to_string()
                } else {
                    "ready_to_ship".to_string()
                }
            } else {
                raw_status
            };
            let visible_issue_reason: Option<String> = if brand_notified && !raw_issue_reason.trim().is_empty() {
                Some(raw_issue_reason)
            } else {
                None
            };
            let task_dhl: i64 = s.get("dhl_quote_minor");
            let camp_dhl: i64 = s.get("shipping_dhl_quote_minor");
            let effective_dhl_quote = if task_dhl > 0 { task_dhl } else { camp_dhl };
            json!({
                "task_id": s.get::<Uuid, _>("id"),
                "job_id": s.get::<Uuid, _>("job_id"),
                "campaign_id": s.get::<Uuid, _>("campaign_id"),
                "campaign_title": s.get::<String, _>("campaign_title"),
                "creator_name": s.get::<String, _>("creator_name"),
                "status": visible_status,
                "carrier": s.get::<Option<String>, _>("carrier"),
                "tracking_number": s.get::<Option<String>, _>("tracking_number"),
                "tracking_url": s.get::<Option<String>, _>("tracking_url"),
                "quoted_cost_minor": s.get::<Option<i64>, _>("quoted_cost_minor"),
                "actual_cost_minor": s.get::<Option<i64>, _>("actual_cost_minor"),
                "shipping_dhl_quote_minor": effective_dhl_quote,
                "product_reference_url": s.get::<String, _>("product_reference_url"),
                "shipping_pickup_address": s.get::<String, _>("shipping_pickup_address"),
                "shipping_package_weight_grams": s.get::<Option<i32>, _>("shipping_package_weight_grams"),
                "shipping_package_dimensions": s.get::<String, _>("shipping_package_dimensions"),
                "brand_issue_notified": brand_notified,
                "issue_reason": visible_issue_reason,
                "currency": s.get::<String, _>("currency").trim(),
                "shipped_at": shipped_at,
                "delivered_at": s.get::<Option<DateTime<Utc>>, _>("delivered_at"),
            })
        })
        .collect();

    // Threads & messages
    let thr_rows = sqlx::query(
        "SELECT t.id, t.kind, t.is_locked, t.job_id, COALESCE(j.campaign_id, a.campaign_id) AS campaign_id, \
         COALESCE(j.status, a.status, 'active') AS context_status, \
         COALESCE(cj.title, ca.title, 'Workspace thread') AS subject_title, \
         COALESCE(cpj.short_name, cpa.short_name, 'Dynamisia Team') AS counterpart_name, t.created_at \
         FROM threads t \
         LEFT JOIN jobs j ON j.id = t.job_id \
         LEFT JOIN campaigns cj ON cj.id = j.campaign_id \
         LEFT JOIN creator_profiles cpj ON cpj.id = j.creator_id \
         LEFT JOIN applications a ON a.id = t.application_id \
         LEFT JOIN campaigns ca ON ca.id = a.campaign_id \
         LEFT JOIN creator_profiles cpa ON cpa.id = a.creator_id \
         WHERE t.workspace_id = $1 ORDER BY t.created_at DESC",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut threads: Vec<Value> = Vec::new();
    for tr in thr_rows {
        let tid: Uuid = tr.get("id");
        let msg_rows = sqlx::query(
            "SELECT m.id, m.sender_id, u.display_name AS sender_name, u.account_type AS sender_account_type, \
             m.body_masked, m.created_at \
             FROM messages m JOIN users u ON u.id = m.sender_id \
             WHERE m.thread_id = $1 AND m.is_internal_note = false AND m.hidden_by_staff = false \
             ORDER BY m.created_at ASC",
        )
        .bind(tid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        let msgs: Vec<Value> = msg_rows
            .into_iter()
            .map(|m| {
                let sid: Uuid = m.get("sender_id");
                let sat: String = m.get("sender_account_type");
                let sender_role = match sat.as_str() {
                    "creator" => "creator",
                    "staff" => "staff",
                    _ => "brand",
                };
                json!({
                    "id": m.get::<Uuid, _>("id"),
                    "sender_name": m.get::<String, _>("sender_name"),
                    "sender_role": sender_role,
                    "is_me": sid == view.user_id,
                    "body": m.get::<String, _>("body_masked"),
                    "created_at": m.get::<DateTime<Utc>, _>("created_at"),
                })
            })
            .collect();
        threads.push(json!({
            "thread_id": tid,
            "kind": tr.get::<String, _>("kind"),
            "is_locked": tr.get::<bool, _>("is_locked"),
            "job_id": tr.get::<Option<Uuid>, _>("job_id"),
            "campaign_id": tr.get::<Option<Uuid>, _>("campaign_id"),
            "context_status": tr.get::<String, _>("context_status"),
            "subject_title": tr.get::<String, _>("subject_title"),
            "counterpart_name": tr.get::<String, _>("counterpart_name"),
            "messages": msgs,
        }));
    }

    // Memberships & Delegations
    let mem_rows = sqlx::query(
        "SELECT m.id, m.user_id, u.display_name, u.email, m.role, m.scope_type, m.status \
         FROM memberships m JOIN users u ON u.id = m.user_id \
         WHERE m.workspace_id = $1 AND m.status = 'active' ORDER BY m.created_at ASC",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let members: Vec<Value> = mem_rows
        .into_iter()
        .map(|m| {
            json!({
                "id": m.get::<Uuid, _>("id"),
                "user_id": m.get::<Uuid, _>("user_id"),
                "display_name": m.get::<String, _>("display_name"),
                "email": m.get::<String, _>("email"),
                "role": m.get::<String, _>("role"),
                "scope_type": m.get::<String, _>("scope_type"),
                "status": m.get::<String, _>("status"),
            })
        })
        .collect();

    let del_rows = sqlx::query(
        "SELECT d.id, d.agency_id, a.name AS agency_name, d.role_ceiling, d.can_pay, d.status, d.created_at \
         FROM delegations d JOIN agencies a ON a.id = d.agency_id \
         WHERE d.workspace_id = $1 ORDER BY d.created_at DESC",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let delegations: Vec<Value> = del_rows
        .into_iter()
        .map(|d| {
            json!({
                "id": d.get::<Uuid, _>("id"),
                "agency_id": d.get::<Uuid, _>("agency_id"),
                "agency_name": d.get::<String, _>("agency_name"),
                "role_ceiling": d.get::<String, _>("role_ceiling"),
                "can_pay": d.get::<bool, _>("can_pay"),
                "status": d.get::<String, _>("status"),
                "created_at": d.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Invoices (B2 / AGD-007: when accessed via agency delegation, filter strictly to agency_id!)
    let invc_rows = if effective_role.starts_with("agency_") {
        if let Some(aid) = view.agency_id {
            sqlx::query(
                "SELECT id, invoice_number, agency_id, kind, subtotal_minor, tax_minor, total_minor, currency, status, items_summary, issued_at \
                 FROM invoices WHERE workspace_id = $1 AND agency_id = $2 ORDER BY issued_at DESC",
            )
            .bind(wid)
            .bind(aid)
            .fetch_all(pool)
            .await
            .unwrap_or_default()
        } else {
            Vec::new()
        }
    } else {
        sqlx::query(
            "SELECT id, invoice_number, agency_id, kind, subtotal_minor, tax_minor, total_minor, currency, status, items_summary, issued_at \
             FROM invoices WHERE workspace_id = $1 ORDER BY issued_at DESC",
        )
        .bind(wid)
        .fetch_all(pool)
        .await
        .unwrap_or_default()
    };
    let invoices: Vec<Value> = invc_rows
        .into_iter()
        .map(|iv| {
            let summary: String = iv.get("items_summary");
            let ag_opt: Option<Uuid> = iv.get("agency_id");
            let issuer_label = if summary.to_ascii_lowercase().contains("brand fee") || summary.to_ascii_lowercase().contains("m1") {
                "Dynamisia (platform fee & funding)"
            } else {
                "Creator production & usage rights"
            };
            json!({
                "id": iv.get::<Uuid, _>("id"),
                "invoice_number": iv.get::<String, _>("invoice_number"),
                "kind": iv.get::<String, _>("kind"),
                "subtotal_minor": iv.get::<i64, _>("subtotal_minor"),
                "tax_minor": iv.get::<i64, _>("tax_minor"),
                "total_minor": iv.get::<i64, _>("total_minor"),
                "currency": iv.get::<String, _>("currency").trim(),
                "status": iv.get::<String, _>("status"),
                "items_summary": summary,
                "issuer_label": issuer_label,
                "payer_label": if ag_opt.is_some() { "Agency" } else { "Brand" },
                "issued_at": iv.get::<DateTime<Utc>, _>("issued_at"),
            })
        })
        .collect();

    // Workspace activity log with real human actor names (R5)
    let act_rows = sqlx::query(
        "SELECT ae.id, ae.action, ae.target_type, ae.target_id, ae.audit_reason, ae.created_at, \
         COALESCE(u.display_name, 'Dynamisia System') AS actor_name \
         FROM audit_events ae \
         LEFT JOIN users u ON u.id = ae.actor_user_id \
         WHERE ae.target_id = $1 \
            OR ae.target_id IN (SELECT id::text FROM campaigns WHERE workspace_id = $2) \
            OR ae.target_id IN (SELECT id::text FROM jobs WHERE workspace_id = $2) \
         ORDER BY ae.created_at DESC LIMIT 40",
    )
    .bind(wid.to_string())
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let activity_log: Vec<Value> = act_rows
        .into_iter()
        .map(|a| {
            json!({
                "id": a.get::<Uuid, _>("id"),
                "action": a.get::<String, _>("action"),
                "target_type": a.get::<String, _>("target_type"),
                "target_id": a.get::<String, _>("target_id"),
                "actor_name": a.get::<String, _>("actor_name"),
                "summary": a.get::<Option<String>, _>("audit_reason").unwrap_or_default(),
                "created_at": a.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Team insights ("From the Dynamisia team", D-65)
    let ti_rows = sqlx::query(
        "SELECT id, campaign_id, kind, topic, title, body, acknowledged_at, created_at \
         FROM team_insights WHERE target_kind = 'brand' AND workspace_id = $1 \
         ORDER BY created_at DESC LIMIT 20",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let team_insights: Vec<Value> = ti_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "campaign_id": r.get::<Option<Uuid>, _>("campaign_id"),
                "kind": r.get::<String, _>("kind"),
                "topic": r.get::<String, _>("topic"),
                "title": r.get::<String, _>("title"),
                "body": r.get::<String, _>("body"),
                "acknowledged": r.get::<Option<DateTime<Utc>>, _>("acknowledged_at").is_some(),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // DynaBrain knowledge vault items (workspace-isolated, v4 structured columns)
    let db_rows = sqlx::query(
        "SELECT id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, \
         uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at \
         FROM dynabrain_items WHERE workspace_id = $1 AND owner_type = 'brand' \
         ORDER BY updated_at DESC, created_at DESC LIMIT 100",
    )
    .bind(wid)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let dynabrain_items: Vec<Value> = db_rows
        .iter()
        .map(crate::v3_routes::dynabrain_row_to_json)
        .collect();

    // Custom calendar notes & preparation time
    let note_rows = sqlx::query(
        "SELECT id, entry_date, title, body, category, prep_minutes, created_at \
         FROM calendar_notes \
         WHERE workspace_id = $1 OR (user_id = $2 AND workspace_id IS NULL) \
         ORDER BY entry_date ASC, created_at DESC LIMIT 200",
    )
    .bind(wid)
    .bind(view.user_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let mut calendar_notes: Vec<Value> = Vec::new();
    for nr in note_rows {
        let nid: Uuid = nr.get("id");
        let ed: NaiveDate = nr.get("entry_date");
        let title: String = nr.get("title");
        let body: String = nr.get("body");
        let cat: String = nr.get("category");
        let prep: i32 = nr.get("prep_minutes");
        calendar.push(json!({
            "id": format!("note-{}", nid),
            "note_id": nid,
            "kind": "custom_note",
            "title": title,
            "body": body,
            "category": cat,
            "prep_minutes": prep,
            "due_date": ed,
            "status": "scheduled",
        }));
        calendar_notes.push(json!({
            "id": nid,
            "entry_date": ed,
            "title": nr.get::<String, _>("title"),
            "body": nr.get::<String, _>("body"),
            "category": nr.get::<String, _>("category"),
            "prep_minutes": prep,
            "created_at": nr.get::<DateTime<Utc>, _>("created_at"),
        }));
    }

    calendar.sort_by(|a, b| {
        let da = a.get("due_date").and_then(|v| v.as_str()).unwrap_or("");
        let db_s = b.get("due_date").and_then(|v| v.as_str()).unwrap_or("");
        da.cmp(db_s)
    });

    Json(json!({
        "workspace": {
            "id": wid,
            "name": ws_row.get::<String, _>("name"),
            "industry": ws_row.get::<Option<String>, _>("industry").unwrap_or_else(|| "SaaS".into()),
            "size_tier": ws_row.get::<String, _>("size_tier"),
            "country": ws_row.get::<String, _>("country").trim(),
            "currency": ws_row.get::<String, _>("default_currency").trim(),
            "time_zone": ws_row.get::<String, _>("time_zone"),
            "budget_mode": ws_row.get::<String, _>("budget_mode"),
            "effective_role": effective_role,
            "monthly_committed_minor": monthly_committed_minor,
        },
        "brand_profile": brand_profile,
        "budget_settings": budget_settings,
        "goals": goals,
        "campaigns": campaigns,
        "applications": applications,
        "invitations": invitations,
        "jobs": jobs,
        "creators_directory": creators_directory,
        "saved_creator_ids": saved_creator_ids,
        "assets": assets,
        "shipping_tasks": shipping_tasks,
        "threads": threads,
        "members": members,
        "delegations": delegations,
        "invoices": invoices,
        "calendar": calendar,
        "calendar_notes": calendar_notes,
        "dynabrain_items": dynabrain_items,
        "activity_log": activity_log,
        "team_insights": team_insights,
        "feature_flags": feature_flags,
        "notifications": notifications,
        "agency_overview": agency_overview,
    }))
    .into_response()
}

// ============================================================================
// 3. Brand & Agency Interactive Mutations
// ============================================================================

#[derive(Deserialize)]
pub struct SaveBriefReq {
    pub sections: Value,
}

pub async fn save_campaign_brief(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, campaign_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<SaveBriefReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, _) = match require_workspace_session(&st, &headers, workspace_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let camp_row = sqlx::query(
        "SELECT title, objective, objectives, target_niche, creator_slots, revisions_included, \
         usage_rights, usage_rights_term, formats, delivery_type, languages, countries \
         FROM campaigns WHERE id = $1 AND workspace_id = $2",
    )
    .bind(campaign_id)
    .bind(workspace_id)
    .fetch_optional(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()));
    let sections_to_save = match camp_row {
        Ok(Some(cr)) => {
            let title: String = cr.get("title");
            let obj: String = cr.get("objective");
            let objs_raw: Vec<String> = cr.get("objectives");
            let (_, objectives) =
                crate::v4_routes::normalize_campaign_objectives(&obj, Some(objs_raw));
            let niche: String = cr.get("target_niche");
            let slots: i32 = cr.get("creator_slots");
            let revs: i32 = cr.get("revisions_included");
            let rights: Vec<String> = cr.get("usage_rights");
            let term: String = cr.get("usage_rights_term");
            let formats: Vec<String> = cr.get("formats");
            let delivery_type: String = cr.get("delivery_type");
            let languages: Vec<String> = cr.get("languages");
            let countries: Vec<String> = cr.get("countries");
            let synth_input = crate::v4_routes::BriefSynthInput {
                title: &title,
                objective: &obj,
                objectives: &objectives,
                target_niche: &niche,
                creator_slots: slots,
                revisions_included: revs,
                usage_rights: &rights,
                usage_rights_term: &term,
                formats: &formats,
                delivery_type: &delivery_type,
                languages: &languages,
                countries: &countries,
            };
            crate::v4_routes::synthesize_brief_sections(&synth_input, Some(&req.sections))
        }
        Ok(None) => return error_response(AppError::not_found("campaign not found")),
        Err(e) => return error_response(e),
    };

    let next_ver: i32 = sqlx::query_scalar(
        "SELECT COALESCE(MAX(version_no), 0) + 1 FROM brief_versions WHERE campaign_id = $1 AND workspace_id = $2",
    )
    .bind(campaign_id)
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(1);

    let bvid = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO brief_versions (id, workspace_id, campaign_id, version_no, sections, created_by) \
         VALUES ($1,$2,$3,$4,$5,$6)",
    )
    .bind(bvid)
    .bind(workspace_id)
    .bind(campaign_id)
    .bind(next_ver)
    .bind(&sections_to_save)
    .bind(view.user_id)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = sqlx::query("UPDATE campaigns SET dyna_brief_used = true, updated_at = now() WHERE id = $1 AND workspace_id = $2")
        .bind(campaign_id)
        .bind(workspace_id)
        .execute(pool)
        .await;

    Json(json!({
        "id": bvid,
        "campaign_id": campaign_id,
        "version_no": next_ver,
        "sections": sections_to_save,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct BriefQualifierReq {
    pub product_idea: String,
    pub objective: Option<String>,
    pub target_niche: Option<String>,
    pub target_audience: Option<String>,
    pub brand_name: Option<String>,
    pub mode: Option<String>,
    pub usage_rights: Option<Vec<String>>,
    pub claims: Option<String>,
}

pub async fn run_brief_qualifier(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<BriefQualifierReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }
    let idea = req.product_idea.trim();
    let words = idea.split_whitespace().count();
    let objective = req.objective.unwrap_or_else(|| "Conversions & sales".into());
    let niche = req.target_niche.unwrap_or_else(|| "SaaS".into());
    let audience = req.target_audience.unwrap_or_default();
    let rights = req.usage_rights.unwrap_or_else(|| vec!["organic_social".into(), "paid_social".into()]);

    let ws_name: String = sqlx::query_scalar("SELECT name FROM workspaces WHERE id = $1")
        .bind(workspace_id)
        .fetch_optional(&st.services.db.primary)
        .await
        .unwrap_or(None)
        .unwrap_or_else(|| "Your brand".into());
    let brand_name = req
        .brand_name
        .filter(|s| !s.trim().is_empty())
        .unwrap_or(ws_name);

    let mut still_missing: Vec<String> = Vec::new();
    let mut score = 40i32;
    if words >= 8 {
        score += 20;
    } else {
        still_missing.push("Add a short description of what viewers should see on camera".into());
    }
    if words >= 20 {
        score += 12;
    } else {
        still_missing.push("Include one concrete customer frustration or proof point".into());
    }
    if !audience.trim().is_empty() {
        score += 14;
    } else {
        still_missing.push("Name your primary target audience".into());
    }
    if !rights.is_empty() {
        score += 10;
    } else {
        still_missing.push("Pick the usage rights you need (organic, paid social, website)".into());
    }
    score = score.min(96);

    let input = DynaBriefInput {
        brand_name: brand_name.clone(),
        product: brand_name,
        industry: niche.clone(),
        objective: objective.clone(),
        target_audience: if audience.trim().is_empty() {
            format!("Everyday buyers looking for better {} outcomes", niche)
        } else {
            audience
        },
        formats: vec!["Talking-head video".into(), "Product demo".into()],
        platforms: vec!["TikTok".into(), "Instagram Reels".into()],
        length: "20-40 seconds".into(),
        delivery: "Edited video + raw footage".into(),
        languages: vec!["English".into()],
        claims: req.claims,
        rough_idea: if idea.is_empty() { None } else { Some(idea.to_string()) },
        shipping_required: false,
        website: None,
    };

    let draft_val = match ai::draft_brief_full(&input, 0) {
        Ok(d) => serde_json::to_value(d).unwrap_or_else(|_| json!({})),
        Err(_) => json!({}),
    };

    Json(json!({
        "labelled_ai": true,
        "mode": req.mode.unwrap_or_else(|| "guided".into()),
        "completeness_score": score,
        "status": if score >= 75 { "ready_to_publish" } else { "add_hook_details" },
        "still_missing": still_missing,
        "reassurance": "Nothing here scores or rejects your brand. Dyna highlights gaps so creators film what you need.",
        "sections": draft_val,
    }))
    .into_response()
}

#[derive(Deserialize, Default)]
pub struct ToggleSaveCreatorReq {
    #[serde(default)]
    pub note: String,
}

pub async fn toggle_save_creator(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, creator_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<ToggleSaveCreatorReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }
    let pool = &st.services.db.primary;
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM saved_creators WHERE workspace_id = $1 AND creator_id = $2)",
    )
    .bind(workspace_id)
    .bind(creator_id)
    .fetch_one(pool)
    .await
    .unwrap_or(false);

    if exists && req.note.trim().is_empty() {
        let _ = sqlx::query("DELETE FROM saved_creators WHERE workspace_id = $1 AND creator_id = $2")
            .bind(workspace_id)
            .bind(creator_id)
            .execute(pool)
            .await;
        Json(json!({ "creator_id": creator_id, "saved": false })).into_response()
    } else {
        let masked = mask_contacts(req.note.trim(), None);
        let _ = sqlx::query(
            "INSERT INTO saved_creators (workspace_id, creator_id, note) VALUES ($1,$2,$3) \
             ON CONFLICT (workspace_id, creator_id) DO UPDATE SET note = EXCLUDED.note",
        )
        .bind(workspace_id)
        .bind(creator_id)
        .bind(&masked.masked_text)
        .execute(pool)
        .await;
        Json(json!({ "creator_id": creator_id, "saved": true, "note": masked.masked_text })).into_response()
    }
}

#[derive(Deserialize)]
pub struct InviteCreatorReq {
    pub creator_id: Uuid,
    pub note: Option<String>,
}

pub async fn invite_creator_to_campaign(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, campaign_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<InviteCreatorReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }
    // B1: enforce approved-only creator invitations
    let approved: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM creator_profiles WHERE id = $1 AND verification_status = 'approved')",
    )
    .bind(req.creator_id)
    .fetch_one(&st.services.db.primary)
    .await
    .unwrap_or(false);
    if !approved {
        return error_response(AppError::unprocessable(
            "creator_not_approved",
            "only approved creators can be invited to campaigns",
        ));
    }

    // correction_v5: prevent duplicate 'sent' invitations for (workspace_id, campaign_id, creator_id)
    // and return the existing pending/sent invitation idempotently
    if let Some(existing_inv) = sqlx::query(
        "SELECT id, status FROM campaign_invitations \
         WHERE workspace_id = $1 AND campaign_id = $2 AND creator_id = $3 \
           AND status IN ('pending_staff_review','sent','accepted') \
         ORDER BY created_at DESC LIMIT 1",
    )
    .bind(workspace_id)
    .bind(campaign_id)
    .bind(req.creator_id)
    .fetch_optional(&st.services.db.primary)
    .await
    .unwrap_or(None)
    {
        return (
            StatusCode::OK,
            Json(json!({
                "invitation_id": existing_inv.get::<Uuid, _>("id"),
                "status": existing_inv.get::<String, _>("status"),
                "already_invited": true,
            })),
        )
            .into_response();
    }

    let id = new_uuid_v7();
    let note = req
        .note
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| mask_contacts(s, None).masked_text)
        .unwrap_or_else(|| "Direct campaign invitation from workspace".into());

    if let Err(e) = sqlx::query(
        "INSERT INTO campaign_invitations (id, workspace_id, campaign_id, creator_id, by_staff, reason_for_brand, status, expires_at) \
         VALUES ($1,$2,$3,$4,false,$5,'sent',now() + interval '5 days')",
    )
    .bind(id)
    .bind(workspace_id)
    .bind(campaign_id)
    .bind(req.creator_id)
    .bind(&note)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    (StatusCode::CREATED, Json(json!({ "invitation_id": id, "status": "sent" }))).into_response()
}

pub async fn select_application_creator(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, application_id)): Path<(Uuid, Uuid)>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let app_row = match sqlx::query(
        "SELECT a.campaign_id, a.creator_id, a.status AS app_status, a.usage_rights_fee_minor, a.usage_rights_mode, \
         c.budget_per_creator_minor, c.currency, c.commission_bps, c.revisions_included, c.creator_slots \
         FROM applications a JOIN campaigns c ON c.id = a.campaign_id \
         WHERE a.id = $1 AND a.workspace_id = $2 FOR UPDATE",
    )
    .bind(application_id)
    .bind(workspace_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("application not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let cid: Uuid = app_row.get("campaign_id");
    let creator_id: Uuid = app_row.get("creator_id");
    let app_status: String = app_row.get("app_status");
    let creator_slots: i32 = app_row.get("creator_slots");
    let budget: i64 = app_row.get("budget_per_creator_minor");
    let rf: i64 = app_row.get("usage_rights_fee_minor");
    let mode_s: String = app_row.get("usage_rights_mode");
    let curr: String = app_row.get::<String, _>("currency").trim().to_string();
    let bps: i32 = app_row.get("commission_bps");
    let revs: i32 = app_row.get("revisions_included");

    if app_status == "selected" {
        return error_response(AppError::conflict(
            "already_booked",
            "this creator has already been booked on this campaign",
        ));
    }

    // corrections_v3 Section 6: Single-creator / slot-cap selection lock
    let active_booked: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM jobs WHERE campaign_id = $1 AND status NOT IN ('cancelled','declined','expired')",
    )
    .bind(cid)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(0);
    if active_booked >= i64::from(creator_slots.max(1)) {
        return error_response(AppError::conflict(
            "already_booked",
            "a creator is already booked for this campaign slot; remaining applications are closed",
        ));
    }

    let _ = sqlx::query("UPDATE applications SET status = 'selected', updated_at = now() WHERE id = $1")
        .bind(application_id)
        .execute(&mut *tx)
        .await;

    let mut closed_remaining = 0u64;
    if active_booked + 1 >= i64::from(creator_slots.max(1)) {
        if let Ok(done) = sqlx::query(
            "UPDATE applications SET status = 'rejected', updated_at = now() \
             WHERE campaign_id = $1 AND id <> $2 \
               AND status IN ('pending_staff_review','staff_approved','shortlisted')",
        )
        .bind(cid)
        .bind(application_id)
        .execute(&mut *tx)
        .await
        {
            closed_remaining = done.rows_affected();
        }
        let _ = sqlx::query(
            "UPDATE campaigns SET status = 'creator_selected', updated_at = now() \
             WHERE id = $1 AND status IN ('open_for_applications','matching_in_progress','creator_shortlisted')",
        )
        .bind(cid)
        .execute(&mut *tx)
        .await;
    }

    let next_idx: i32 = sqlx::query_scalar(
        "SELECT COALESCE(MAX(slot_index), 0) + 1 FROM campaign_slots WHERE campaign_id = $1",
    )
    .bind(cid)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(1);

    let slot_id = new_uuid_v7();
    let job_id = new_uuid_v7();
    let _ = sqlx::query(
        "INSERT INTO campaign_slots (id, workspace_id, campaign_id, slot_index, status) VALUES ($1,$2,$3,$4,'filled')",
    )
    .bind(slot_id)
    .bind(workspace_id)
    .bind(cid)
    .bind(next_idx)
    .execute(&mut *tx)
    .await;

    if let Err(e) = sqlx::query(
        "INSERT INTO jobs (id, workspace_id, campaign_id, slot_id, creator_id, budget_minor, usage_rights_fee_minor, \
         usage_rights_mode, commission_bps, currency, revisions_included, status, delivery_deadline) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'awaiting_confirmation',now() + interval '7 days')",
    )
    .bind(job_id)
    .bind(workspace_id)
    .bind(cid)
    .bind(slot_id)
    .bind(creator_id)
    .bind(budget)
    .bind(rf)
    .bind(&mode_s)
    .bind(bps)
    .bind(&curr)
    .bind(revs)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = sqlx::query(
        "INSERT INTO milestones (id, workspace_id, campaign_id, job_id, kind, amount_minor, currency, status, funded_at) \
         VALUES ($1,$2,$3,$4,'m1',$5,$6,'funded',now())",
    )
    .bind(new_uuid_v7())
    .bind(workspace_id)
    .bind(cid)
    .bind(job_id)
    .bind(budget / 3)
    .bind(&curr)
    .execute(&mut *tx)
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "application_id": application_id,
            "job_id": job_id,
            "status": "awaiting_confirmation",
            "closed_other_applications": closed_remaining,
        })),
    )
        .into_response()
}

pub async fn shortlist_application_creator(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, application_id)): Path<(Uuid, Uuid)>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }
    let res = sqlx::query(
        "UPDATE applications SET status = 'shortlisted', updated_at = now() \
         WHERE id = $1 AND workspace_id = $2 RETURNING id",
    )
    .bind(application_id)
    .bind(workspace_id)
    .fetch_optional(&st.services.db.primary)
    .await;
    match res {
        Ok(Some(_)) => Json(json!({ "application_id": application_id, "status": "shortlisted" })).into_response(),
        Ok(None) => error_response(AppError::not_found("application not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

pub async fn decline_application_creator(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, application_id)): Path<(Uuid, Uuid)>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }
    let res = sqlx::query(
        "UPDATE applications SET status = 'rejected', updated_at = now() \
         WHERE id = $1 AND workspace_id = $2 RETURNING id",
    )
    .bind(application_id)
    .bind(workspace_id)
    .fetch_optional(&st.services.db.primary)
    .await;
    match res {
        Ok(Some(_)) => Json(json!({ "application_id": application_id, "status": "rejected" })).into_response(),
        Ok(None) => error_response(AppError::not_found("application not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

pub async fn fund_job_m2(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, job_id)): Path<(Uuid, Uuid)>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, _) = match require_workspace_session(&st, &headers, workspace_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let row = match sqlx::query(
        "SELECT j.campaign_id, j.budget_minor, j.currency, c.requires_shipping \
         FROM jobs j JOIN campaigns c ON c.id = j.campaign_id \
         WHERE j.id = $1 AND j.workspace_id = $2 FOR UPDATE",
    )
    .bind(job_id)
    .bind(workspace_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("job not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let already: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM milestones WHERE job_id = $1 AND kind = 'm2' AND status IN ('funded','released'))",
    )
    .bind(job_id)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(false);
    if already {
        return Json(json!({ "job_id": job_id, "m2_funded": true })).into_response();
    }

    let cid: Uuid = row.get("campaign_id");
    let budget: i64 = row.get("budget_minor");
    let curr_s: String = row.get::<String, _>("currency").trim().to_string();
    let req_ship: bool = row.get("requires_shipping");
    let curr = match Currency::parse(&curr_s) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let m2_minor = budget / 3;
    let ship_minor = if req_ship { 1290 } else { 0 };

    let _ = sqlx::query(
        "INSERT INTO milestones (id, workspace_id, campaign_id, job_id, kind, amount_minor, currency, status, funded_at) \
         VALUES ($1,$2,$3,$4,'m2',$5,$6,'funded',now())",
    )
    .bind(new_uuid_v7())
    .bind(workspace_id)
    .bind(cid)
    .bind(job_id)
    .bind(m2_minor)
    .bind(curr.as_str())
    .execute(&mut *tx)
    .await;

    if let Ok(j_t02) = journal_t02_m2_and_shipping(m2_minor, ship_minor, curr) {
        if let Err(e) = post_ledger_journal(&mut tx, &j_t02, Some(workspace_id), Some(job_id), "job_m2", &job_id.to_string()).await {
            return error_response(e);
        }
    }

    let _ = sqlx::query(
        "UPDATE jobs SET status = 'in_production', confirmed_at = COALESCE(confirmed_at, now()), \
         production_started_at = COALESCE(production_started_at, now()), updated_at = now() WHERE id = $1",
    )
    .bind(job_id)
    .execute(&mut *tx)
    .await;

    // Ensure unlocked job thread exists
    let thr_exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM threads WHERE job_id = $1)")
        .bind(job_id)
        .fetch_one(&mut *tx)
        .await
        .unwrap_or(false);
    if !thr_exists {
        let _ = sqlx::query(
            "INSERT INTO threads (id, workspace_id, kind, job_id, is_locked) VALUES ($1,$2,'job',$3,false)",
        )
        .bind(new_uuid_v7())
        .bind(workspace_id)
        .bind(job_id)
        .execute(&mut *tx)
        .await;
    } else {
        let _ = sqlx::query("UPDATE threads SET is_locked = false WHERE job_id = $1")
            .bind(job_id)
            .execute(&mut *tx)
            .await;
    }

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(view.user_id),
            actor_roles_snapshot: vec!["brand_payer".into()],
            process_name: None,
            action: "job.fund_m2".into(),
            target_type: "job".into(),
            target_id: job_id.to_string(),
            reason_code: None,
            audit_reason: Some("Funded 2/3 milestone and unlocked production thread".into()),
            before_state: Some(json!({"m2_funded": false})),
            after_state: Some(json!({"m2_funded": true, "amount_minor": m2_minor + ship_minor})),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }
    Json(json!({ "job_id": job_id, "m2_funded": true, "status": "in_production" })).into_response()
}

#[derive(Deserialize)]
pub struct RevisionReq {
    #[serde(default)]
    pub items: Vec<Value>,
    pub notes: String,
}

pub async fn request_job_revision(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, job_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<RevisionReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, _) = match require_workspace_session(&st, &headers, workspace_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let round_no: i32 = sqlx::query_scalar(
        "SELECT COALESCE(MAX(round_no), 0) + 1 FROM revision_requests WHERE job_id = $1",
    )
    .bind(job_id)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(1);

    let latest_sub: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM submissions WHERE job_id = $1 ORDER BY version_no DESC LIMIT 1",
    )
    .bind(job_id)
    .fetch_optional(&mut *tx)
    .await
    .unwrap_or(None);

    let masked = mask_contacts(req.notes.trim(), None);
    let rrid = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO revision_requests (id, workspace_id, job_id, submission_id, round_no, items, notes, created_by) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
    )
    .bind(rrid)
    .bind(workspace_id)
    .bind(job_id)
    .bind(latest_sub)
    .bind(round_no)
    .bind(json!(req.items))
    .bind(&masked.masked_text)
    .bind(view.user_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = sqlx::query(
        "UPDATE jobs SET revisions_used = revisions_used + 1, status = 'revision_requested', updated_at = now() \
         WHERE id = $1 AND workspace_id = $2",
    )
    .bind(job_id)
    .bind(workspace_id)
    .execute(&mut *tx)
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }
    (StatusCode::CREATED, Json(json!({ "id": rrid, "round_no": round_no, "status": "revision_requested" }))).into_response()
}

#[derive(Deserialize)]
pub struct OpenDisputeReq {
    pub reason: String,
}

pub async fn open_job_dispute(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, job_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<OpenDisputeReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, _) = match require_workspace_session(&st, &headers, workspace_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if req.reason.trim().is_empty() {
        return error_response(AppError::unprocessable("empty_reason", "dispute reason is required"));
    }

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let job_row = match sqlx::query(
        "SELECT status, currency FROM jobs WHERE id = $1 AND workspace_id = $2 FOR UPDATE",
    )
    .bind(job_id)
    .bind(workspace_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("job not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let cur_status: String = job_row.get("status");
    if cur_status == "paid" || cur_status == "approved" {
        return error_response(AppError::conflict(
            "post_approval_final",
            "disputes can only be opened before approval",
        ));
    }

    let funded_minor: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(amount_minor), 0)::bigint FROM milestones WHERE job_id = $1 AND status IN ('funded','on_hold')",
    )
    .bind(job_id)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(0);

    let did = new_uuid_v7();
    let curr: String = job_row.get::<String, _>("currency").trim().to_string();
    if let Err(e) = sqlx::query(
        "INSERT INTO disputes (id, workspace_id, job_id, opened_by, reason, status, funded_minor, currency) \
         VALUES ($1,$2,$3,$4,$5,'open',$6,$7) \
         ON CONFLICT (job_id) DO UPDATE SET reason = EXCLUDED.reason, updated_at = now()",
    )
    .bind(did)
    .bind(workspace_id)
    .bind(job_id)
    .bind(view.user_id)
    .bind(req.reason.trim())
    .bind(funded_minor)
    .bind(&curr)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = sqlx::query("UPDATE milestones SET status = 'on_hold', updated_at = now() WHERE job_id = $1 AND status = 'funded'")
        .bind(job_id)
        .execute(&mut *tx)
        .await;
    let _ = sqlx::query("UPDATE jobs SET status = 'disputed', updated_at = now() WHERE id = $1")
        .bind(job_id)
        .execute(&mut *tx)
        .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }
    (StatusCode::CREATED, Json(json!({ "dispute_id": did, "status": "disputed", "funded_minor": funded_minor }))).into_response()
}

#[derive(Deserialize)]
pub struct ExtendRightsReq {
    pub rights: Vec<String>,
    pub term: String,
    pub fee_minor: i64,
}

pub async fn extend_asset_rights(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, asset_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<ExtendRightsReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }
    if !matches!(req.term.as_str(), "3m" | "6m" | "12m" | "perpetual") {
        return error_response(AppError::unprocessable("invalid_term", "term must be 3m, 6m, 12m, or perpetual"));
    }
    let pool = &st.services.db.primary;
    let ends_at = match req.term.as_str() {
        "3m" => Some(Utc::now() + Duration::days(90)),
        "6m" => Some(Utc::now() + Duration::days(180)),
        "12m" => Some(Utc::now() + Duration::days(365)),
        _ => None,
    };

    let agid = new_uuid_v7();
    let fee = req.fee_minor.max(0);
    if let Err(e) = sqlx::query(
        "INSERT INTO usage_rights_agreements (id, workspace_id, asset_id, rights, term, starts_at, ends_at, fee_minor, currency) \
         VALUES ($1,$2,$3,$4,$5,now(),$6,$7,'EUR')",
    )
    .bind(agid)
    .bind(workspace_id)
    .bind(asset_id)
    .bind(&req.rights)
    .bind(&req.term)
    .bind(ends_at)
    .bind(fee)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let inv_no = next_invoice_number(pool).await;
    let _ = sqlx::query(
        "INSERT INTO invoices (id, invoice_number, workspace_id, kind, subtotal_minor, tax_minor, total_minor, currency, status, items_summary) \
         VALUES ($1,$2,$3,'invoice',$4,0,$4,'EUR','paid',$5)",
    )
    .bind(new_uuid_v7())
    .bind(&inv_no)
    .bind(workspace_id)
    .bind(fee)
    .bind(format!("Extended usage rights ({}) - 0% platform commission", req.term))
    .execute(pool)
    .await;

    (StatusCode::CREATED, Json(json!({ "agreement_id": agid, "invoice_number": inv_no }))).into_response()
}

#[derive(Deserialize)]
pub struct BrandSendMessageReq {
    pub body: String,
}

pub async fn send_brand_message(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, thread_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<BrandSendMessageReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, _) = match require_workspace_session(&st, &headers, workspace_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let trimmed = req.body.trim();
    if trimmed.is_empty() {
        return error_response(AppError::unprocessable("empty_message", "message cannot be empty"));
    }
    let pool = &st.services.db.primary;
    let thr = match sqlx::query(
        "SELECT t.is_locked, \
         COALESCE(j.campaign_id, a.campaign_id) AS campaign_id, \
         COALESCE(cpj.user_id, cpa.user_id) AS receiver_id \
         FROM threads t \
         LEFT JOIN jobs j ON j.id = t.job_id \
         LEFT JOIN creator_profiles cpj ON cpj.id = j.creator_id \
         LEFT JOIN applications a ON a.id = t.application_id \
         LEFT JOIN creator_profiles cpa ON cpa.id = a.creator_id \
         WHERE t.id = $1 AND t.workspace_id = $2",
    )
    .bind(thread_id)
    .bind(workspace_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("thread not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    if thr.get::<bool, _>("is_locked") {
        return error_response(AppError::conflict(
            "thread_locked",
            "thread unlocks after job confirmation; use Ask Dynamisia before confirmation",
        ));
    }

    let campaign_id: Option<Uuid> = thr.get("campaign_id");
    let receiver_id: Option<Uuid> = thr.get("receiver_id");
    let masked = mask_contacts(trimmed, None);
    if masked.was_masked {
        let _ = sqlx::query(
            "INSERT INTO masking_events (id, workspace_id, sender_id, thread_id, surface, detected_kinds, original_text_encrypted) \
             VALUES ($1,$2,$3,$4,'brand_message',$5,$6)",
        )
        .bind(new_uuid_v7())
        .bind(workspace_id)
        .bind(view.user_id)
        .bind(thread_id)
        .bind(&masked.detected_kinds)
        .bind(trimmed.as_bytes())
        .execute(pool)
        .await;

        crate::v3_routes::log_redaction_if_masked(
            pool,
            Some(thread_id),
            view.user_id,
            receiver_id,
            campaign_id,
            Some(workspace_id),
            trimmed,
            &masked,
        )
        .await;
    }

    let mid = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO messages (id, workspace_id, thread_id, sender_id, body_masked) VALUES ($1,$2,$3,$4,$5)",
    )
    .bind(mid)
    .bind(workspace_id)
    .bind(thread_id)
    .bind(view.user_id)
    .bind(&masked.masked_text)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    // Emit persisted notification to creator recipient on brand message (correction_v9 §2.8)
    if let Some(recv_uid) = receiver_id {
        if recv_uid != view.user_id {
            let _ = sqlx::query(
                "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
                 VALUES ($1, $2, 'new_message', 'New message from brand', $3, '/creator/messages')",
            )
            .bind(new_uuid_v7())
            .bind(recv_uid)
            .bind(masked.masked_text.chars().take(140).collect::<String>())
            .execute(pool)
            .await;
        }
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "message_id": mid,
            "body_masked": masked.masked_text,
            "was_masked": masked.was_masked,
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
pub struct BrandAskDynamisiaReq {
    pub question: String,
    pub application_id: Option<Uuid>,
}

pub async fn open_brand_ask_dynamisia(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<BrandAskDynamisiaReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, _) = match require_workspace_session(&st, &headers, workspace_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let q = req.question.trim();
    if q.is_empty() {
        return error_response(AppError::unprocessable("empty_question", "question cannot be empty"));
    }
    let pool = &st.services.db.primary;
    let tid = new_uuid_v7();
    let _ = sqlx::query(
        "INSERT INTO threads (id, workspace_id, kind, application_id, is_locked) VALUES ($1,$2,'staff_relay',$3,false)",
    )
    .bind(tid)
    .bind(workspace_id)
    .bind(req.application_id)
    .execute(pool)
    .await;

    let masked = mask_contacts(q, None);
    if masked.was_masked {
        let camp_id: Option<Uuid> = match req.application_id {
            Some(aid) => sqlx::query_scalar("SELECT campaign_id FROM applications WHERE id = $1")
                .bind(aid)
                .fetch_optional(pool)
                .await
                .unwrap_or(None),
            None => None,
        };
        crate::v3_routes::log_redaction_if_masked(
            pool,
            Some(tid),
            view.user_id,
            None,
            camp_id,
            Some(workspace_id),
            q,
            &masked,
        )
        .await;
    }
    let mid = new_uuid_v7();
    let _ = sqlx::query(
        "INSERT INTO messages (id, workspace_id, thread_id, sender_id, body_masked) VALUES ($1,$2,$3,$4,$5)",
    )
    .bind(mid)
    .bind(workspace_id)
    .bind(tid)
    .bind(view.user_id)
    .bind(&masked.masked_text)
    .execute(pool)
    .await;

    (StatusCode::CREATED, Json(json!({ "thread_id": tid, "message_id": mid }))).into_response()
}

#[derive(Deserialize)]
pub struct UpdateBrandProfileReq {
    pub workspace_name: Option<String>,
    pub industry: Option<String>,
    pub currency: Option<String>,
    pub website: Option<String>,
    pub linkedin_url: Option<String>,
    pub description: Option<String>,
    pub differentiator: Option<String>,
    pub tone_of_voice: Option<String>,
    pub guidelines: Option<String>,
    pub monthly_budget_minor: Option<i64>,
    pub approval_workflow: Option<String>,
    pub vat_number: Option<String>,
    pub legal_entity_name: Option<String>,
    pub billing_address: Option<String>,
    pub positioning_statement: Option<String>,
    pub product_summary: Option<String>,
    pub target_audience: Option<String>,
    pub monthly_assets_target: Option<i32>,
    pub monthly_hooks_target: Option<i32>,
}

pub async fn update_brand_profile(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<UpdateBrandProfileReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }
    let pool = &st.services.db.primary;

    let curr_opt = req
        .currency
        .as_deref()
        .map(|s| s.trim().to_ascii_uppercase())
        .filter(|c| matches!(c.as_str(), "EUR" | "USD" | "GBP"));

    if let Some(ref name) = req.workspace_name {
        if !name.trim().is_empty() {
            let _ = sqlx::query(
                "UPDATE workspaces SET name = $1, industry = COALESCE($2, industry), \
                 default_currency = COALESCE($3, default_currency), updated_at = now() WHERE id = $4",
            )
            .bind(name.trim())
            .bind(req.industry.as_deref())
            .bind(curr_opt.as_deref())
            .bind(workspace_id)
            .execute(pool)
            .await;
        }
    } else if let Some(ref curr) = curr_opt {
        let _ = sqlx::query("UPDATE workspaces SET default_currency = $1, updated_at = now() WHERE id = $2")
            .bind(curr)
            .bind(workspace_id)
            .execute(pool)
            .await;
    }

    if let Some(ref curr) = curr_opt {
        let _ = sqlx::query(
            "INSERT INTO brand_profiles (workspace_id, currency, updated_at) VALUES ($1,$2,now()) \
             ON CONFLICT (workspace_id) DO UPDATE SET currency = EXCLUDED.currency, updated_at = now()",
        )
        .bind(workspace_id)
        .bind(curr)
        .execute(pool)
        .await;
    }

    let mut steps = 0i32;
    for f in [&req.website, &req.description, &req.differentiator, &req.tone_of_voice, &req.guidelines] {
        if f.as_deref().map(|s| !s.trim().is_empty()).unwrap_or(false) {
            steps += 1;
        }
    }

    let _ = sqlx::query(
        "INSERT INTO brand_profiles (workspace_id, website, linkedin_url, description, differentiator, tone_of_voice, guidelines, completion_steps, updated_at) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()) \
         ON CONFLICT (workspace_id) DO UPDATE SET \
           website = COALESCE(EXCLUDED.website, brand_profiles.website), \
           linkedin_url = COALESCE(EXCLUDED.linkedin_url, brand_profiles.linkedin_url), \
           description = COALESCE(EXCLUDED.description, brand_profiles.description), \
           differentiator = COALESCE(EXCLUDED.differentiator, brand_profiles.differentiator), \
           tone_of_voice = COALESCE(EXCLUDED.tone_of_voice, brand_profiles.tone_of_voice), \
           guidelines = COALESCE(EXCLUDED.guidelines, brand_profiles.guidelines), \
           completion_steps = GREATEST(EXCLUDED.completion_steps, brand_profiles.completion_steps), \
           updated_at = now()",
    )
    .bind(workspace_id)
    .bind(&req.website)
    .bind(&req.linkedin_url)
    .bind(&req.description)
    .bind(&req.differentiator)
    .bind(&req.tone_of_voice)
    .bind(&req.guidelines)
    .bind(steps)
    .execute(pool)
    .await;

    let wf = req
        .approval_workflow
        .as_deref()
        .filter(|w| matches!(*w, "single_approver" | "two_step" | "dynamisia_precheck"))
        .unwrap_or("single_approver");

    let _ = sqlx::query(
        "INSERT INTO brand_monthly_budgets (workspace_id, monthly_budget_minor, approval_workflow, vat_number, legal_entity_name, billing_address, positioning_statement, product_summary, target_audience, monthly_assets_target, monthly_hooks_target, updated_at) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now()) \
         ON CONFLICT (workspace_id) DO UPDATE SET \
           monthly_budget_minor = COALESCE($12, brand_monthly_budgets.monthly_budget_minor), \
           approval_workflow = $3, \
           vat_number = COALESCE($13, brand_monthly_budgets.vat_number), \
           legal_entity_name = COALESCE($14, brand_monthly_budgets.legal_entity_name), \
           billing_address = COALESCE($15, brand_monthly_budgets.billing_address), \
           positioning_statement = COALESCE($16, brand_monthly_budgets.positioning_statement), \
           product_summary = COALESCE($17, brand_monthly_budgets.product_summary), \
           target_audience = COALESCE($18, brand_monthly_budgets.target_audience), \
           monthly_assets_target = COALESCE($19, brand_monthly_budgets.monthly_assets_target), \
           monthly_hooks_target = COALESCE($20, brand_monthly_budgets.monthly_hooks_target), \
           updated_at = now()",
    )
    .bind(workspace_id)
    .bind(req.monthly_budget_minor.unwrap_or(180000))
    .bind(wf)
    .bind(req.vat_number.as_deref().unwrap_or(""))
    .bind(req.legal_entity_name.as_deref().unwrap_or(""))
    .bind(req.billing_address.as_deref().unwrap_or(""))
    .bind(req.positioning_statement.as_deref().unwrap_or(""))
    .bind(req.product_summary.as_deref().unwrap_or(""))
    .bind(req.target_audience.as_deref().unwrap_or(""))
    .bind(req.monthly_assets_target.unwrap_or(6))
    .bind(req.monthly_hooks_target.unwrap_or(12))
    .bind(req.monthly_budget_minor)
    .bind(&req.vat_number)
    .bind(&req.legal_entity_name)
    .bind(&req.billing_address)
    .bind(&req.positioning_statement)
    .bind(&req.product_summary)
    .bind(&req.target_audience)
    .bind(req.monthly_assets_target)
    .bind(req.monthly_hooks_target)
    .execute(pool)
    .await;

    Json(json!({ "status": "saved" })).into_response()
}

#[derive(Deserialize)]
pub struct CreateBrandGoalReq {
    pub title: String,
    pub kpi_name: String,
    pub baseline_value: f64,
    pub target_value: f64,
    #[serde(default)]
    pub current_value: Option<f64>,
    #[serde(default)]
    pub checklist: Option<Vec<crate::v4_routes::BrandGoalChecklistInput>>,
    pub deadline: NaiveDate,
}

pub async fn create_brand_goal(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<CreateBrandGoalReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, _) = match require_workspace_session(&st, &headers, workspace_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if req.title.trim().is_empty() {
        return error_response(AppError::unprocessable("invalid_goal", "goal title is required"));
    }
    let checklist_json = Value::Array(
        req.checklist
            .unwrap_or_default()
            .into_iter()
            .filter_map(|item| {
                let lbl = item
                    .label
                    .as_deref()
                    .or(item.text.as_deref())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())?;
                let cid = item
                    .id
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string)
                    .unwrap_or_else(|| format!("chk-{}", new_uuid_v7()));
                Some(json!({ "id": cid, "label": lbl, "done": item.done }))
            })
            .collect(),
    );
    let current_value = req.current_value.unwrap_or(req.baseline_value);
    let gid = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO goals (id, workspace_id, title, kpi_name, baseline_value, current_value, target_value, checklist, deadline, created_by) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    )
    .bind(gid)
    .bind(workspace_id)
    .bind(req.title.trim())
    .bind(req.kpi_name.trim())
    .bind(req.baseline_value)
    .bind(current_value)
    .bind(req.target_value)
    .bind(&checklist_json)
    .bind(req.deadline)
    .bind(view.user_id)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    (
        StatusCode::CREATED,
        Json(json!({
            "id": gid,
            "current_value": current_value,
            "checklist": checklist_json,
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
pub struct InviteWorkspaceMemberReq {
    pub email: String,
    pub display_name: Option<String>,
    pub role: String,
}

pub async fn add_workspace_member(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<InviteWorkspaceMemberReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }
    if !matches!(req.role.as_str(), "owner" | "manager" | "finance" | "reviewer" | "viewer") {
        return error_response(AppError::unprocessable("invalid_role", "unsupported workspace role"));
    }
    let email = req.email.trim().to_ascii_lowercase();
    if !email.contains('@') {
        return error_response(AppError::unprocessable("invalid_email", "valid email required"));
    }
    let pool = &st.services.db.primary;
    let uid: Uuid = match sqlx::query_scalar("SELECT id FROM users WHERE LOWER(email) = LOWER($1)")
        .bind(&email)
        .fetch_optional(pool)
        .await
        .unwrap_or(None)
    {
        Some(id) => id,
        None => {
            let new_uid = new_uuid_v7();
            let dname = req.display_name.as_deref().filter(|s| !s.trim().is_empty()).unwrap_or(&email);
            let fname = dname.split_whitespace().next().unwrap_or("Team");
            let _ = sqlx::query(
                "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified) \
                 VALUES ($1,$2,$3,'brand_user',$4,$5,true)",
            )
            .bind(new_uid)
            .bind(format!("invite-{}", new_uid))
            .bind(&email)
            .bind(fname)
            .bind(dname)
            .execute(pool)
            .await;
            new_uid
        }
    };

    let mid = new_uuid_v7();
    let _ = sqlx::query(
        "INSERT INTO memberships (id, workspace_id, user_id, role, status) VALUES ($1,$2,$3,$4,'active') \
         ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = EXCLUDED.role, status = 'active', updated_at = now()",
    )
    .bind(mid)
    .bind(workspace_id)
    .bind(uid)
    .bind(&req.role)
    .execute(pool)
    .await;

    (StatusCode::CREATED, Json(json!({ "membership_id": mid, "user_id": uid, "role": req.role }))).into_response()
}

#[derive(Deserialize)]
pub struct ManageAgencyDelegationReq {
    pub action: String, // "connect" | "revoke"
    pub agency_name: Option<String>,
    pub delegation_id: Option<Uuid>,
    pub role_ceiling: Option<String>,
    #[serde(default)]
    pub can_pay: bool,
}

pub async fn manage_workspace_agency(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<ManageAgencyDelegationReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, _) = match require_workspace_session(&st, &headers, workspace_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    if req.action == "revoke" {
        if let Some(did) = req.delegation_id {
            let _ = sqlx::query(
                "UPDATE delegations SET status = 'revoked', revoked_at = now(), updated_at = now() \
                 WHERE id = $1 AND workspace_id = $2",
            )
            .bind(did)
            .bind(workspace_id)
            .execute(pool)
            .await;
            return Json(json!({ "delegation_id": did, "status": "revoked" })).into_response();
        }
        return error_response(AppError::unprocessable("missing_delegation_id", "delegation_id required"));
    }

    let ag_name = req.agency_name.as_deref().map(str::trim).filter(|s| !s.is_empty()).unwrap_or("Partner UGC Agency");
    let ceiling = req
        .role_ceiling
        .as_deref()
        .filter(|r| matches!(*r, "manager" | "finance" | "reviewer" | "viewer"))
        .unwrap_or("manager");

    let aid: Uuid = match sqlx::query_scalar("SELECT id FROM agencies WHERE LOWER(name) = LOWER($1) LIMIT 1")
        .bind(ag_name)
        .fetch_optional(pool)
        .await
        .unwrap_or(None)
    {
        Some(id) => id,
        None => {
            let new_aid = new_uuid_v7();
            let _ = sqlx::query("INSERT INTO agencies (id, name) VALUES ($1,$2)")
                .bind(new_aid)
                .bind(ag_name)
                .execute(pool)
                .await;
            new_aid
        }
    };

    let did = new_uuid_v7();
    let _ = sqlx::query(
        "INSERT INTO delegations (id, workspace_id, agency_id, role_ceiling, can_pay, status, granted_by) \
         VALUES ($1,$2,$3,$4,$5,'active',$6)",
    )
    .bind(did)
    .bind(workspace_id)
    .bind(aid)
    .bind(ceiling)
    .bind(req.can_pay)
    .bind(view.user_id)
    .execute(pool)
    .await;

    (StatusCode::CREATED, Json(json!({ "delegation_id": did, "agency_id": aid, "status": "active" }))).into_response()
}

#[derive(Deserialize)]
pub struct CreateAgencyClientReq {
    pub client_name: String,
    pub industry: Option<String>,
    pub country: Option<String>,
    pub currency: Option<String>,
    #[serde(default)]
    pub can_pay: bool,
}

pub async fn create_agency_client(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateAgencyClientReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let Some(agency_id) = view.agency_id else {
        return error_response(AppError::forbidden("agency_required", "agency membership required"));
    };
    let name = req.client_name.trim();
    if name.is_empty() {
        return error_response(AppError::unprocessable("invalid_name", "client workspace name is required"));
    }

    let wid = new_uuid_v7();
    let did = new_uuid_v7();
    let curr = req
        .currency
        .as_deref()
        .filter(|c| matches!(*c, "EUR" | "USD" | "GBP"))
        .unwrap_or("EUR");
    let country = req.country.as_deref().filter(|c| c.len() == 2).unwrap_or("PT");

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO workspaces (id, name, industry, country, default_currency) VALUES ($1,$2,$3,$4,$5)",
    )
    .bind(wid)
    .bind(name)
    .bind(req.industry.as_deref().unwrap_or("Ecommerce"))
    .bind(country)
    .bind(curr)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = sqlx::query(
        "INSERT INTO memberships (id, workspace_id, user_id, role) VALUES ($1,$2,$3,'manager')",
    )
    .bind(new_uuid_v7())
    .bind(wid)
    .bind(view.user_id)
    .execute(&mut *tx)
    .await;

    let _ = sqlx::query(
        "INSERT INTO delegations (id, workspace_id, agency_id, role_ceiling, can_pay, status, granted_by) \
         VALUES ($1,$2,$3,'manager',$4,'active',$5)",
    )
    .bind(did)
    .bind(wid)
    .bind(agency_id)
    .bind(req.can_pay)
    .bind(view.user_id)
    .execute(&mut *tx)
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    (StatusCode::CREATED, Json(json!({ "workspace_id": wid, "delegation_id": did }))).into_response()
}

// ============================================================================
// 4. Shared Account, Live FX, Support Tickets & Notifications
// ============================================================================

pub async fn get_customer_account(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let urow = match sqlx::query(
        "SELECT email, display_name, locale, display_currency, date_format, country, mfa_enrolled, \
         email_verified, push_notifications_enabled, created_at \
         FROM users WHERE id = $1",
    )
    .bind(view.user_id)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let current_sid = extract_customer_cookie(&headers)
        .and_then(|raw| verify_customer_cookie(&st.services.config.content_token_hmac_key, &raw).ok());

    let sess_rows = sqlx::query(
        "SELECT id, surface, last_active_at, expires_at, created_at \
         FROM user_sessions WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now() \
         ORDER BY last_active_at DESC LIMIT 10",
    )
    .bind(view.user_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let sessions: Vec<Value> = sess_rows
        .into_iter()
        .map(|s| {
            let sid: Uuid = s.get("id");
            json!({
                "id": sid,
                "surface": s.get::<String, _>("surface"),
                "is_current": current_sid == Some(sid),
                "last_active_at": s.get::<DateTime<Utc>, _>("last_active_at"),
                "expires_at": s.get::<DateTime<Utc>, _>("expires_at"),
                "created_at": s.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    let fx_rows = sqlx::query(
        "SELECT DISTINCT ON (base_currency, quote_currency) base_currency, quote_currency, rate_numeric::float8 AS rate_numeric, fetched_at \
         FROM fx_rates ORDER BY base_currency, quote_currency, fetched_at DESC",
    )
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let fx_rates: Vec<Value> = if fx_rows.is_empty() {
        vec![
            json!({ "base_currency": "EUR", "quote_currency": "USD", "rate_numeric": 1.08, "fetched_at": Utc::now() }),
            json!({ "base_currency": "EUR", "quote_currency": "GBP", "rate_numeric": 0.85, "fetched_at": Utc::now() }),
        ]
    } else {
        fx_rows
            .into_iter()
            .map(|f| {
                json!({
                    "base_currency": f.get::<String, _>("base_currency").trim(),
                    "quote_currency": f.get::<String, _>("quote_currency").trim(),
                    "rate_numeric": f.get::<f64, _>("rate_numeric"),
                    "fetched_at": f.get::<DateTime<Utc>, _>("fetched_at"),
                })
            })
            .collect()
    };

    let rev_rows = sqlx::query(
        "SELECT id, field_group, reason_code, created_at \
         FROM sensitive_reveals WHERE target_user_id = $1 AND suppress_creator_notice = false \
         ORDER BY created_at DESC LIMIT 20",
    )
    .bind(view.user_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let privacy_access_log: Vec<Value> = rev_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "field_group": r.get::<String, _>("field_group"),
                "reason_code": r.get::<String, _>("reason_code"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    let tick_rows = sqlx::query(
        "SELECT id, subject, page_location, status, priority, first_reply_due_at, created_at \
         FROM support_tickets WHERE requester_id = $1 ORDER BY created_at DESC LIMIT 30",
    )
    .bind(view.user_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut tickets: Vec<Value> = Vec::new();
    for tk in tick_rows {
        let tid: Uuid = tk.get("id");
        let rep_rows = sqlx::query(
            "SELECT r.id, u.display_name AS author_name, r.body, r.created_at \
             FROM ticket_replies r JOIN users u ON u.id = r.author_id \
             WHERE r.ticket_id = $1 AND r.is_internal_note = false ORDER BY r.created_at ASC",
        )
        .bind(tid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        let replies: Vec<Value> = rep_rows
            .into_iter()
            .map(|rr| {
                json!({
                    "id": rr.get::<Uuid, _>("id"),
                    "author_name": rr.get::<String, _>("author_name"),
                    "body": rr.get::<String, _>("body"),
                    "created_at": rr.get::<DateTime<Utc>, _>("created_at"),
                })
            })
            .collect();

        tickets.push(json!({
            "id": tid,
            "subject": tk.get::<String, _>("subject"),
            "page_location": tk.get::<String, _>("page_location"),
            "status": tk.get::<String, _>("status"),
            "priority": tk.get::<String, _>("priority"),
            "first_reply_due_at": tk.get::<DateTime<Utc>, _>("first_reply_due_at"),
            "created_at": tk.get::<DateTime<Utc>, _>("created_at"),
            "replies": replies,
        }));
    }

    Json(json!({
        "user": {
            "user_id": view.user_id,
            "email": urow.get::<String, _>("email"),
            "display_name": urow.get::<String, _>("display_name"),
            "locale": urow.get::<String, _>("locale").trim(),
            "display_currency": urow.get::<String, _>("display_currency").trim(),
            "date_format": urow.get::<String, _>("date_format").trim(),
            "country": urow.get::<String, _>("country").trim(),
            "mfa_enrolled": urow.get::<bool, _>("mfa_enrolled"),
            "email_verified": urow.get::<bool, _>("email_verified"),
            "push_notifications_enabled": urow.get::<bool, _>("push_notifications_enabled"),
            "onboarding_completed": view.onboarding_completed,
            "created_at": urow.get::<DateTime<Utc>, _>("created_at"),
        },
        "fx_rates": fx_rates,
        "sessions": sessions,
        "privacy_access_log": privacy_access_log,
        "tickets": tickets,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct UpdateAccountReq {
    pub display_name: Option<String>,
    pub locale: Option<String>,
    pub display_currency: Option<String>,
    pub date_format: Option<String>,
    pub country: Option<String>,
}

pub async fn update_customer_account(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<UpdateAccountReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let curr_norm = req
        .display_currency
        .as_deref()
        .map(|c| c.trim().to_ascii_uppercase());
    let curr = match curr_norm.as_deref() {
        Some(c) if matches!(c, "EUR" | "USD" | "GBP" | "BRL" | "CAD" | "AUD") => Some(c),
        Some(other) => {
            return error_response(AppError::bad_request(
                "unsupported_currency",
                format!("Unsupported display currency: {other}"),
            ));
        }
        None => None,
    };
    let loc_norm = req
        .locale
        .as_deref()
        .map(|l| l.trim().to_ascii_lowercase());
    let loc = match loc_norm.as_deref() {
        Some(l) if matches!(l, "en" | "pt" | "es" | "fr" | "de" | "it") => Some(l),
        Some(other) => {
            return error_response(AppError::bad_request(
                "unsupported_locale",
                format!("Unsupported locale: {other}"),
            ));
        }
        None => None,
    };

    let df_norm = req.date_format.as_deref().map(str::trim);
    let date_fmt = match df_norm {
        Some(df)
            if matches!(
                df,
                "auto"
                    | "DD/MM/YYYY"
                    | "MM/DD/YYYY"
                    | "YYYY-MM-DD"
                    | "DD.MM.YYYY"
                    | "DD MMM YYYY"
            ) =>
        {
            Some(df)
        }
        Some(other) => {
            return error_response(AppError::bad_request(
                "unsupported_date_format",
                format!("Unsupported date format: {other}"),
            ));
        }
        None => None,
    };

    let row = match sqlx::query(
        "UPDATE users SET \
           display_name = COALESCE($1, display_name), \
           locale = COALESCE($2, locale), \
           display_currency = COALESCE($3, display_currency), \
           country = COALESCE($4, country), \
           date_format = COALESCE($5, date_format), \
           updated_at = now() \
         WHERE id = $6 \
         RETURNING locale, display_currency, date_format",
    )
    .bind(req.display_name.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(loc)
    .bind(curr)
    .bind(req.country.as_deref().filter(|c| c.len() == 2))
    .bind(date_fmt)
    .bind(view.user_id)
    .fetch_one(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    Json(json!({
        "status": "saved",
        "locale": row.get::<String, _>("locale").trim(),
        "display_currency": row.get::<String, _>("display_currency").trim(),
        "date_format": row.get::<String, _>("date_format").trim(),
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct OpenSupportTicketSharedReq {
    pub subject: String,
    pub body: Option<String>,
    pub priority: Option<String>,
    #[serde(default)]
    pub page_location: Option<String>,
}

pub async fn create_shared_support_ticket(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<OpenSupportTicketSharedReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let subj = req.subject.trim();
    if subj.is_empty() {
        return error_response(AppError::unprocessable("empty_subject", "subject is required"));
    }
    let prio = req
        .priority
        .as_deref()
        .filter(|p| matches!(*p, "low" | "normal" | "high" | "urgent"))
        .unwrap_or("normal");
    let page_loc = req
        .page_location
        .as_deref()
        .map(str::trim)
        .unwrap_or("");
    let tid = new_uuid_v7();
    let due = Utc::now() + Duration::hours(24);
    let pool = &st.services.db.primary;

    if let Err(e) = sqlx::query(
        "INSERT INTO support_tickets (id, workspace_id, requester_id, subject, page_location, status, priority, first_reply_due_at) \
         VALUES ($1,$2,$3,$4,$5,'open',$6,$7)",
    )
    .bind(tid)
    .bind(view.workspace_id)
    .bind(view.user_id)
    .bind(subj)
    .bind(page_loc)
    .bind(prio)
    .bind(due)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    if let Some(body) = req.body.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let masked = mask_contacts(body, None);
        let _ = sqlx::query(
            "INSERT INTO ticket_replies (id, ticket_id, author_id, is_internal_note, body) \
             VALUES ($1,$2,$3,false,$4)",
        )
        .bind(new_uuid_v7())
        .bind(tid)
        .bind(view.user_id)
        .bind(&masked.masked_text)
        .execute(pool)
        .await;
    }

    (StatusCode::CREATED, Json(json!({ "ticket_id": tid, "first_reply_due_at": due }))).into_response()
}

#[derive(Deserialize)]
pub struct ReplySupportTicketReq {
    pub body: String,
}

pub async fn reply_shared_support_ticket(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(ticket_id): Path<Uuid>,
    Json(req): Json<ReplySupportTicketReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let body = req.body.trim();
    if body.is_empty() {
        return error_response(AppError::unprocessable("empty_reply", "reply cannot be empty"));
    }
    let pool = &st.services.db.primary;
    let owns: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM support_tickets WHERE id = $1 AND requester_id = $2)",
    )
    .bind(ticket_id)
    .bind(view.user_id)
    .fetch_one(pool)
    .await
    .unwrap_or(false);
    if !owns {
        return error_response(AppError::not_found("ticket not found"));
    }

    let masked = mask_contacts(body, None);
    let rid = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO ticket_replies (id, ticket_id, author_id, is_internal_note, body) \
         VALUES ($1,$2,$3,false,$4)",
    )
    .bind(rid)
    .bind(ticket_id)
    .bind(view.user_id)
    .bind(&masked.masked_text)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    (StatusCode::CREATED, Json(json!({ "reply_id": rid }))).into_response()
}

pub async fn mark_all_notifications_read(
    State(st): State<ApiState>,
    headers: HeaderMap,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let _ = sqlx::query("UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL")
        .bind(view.user_id)
        .execute(&st.services.db.primary)
        .await;
    Json(json!({ "status": "ok" })).into_response()
}
