use crate::{AdminApiState, error_response, require_staff_role};
use admin_auth::StaffRole;
use axum::{
    Json,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Utc};
use common::{AppError, new_uuid_v7};
use db::{AuditEventInput, append_audit_event};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::{PgPool, Row};
use uuid::Uuid;

const BRAIN_READ_ROLES: &[StaffRole] = &[
    StaffRole::SuperAdmin,
    StaffRole::Operations,
    StaffRole::Support,
    StaffRole::TrustSafety,
    StaffRole::Finance,
    StaffRole::AccountManager,
];

const BRAIN_WRITE_ROLES: &[StaffRole] = &[
    StaffRole::SuperAdmin,
    StaffRole::Operations,
    StaffRole::Support,
    StaffRole::TrustSafety,
];

async fn load_entity_telemetry_summary(
    pool: &PgPool,
    entity_type: &str,
    entity_id: Uuid,
) -> Value {
    let row = sqlx::query(
        "SELECT \
           COUNT(*) FILTER (WHERE event_name ILIKE '%click%' OR target_element IS NOT NULL)::bigint AS click_count, \
           COALESCE(SUM(duration_ms) FILTER (WHERE route ILIKE '%diary%' OR route ILIKE '%brain%' OR event_name ILIKE '%brain%' OR event_name ILIKE '%diary%'), 0)::bigint AS brain_dwell_ms, \
           COALESCE(SUM(duration_ms) FILTER (WHERE route ILIKE '%kpi%' OR route ILIKE '%insight%' OR route ILIKE '%goal%' OR route ILIKE '%performance%' OR event_name ILIKE '%performance%'), 0)::bigint AS performance_dwell_ms, \
           COALESCE(SUM(duration_ms), 0)::bigint AS total_dwell_ms, \
           COUNT(*)::bigint AS total_events \
         FROM product_telemetry_events \
         WHERE entity_type = $1 AND entity_id = $2",
    )
    .bind(entity_type)
    .bind(entity_id)
    .fetch_optional(pool)
    .await
    .ok()
    .flatten();

    match row {
        Some(r) => json!({
            "click_count": r.get::<i64, _>("click_count"),
            "brain_dwell_ms": r.get::<i64, _>("brain_dwell_ms"),
            "performance_dwell_ms": r.get::<i64, _>("performance_dwell_ms"),
            "total_dwell_ms": r.get::<i64, _>("total_dwell_ms"),
            "total_events": r.get::<i64, _>("total_events"),
        }),
        None => json!({
            "click_count": 0,
            "brain_dwell_ms": 0,
            "performance_dwell_ms": 0,
            "total_dwell_ms": 0,
            "total_events": 0,
        }),
    }
}

#[derive(Deserialize)]
pub struct ListBrainsQuery {
    #[serde(default)]
    pub entity_type: Option<String>, // all | brand | creator
    #[serde(default)]
    pub q: Option<String>,
}

/// `GET /admin/api/brains?entity_type=all|brand|creator&q=...`
pub async fn list_entity_brains(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Query(q): Query<ListBrainsQuery>,
) -> Response {
    let (ctx, _) = match require_staff_role(&st, &headers, BRAIN_READ_ROLES, false, None) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let filter_type = q
        .entity_type
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "all".to_string());
    if !matches!(filter_type.as_str(), "all" | "brand" | "creator") {
        return error_response(AppError::unprocessable(
            "invalid_entity_type",
            "entity_type must be 'all', 'brand', or 'creator'",
        ));
    }
    let search_q = q
        .q
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty());

    let pool = &st.services.db.primary;
    let mut items: Vec<Value> = Vec::new();

    if filter_type == "all" || filter_type == "brand" {
        let ws_rows = sqlx::query(
            "SELECT w.id, w.name, w.industry, w.country, w.status, \
                    COALESCE(bmb.positioning_statement, '') AS positioning_statement, \
                    (SELECT COUNT(*)::bigint FROM dynabrain_items di WHERE di.workspace_id = w.id AND di.owner_type = 'brand') AS items_count, \
                    (SELECT COUNT(*)::bigint FROM public_link_enrichments ple WHERE ple.entity_type = 'brand' AND ple.entity_id = w.id) AS enrichments_count \
             FROM workspaces w \
             LEFT JOIN brand_monthly_budgets bmb ON bmb.workspace_id = w.id \
             WHERE w.status = 'active' \
             ORDER BY w.name ASC LIMIT 200",
        )
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        for r in ws_rows {
            let wid: Uuid = r.get("id");
            if ctx.is_am_only_scoped() && !ctx.am_workspace_ids.contains(&wid) {
                continue;
            }
            let name: String = r.get("name");
            let label = format!("Brand Brain: {}", name);
            if let Some(ref sq) = search_q {
                if !name.to_ascii_lowercase().contains(sq)
                    && !label.to_ascii_lowercase().contains(sq)
                {
                    continue;
                }
            }
            let telemetry = load_entity_telemetry_summary(pool, "brand", wid).await;
            items.push(json!({
                "entity_type": "brand",
                "entity_id": wid,
                "name": name,
                "label": label,
                "industry": r.get::<String, _>("industry"),
                "country": r.get::<String, _>("country").trim(),
                "status": r.get::<String, _>("status"),
                "positioning_statement": r.get::<String, _>("positioning_statement"),
                "items_count": r.get::<i64, _>("items_count"),
                "enrichments_count": r.get::<i64, _>("enrichments_count"),
                "telemetry": telemetry,
            }));
        }
    }

    if filter_type == "all" || filter_type == "creator" {
        // Expire any past-due Dyna Stars before computing directory balances
        let _ = sqlx::query(
            "UPDATE dyna_stars_ledger SET status = 'expired', remaining_stars = 0 \
             WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= now()",
        )
        .execute(pool)
        .await;

        let creator_rows = sqlx::query(
            "SELECT cp.id, cp.user_id, cp.short_name, u.display_name, u.email, cp.country, cp.verification_status, \
                    (SELECT COUNT(*)::bigint FROM creator_diary_items cdi WHERE cdi.creator_id = cp.id) AS diary_items_count, \
                    (SELECT COUNT(*)::bigint FROM dynabrain_items di WHERE di.creator_id = cp.id AND di.owner_type = 'creator') AS documents_count, \
                    (SELECT COUNT(*)::bigint FROM public_link_enrichments ple WHERE ple.entity_type = 'creator' AND ple.entity_id = cp.id) AS enrichments_count, \
                    (SELECT COALESCE(SUM(remaining_stars), 0)::bigint FROM dyna_stars_ledger dsl WHERE dsl.creator_id = cp.id AND dsl.status = 'active') AS dyna_stars_balance \
             FROM creator_profiles cp \
             JOIN users u ON u.id = cp.user_id \
             WHERE u.deleted_at IS NULL \
             ORDER BY u.display_name ASC LIMIT 200",
        )
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        for r in creator_rows {
            let cid: Uuid = r.get("id");
            let display_name: String = r.get("display_name");
            let short_name: String = r.get("short_name");
            let name = if display_name.trim().is_empty() {
                short_name
            } else {
                display_name
            };
            let label = format!("Creator Diary: {}", name);
            let email: String = r.get("email");
            if let Some(ref sq) = search_q {
                if !name.to_ascii_lowercase().contains(sq)
                    && !label.to_ascii_lowercase().contains(sq)
                    && !email.to_ascii_lowercase().contains(sq)
                {
                    continue;
                }
            }
            let telemetry = load_entity_telemetry_summary(pool, "creator", cid).await;
            items.push(json!({
                "entity_type": "creator",
                "entity_id": cid,
                "user_id": r.get::<Uuid, _>("user_id"),
                "name": name,
                "label": label,
                "email": email,
                "country": r.get::<String, _>("country").trim(),
                "verification_status": r.get::<String, _>("verification_status"),
                "diary_items_count": r.get::<i64, _>("diary_items_count"),
                "documents_count": r.get::<i64, _>("documents_count"),
                "enrichments_count": r.get::<i64, _>("enrichments_count"),
                "dyna_stars_balance": r.get::<i64, _>("dyna_stars_balance"),
                "telemetry": telemetry,
            }));
        }
    }

    Json(json!({
        "entity_type": filter_type,
        "count": items.len(),
        "items": items,
    }))
    .into_response()
}

/// `GET /admin/api/brains/:entity_type/:entity_id`
pub async fn get_entity_brain_detail(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path((entity_type, entity_id)): Path<(String, Uuid)>,
) -> Response {
    let (ctx, _) = match require_staff_role(&st, &headers, BRAIN_READ_ROLES, false, None) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let etype = entity_type.trim().to_ascii_lowercase();
    let pool = &st.services.db.primary;

    let telemetry = load_entity_telemetry_summary(pool, &etype, entity_id).await;
    let recent_events_rows = sqlx::query(
        "SELECT id, event_name, route, target_element, duration_ms, metadata, created_at \
         FROM product_telemetry_events \
         WHERE entity_type = $1 AND entity_id = $2 \
         ORDER BY created_at DESC LIMIT 50",
    )
    .bind(&etype)
    .bind(entity_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let recent_events: Vec<Value> = recent_events_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "event_name": r.get::<String, _>("event_name"),
                "route": r.get::<String, _>("route"),
                "target_element": r.get::<Option<String>, _>("target_element"),
                "duration_ms": r.get::<i64, _>("duration_ms"),
                "metadata": r.get::<Value, _>("metadata"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    let enrich_rows = sqlx::query(
        "SELECT id, platform, handle_or_url, resolved_url, title, summary, positioning_draft, fetched_at \
         FROM public_link_enrichments \
         WHERE entity_type = $1 AND entity_id = $2 \
         ORDER BY updated_at DESC LIMIT 50",
    )
    .bind(&etype)
    .bind(entity_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let enrichments: Vec<Value> = enrich_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "platform": r.get::<String, _>("platform"),
                "handle_or_url": r.get::<String, _>("handle_or_url"),
                "resolved_url": r.get::<String, _>("resolved_url"),
                "title": r.get::<Option<String>, _>("title"),
                "summary": r.get::<String, _>("summary"),
                "positioning_draft": r.get::<Option<String>, _>("positioning_draft"),
                "fetched_at": r.get::<DateTime<Utc>, _>("fetched_at"),
            })
        })
        .collect();

    match etype.as_str() {
        "brand" => {
            if ctx.is_am_only_scoped() && !ctx.am_workspace_ids.contains(&entity_id) {
                return error_response(AppError::forbidden(
                    "forbidden",
                    "workspace outside account manager scope",
                ));
            }
            let ws = match sqlx::query(
                "SELECT w.id, w.name, w.industry, w.country, w.default_currency, w.status, \
                        COALESCE(bp.website, '') AS website, \
                        COALESCE(bp.description, '') AS description, \
                        COALESCE(bp.social_handles, '[]'::jsonb) AS social_handles, \
                        COALESCE(bmb.positioning_statement, '') AS positioning_statement, \
                        COALESCE(bmb.product_summary, '') AS product_summary, \
                        COALESCE(bmb.target_audience, '') AS target_audience \
                 FROM workspaces w \
                 LEFT JOIN brand_profiles bp ON bp.workspace_id = w.id \
                 LEFT JOIN brand_monthly_budgets bmb ON bmb.workspace_id = w.id \
                 WHERE w.id = $1",
            )
            .bind(entity_id)
            .fetch_optional(pool)
            .await
            {
                Ok(Some(r)) => r,
                Ok(None) => return error_response(AppError::not_found("brand workspace not found")),
                Err(e) => return error_response(AppError::internal(e.to_string())),
            };

            let brain_rows = sqlx::query(
                "SELECT id, item_kind, title, content_or_url, category_niche, status, metrics_summary, notes_next_steps, created_at \
                 FROM dynabrain_items WHERE workspace_id = $1 AND owner_type = 'brand' \
                 ORDER BY updated_at DESC, created_at DESC LIMIT 100",
            )
            .bind(entity_id)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let brain_items: Vec<Value> = brain_rows
                .into_iter()
                .map(|r| {
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "item_kind": r.get::<String, _>("item_kind"),
                        "title": r.get::<String, _>("title"),
                        "content_or_url": r.get::<String, _>("content_or_url"),
                        "category_niche": r.get::<String, _>("category_niche"),
                        "status": r.get::<String, _>("status"),
                        "metrics_summary": r.get::<String, _>("metrics_summary"),
                        "notes_next_steps": r.get::<String, _>("notes_next_steps"),
                        "created_at": r.get::<DateTime<Utc>, _>("created_at"),
                    })
                })
                .collect();

            let pm_rows = sqlx::query(
                "SELECT id, method_type, usage_scope, label, masked_details, is_default, status, created_at \
                 FROM entity_payment_methods WHERE entity_type = 'workspace' AND entity_id = $1",
            )
            .bind(entity_id)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let payment_methods: Vec<Value> = pm_rows
                .into_iter()
                .map(|r| {
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "method_type": r.get::<String, _>("method_type"),
                        "usage_scope": r.get::<String, _>("usage_scope"),
                        "label": r.get::<String, _>("label"),
                        "masked_details": r.get::<String, _>("masked_details"),
                        "is_default": r.get::<bool, _>("is_default"),
                        "status": r.get::<String, _>("status"),
                    })
                })
                .collect();

            let ws_name: String = ws.get("name");
            Json(json!({
                "entity_type": "brand",
                "entity_id": entity_id,
                "label": format!("Brand Brain: {}", ws_name),
                "profile": {
                    "name": ws_name,
                    "industry": ws.get::<String, _>("industry"),
                    "country": ws.get::<String, _>("country").trim(),
                    "currency": ws.get::<String, _>("default_currency").trim(),
                    "website": ws.get::<String, _>("website"),
                    "description": ws.get::<String, _>("description"),
                    "social_handles": ws.get::<Value, _>("social_handles"),
                    "positioning_statement": ws.get::<String, _>("positioning_statement"),
                    "product_summary": ws.get::<String, _>("product_summary"),
                    "target_audience": ws.get::<String, _>("target_audience"),
                },
                "brain_items": brain_items,
                "enrichments": enrichments,
                "payment_methods": payment_methods,
                "telemetry": telemetry,
                "recent_events": recent_events,
            }))
            .into_response()
        }

        "creator" => {
            // On-read expiration for creator Dyna Stars
            let _ = sqlx::query(
                "UPDATE dyna_stars_ledger SET status = 'expired', remaining_stars = 0 \
                 WHERE creator_id = $1 AND status = 'active' AND expires_at IS NOT NULL AND expires_at <= now()",
            )
            .bind(entity_id)
            .execute(pool)
            .await;

            let cr = match sqlx::query(
                "SELECT cp.id, cp.user_id, cp.short_name, u.display_name, u.email, cp.bio, cp.country, \
                        cp.languages, cp.niches, cp.skill_level, cp.availability, cp.verification_status, \
                        cp.starting_fee_minor, cp.fee_currency, cp.turnaround_days \
                 FROM creator_profiles cp \
                 JOIN users u ON u.id = cp.user_id \
                 WHERE cp.id = $1",
            )
            .bind(entity_id)
            .fetch_optional(pool)
            .await
            {
                Ok(Some(r)) => r,
                Ok(None) => return error_response(AppError::not_found("creator profile not found")),
                Err(e) => return error_response(AppError::internal(e.to_string())),
            };

            let social_rows = sqlx::query(
                "SELECT id, platform, handle, profile_url, followers_count, notes, updated_at \
                 FROM creator_social_accounts WHERE creator_id = $1 ORDER BY updated_at DESC",
            )
            .bind(entity_id)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let social_accounts: Vec<Value> = social_rows
                .into_iter()
                .map(|r| {
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "platform": r.get::<String, _>("platform"),
                        "handle": r.get::<String, _>("handle"),
                        "profile_url": r.get::<String, _>("profile_url"),
                        "followers_count": r.get::<Option<i32>, _>("followers_count"),
                        "notes": r.get::<String, _>("notes"),
                    })
                })
                .collect();

            let diary_rows = sqlx::query(
                "SELECT id, item_kind, title, body, file_name, calendar_alert_at, created_at \
                 FROM creator_diary_items WHERE creator_id = $1 ORDER BY created_at DESC LIMIT 100",
            )
            .bind(entity_id)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let diary_items: Vec<Value> = diary_rows
                .into_iter()
                .map(|r| {
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "item_kind": r.get::<String, _>("item_kind"),
                        "title": r.get::<String, _>("title"),
                        "body": r.get::<String, _>("body"),
                        "file_name": r.get::<String, _>("file_name"),
                        "calendar_alert_at": r.get::<Option<DateTime<Utc>>, _>("calendar_alert_at"),
                        "created_at": r.get::<DateTime<Utc>, _>("created_at"),
                    })
                })
                .collect();

            let doc_rows = sqlx::query(
                "SELECT id, item_kind, title, content_or_url, file_name, mime_type, size_bytes, created_at \
                 FROM dynabrain_items WHERE creator_id = $1 AND owner_type = 'creator' ORDER BY created_at DESC LIMIT 100",
            )
            .bind(entity_id)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let third_party_documents: Vec<Value> = doc_rows
                .into_iter()
                .map(|r| {
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "item_kind": r.get::<String, _>("item_kind"),
                        "title": r.get::<String, _>("title"),
                        "content_or_url": r.get::<String, _>("content_or_url"),
                        "file_name": r.get::<String, _>("file_name"),
                        "mime_type": r.get::<String, _>("mime_type"),
                        "size_bytes": r.get::<i64, _>("size_bytes"),
                        "created_at": r.get::<DateTime<Utc>, _>("created_at"),
                    })
                })
                .collect();

            let stars_rows = sqlx::query(
                "SELECT id, source_type, source_id, label, stars_delta, remaining_stars, earned_at, expires_at, status, note, created_by \
                 FROM dyna_stars_ledger WHERE creator_id = $1 ORDER BY earned_at DESC, created_at DESC LIMIT 200",
            )
            .bind(entity_id)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let mut stars_balance: i64 = 0;
            let stars_entries: Vec<Value> = stars_rows
                .into_iter()
                .map(|r| {
                    let status: String = r.get("status");
                    let remaining: i32 = r.get("remaining_stars");
                    if status == "active" {
                        stars_balance += i64::from(remaining);
                    }
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "source_type": r.get::<String, _>("source_type"),
                        "source_id": r.get::<String, _>("source_id"),
                        "label": r.get::<String, _>("label"),
                        "stars_delta": r.get::<i32, _>("stars_delta"),
                        "remaining_stars": remaining,
                        "earned_at": r.get::<DateTime<Utc>, _>("earned_at"),
                        "expires_at": r.get::<Option<DateTime<Utc>>, _>("expires_at"),
                        "status": status,
                        "note": r.get::<Option<String>, _>("note"),
                        "created_by": r.get::<Option<Uuid>, _>("created_by"),
                    })
                })
                .collect();

            let pm_rows = sqlx::query(
                "SELECT id, method_type, usage_scope, label, masked_details, is_default, status \
                 FROM entity_payment_methods WHERE entity_type = 'creator' AND entity_id = $1",
            )
            .bind(entity_id)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let payment_methods: Vec<Value> = pm_rows
                .into_iter()
                .map(|r| {
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "method_type": r.get::<String, _>("method_type"),
                        "usage_scope": r.get::<String, _>("usage_scope"),
                        "label": r.get::<String, _>("label"),
                        "masked_details": r.get::<String, _>("masked_details"),
                        "is_default": r.get::<bool, _>("is_default"),
                        "status": r.get::<String, _>("status"),
                    })
                })
                .collect();

            let display_name: String = cr.get("display_name");
            Json(json!({
                "entity_type": "creator",
                "entity_id": entity_id,
                "label": format!("Creator Diary: {}", display_name),
                "profile": {
                    "user_id": cr.get::<Uuid, _>("user_id"),
                    "display_name": display_name,
                    "short_name": cr.get::<String, _>("short_name"),
                    "email": cr.get::<String, _>("email"),
                    "bio": cr.get::<String, _>("bio"),
                    "country": cr.get::<String, _>("country").trim(),
                    "languages": cr.get::<Vec<String>, _>("languages"),
                    "niches": cr.get::<Vec<String>, _>("niches"),
                    "skill_level": cr.get::<String, _>("skill_level"),
                    "availability": cr.get::<String, _>("availability"),
                    "verification_status": cr.get::<String, _>("verification_status"),
                    "reference_rate_minor": cr.get::<i64, _>("starting_fee_minor"),
                    "fee_currency": cr.get::<String, _>("fee_currency").trim(),
                    "turnaround_days": cr.get::<i32, _>("turnaround_days"),
                },
                "social_accounts": social_accounts,
                "diary_items": diary_items,
                "third_party_documents": third_party_documents,
                "enrichments": enrichments,
                "payment_methods": payment_methods,
                "dyna_stars": {
                    "balance": stars_balance.max(0),
                    "conversion_rate": Value::Null,
                    "entries": stars_entries,
                },
                "telemetry": telemetry,
                "recent_events": recent_events,
            }))
            .into_response()
        }

        _ => error_response(AppError::unprocessable(
            "invalid_entity_type",
            "entity_type must be 'brand' or 'creator'",
        )),
    }
}

#[derive(Deserialize)]
pub struct AdminAdjustDynaStarsReq {
    pub stars_delta: i32,
    #[serde(default)]
    pub label: Option<String>,
    #[serde(default)]
    pub note: Option<String>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

/// `POST /admin/api/brains/creator/:creator_id/dyna-stars/adjust`
pub async fn adjust_creator_dyna_stars(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(creator_id): Path<Uuid>,
    Json(req): Json<AdminAdjustDynaStarsReq>,
) -> Response {
    let (ctx, reason) = match require_staff_role(
        &st,
        &headers,
        BRAIN_WRITE_ROLES,
        true,
        req.audit_reason.as_deref(),
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    if req.stars_delta == 0 {
        return error_response(AppError::unprocessable(
            "invalid_stars_delta",
            "stars_delta must be non-zero",
        ));
    }

    let pool = &st.services.db.primary;
    let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM creator_profiles WHERE id = $1)")
        .bind(creator_id)
        .fetch_one(pool)
        .await
        .unwrap_or(false);
    if !exists {
        return error_response(AppError::not_found("creator not found"));
    }

    let entry_id = new_uuid_v7();
    let source_id = format!("admin-adj-{}", entry_id);
    let label = req
        .label
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Admin Dyna Stars Adjustment");
    let note = req
        .note
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(&reason);

    let res = sqlx::query(
        "INSERT INTO dyna_stars_ledger \
         (id, creator_id, source_type, source_id, label, stars_delta, remaining_stars, earned_at, expires_at, status, note, created_by) \
         VALUES ($1, $2, 'admin_adjustment', $3, $4, $5, $5, now(), now() + interval '6 months', 'active', $6, $7)",
    )
    .bind(entry_id)
    .bind(creator_id)
    .bind(&source_id)
    .bind(label)
    .bind(req.stars_delta)
    .bind(note)
    .bind(ctx.user_id)
    .execute(pool)
    .await;

    if let Err(e) = res {
        return error_response(AppError::internal(e.to_string()));
    }

    if let Ok(mut tx) = pool.begin().await {
        let _ = append_audit_event(
            &mut tx,
            &AuditEventInput {
                actor_user_id: Some(ctx.user_id),
                actor_roles_snapshot: ctx.role_names(),
                process_name: Some("admin_api".into()),
                action: "admin.dyna_stars.adjust".into(),
                target_type: "creator_profile".into(),
                target_id: creator_id.to_string(),
                reason_code: Some("dyna_stars_adjustment".into()),
                audit_reason: Some(reason.clone()),
                before_state: None,
                after_state: Some(json!({
                    "entry_id": entry_id,
                    "stars_delta": req.stars_delta,
                    "label": label,
                    "note": note,
                })),
            },
        )
        .await;
        let _ = tx.commit().await;
    }

    let balance: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(remaining_stars), 0)::bigint FROM dyna_stars_ledger WHERE creator_id = $1 AND status = 'active'",
    )
    .bind(creator_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    (
        StatusCode::CREATED,
        Json(json!({
            "entry_id": entry_id,
            "creator_id": creator_id,
            "stars_delta": req.stars_delta,
            "label": label,
            "balance": balance.max(0),
            "audited": true,
        })),
    )
        .into_response()
}

/// `GET /admin/api/gdpr-requests`
pub async fn list_gdpr_requests(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    if let Err(e) = require_staff_role(&st, &headers, BRAIN_READ_ROLES, false, None) {
        return error_response(e);
    }
    let pool = &st.services.db.primary;

    let rows = match sqlx::query(
        "SELECT st.id, st.requester_id, u.email AS requester_email, u.display_name AS requester_name, \
                u.account_type, st.subject, COALESCE(st.page_location, '') AS page_location, \
                st.status, st.priority, st.first_reply_due_at, st.created_at, st.updated_at \
         FROM support_tickets st \
         JOIN users u ON u.id = st.requester_id \
         WHERE LOWER(st.subject) LIKE '%gdpr%' \
            OR LOWER(st.subject) LIKE '%delete%' \
            OR LOWER(st.subject) LIKE '%closure%' \
            OR LOWER(st.subject) LIKE '%erasure%' \
            OR LOWER(st.subject) LIKE '%data%' \
            OR LOWER(COALESCE(st.page_location, '')) LIKE '%gdpr%' \
            OR LOWER(COALESCE(st.page_location, '')) LIKE '%privacy%' \
            OR LOWER(COALESCE(st.page_location, '')) LIKE '%account_settings%' \
         ORDER BY st.created_at DESC LIMIT 100",
    )
    .fetch_all(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            json!({
                "ticket_id": r.get::<Uuid, _>("id"),
                "requester_id": r.get::<Uuid, _>("requester_id"),
                "requester_email": r.get::<String, _>("requester_email"),
                "requester_name": r.get::<String, _>("requester_name"),
                "account_type": r.get::<String, _>("account_type"),
                "subject": r.get::<String, _>("subject"),
                "page_location": r.get::<String, _>("page_location"),
                "status": r.get::<String, _>("status"),
                "priority": r.get::<String, _>("priority"),
                "first_reply_due_at": r.get::<DateTime<Utc>, _>("first_reply_due_at"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
                "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
            })
        })
        .collect();

    Json(json!({
        "count": items.len(),
        "items": items,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct ResolveGdprRequestReq {
    pub resolution_note: String,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

/// `POST /admin/api/gdpr-requests/:ticket_id/resolve`
pub async fn resolve_gdpr_request(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(ticket_id): Path<Uuid>,
    Json(req): Json<ResolveGdprRequestReq>,
) -> Response {
    let (ctx, reason) = match require_staff_role(
        &st,
        &headers,
        BRAIN_WRITE_ROLES,
        true,
        req.audit_reason.as_deref().or(Some(&req.resolution_note)),
    ) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let next_status = req
        .status
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| matches!(s.as_str(), "resolved" | "closed" | "pending_customer"))
        .unwrap_or_else(|| "resolved".to_string());

    let note = req.resolution_note.trim();
    if note.is_empty() {
        return error_response(AppError::unprocessable(
            "empty_resolution_note",
            "resolution_note is required",
        ));
    }

    let pool = &st.services.db.primary;
    let updated = match sqlx::query(
        "UPDATE support_tickets \
         SET status = $1, first_replied_at = COALESCE(first_replied_at, now()), assigned_staff_id = $2, updated_at = now() \
         WHERE id = $3",
    )
    .bind(&next_status)
    .bind(ctx.user_id)
    .bind(ticket_id)
    .execute(pool)
    .await
    {
        Ok(done) => done.rows_affected(),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if updated == 0 {
        return error_response(AppError::not_found("GDPR support ticket not found"));
    }

    let _ = sqlx::query(
        "INSERT INTO ticket_replies (id, ticket_id, author_id, is_internal_note, body) \
         VALUES ($1,$2,$3,false,$4)",
    )
    .bind(new_uuid_v7())
    .bind(ticket_id)
    .bind(ctx.user_id)
    .bind(note)
    .execute(pool)
    .await;

    if let Ok(mut tx) = pool.begin().await {
        let _ = append_audit_event(
            &mut tx,
            &AuditEventInput {
                actor_user_id: Some(ctx.user_id),
                actor_roles_snapshot: ctx.role_names(),
                process_name: Some("admin_api".into()),
                action: "admin.gdpr_request.resolve".into(),
                target_type: "support_ticket".into(),
                target_id: ticket_id.to_string(),
                reason_code: Some("gdpr_request_resolved".into()),
                audit_reason: Some(reason),
                before_state: None,
                after_state: Some(json!({
                    "status": next_status,
                    "resolution_note": note,
                })),
            },
        )
        .await;
        let _ = tx.commit().await;
    }

    Json(json!({
        "ticket_id": ticket_id,
        "status": next_status,
        "resolved_by": ctx.user_id,
        "audited": true,
    }))
    .into_response()
}
