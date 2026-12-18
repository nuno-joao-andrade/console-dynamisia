#![forbid(unsafe_code)]
#![recursion_limit = "256"]

mod ops_routes;
mod v27_routes;
mod v3_routes;
mod v6_routes;

use admin_auth::{
    ExtraPermission, StaffContext, StaffRole, StepUpFamily, all_endpoint_policies,
    authorize_staff_request, derive_csrf_token, endpoint_policy, sign_admin_cookie,
    verify_admin_cookie, verify_csrf_token,
};
use app::AppServices;
use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::{HeaderMap, HeaderName, HeaderValue, StatusCode},
    response::{
        IntoResponse, Response,
        sse::{Event, KeepAlive, Sse},
    },
    routing::{delete, get, patch, post, put},
};
use chrono::{Duration, NaiveDate, Utc};
use common::{AppError, new_uuid_v7, totp_code_for_step, verify_totp};
use db::{AuditEventInput, append_audit_event, list_metrics_for_roles, verify_audit_chain};
use domain::{is_small_sample, validate_approval_expiry_action};
use parking_lot::RwLock;
use serde::Deserialize;
use serde_json::{Map, Value, json};
use sqlx::Row;
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::convert::Infallible;
use std::sync::Arc;
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;
use uuid::Uuid;

#[derive(Clone)]
pub struct AdminApiState {
    pub services: AppServices,
    pub sessions: Arc<RwLock<HashMap<Uuid, StaffContext>>>,
    pub v3_session_roles: Arc<RwLock<HashMap<Uuid, BTreeSet<String>>>>,
    pub sse_tx: tokio::sync::broadcast::Sender<String>,
    pub totp_secret: Vec<u8>,
}

impl AdminApiState {
    pub fn new(services: AppServices) -> Self {
        let (sse_tx, _) = tokio::sync::broadcast::channel(128);
        Self {
            services,
            sessions: Arc::new(RwLock::new(HashMap::new())),
            v3_session_roles: Arc::new(RwLock::new(HashMap::new())),
            sse_tx,
            totp_secret: b"DYNAMISIA-PILOT-TOTP-SECRET".to_vec(),
        }
    }
}

pub(crate) fn error_response(err: AppError) -> Response {
    let status = err.status();
    let problem = err.to_problem(new_uuid_v7().to_string());
    let mut headers = HeaderMap::new();
    headers.insert(
        HeaderName::from_static("content-type"),
        HeaderValue::from_static("application/problem+json"),
    );
    headers.insert(
        HeaderName::from_static("cache-control"),
        HeaderValue::from_static("private, no-store"),
    );
    (status, headers, Json(problem)).into_response()
}

pub(crate) fn extract_staff_context(
    st: &AdminApiState,
    headers: &HeaderMap,
) -> Result<(StaffContext, bool, Option<String>), AppError> {
    let cookie_header = headers
        .get("cookie")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    let sid_cookie = cookie_header
        .split(';')
        .map(str::trim)
        .find_map(|kv| {
            kv.strip_prefix("__Host-dyna_admin_sid=")
                .or_else(|| kv.strip_prefix("dyna_admin_sid="))
        })
        .ok_or_else(|| AppError::unauthorized("unauthenticated", "missing staff session cookie"))?;

    let sid = verify_admin_cookie(&st.services.config.admin_session_hmac_key, sid_cookie)?;
    let ctx = st
        .sessions
        .read()
        .get(&sid)
        .cloned()
        .ok_or_else(|| AppError::unauthorized("session_revoked", "staff session not found or revoked"))?;

    let csrf_ok = headers
        .get("x-csrf-token")
        .and_then(|v| v.to_str().ok())
        .map(|tok| verify_csrf_token(&st.services.config.admin_csrf_hmac_key, sid, tok))
        .unwrap_or(false);
    let audit_reason = headers
        .get("x-audit-reason")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string());

    Ok((ctx, csrf_ok, audit_reason))
}

pub(crate) fn check_policy(
    st: &AdminApiState,
    headers: &HeaderMap,
    endpoint_id: &str,
    target_workspace_id: Option<Uuid>,
) -> Result<StaffContext, AppError> {
    let (ctx, csrf_ok, audit_reason) = extract_staff_context(st, headers)?;
    let policy = endpoint_policy(endpoint_id)
        .ok_or_else(|| AppError::internal(format!("missing RBAC policy for {}", endpoint_id)))?;
    authorize_staff_request(
        &ctx,
        policy,
        target_workspace_id,
        csrf_ok,
        audit_reason.as_deref(),
        Utc::now(),
    )?;
    Ok(ctx)
}

pub(crate) fn require_staff_role(
    st: &AdminApiState,
    headers: &HeaderMap,
    allowed: &[StaffRole],
    is_mutation: bool,
    fallback_audit_reason: Option<&str>,
) -> Result<(StaffContext, String), AppError> {
    let (ctx, csrf_ok, header_reason) = extract_staff_context(st, headers)?;
    ctx.validate_session_freshness(Utc::now())?;
    if !allowed.iter().any(|r| ctx.roles.contains(r)) {
        return Err(AppError::forbidden(
            "forbidden",
            "caller staff role does not have permission for this Back Office endpoint",
        ));
    }
    let reason = header_reason
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .or_else(|| fallback_audit_reason.map(str::trim).filter(|s| !s.is_empty()))
        .unwrap_or("")
        .to_string();
    if is_mutation {
        if !csrf_ok {
            return Err(AppError::forbidden(
                "csrf_validation_failed",
                "valid X-CSRF-Token required on mutations",
            ));
        }
        let len = reason.chars().count();
        if !(8..=1000).contains(&len) {
            return Err(AppError::unprocessable(
                "audit_reason_required",
                "audit_reason (8-1000 chars) required on every staff mutation (BKO-005)",
            ));
        }
    }
    Ok((ctx, reason))
}

/// Isolated Back Office Axum router (`RUN_MODE=serve-admin`, default port `9001`, `BKO-TEC-001`).
pub fn build_admin_router(state: AdminApiState) -> Router {
    Router::new()
        .route("/admin/healthz", get(admin_healthz))
        // Session bootstrap (BKO-AUTH-001..004)
        .route("/admin/api/auth/login", post(admin_login))
        .route("/admin/api/auth/logout", post(admin_logout))
        .route("/admin/api/auth/keepalive", post(admin_keepalive))
        .route("/admin/api/presence", post(admin_presence))
        .route("/admin/api/auth/step-up", post(admin_step_up))
        .route("/admin/api/me", get(admin_me))
        // Console bootstrap, Overview & Analytics (530 metrics, 11 groups + Founders Daily Pilot Review)
        .route("/admin/api/console/bootstrap", get(ops_routes::console_bootstrap))
        .route("/admin/api/overview/north-star", get(overview_north_star))
        .route("/admin/api/metrics", get(list_metrics))
        .route("/admin/api/metrics/groups", get(v27_routes::get_metric_groups))
        .route("/admin/api/metrics/:key/series", get(metric_series))
        .route("/admin/api/pilot/daily", get(ops_routes::pilot_daily_today))
        .route("/admin/api/pilot/review-entries", get(list_pilot_review_entries).post(create_pilot_review_entry))
        .route("/admin/api/pilot/targets/:metric_key", put(update_pilot_target))
        .route("/admin/api/content-results", get(list_content_results))
        .route("/admin/api/pilot/report/export", get(export_pilot_report))
        // Usage & Engagement (B.3.24) + Team Insights & Nudges (B.3.25)
        .route("/admin/api/usage", get(v27_routes::get_usage_and_engagement))
        .route("/admin/api/team-insights", get(v27_routes::list_team_insights).post(v27_routes::create_team_insight))
        // Sensitive reveals & 30m read-only View-as impersonation
        .route("/admin/api/reveals", post(ops_routes::post_sensitive_reveal))
        .route("/admin/api/impersonations", post(ops_routes::start_impersonation))
        .route("/admin/api/impersonations/:id", delete(ops_routes::end_impersonation))
        // Marketplace, Matching Board (B.3.2a), Campaign Review (B.3.7a), Community & Shop, Support & Safety, Finance, Governance
        .route("/admin/api/matching/queue", get(matching_queue))
        .route("/admin/api/matching/decisions", post(post_matching_decision))
        .route("/admin/api/matching/board", get(v27_routes::get_matching_board))
        .route("/admin/api/matching/board/match", post(v27_routes::post_matching_board_match))
        .route("/admin/api/creators/:id/verification", post(ops_routes::post_creator_verification))
        .route("/admin/api/creators/:id/suspension", post(ops_routes::post_creator_suspension))
        .route("/admin/api/workspaces/:id/account-manager", patch(ops_routes::patch_workspace_am))
        .route("/admin/api/campaigns/:id/pause", post(ops_routes::post_campaign_pause))
        .route("/admin/api/campaigns/:id/review", post(v27_routes::post_campaign_review))
        .route("/admin/api/campaigns/:id/manage", post(v27_routes::post_campaign_manage))
        .route("/admin/api/jobs/:id/deadline", post(ops_routes::post_job_deadline))
        .route("/admin/api/jobs/:id/review-manage", post(v27_routes::post_job_review_manage))
        .route("/admin/api/payout-now/:id/process", post(v27_routes::post_process_payout_now))
        .route("/admin/api/access-requests", post(v27_routes::post_create_access_request))
        .route("/admin/api/access-requests/:id/resolve", post(v27_routes::post_resolve_access_request))
        .route("/admin/api/shipping/tasks", get(list_shipping_tasks))
        .route("/admin/api/shipping/tasks/:id", patch(ops_routes::patch_shipping_task))
        .route("/admin/api/disputes/:id/proposal", post(ops_routes::post_dispute_proposal))
        .route("/admin/api/disputes/:id/confirmations", post(ops_routes::post_dispute_confirmation))
        .route("/admin/api/support/tickets/:id/reply", post(ops_routes::post_ticket_reply))
        .route("/admin/api/threads/:id/messages", post(ops_routes::post_thread_message))
        .route("/admin/api/safety/cases/:id/actions", post(ops_routes::post_safety_case_action))
        .route("/admin/api/safety/under-18", post(ops_routes::post_safety_under18))
        .route("/admin/api/community/posts/:id/moderate", post(ops_routes::post_moderate_community_post))
        .route("/admin/api/shop/products/:id/decision", post(ops_routes::post_shop_product_decision))
        .route("/admin/api/finance/reconciliation", get(finance_reconciliation))
        .route("/admin/api/finance/ledger", get(list_ledger_entries))
        .route("/admin/api/approval-requests/:id/approve", post(ops_routes::approve_two_person_request))
        .route("/admin/api/config", put(update_config))
        .route("/admin/api/feature-flags/:key", put(ops_routes::put_feature_flag))
        .route("/admin/api/help/articles", get(ops_routes::list_help_articles).post(ops_routes::post_help_article))
        .route("/admin/api/broadcasts", get(ops_routes::list_broadcasts).post(ops_routes::post_broadcast))
        .route("/admin/api/staff", post(ops_routes::post_create_staff))
        .route("/admin/api/privacy/dsr/:id/complete", post(ops_routes::post_complete_dsr))
        .route("/admin/api/audit-events", get(list_audit_events))
        .route("/admin/api/audit-events/integrity", get(audit_integrity))
        .route("/admin/api/content/strings", get(list_content_strings))
        .route("/admin/api/content/strings/:key", patch(ops_routes::patch_content_string))
        .route("/admin/api/content/term-renames", post(preview_term_rename))
        .route("/admin/api/search", get(ops_routes::omnibox_search))
        .route("/admin/api/stream", get(admin_sse_stream))
        // Back Office v3 Operations, Stars, Shipping/DHL, Redactions, Alerts & Staff Roles
        .route("/admin/api/v3/ops", get(v3_routes::get_v3_ops))
        .route("/admin/api/v3/stars/award", post(v3_routes::post_award_stars))
        .route("/admin/api/v3/challenges", post(v3_routes::post_create_challenge))
        .route("/admin/api/v3/community/links/:post_id/decide", post(v3_routes::post_decide_community_link))
        .route("/admin/api/v3/community/groups", get(v3_routes::get_community_groups))
        .route(
            "/admin/api/v3/community/groups/:group_id/members/:creator_id/review",
            post(v3_routes::post_review_community_group_member),
        )
        .route("/admin/api/v3/community/reports", get(v3_routes::get_community_reports))
        .route(
            "/admin/api/v3/community/reports/:report_id/review",
            post(v3_routes::post_review_community_report),
        )
        .route("/api/admin/v1/community/groups", get(v3_routes::get_community_groups))
        .route(
            "/api/admin/v1/community/groups/:group_id/members/:creator_id/review",
            post(v3_routes::post_review_community_group_member),
        )
        .route("/api/admin/v1/community/reports", get(v3_routes::get_community_reports))
        .route(
            "/api/admin/v1/community/reports/:report_id/review",
            post(v3_routes::post_review_community_report),
        )
        .route("/admin/api/v3/shipping/:task_id/manage", post(v3_routes::post_manage_shipping))
        .route("/admin/api/v3/redactions/:flag_id/review", post(v3_routes::post_review_redaction))
        .route("/admin/api/v3/alert-routes", post(v3_routes::post_upsert_alert_route))
        .route("/admin/api/v3/staff-roles/assign", post(v3_routes::post_assign_staff_role))
        // Back Office v6 Scoped Entity Brains, Dyna Stars Admin Adjustments & GDPR Requests
        .route("/admin/api/brains", get(v6_routes::list_entity_brains))
        .route("/admin/api/brains/:entity_type/:entity_id", get(v6_routes::get_entity_brain_detail))
        .route("/admin/api/brains/creator/:creator_id/dyna-stars/adjust", post(v6_routes::adjust_creator_dyna_stars))
        .route("/admin/api/gdpr-requests", get(v6_routes::list_gdpr_requests))
        .route("/admin/api/gdpr-requests/:ticket_id/resolve", post(v6_routes::resolve_gdpr_request))
        .layer(TraceLayer::new_for_http())
        .layer(CorsLayer::permissive())
        .with_state(state)
}

async fn admin_healthz(State(st): State<AdminApiState>) -> impl IntoResponse {
    let mut payload = json!({
        "status": "ok",
        "service": "admin-api",
        "port": st.services.config.admin_api_port,
        "env": st.services.config.env,
        "endpoints_registered": all_endpoint_policies().len()
    });
    if st.services.config.env == "dev" {
        let code = totp_code_for_step(&st.totp_secret, Utc::now().timestamp() as u64 / 30);
        payload["dev_totp_code"] = json!(code);
    }
    Json(payload)
}

#[derive(Deserialize)]
struct AdminLoginReq {
    email: String,
    totp_code: String,
    roles: Vec<String>,
    #[serde(default)]
    am_workspace_ids: Vec<Uuid>,
    #[serde(default)]
    extra_permissions: Vec<String>,
}

async fn admin_login(State(st): State<AdminApiState>, Json(req): Json<AdminLoginReq>) -> Response {
    let now = Utc::now();
    if !verify_totp(&st.totp_secret, &req.totp_code, now.timestamp() as u64) {
        return error_response(AppError::unauthorized("invalid_totp", "TOTP verification failed"));
    }
    let mut roles: BTreeSet<StaffRole> = BTreeSet::new();
    let mut v3_roles: BTreeSet<String> = BTreeSet::new();
    for raw_role in &req.roles {
        if let Some(norm) = v3_routes::normalize_v3_role(raw_role) {
            v3_roles.insert(norm.to_string());
            if let Some(canonical) = StaffRole::parse(norm) {
                roles.insert(canonical);
            } else {
                match norm {
                    "founder" => {
                        roles.insert(StaffRole::SuperAdmin);
                    }
                    "moderation" => {
                        roles.insert(StaffRole::TrustSafety);
                    }
                    "stars_admin" => {
                        roles.insert(StaffRole::Support);
                    }
                    _ => {}
                }
            }
        }
    }
    if roles.is_empty() {
        return error_response(AppError::forbidden("forbidden", "no valid staff roles assigned"));
    }
    let email_clean = req.email.trim().to_ascii_lowercase();
    let existing_uid: Option<Uuid> = sqlx::query_scalar("SELECT id FROM users WHERE LOWER(email) = LOWER($1)")
        .bind(&email_clean)
        .fetch_optional(&st.services.db.primary)
        .await
        .unwrap_or(None);

    let user_id = if let Some(uid) = existing_uid {
        uid
    } else {
        let uid = new_uuid_v7();
        let prefix = email_clean.split('@').next().unwrap_or("staff");
        let _ = sqlx::query(
            "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified, mfa_enrolled) \
             VALUES ($1,$2,$3,'staff',$4,$4,true,true) ON CONFLICT DO NOTHING",
        )
        .bind(uid)
        .bind(format!("staff-{}", uid))
        .bind(&email_clean)
        .bind(prefix)
        .execute(&st.services.db.primary)
        .await;
        sqlx::query_scalar("SELECT id FROM users WHERE LOWER(email) = LOWER($1)")
            .bind(&email_clean)
            .fetch_optional(&st.services.db.primary)
            .await
            .ok()
            .flatten()
            .unwrap_or(uid)
    };

    for role in &v3_roles {
        let _ = sqlx::query(
            "INSERT INTO staff_role_assignments (id, user_id, role) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
        )
        .bind(new_uuid_v7())
        .bind(user_id)
        .bind(role)
        .execute(&st.services.db.primary)
        .await;
    }

    let mut extra_permissions: BTreeSet<ExtraPermission> = BTreeSet::new();
    for p in &req.extra_permissions {
        match p.as_str() {
            "dispute_lead" => {
                extra_permissions.insert(ExtraPermission::DisputeLead);
            }
            "ai_review" => {
                extra_permissions.insert(ExtraPermission::AiReview);
            }
            _ => {}
        }
    }
    let db_perms: Vec<Vec<String>> = sqlx::query_scalar(
        "SELECT extra_permissions FROM staff_role_assignments WHERE user_id = $1 AND revoked_at IS NULL",
    )
    .bind(user_id)
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();
    for list in db_perms {
        for p in list {
            if p == "dispute_lead" {
                extra_permissions.insert(ExtraPermission::DisputeLead);
            } else if p == "ai_review" {
                extra_permissions.insert(ExtraPermission::AiReview);
            }
        }
    }

    let am_ws_set: BTreeSet<Uuid> = if !req.am_workspace_ids.is_empty() {
        req.am_workspace_ids.into_iter().collect()
    } else if roles.contains(&StaffRole::AccountManager) {
        sqlx::query_scalar::<_, Uuid>("SELECT workspace_id FROM app_am_allowed_workspace_ids($1)")
            .bind(user_id)
            .fetch_all(&st.services.db.primary)
            .await
            .unwrap_or_default()
            .into_iter()
            .collect()
    } else {
        BTreeSet::new()
    };

    let session_id = new_uuid_v7();
    let ctx = StaffContext {
        session_id,
        user_id,
        email: email_clean,
        roles,
        extra_permissions,
        am_workspace_ids: am_ws_set,
        mfa_enrolled: true,
        mfa_reenroll_required: false,
        must_change_password: false,
        created_at: now,
        last_active_at: now,
        step_up_until: BTreeMap::new(),
    };
    st.sessions.write().insert(session_id, ctx.clone());
    st.v3_session_roles.write().insert(session_id, v3_roles.clone());
    let response_roles: Vec<String> = v3_roles.into_iter().collect();

    let cookie_val = sign_admin_cookie(&st.services.config.admin_session_hmac_key, session_id);
    let csrf_token = derive_csrf_token(&st.services.config.admin_csrf_hmac_key, session_id);
    let mut headers = HeaderMap::new();
    let cookie_str = if st.services.config.env == "dev" {
        format!(
            "dyna_admin_sid={}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800",
            cookie_val
        )
    } else {
        format!(
            "__Host-dyna_admin_sid={}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800",
            cookie_val
        )
    };
    headers.insert(
        HeaderName::from_static("set-cookie"),
        HeaderValue::from_str(&cookie_str).unwrap(),
    );
    headers.insert(
        HeaderName::from_static("cache-control"),
        HeaderValue::from_static("private, no-store"),
    );

    (
        StatusCode::OK,
        headers,
        Json(json!({
            "session_id": session_id,
            "user_id": user_id,
            "roles": response_roles,
            "csrf_token": csrf_token,
            "expires_at": now + Duration::hours(8),
            "idle_timeout_minutes": 45
        })),
    )
        .into_response()
}

async fn admin_logout(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    if let Ok((ctx, csrf_ok, _)) = extract_staff_context(&st, &headers) {
        if !csrf_ok {
            return error_response(AppError::forbidden("csrf_validation_failed", "CSRF token required"));
        }
        st.sessions.write().remove(&ctx.session_id);
        st.v3_session_roles.write().remove(&ctx.session_id);
    }
    let mut resp_headers = HeaderMap::new();
    let clear = if st.services.config.env == "dev" {
        "dyna_admin_sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
    } else {
        "__Host-dyna_admin_sid=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"
    };
    resp_headers.insert(HeaderName::from_static("set-cookie"), HeaderValue::from_static(clear));
    (StatusCode::NO_CONTENT, resp_headers).into_response()
}

async fn admin_keepalive(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    let (ctx, csrf_ok, _) = match extract_staff_context(&st, &headers) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if !csrf_ok {
        return error_response(AppError::forbidden("csrf_validation_failed", "CSRF token required"));
    }
    if let Some(s) = st.sessions.write().get_mut(&ctx.session_id) {
        s.last_active_at = Utc::now();
    }
    StatusCode::NO_CONTENT.into_response()
}

async fn admin_presence(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    match extract_staff_context(&st, &headers) {
        Ok((_, true, _)) => StatusCode::NO_CONTENT.into_response(),
        Ok((_, false, _)) => error_response(AppError::forbidden("csrf_validation_failed", "CSRF token required")),
        Err(e) => error_response(e),
    }
}

#[derive(Deserialize)]
struct StepUpReq {
    totp_code: String,
    family: StepUpFamily,
}

async fn admin_step_up(State(st): State<AdminApiState>, headers: HeaderMap, Json(req): Json<StepUpReq>) -> Response {
    let (ctx, _, _) = match extract_staff_context(&st, &headers) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let now = Utc::now();
    if !verify_totp(&st.totp_secret, &req.totp_code, now.timestamp() as u64) {
        return error_response(AppError::unauthorized("invalid_totp", "invalid TOTP step-up code"));
    }
    let until = now + Duration::minutes(10);
    if let Some(s) = st.sessions.write().get_mut(&ctx.session_id) {
        s.step_up_until.insert(req.family, until);
    }
    Json(json!({ "family": req.family, "step_up_until": until })).into_response()
}

async fn admin_me(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-020", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let csrf_token = derive_csrf_token(&st.services.config.admin_csrf_hmac_key, ctx.session_id);
    let effective_roles = v3_routes::effective_v3_roles(&st, &ctx).await;
    Json(json!({
        "user_id": ctx.user_id,
        "email": ctx.email,
        "roles": effective_roles,
        "extra_permissions": ctx.extra_permissions,
        "am_workspace_ids": ctx.am_workspace_ids,
        "step_up_until": ctx.step_up_until,
        "csrf_token": csrf_token,
        "am_scoped": ctx.is_am_only_scoped(),
        "environment": st.services.config.env
    }))
    .into_response()
}

async fn overview_north_star(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-001", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let active_campaigns: i64 = sqlx::query_scalar("SELECT value::bigint FROM v_kpi_active_campaigns LIMIT 1")
        .fetch_optional(&st.services.db.replica)
        .await
        .ok()
        .flatten()
        .unwrap_or(0);
    let recon_disc: i64 = sqlx::query_scalar("SELECT value::bigint FROM v_kpi_financial_reconciliation LIMIT 1")
        .fetch_optional(&st.services.db.replica)
        .await
        .ok()
        .flatten()
        .unwrap_or(0);

    Json(json!({
        "scope_label": if ctx.is_am_only_scoped() { "Your accounts" } else { "Platform-wide" },
        "active_campaigns": active_campaigns,
        "reconciliation_discrepancies": recon_disc,
        "reconciliation_blocked": recon_disc > 0,
        "north_star_gates": [
            { "id": "M-004", "metric_key": "campaign_fill_rate", "target_label": "> 80%" },
            { "id": "M-141", "metric_key": "median_time_to_staff_match", "target_label": "< 48 h" },
            { "id": "M-142", "metric_key": "median_time_to_confirmed_match", "target_label": "Set by founders" },
            { "id": "M-049", "metric_key": "first_version_approval_rate", "target_label": "> 65%" },
            { "id": "M-095", "metric_key": "60_day_repeat_rate", "target_label": "> 40%" },
            { "id": "M-384", "metric_key": "financial_reconciliation", "target_label": "0", "value": recon_disc },
            { "id": "M-469", "metric_key": "support_first_reply_within_24_h", "target_label": "100%" }
        ]
    }))
    .into_response()
}

#[derive(Deserialize)]
struct MetricsQuery {
    domain: Option<String>,
    #[serde(default)]
    daily_only: bool,
}

async fn list_metrics(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Query(q): Query<MetricsQuery>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-117", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let roles = ctx.role_names();
    match list_metrics_for_roles(&st.services.db.replica, &roles, q.domain.as_deref(), q.daily_only).await {
        Ok(items) => Json(json!({ "count": items.len(), "items": items })).into_response(),
        Err(e) => error_response(e),
    }
}

async fn metric_series(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(metric_key): Path<String>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-118", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let roles = ctx.role_names();
    let def = match sqlx::query(
        "SELECT metric_key, catalogue_id, name, sql_view_name, unit, allowed_filters \
         FROM metric_definitions WHERE metric_key = $1 AND visibility_roles && $2",
    )
    .bind(&metric_key)
    .bind(&roles)
    .fetch_optional(&st.services.db.replica)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::forbidden("forbidden", "metric not found or outside role visibility")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let view_name: String = def.get("sql_view_name");
    let query = format!(
        "SELECT metric_date, value::float8 AS value, numerator::float8 AS numerator, denominator::float8 AS denominator, sample_size, currency FROM {} LIMIT 90",
        view_name
    );
    let rows = match sqlx::query(&query).fetch_all(&st.services.db.replica).await {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let points: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            let sample_size: i64 = r.get("sample_size");
            json!({
                "date": r.get::<NaiveDate, _>("metric_date"),
                "value": r.get::<Option<f64>, _>("value"),
                "numerator": r.get::<Option<f64>, _>("numerator"),
                "denominator": r.get::<Option<f64>, _>("denominator"),
                "sample_size": sample_size,
                "small_sample": is_small_sample(sample_size),
                "currency": r.get::<Option<String>, _>("currency"),
            })
        })
        .collect();
    Json(json!({
        "metric_key": metric_key,
        "catalogue_id": def.get::<String, _>("catalogue_id"),
        "name": def.get::<String, _>("name"),
        "unit": def.get::<String, _>("unit"),
        "allowed_filters": def.get::<Vec<String>, _>("allowed_filters"),
        "points": points
    }))
    .into_response()
}

async fn list_pilot_review_entries(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-137", None) {
        return error_response(e);
    }
    let rows = match sqlx::query(
        "SELECT id, entry_date, kind, body, metric_key, status, due_date, created_at FROM pilot_review_entries ORDER BY entry_date DESC, created_at DESC LIMIT 100",
    )
    .fetch_all(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "entry_date": r.get::<NaiveDate, _>("entry_date"),
                "kind": r.get::<String, _>("kind"),
                "body": r.get::<String, _>("body"),
                "metric_key": r.get::<Option<String>, _>("metric_key"),
                "status": r.get::<String, _>("status"),
                "due_date": r.get::<Option<NaiveDate>, _>("due_date"),
            })
        })
        .collect();
    Json(json!({ "items": items })).into_response()
}

#[derive(Deserialize)]
struct CreateReviewEntryReq {
    entry_date: NaiveDate,
    kind: String,
    #[serde(default)]
    body: String,
    metric_key: Option<String>,
    due_date: Option<NaiveDate>,
}

async fn create_pilot_review_entry(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateReviewEntryReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-134", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let id = new_uuid_v7();
    let res = sqlx::query(
        "INSERT INTO pilot_review_entries (id, entry_date, kind, body, metric_key, due_date, created_by) \
         VALUES ($1,$2,$3,$4,$5,$6,$7) \
         ON CONFLICT (entry_date, kind) WHERE kind IN ('reviewed','weekly_summary') DO NOTHING",
    )
    .bind(id)
    .bind(req.entry_date)
    .bind(&req.kind)
    .bind(&req.body)
    .bind(&req.metric_key)
    .bind(req.due_date)
    .bind(ctx.user_id)
    .execute(&st.services.db.primary)
    .await;
    match res {
        Ok(_) => (StatusCode::CREATED, Json(json!({"id": id, "kind": req.kind}))).into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Deserialize)]
struct UpdateTargetReq {
    target: Option<f64>,
    target_label: Option<String>,
    amber_threshold: Option<f64>,
    red_threshold: Option<f64>,
    direction: String,
}

async fn update_pilot_target(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(metric_key): Path<String>,
    Json(req): Json<UpdateTargetReq>,
) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-135", None) {
        return error_response(e);
    }
    let res = sqlx::query(
        "UPDATE metric_definitions SET target = $1, target_label = $2, amber_threshold = $3, red_threshold = $4, \
         direction = $5, version = version + 1, updated_at = now() WHERE metric_key = $6",
    )
    .bind(req.target)
    .bind(&req.target_label)
    .bind(req.amber_threshold)
    .bind(req.red_threshold)
    .bind(&req.direction)
    .bind(&metric_key)
    .execute(&st.services.db.primary)
    .await;
    match res {
        Ok(done) if done.rows_affected() == 1 => Json(json!({"metric_key": metric_key, "updated": true})).into_response(),
        Ok(_) => error_response(AppError::not_found("metric not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

async fn list_content_results(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-136", None) {
        return error_response(e);
    }
    let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM asset_results")
        .fetch_one(&st.services.db.replica)
        .await
        .unwrap_or(0);
    let rows = sqlx::query(
        "SELECT p.platform, p.placement, p.url, r.as_of_date, r.views, r.likes, r.comments, r.shares, r.saves, \
         r.impressions, r.clicks, r.spend_minor, r.currency, w.name AS workspace_name, c.title AS campaign_title \
         FROM asset_results r \
         JOIN asset_publications p ON p.id = r.publication_id \
         JOIN approved_assets a ON a.id = p.asset_id \
         JOIN campaigns c ON c.id = a.campaign_id \
         JOIN workspaces w ON w.id = r.workspace_id \
         ORDER BY r.created_at DESC LIMIT 30",
    )
    .fetch_all(&st.services.db.replica)
    .await
    .unwrap_or_default();
    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            json!({
                "workspace_name": r.get::<String, _>("workspace_name"),
                "campaign_title": r.get::<String, _>("campaign_title"),
                "platform": r.get::<String, _>("platform"),
                "placement": r.get::<String, _>("placement"),
                "url": r.get::<Option<String>, _>("url"),
                "as_of_date": r.get::<NaiveDate, _>("as_of_date"),
                "views": r.get::<Option<i64>, _>("views"),
                "likes": r.get::<Option<i64>, _>("likes"),
                "impressions": r.get::<Option<i64>, _>("impressions"),
                "spend_minor": r.get::<Option<i64>, _>("spend_minor"),
                "currency": r.get::<Option<String>, _>("currency").map(|s| s.trim().to_string()),
            })
        })
        .collect();
    Json(json!({ "total_result_versions": count, "items": items })).into_response()
}

async fn export_pilot_report(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-137", None) {
        return error_response(e);
    }
    Json(json!({ "report": "pilot_end_report", "metrics_included": 50, "format": "pdf" })).into_response()
}

async fn matching_queue(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-002", None) {
        return error_response(e);
    }
    let rows = sqlx::query(
        "SELECT a.id, a.campaign_id, c.title AS campaign_title, c.target_niche, \
         a.creator_id, cp.short_name AS creator_name, a.proposal_text, a.status, a.created_at \
         FROM applications a \
         JOIN campaigns c ON c.id = a.campaign_id \
         JOIN creator_profiles cp ON cp.id = a.creator_id \
         WHERE a.status = 'pending_staff_review' ORDER BY a.created_at ASC LIMIT 50",
    )
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();
    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            json!({
                "application_id": r.get::<Uuid, _>("id"),
                "campaign_id": r.get::<Uuid, _>("campaign_id"),
                "campaign_title": r.get::<String, _>("campaign_title"),
                "target_niche": r.get::<String, _>("target_niche"),
                "creator_id": r.get::<Uuid, _>("creator_id"),
                "creator_name": r.get::<String, _>("creator_name"),
                "proposal_text": r.get::<String, _>("proposal_text"),
                "status": r.get::<String, _>("status"),
                "fit_badge": "Matched by Dynamisia"
            })
        })
        .collect();
    Json(json!({ "items": items })).into_response()
}

#[derive(Deserialize)]
struct MatchingDecisionReq {
    application_id: Uuid,
    decision: String, // "approve" | "decline"
    reason_code: String,
    audit_reason: String,
}

async fn post_matching_decision(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<MatchingDecisionReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-004", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let next_status = match req.decision.as_str() {
        "approve" => "staff_approved",
        "decline" => "staff_declined",
        _ => return error_response(AppError::unprocessable("invalid_decision", "decision must be approve or decline")),
    };
    let app_row = match sqlx::query(
        "SELECT a.workspace_id, a.campaign_id, a.creator_id, cp.verification_status \
         FROM applications a JOIN creator_profiles cp ON cp.id = a.creator_id WHERE a.id = $1",
    )
    .bind(req.application_id)
    .fetch_optional(&st.services.db.primary)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("application not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let wid: Uuid = app_row.get("workspace_id");
    let cid: Uuid = app_row.get("campaign_id");
    let crid: Uuid = app_row.get("creator_id");
    let cr_ver: String = app_row.get("verification_status");
    if next_status == "staff_approved" && cr_ver != "approved" {
        return error_response(AppError::conflict(
            "creator_not_reviewed",
            "Creator profile must be approved before matching can be approved (BKO-064).",
        ));
    }

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    if let Err(e) = sqlx::query("UPDATE applications SET status = $1, usage_rights_fee_locked_at = CASE WHEN $1 = 'staff_approved' THEN now() ELSE usage_rights_fee_locked_at END, updated_at = now() WHERE id = $2")
        .bind(next_status)
        .bind(req.application_id)
        .execute(&mut *tx)
        .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: None,
            actor_roles_snapshot: ctx.role_names(),
            process_name: Some(format!("staff:{}", ctx.email)),
            action: format!("matching.{}", req.decision),
            target_type: "application".into(),
            target_id: req.application_id.to_string(),
            reason_code: Some(req.reason_code.clone()),
            audit_reason: Some(req.audit_reason.clone()),
            before_state: Some(json!({"status": "pending_staff_review"})),
            after_state: Some(json!({"status": next_status, "workspace_id": wid, "campaign_id": cid, "creator_id": crid})),
        },
    )
    .await;
    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }
    let _ = sqlx::query(
        "INSERT INTO matching_decisions (id, workspace_id, campaign_id, creator_id, source_kind, source_id, decision, reason_code, audit_reason, decided_by) \
         VALUES ($1,$2,$3,$4,'application',$5,$6,$7,$8,$9)",
    )
    .bind(new_uuid_v7())
    .bind(wid)
    .bind(cid)
    .bind(crid)
    .bind(req.application_id)
    .bind(&req.decision)
    .bind(&req.reason_code)
    .bind(&req.audit_reason)
    .bind(ctx.user_id)
    .execute(&st.services.db.primary)
    .await;
    Json(json!({ "application_id": req.application_id, "status": next_status })).into_response()
}

async fn list_shipping_tasks(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-008", None) {
        return error_response(e);
    }
    let rows = sqlx::query(
        "SELECT id, job_id, status, carrier, tracking_number, quoted_cost_minor, actual_cost_minor, currency, created_at \
         FROM shipping_tasks ORDER BY created_at DESC LIMIT 50",
    )
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();
    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            json!({
                "task_id": r.get::<Uuid, _>("id"),
                "job_id": r.get::<Uuid, _>("job_id"),
                "status": r.get::<String, _>("status"),
                "carrier": r.get::<Option<String>, _>("carrier"),
                "tracking_number": r.get::<Option<String>, _>("tracking_number"),
                "quoted_cost_minor": r.get::<Option<i64>, _>("quoted_cost_minor"),
                "actual_cost_minor": r.get::<Option<i64>, _>("actual_cost_minor"),
                "currency": r.get::<String, _>("currency").trim(),
            })
        })
        .collect();
    Json(json!({
        "total": items.len(),
        "items": items,
        "redacted": ["creator_private_address", "phone"]
    }))
    .into_response()
}

async fn list_ledger_entries(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-067", None) {
        return error_response(e);
    }
    let rows = sqlx::query(
        "SELECT id, entry_group_id, template_code, account_code, account, direction, amount_minor, currency, ref_type, ref_id, created_at \
         FROM ledger_entries ORDER BY created_at DESC LIMIT 80",
    )
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();
    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "entry_group_id": r.get::<Uuid, _>("entry_group_id"),
                "template_code": r.get::<String, _>("template_code"),
                "account_code": r.get::<i32, _>("account_code"),
                "account": r.get::<String, _>("account"),
                "direction": r.get::<String, _>("direction"),
                "amount_minor": r.get::<i64, _>("amount_minor"),
                "currency": r.get::<String, _>("currency").trim(),
                "ref_type": r.get::<String, _>("ref_type"),
                "ref_id": r.get::<String, _>("ref_id"),
                "created_at": r.get::<chrono::DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();
    Json(json!({ "items": items })).into_response()
}

async fn finance_reconciliation(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-013", None) {
        return error_response(e);
    }
    match jobs::run_reconcile_payments(&st.services.db, "on_demand").await {
        Ok((balanced, count)) => Json(json!({ "balanced": balanced, "discrepancy_count": count })).into_response(),
        Err(e) => error_response(e),
    }
}

#[derive(Deserialize)]
struct UpdateConfigReq {
    key: String,
    value: Value,
}

async fn update_config(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<UpdateConfigReq>,
) -> Response {
    let ctx = match check_policy(&st, &headers, "BKO-API-018", None) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    if req.key == "approval_expiry_action" {
        if let Some(v) = req.value.as_str() {
            if let Err(e) = validate_approval_expiry_action(v) {
                return error_response(e);
            }
        }
    }
    // Finance can only edit money config keys (`BKO-E2E-01`)
    if !ctx.roles.contains(&StaffRole::SuperAdmin) && ctx.roles.contains(&StaffRole::Finance) {
        if !matches!(
            req.key.as_str(),
            "creator_commission_bps" | "brand_fee_minor" | "two_person_threshold_minor"
        ) {
            return error_response(AppError::forbidden("forbidden", "Finance may edit money config keys only"));
        }
    }
    let audit_reason = headers
        .get("x-audit-reason")
        .and_then(|v| v.to_str().ok())
        .map(str::to_string)
        .unwrap_or_else(|| "Updated platform configuration key".into());
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: ctx.role_names(),
            process_name: None,
            action: "config.update".into(),
            target_type: "config".into(),
            target_id: req.key.clone(),
            reason_code: Some("pilot_tuning".into()),
            audit_reason: Some(audit_reason),
            before_state: None,
            after_state: Some(req.value.clone()),
        },
    )
    .await;
    let _ = tx.commit().await;
    let _ = st.sse_tx.send(json!({"event": "config.updated", "key": req.key}).to_string());
    Json(json!({ "key": req.key, "value": req.value, "updated": true })).into_response()
}

async fn list_audit_events(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-114", None) {
        return error_response(e);
    }
    let rows = sqlx::query(
        "SELECT a.id, a.event_date, a.seq_in_day, a.actor_roles_snapshot, COALESCE(u.display_name, a.process_name, 'System') AS actor_name, \
         a.action, a.target_type, a.target_id, a.reason_code, a.audit_reason, a.prev_hash, a.row_hash, a.created_at \
         FROM audit_events a LEFT JOIN users u ON u.id = a.actor_user_id ORDER BY a.created_at DESC LIMIT 80",
    )
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();
    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "event_date": r.get::<NaiveDate, _>("event_date"),
                "seq_in_day": r.get::<i64, _>("seq_in_day"),
                "actor_name": r.get::<String, _>("actor_name"),
                "actor_roles_snapshot": r.get::<Vec<String>, _>("actor_roles_snapshot"),
                "action": r.get::<String, _>("action"),
                "target_type": r.get::<String, _>("target_type"),
                "target_id": r.get::<String, _>("target_id"),
                "reason_code": r.get::<Option<String>, _>("reason_code"),
                "audit_reason": r.get::<Option<String>, _>("audit_reason"),
                "prev_hash": r.get::<String, _>("prev_hash").trim(),
                "row_hash": r.get::<String, _>("row_hash").trim(),
                "created_at": r.get::<chrono::DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();
    Json(json!({ "items": items })).into_response()
}

#[derive(Deserialize)]
struct AuditDateQuery {
    date: Option<NaiveDate>,
}

async fn audit_integrity(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Query(q): Query<AuditDateQuery>,
) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-116", None) {
        return error_response(e);
    }
    let day = q.date.unwrap_or_else(|| Utc::now().date_naive());
    match verify_audit_chain(&st.services.db.primary, day).await {
        Ok((rows, head, valid)) => Json(json!({ "date": day, "row_count": rows, "chain_head_hash": head, "valid": valid })).into_response(),
        Err(e) => error_response(e),
    }
}

async fn list_content_strings(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-125", None) {
        return error_response(e);
    }
    let mut en = content::default_en_strings();
    let db_overrides = sqlx::query(
        "SELECT DISTINCT ON (content_key) content_key, value FROM content_string_versions \
         WHERE locale = 'en' AND status = 'published' ORDER BY content_key, created_at DESC",
    )
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();
    for r in db_overrides {
        en.insert(r.get("content_key"), r.get("value"));
    }
    Json(json!({ "locale": "en", "count": en.len(), "strings": en })).into_response()
}

#[derive(Deserialize)]
struct TermRenameReq {
    old_term: String,
    new_term: String,
    #[serde(default = "default_true")]
    dry_run: bool,
}

fn default_true() -> bool {
    true
}

async fn preview_term_rename(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<TermRenameReq>,
) -> Response {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-131", None) {
        return error_response(e);
    }
    let en = content::default_en_strings();
    match content::preview_glossary_rename(&en, &req.old_term, &req.new_term) {
        Ok(impacts) => Json(json!({ "dry_run": req.dry_run, "affected_count": impacts.len(), "impacts": impacts })).into_response(),
        Err(e) => error_response(e),
    }
}

/// Zero-DB-connection SSE stream (`BKO-API-122`, `TEC-DB-2`, `Section 6.4`).
async fn admin_sse_stream(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Result<Sse<impl futures_util::Stream<Item = Result<Event, Infallible>>>, Response> {
    if let Err(e) = check_policy(&st, &headers, "BKO-API-122", None) {
        return Err(error_response(e));
    }
    let rx = st.sse_tx.subscribe();
    let stream = futures_util::stream::unfold(rx, |mut rx| async move {
        loop {
            match rx.recv().await {
                Ok(data) => return Some((Ok(Event::default().event("update").data(data)), rx)),
                Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => continue,
                Err(tokio::sync::broadcast::error::RecvError::Closed) => return None,
            }
        }
    });
    Ok(Sse::new(stream).keep_alive(KeepAlive::default()))
}

/// Emit canonical Back Office OpenAPI 3.1 contract (`docs/openapi/openapi-admin.json`) covering all 137 `BKO-API-*` policies.
pub fn build_admin_openapi() -> Value {
    let mut paths = Map::new();
    for p in all_endpoint_policies() {
        let method_key = p.method.to_ascii_lowercase();
        let entry = paths.entry(p.path.to_string()).or_insert_with(|| json!({}));
        if let Some(obj) = entry.as_object_mut() {
            obj.insert(
                method_key,
                json!({
                    "operationId": p.id,
                    "x-bko-matrix-row": p.row,
                    "x-step-up": p.step_up,
                    "x-two-person": p.two_person,
                    "responses": {
                        "200": { "description": "OK" },
                        "401": { "description": "Unauthenticated or step_up_required" },
                        "403": { "description": "Forbidden or CSRF/MFA required" }
                    }
                }),
            );
        }
    }
    // Back Office v2.7 endpoints (B.3.2a, B.3.7a, B.3.24, B.3.25, B.6.5, FD-28, FD-30)
    let v27_ops: &[(&str, &str, &str)] = &[
        ("/admin/api/campaigns/{id}/review", "post", "BKO-V27-001"),
        ("/admin/api/campaigns/{id}/manage", "post", "BKO-V27-002"),
        ("/admin/api/jobs/{id}/review-manage", "post", "BKO-V27-003"),
        ("/admin/api/matching/board", "get", "BKO-V27-004"),
        ("/admin/api/matching/board/match", "post", "BKO-V27-005"),
        ("/admin/api/usage", "get", "BKO-V27-006"),
        ("/admin/api/team-insights", "get", "BKO-V27-007"),
        ("/admin/api/team-insights", "post", "BKO-V27-008"),
        ("/admin/api/metrics/groups", "get", "BKO-V27-009"),
        ("/admin/api/payout-now/{id}/process", "post", "BKO-V27-010"),
        ("/admin/api/access-requests", "post", "BKO-V27-011"),
        ("/admin/api/access-requests/{id}/resolve", "post", "BKO-V27-012"),
    ];
    for (path, method, op_id) in v27_ops {
        let entry = paths.entry((*path).to_string()).or_insert_with(|| json!({}));
        if let Some(obj) = entry.as_object_mut() {
            obj.insert(
                (*method).to_string(),
                json!({
                    "operationId": op_id,
                    "x-spec-version": "v2.7",
                    "responses": {
                        "200": { "description": "OK" },
                        "401": { "description": "Unauthenticated" },
                        "403": { "description": "Forbidden or CSRF required" }
                    }
                }),
            );
        }
    }
    // Back Office v3/v4 endpoints (shipping/DHL desk, Dyna Stars, challenges, redactions, link moderation, groups, reports, alerts & roles)
    let v3_ops: &[(&str, &str, &str)] = &[
        ("/admin/api/v3/ops", "get", "BKO-V3-001"),
        ("/admin/api/v3/stars/award", "post", "BKO-V3-002"),
        ("/admin/api/v3/challenges", "post", "BKO-V3-003"),
        ("/admin/api/v3/community/links/{post_id}/decide", "post", "BKO-V3-004"),
        ("/admin/api/v3/shipping/{task_id}/manage", "post", "BKO-V3-005"),
        ("/admin/api/v3/redactions/{flag_id}/review", "post", "BKO-V3-006"),
        ("/admin/api/v3/alert-routes", "post", "BKO-V3-007"),
        ("/admin/api/v3/staff-roles/assign", "post", "BKO-V3-008"),
        ("/admin/api/v3/community/groups", "get", "BKO-V3-009"),
        (
            "/admin/api/v3/community/groups/{group_id}/members/{creator_id}/review",
            "post",
            "BKO-V3-010",
        ),
        ("/admin/api/v3/community/reports", "get", "BKO-V3-011"),
        (
            "/admin/api/v3/community/reports/{report_id}/review",
            "post",
            "BKO-V3-012",
        ),
    ];
    for (path, method, op_id) in v3_ops {
        let entry = paths.entry((*path).to_string()).or_insert_with(|| json!({}));
        if let Some(obj) = entry.as_object_mut() {
            obj.insert(
                (*method).to_string(),
                json!({
                    "operationId": op_id,
                    "x-spec-version": "v3.0",
                    "responses": {
                        "200": { "description": "OK" },
                        "401": { "description": "Unauthenticated" },
                        "403": { "description": "Forbidden or CSRF required" }
                    }
                }),
            );
        }
    }
    json!({
        "openapi": "3.1.0",
        "info": { "title": "Dynamisia Back Office API (/admin/api/*)", "version": "2026-12-04" },
        "servers": [{ "url": "http://127.0.0.1:9001", "description": "Local Back Office API (TEC-PORT-1)" }],
        "paths": Value::Object(paths)
    })
}
