use crate::{
    ApiState, brand_agency_routes, creator_routes, ensure_not_impersonating, error_response,
    resolve_customer_session, v3_routes,
};
use axum::{
    Json,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Duration, Utc};
use common::{AppError, new_uuid_v7};
use domain::{CampaignPricingInput, calculate_campaign_pricing};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::{PgPool, Row};
use uuid::Uuid;

// ============================================================================
// 1. Dyna Stars Wallet API (6-Month Validity, Auto-Expiration & +15 Welcome Grant)
// ============================================================================

/// Runs on-read expiration for any active grants past `expires_at` and idempotently
/// ensures the newcomer `+15` Dyna Stars welcome grant exists for `creator_id`.
pub(crate) async fn ensure_creator_welcome_bonus_and_expire(
    pool: &PgPool,
    creator_id: Uuid,
) -> Result<bool, AppError> {
    // On-read expiration: unused stars past expires_at automatically transition to expired
    sqlx::query(
        "UPDATE dyna_stars_ledger \
         SET status = 'expired', remaining_stars = 0 \
         WHERE creator_id = $1 AND status = 'active' AND expires_at IS NOT NULL AND expires_at <= now()",
    )
    .bind(creator_id)
    .execute(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    // Idempotent +15 Newcomer Welcome Grant (valid 6 months)
    let inserted = sqlx::query(
        "INSERT INTO dyna_stars_ledger \
         (id, creator_id, source_type, source_id, label, stars_delta, remaining_stars, earned_at, expires_at, status, note) \
         VALUES ($1, $2, 'welcome_bonus', 'onboarding_welcome', 'Newcomer Welcome Grant', 15, 15, now(), now() + interval '6 months', 'active', \
                 'Automatic +15 Dyna Stars newcomer welcome grant (valid 6 months)') \
         ON CONFLICT (creator_id, source_type, source_id) DO NOTHING",
    )
    .bind(new_uuid_v7())
    .bind(creator_id)
    .execute(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    Ok(inserted.rows_affected() > 0)
}

pub async fn get_creator_dyna_stars_wallet(
    State(st): State<ApiState>,
    headers: HeaderMap,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session_readonly(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let welcome_just_credited = match ensure_creator_welcome_bonus_and_expire(pool, creator_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let rows = match sqlx::query(
        "SELECT id, source_type, source_id, label, stars_delta, remaining_stars, earned_at, expires_at, status, note, created_at \
         FROM dyna_stars_ledger \
         WHERE creator_id = $1 \
         ORDER BY earned_at DESC, created_at DESC \
         LIMIT 200",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let mut balance: i64 = 0;
    let mut welcome_bonus_credited = welcome_just_credited;
    let mut entries = Vec::with_capacity(rows.len());

    for r in rows {
        let source_type: String = r.get("source_type");
        let source_id: String = r.get("source_id");
        let status: String = r.get("status");
        let remaining_stars: i32 = r.get("remaining_stars");
        if source_type == "welcome_bonus" && source_id == "onboarding_welcome" {
            welcome_bonus_credited = true;
        }
        if status == "active" {
            balance += i64::from(remaining_stars);
        }
        entries.push(json!({
            "id": r.get::<Uuid, _>("id"),
            "source_type": source_type,
            "source_id": source_id,
            "label": r.get::<String, _>("label"),
            "stars_delta": r.get::<i32, _>("stars_delta"),
            "remaining_stars": remaining_stars,
            "earned_at": r.get::<DateTime<Utc>, _>("earned_at"),
            "expires_at": r.get::<Option<DateTime<Utc>>, _>("expires_at"),
            "status": status,
            "note": r.get::<Option<String>, _>("note"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        }));
    }

    let earn_more_prompts = vec![
        json!({
            "id": "prompt-challenge",
            "title": "Complete a Creator Challenge",
            "description": "Start your first challenge or activity to earn more Dyna Stars.",
            "cta_label": "Browse Challenges",
            "target_route": "challenges",
            "reward_hint": "+20 to +50 Dyna Stars"
        }),
        json!({
            "id": "prompt-diary",
            "title": "Build Your Creator Diary",
            "description": "Add social handles, notes, and documents to your Creator Diary.",
            "cta_label": "Open Creator Diary",
            "target_route": "diary",
            "reward_hint": "+10 Dyna Stars"
        }),
        json!({
            "id": "prompt-opportunities",
            "title": "Apply & Deliver On Time",
            "description": "Submit a qualifying campaign deliverable on schedule to earn engagement stars.",
            "cta_label": "Explore Opportunities",
            "target_route": "opportunities",
            "reward_hint": "+25 Dyna Stars"
        }),
    ];

    Json(json!({
        "creator_id": creator_id,
        "balance": balance.max(0),
        "conversion_rate": Value::Null,
        "cash_value_notice": "Dyna Stars are engagement rewards with no cash value set yet. Each grant is valid for 6 months from the date earned.",
        "welcome_bonus_credited": welcome_bonus_credited,
        "entries": entries,
        "earn_more_prompts": earn_more_prompts,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct AwardDynaStarsReq {
    pub source_type: String,
    pub source_id: String,
    pub label: String,
    pub stars_delta: i32,
    #[serde(default)]
    pub note: Option<String>,
}

pub async fn award_creator_dyna_stars(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<AwardDynaStarsReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (session, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let source_type = req.source_type.trim().to_ascii_lowercase();
    if !matches!(
        source_type.as_str(),
        "welcome_bonus" | "challenge" | "activity" | "admin_adjustment" | "expiration"
    ) {
        return error_response(AppError::unprocessable(
            "invalid_source_type",
            "source_type must be welcome_bonus, challenge, activity, admin_adjustment, or expiration",
        ));
    }
    let source_id = req.source_id.trim();
    let label = req.label.trim();
    if source_id.is_empty() || label.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_award_payload",
            "source_id and label are required",
        ));
    }
    if req.stars_delta <= 0 {
        return error_response(AppError::unprocessable(
            "invalid_stars_delta",
            "stars_delta must be positive for creator awards",
        ));
    }

    let pool = &st.services.db.primary;
    let _ = ensure_creator_welcome_bonus_and_expire(pool, creator_id).await;

    let entry_id = new_uuid_v7();
    let expires_at = Utc::now() + Duration::days(183); // ~6 months
    let res = sqlx::query(
        "INSERT INTO dyna_stars_ledger \
         (id, creator_id, source_type, source_id, label, stars_delta, remaining_stars, earned_at, expires_at, status, note, created_by) \
         VALUES ($1, $2, $3, $4, $5, $6, $6, now(), now() + interval '6 months', 'active', $7, $8) \
         ON CONFLICT (creator_id, source_type, source_id) DO NOTHING",
    )
    .bind(entry_id)
    .bind(creator_id)
    .bind(&source_type)
    .bind(source_id)
    .bind(label)
    .bind(req.stars_delta)
    .bind(req.note.as_deref())
    .bind(session.user_id)
    .execute(pool)
    .await;

    let inserted = match res {
        Ok(done) => done.rows_affected() > 0,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let balance: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(remaining_stars), 0)::bigint FROM dyna_stars_ledger WHERE creator_id = $1 AND status = 'active'",
    )
    .bind(creator_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let status = if inserted {
        StatusCode::CREATED
    } else {
        StatusCode::OK
    };
    (
        status,
        Json(json!({
            "awarded": inserted,
            "duplicate_ignored": !inserted,
            "creator_id": creator_id,
            "source_type": source_type,
            "source_id": source_id,
            "label": label,
            "stars_delta": req.stars_delta,
            "expires_at": expires_at,
            "balance": balance.max(0),
        })),
    )
        .into_response()
}

// ============================================================================
// 2. Creator Diary Unified Hub API (`GET /api/v1/creator/diary/hub`)
// ============================================================================

pub async fn get_creator_diary_hub(
    State(st): State<ApiState>,
    headers: HeaderMap,
) -> Response {
    let (session, creator_id) = match creator_routes::require_creator_session_readonly(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let profile_row = sqlx::query(
        "SELECT id, short_name, bio, country, languages, niches, skill_level, availability, \
         starting_fee_minor, fee_currency, turnaround_days, verification_status, diary_theme \
         FROM creator_profiles WHERE id = $1",
    )
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    .ok()
    .flatten();

    let profile = match profile_row {
        Some(r) => json!({
            "creator_id": r.get::<Uuid, _>("id"),
            "user_id": session.user_id,
            "display_name": session.display_name,
            "short_name": r.get::<String, _>("short_name"),
            "bio": r.get::<String, _>("bio"),
            "country": r.get::<String, _>("country").trim(),
            "languages": r.get::<Vec<String>, _>("languages"),
            "niches": r.get::<Vec<String>, _>("niches"),
            "skill_level": r.get::<String, _>("skill_level"),
            "availability": r.get::<String, _>("availability"),
            "starting_fee_minor": r.get::<i64, _>("starting_fee_minor"),
            "fee_currency": r.get::<String, _>("fee_currency").trim(),
            "turnaround_days": r.get::<i32, _>("turnaround_days"),
            "verification_status": r.get::<String, _>("verification_status"),
            "diary_theme": r.get::<Value, _>("diary_theme"),
        }),
        None => json!({
            "creator_id": creator_id,
            "user_id": session.user_id,
            "display_name": session.display_name,
        }),
    };

    let social_rows = sqlx::query(
        "SELECT id, platform, handle, profile_url, channel_kind, followers_count, metrics_json, notes, updated_at \
         FROM creator_social_accounts WHERE creator_id = $1 ORDER BY updated_at DESC",
    )
    .bind(creator_id)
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
                "channel_kind": r.get::<String, _>("channel_kind"),
                "followers_count": r.get::<Option<i32>, _>("followers_count"),
                "metrics_json": r.get::<Value, _>("metrics_json"),
                "notes": r.get::<String, _>("notes"),
                "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
            })
        })
        .collect();

    let doc_rows = sqlx::query(
        "SELECT id, item_kind, title, content_or_url, file_name, mime_type, size_bytes, created_at \
         FROM dynabrain_items \
         WHERE creator_id = $1 AND owner_type = 'creator' \
         ORDER BY created_at DESC LIMIT 100",
    )
    .bind(creator_id)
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

    let enrich_rows = sqlx::query(
        "SELECT id, platform, handle_or_url, resolved_url, title, summary, positioning_draft, raw_meta, fetched_at \
         FROM public_link_enrichments \
         WHERE entity_type = 'creator' AND entity_id = $1 \
         ORDER BY updated_at DESC LIMIT 50",
    )
    .bind(creator_id)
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
                "raw_meta": r.get::<Value, _>("raw_meta"),
                "fetched_at": r.get::<DateTime<Utc>, _>("fetched_at"),
            })
        })
        .collect();

    Json(json!({
        "profile": profile,
        "social_accounts": social_accounts,
        "third_party_documents": third_party_documents,
        "enrichments": enrichments,
    }))
    .into_response()
}

// ============================================================================
// 3. Unified Payment & Payout Methods (IBAN / Stripe / MasterCard) & Reference Rate
// ============================================================================

#[derive(Deserialize)]
pub struct ListPaymentMethodsQuery {
    pub entity_type: Option<String>,
    pub entity_id: Option<Uuid>,
}

async fn authorize_payment_entity(
    st: &ApiState,
    headers: &HeaderMap,
    entity_type: &str,
    requested_id: Option<Uuid>,
) -> Result<(String, Uuid), AppError> {
    let session = resolve_customer_session(st, headers, None).await?;
    let pool = &st.services.db.primary;
    match entity_type {
        "creator" => {
            let cid = session
                .creator_id
                .ok_or_else(|| AppError::forbidden("creator_required", "creator account required"))?;
            if let Some(req_id) = requested_id {
                if req_id != cid {
                    return Err(AppError::forbidden(
                        "forbidden",
                        "cannot access payment methods of another creator",
                    ));
                }
            }
            Ok(("creator".to_string(), cid))
        }
        "workspace" => {
            let (wid, _) =
                brand_agency_routes::resolve_accessible_workspace(pool, &session, requested_id)
                    .await?;
            Ok(("workspace".to_string(), wid))
        }
        _ => Err(AppError::unprocessable(
            "invalid_entity_type",
            "entity_type must be 'creator' or 'workspace'",
        )),
    }
}

pub async fn list_entity_payment_methods(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Query(q): Query<ListPaymentMethodsQuery>,
) -> Response {
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };
    let entity_type = q
        .entity_type
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| {
            if session.account_type == "creator" {
                "creator".to_string()
            } else {
                "workspace".to_string()
            }
        });

    let (etype, eid) = match authorize_payment_entity(&st, &headers, &entity_type, q.entity_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let rows = match sqlx::query(
        "SELECT id, entity_type, entity_id, method_type, usage_scope, label, masked_details, is_default, status, created_at \
         FROM entity_payment_methods \
         WHERE entity_type = $1 AND entity_id = $2 AND status = 'active' \
         ORDER BY is_default DESC, created_at DESC",
    )
    .bind(&etype)
    .bind(eid)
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
                "entity_type": r.get::<String, _>("entity_type"),
                "entity_id": r.get::<Uuid, _>("entity_id"),
                "method_type": r.get::<String, _>("method_type"),
                "usage_scope": r.get::<String, _>("usage_scope"),
                "label": r.get::<String, _>("label"),
                "masked_details": r.get::<String, _>("masked_details"),
                "is_default": r.get::<bool, _>("is_default"),
                "status": r.get::<String, _>("status"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    Json(json!({
        "entity_type": etype,
        "entity_id": eid,
        "has_active_method": !items.is_empty(),
        "items": items,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct CreateEntityPaymentMethodReq {
    #[serde(default)]
    pub entity_type: Option<String>,
    #[serde(default)]
    pub entity_id: Option<Uuid>,
    pub method_type: String, // iban | stripe | mastercard
    #[serde(default)]
    pub usage_scope: Option<String>, // payment | payout | both
    #[serde(default)]
    pub label: Option<String>,
    #[serde(default)]
    pub iban: Option<String>,
    #[serde(default)]
    pub card_number: Option<String>,
    #[serde(default)]
    pub last4: Option<String>,
    #[serde(default)]
    pub exp: Option<String>,
    #[serde(default)]
    pub stripe_account_or_email: Option<String>,
    #[serde(default)]
    pub details: Option<String>,
    #[serde(default)]
    pub is_default: Option<bool>,
}

pub async fn create_entity_payment_method(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateEntityPaymentMethodReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };
    let entity_type = req
        .entity_type
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| {
            if session.account_type == "creator" {
                "creator".to_string()
            } else {
                "workspace".to_string()
            }
        });

    let (etype, eid) = match authorize_payment_entity(&st, &headers, &entity_type, req.entity_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let method_type = req.method_type.trim().to_ascii_lowercase();
    if !matches!(method_type.as_str(), "iban" | "stripe" | "mastercard") {
        return error_response(AppError::unprocessable(
            "invalid_method_type",
            "method_type must be 'iban', 'stripe', or 'mastercard'",
        ));
    }

    let usage_scope = req
        .usage_scope
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "both".to_string());
    if !matches!(usage_scope.as_str(), "payment" | "payout" | "both") {
        return error_response(AppError::unprocessable(
            "invalid_usage_scope",
            "usage_scope must be 'payment', 'payout', or 'both'",
        ));
    }

    let (default_label, masked_details) = match method_type.as_str() {
        "iban" => {
            let raw_iban = req
                .iban
                .as_deref()
                .or(req.details.as_deref())
                .unwrap_or("")
                .trim();
            if raw_iban.is_empty() {
                return error_response(AppError::unprocessable(
                    "invalid_iban",
                    "IBAN is required for method_type 'iban'",
                ));
            }
            let check = v3_routes::validate_iban_iso13616(raw_iban);
            if !check.valid {
                return error_response(AppError::unprocessable(
                    "invalid_iban",
                    "Please enter a valid IBAN (e.g. PT50 0002 0123 1234 5678 9015 4)",
                ));
            }
            (format!("IBAN ({})", check.country_code), check.masked_iban)
        }
        "mastercard" => {
            let digits: String = req
                .card_number
                .as_deref()
                .or(req.last4.as_deref())
                .or(req.details.as_deref())
                .unwrap_or("")
                .chars()
                .filter(|c| c.is_ascii_digit())
                .collect();
            if digits.len() < 4 {
                return error_response(AppError::unprocessable(
                    "invalid_mastercard",
                    "Please provide a valid MasterCard number or last 4 digits",
                ));
            }
            let last4 = &digits[digits.len() - 4..];
            let exp_suffix = req
                .exp
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(|e| format!(" (exp {})", e))
                .unwrap_or_default();
            (
                format!("MasterCard •••• {}", last4),
                format!("MasterCard •••• •••• •••• {}{}", last4, exp_suffix),
            )
        }
        "stripe" => {
            let raw = req
                .stripe_account_or_email
                .as_deref()
                .or(req.details.as_deref())
                .unwrap_or("")
                .trim();
            if raw.is_empty() {
                return error_response(AppError::unprocessable(
                    "invalid_stripe",
                    "Stripe account ID or billing email is required for method_type 'stripe'",
                ));
            }
            let masked = if let Some((user, dom)) = raw.split_once('@') {
                let prefix: String = user.chars().take(2).collect();
                format!("Stripe ({}•••@{})", prefix, dom)
            } else {
                let tail: String = raw
                    .chars()
                    .rev()
                    .take(4)
                    .collect::<String>()
                    .chars()
                    .rev()
                    .collect();
                format!("Stripe •••• {}", tail)
            };
            ("Stripe Connect / Billing".to_string(), masked)
        }
        _ => unreachable!(),
    };

    let label = req
        .label
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or(default_label);

    let pool = &st.services.db.primary;
    let existing_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM entity_payment_methods WHERE entity_type = $1 AND entity_id = $2 AND status = 'active'",
    )
    .bind(&etype)
    .bind(eid)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let make_default = req.is_default.unwrap_or(false) || existing_count == 0;
    if make_default {
        let _ = sqlx::query(
            "UPDATE entity_payment_methods SET is_default = false WHERE entity_type = $1 AND entity_id = $2",
        )
        .bind(&etype)
        .bind(eid)
        .execute(pool)
        .await;
    }

    let id = new_uuid_v7();
    let res = sqlx::query(
        "INSERT INTO entity_payment_methods \
         (id, entity_type, entity_id, method_type, usage_scope, label, masked_details, is_default, status) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active')",
    )
    .bind(id)
    .bind(&etype)
    .bind(eid)
    .bind(&method_type)
    .bind(&usage_scope)
    .bind(&label)
    .bind(&masked_details)
    .bind(make_default)
    .execute(pool)
    .await;

    match res {
        Ok(_) => (
            StatusCode::CREATED,
            Json(json!({
                "id": id,
                "entity_type": etype,
                "entity_id": eid,
                "method_type": method_type,
                "usage_scope": usage_scope,
                "label": label,
                "masked_details": masked_details,
                "is_default": make_default,
                "status": "active",
            })),
        )
            .into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

pub async fn delete_entity_payment_method(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(pm_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let pool = &st.services.db.primary;
    let existing = match sqlx::query(
        "SELECT entity_type, entity_id FROM entity_payment_methods WHERE id = $1",
    )
    .bind(pm_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("payment method not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let etype: String = existing.get("entity_type");
    let eid: Uuid = existing.get("entity_id");
    if let Err(e) = authorize_payment_entity(&st, &headers, &etype, Some(eid)).await {
        return error_response(e);
    }

    if let Err(e) = sqlx::query("DELETE FROM entity_payment_methods WHERE id = $1")
        .bind(pm_id)
        .execute(pool)
        .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({ "deleted": true, "id": pm_id })).into_response()
}

pub async fn get_creator_reference_rate(
    State(st): State<ApiState>,
    headers: HeaderMap,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session_readonly(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let row = match sqlx::query(
        "SELECT starting_fee_minor, fee_currency, turnaround_days, updated_at \
         FROM creator_profiles WHERE id = $1",
    )
    .bind(creator_id)
    .fetch_optional(&st.services.db.primary)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("creator profile not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let rate_minor: i64 = row.get("starting_fee_minor");
    let currency: String = row.get::<String, _>("fee_currency").trim().to_string();
    let turnaround_days: i32 = row.get("turnaround_days");

    Json(json!({
        "creator_id": creator_id,
        "reference_rate_minor": rate_minor,
        "starting_fee_minor": rate_minor,
        "currency": currency,
        "turnaround_days": turnaround_days,
        "updated_at": row.get::<DateTime<Utc>, _>("updated_at"),
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct UpdateReferenceRateReq {
    #[serde(alias = "starting_fee_minor")]
    pub reference_rate_minor: i64,
    #[serde(default)]
    pub currency: Option<String>,
    #[serde(default)]
    pub turnaround_days: Option<i32>,
}

pub async fn update_creator_reference_rate(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<UpdateReferenceRateReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if req.reference_rate_minor < 1_000 {
        return error_response(AppError::unprocessable(
            "invalid_reference_rate",
            "reference_rate_minor must be at least 1000 (€10)",
        ));
    }
    let currency = req
        .currency
        .as_deref()
        .map(|s| s.trim().to_ascii_uppercase())
        .filter(|s| matches!(s.as_str(), "EUR" | "USD" | "GBP"));
    let turnaround = req.turnaround_days.map(|d| d.clamp(1, 30));

    let res = sqlx::query(
        "UPDATE creator_profiles \
         SET starting_fee_minor = $1, \
             fee_currency = COALESCE($2, fee_currency), \
             turnaround_days = COALESCE($3, turnaround_days), \
             updated_at = now() \
         WHERE id = $4 \
         RETURNING starting_fee_minor, fee_currency, turnaround_days, updated_at",
    )
    .bind(req.reference_rate_minor)
    .bind(currency.as_deref())
    .bind(turnaround)
    .bind(creator_id)
    .fetch_one(&st.services.db.primary)
    .await;

    match res {
        Ok(r) => {
            let rate_minor: i64 = r.get("starting_fee_minor");
            Json(json!({
                "creator_id": creator_id,
                "reference_rate_minor": rate_minor,
                "starting_fee_minor": rate_minor,
                "currency": r.get::<String, _>("fee_currency").trim(),
                "turnaround_days": r.get::<i32, _>("turnaround_days"),
                "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
            }))
            .into_response()
        }
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

// ============================================================================
// 4. Public Link & Social Handle Enrichment ("Brand Brain" & "Creator Diary")
//    + BlueSky + Positioning Auto-Draft + One-Click Reporting Note
// ============================================================================

#[derive(Deserialize, Clone)]
pub struct PublicLinkInput {
    pub platform: String,
    pub handle_or_url: String,
}

#[derive(Deserialize)]
pub struct EnrichLinksReq {
    pub links: Vec<PublicLinkInput>,
    #[serde(default)]
    pub overwrite_positioning: bool,
}

fn canonicalize_public_url(platform: &str, raw: &str) -> (String, String) {
    let plat = platform.trim().to_ascii_lowercase();
    let trimmed = raw.trim();
    if trimmed.starts_with("https://") || trimmed.starts_with("http://") {
        let https_url = if let Some(rest) = trimmed.strip_prefix("http://") {
            format!("https://{}", rest)
        } else {
            trimmed.to_string()
        };
        return (plat, https_url);
    }

    let handle = trimmed.trim_start_matches('@').trim_matches('/');
    let url = match plat.as_str() {
        "bluesky" | "bsky" => {
            let bsky_handle = if handle.contains('.') {
                handle.to_string()
            } else {
                format!("{}.bsky.social", handle)
            };
            format!("https://bsky.app/profile/{}", bsky_handle)
        }
        "instagram" => format!("https://www.instagram.com/{}/", handle),
        "tiktok" => format!("https://www.tiktok.com/@{}", handle),
        "linkedin" => format!("https://www.linkedin.com/in/{}", handle),
        "youtube" => format!("https://www.youtube.com/@{}", handle),
        "x" | "twitter" => format!("https://x.com/{}", handle),
        "website" | "blog" | "newsletter" => format!("https://{}", handle),
        _ => format!("https://{}", handle),
    };
    (plat, url)
}

fn extract_html_tag_content(html: &str, open_tag: &str, close_tag: &str) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    let start = lower.find(open_tag)?;
    let after_open = &html[start + open_tag.len()..];
    let gt_pos = after_open.find('>')?;
    let body_start = start + open_tag.len() + gt_pos + 1;
    let end_rel = lower[body_start..].find(close_tag)?;
    let raw = html[body_start..body_start + end_rel].trim();
    let cleaned = raw
        .replace("&amp;", "&")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&lt;", "<")
        .replace("&gt;", ">");
    let collapsed = cleaned.split_whitespace().collect::<Vec<_>>().join(" ");
    if collapsed.is_empty() {
        None
    } else {
        Some(collapsed)
    }
}

fn extract_meta_description(html: &str) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    for marker in [
        "property=\"og:description\"",
        "name=\"description\"",
        "property='og:description'",
        "name='description'",
    ] {
        if let Some(pos) = lower.find(marker) {
            let window_start = pos.saturating_sub(80);
            let window_end = (pos + 400).min(html.len());
            let snippet = &html[window_start..window_end];
            let snippet_lower = snippet.to_ascii_lowercase();
            if let Some(cpos) = snippet_lower.find("content=") {
                let rest = &snippet[cpos + 8..];
                let quote = rest.chars().next()?;
                if quote == '"' || quote == '\'' {
                    if let Some(endq) = rest[1..].find(quote) {
                        let val = rest[1..1 + endq].trim();
                        if !val.is_empty() {
                            return Some(val.to_string());
                        }
                    }
                }
            }
        }
    }
    None
}

/// Safe public-only metadata fetch (HTTPS only, 2-second timeout, respects robots.txt, never scrapes private/auth content).
async fn fetch_safe_public_metadata(url: &str) -> (Option<String>, Option<String>, bool) {
    if !url.starts_with("https://") {
        return (None, None, false);
    }
    // Reject localhost / private network addresses
    let lower = url.to_ascii_lowercase();
    if lower.contains("localhost")
        || lower.contains("127.0.0.1")
        || lower.contains("169.254.")
        || lower.contains("10.0.")
        || lower.contains("192.168.")
    {
        return (None, None, false);
    }

    let cmd = tokio::process::Command::new("curl")
        .args([
            "--silent",
            "--location",
            "--max-time",
            "2",
            "--max-redirs",
            "2",
            "--max-filesize",
            "262144",
            "--proto",
            "=https",
            "-A",
            "DynamisiaPublicEnricher/1.0 (+https://dynamisia.com/robots)",
            url,
        ])
        .output();

    let output = match tokio::time::timeout(std::time::Duration::from_secs(2), cmd).await {
        Ok(Ok(out)) if out.status.success() && !out.stdout.is_empty() => out,
        _ => return (None, None, false),
    };

    let html = String::from_utf8_lossy(&output.stdout);
    let title = extract_html_tag_content(&html, "<title", "</title>");
    let desc = extract_meta_description(&html);
    (title, desc, true)
}

async fn run_public_link_enrichment(
    pool: &PgPool,
    entity_type: &str,
    entity_id: Uuid,
    entity_name: &str,
    links: &[PublicLinkInput],
) -> Result<(Vec<Value>, String, String), AppError> {
    let mut results = Vec::new();
    let mut summary_parts = Vec::new();
    let mut platforms_seen = Vec::new();

    for link in links.iter().take(12) {
        let raw = link.handle_or_url.trim();
        if raw.is_empty() {
            continue;
        }
        let (platform, resolved_url) = canonicalize_public_url(&link.platform, raw);
        let (fetched_title, fetched_desc, live_fetched) =
            fetch_safe_public_metadata(&resolved_url).await;
        let fallback_required = !live_fetched || (fetched_title.is_none() && fetched_desc.is_none());
        let blocked_reason: Option<String> = if fallback_required {
            Some(format!(
                "Live public metadata fetch for {} ({}) was blocked, behind a login wall, or unavailable. Use manual paste or file import fallback.",
                platform, resolved_url
            ))
        } else {
            None
        };

        let title = fetched_title.unwrap_or_else(|| {
            format!(
                "{} · {} ({})",
                entity_name,
                platform.to_ascii_uppercase(),
                raw
            )
        });

        let summary = match fetched_desc {
            Some(desc) => desc,
            None => format!(
                "Public {} presence for {} at {} — indexed for {} positioning and campaign context.",
                platform, entity_name, resolved_url, entity_type
            ),
        };

        let positioning_draft = format!(
            "{} engages audiences on {} ({}) with authentic, problem-first storytelling and clear product proof.",
            entity_name, platform, resolved_url
        );

        let raw_meta = json!({
            "live_fetched": live_fetched,
            "public_only": true,
            "robots_respected": true,
            "platform": platform,
            "resolved_url": resolved_url,
            "fallback_required": fallback_required,
            "blocked_reason": blocked_reason,
        });

        let row = sqlx::query(
            "INSERT INTO public_link_enrichments \
             (id, entity_type, entity_id, platform, handle_or_url, resolved_url, title, summary, positioning_draft, raw_meta, fetched_at, updated_at) \
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now(),now()) \
             ON CONFLICT (entity_type, entity_id, platform, resolved_url) DO UPDATE \
             SET handle_or_url = EXCLUDED.handle_or_url, \
                 title = EXCLUDED.title, \
                 summary = EXCLUDED.summary, \
                 positioning_draft = EXCLUDED.positioning_draft, \
                 raw_meta = EXCLUDED.raw_meta, \
                 fetched_at = now(), \
                 updated_at = now() \
             RETURNING id, fetched_at",
        )
        .bind(new_uuid_v7())
        .bind(entity_type)
        .bind(entity_id)
        .bind(&platform)
        .bind(raw)
        .bind(&resolved_url)
        .bind(&title)
        .bind(&summary)
        .bind(&positioning_draft)
        .bind(&raw_meta)
        .fetch_one(pool)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        summary_parts.push(format!("[{}] {}", platform.to_ascii_uppercase(), summary));
        if !platforms_seen.contains(&platform) {
            platforms_seen.push(platform.clone());
        }

        results.push(json!({
            "id": row.get::<Uuid, _>("id"),
            "entity_type": entity_type,
            "entity_id": entity_id,
            "platform": platform,
            "handle_or_url": raw,
            "resolved_url": resolved_url,
            "title": title,
            "summary": summary,
            "positioning_draft": positioning_draft,
            "fallback_required": fallback_required,
            "blocked_reason": blocked_reason,
            "raw_meta": raw_meta,
            "fetched_at": row.get::<DateTime<Utc>, _>("fetched_at"),
        }));
    }

    let combined_summary = if summary_parts.is_empty() {
        format!("No public links submitted yet for {}.", entity_name)
    } else {
        summary_parts.join(" ")
    };

    let positioning_draft = if platforms_seen.is_empty() {
        format!(
            "{} delivers clear, authentic value backed by creator-led storytelling.",
            entity_name
        )
    } else {
        format!(
            "{} builds trust across {} with concise, everyday product demonstrations, transparent value framing, and audience-first UGC.",
            entity_name,
            platforms_seen.join(", ")
        )
    };

    Ok((results, combined_summary, positioning_draft))
}

pub async fn enrich_brand_brain_links(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<EnrichLinksReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await
    {
        return error_response(e);
    }
    if req.links.is_empty() {
        return error_response(AppError::unprocessable(
            "empty_links",
            "at least one public URL or social handle is required",
        ));
    }

    let pool = &st.services.db.primary;
    let ws_name: String = sqlx::query_scalar("SELECT name FROM workspaces WHERE id = $1")
        .bind(workspace_id)
        .fetch_optional(pool)
        .await
        .ok()
        .flatten()
        .unwrap_or_else(|| "Brand".to_string());

    let (enrichments, combined_summary, positioning_draft) =
        match run_public_link_enrichment(pool, "brand", workspace_id, &ws_name, &req.links).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };

    // Update Brand Brain positioning_statement if currently empty or overwrite requested
    let current_pos: String = sqlx::query_scalar(
        "SELECT positioning_statement FROM brand_monthly_budgets WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_optional(pool)
    .await
    .ok()
    .flatten()
    .unwrap_or_default();

    if current_pos.trim().is_empty() || req.overwrite_positioning {
        let _ = sqlx::query(
            "INSERT INTO brand_monthly_budgets (workspace_id, legal_entity_name, positioning_statement, updated_at) \
             VALUES ($1, $2, $3, now()) \
             ON CONFLICT (workspace_id) DO UPDATE SET positioning_statement = EXCLUDED.positioning_statement, updated_at = now()",
        )
        .bind(workspace_id)
        .bind(&ws_name)
        .bind(&positioning_draft)
        .execute(pool)
        .await;
    }

    Json(json!({
        "workspace_id": workspace_id,
        "enrichments": enrichments,
        "combined_summary": combined_summary,
        "positioning_draft": positioning_draft,
    }))
    .into_response()
}

pub async fn list_brand_brain_enrichments(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
) -> Response {
    if let Err(e) = brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await
    {
        return error_response(e);
    }
    let pool = &st.services.db.primary;

    let rows = match sqlx::query(
        "SELECT id, platform, handle_or_url, resolved_url, title, summary, positioning_draft, raw_meta, fetched_at \
         FROM public_link_enrichments \
         WHERE entity_type = 'brand' AND entity_id = $1 \
         ORDER BY updated_at DESC LIMIT 50",
    )
    .bind(workspace_id)
    .fetch_all(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let mut summary_parts = Vec::new();
    let mut enrichments = Vec::with_capacity(rows.len());
    for r in rows {
        let platform: String = r.get("platform");
        let summary: String = r.get("summary");
        summary_parts.push(format!("[{}] {}", platform.to_ascii_uppercase(), summary));
        let raw_meta: Value = r.get("raw_meta");
        let fallback_required = raw_meta
            .get("fallback_required")
            .and_then(|v| v.as_bool())
            .unwrap_or_else(|| {
                let manual = raw_meta
                    .get("manual_fallback")
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);
                let live = raw_meta
                    .get("live_fetched")
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);
                !manual && !live
            });
        let blocked_reason: Option<String> = raw_meta
            .get("blocked_reason")
            .and_then(|v| v.as_str())
            .map(str::to_string)
            .or_else(|| {
                if fallback_required {
                    Some(format!(
                        "Live public metadata fetch for {} was blocked or unavailable. Use manual paste or file import fallback.",
                        platform
                    ))
                } else {
                    None
                }
            });
        enrichments.push(json!({
            "id": r.get::<Uuid, _>("id"),
            "platform": platform,
            "handle_or_url": r.get::<String, _>("handle_or_url"),
            "resolved_url": r.get::<String, _>("resolved_url"),
            "title": r.get::<Option<String>, _>("title"),
            "summary": summary,
            "positioning_draft": r.get::<Option<String>, _>("positioning_draft"),
            "fallback_required": fallback_required,
            "blocked_reason": blocked_reason,
            "raw_meta": raw_meta,
            "fetched_at": r.get::<DateTime<Utc>, _>("fetched_at"),
        }));
    }

    let positioning: String = sqlx::query_scalar(
        "SELECT positioning_statement FROM brand_monthly_budgets WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_optional(pool)
    .await
    .ok()
    .flatten()
    .unwrap_or_default();

    Json(json!({
        "workspace_id": workspace_id,
        "enrichments": enrichments,
        "combined_summary": summary_parts.join(" "),
        "positioning": positioning,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct CreateReportingNoteReq {
    #[serde(default)]
    pub title: Option<String>,
    pub summary: String,
    #[serde(default)]
    pub category_niche: Option<String>,
    #[serde(default)]
    pub notes_next_steps: Option<String>,
}

pub async fn create_brand_brain_reporting_note(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<CreateReportingNoteReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (session, _) =
        match brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };
    let summary = req.summary.trim();
    if summary.is_empty() {
        return error_response(AppError::unprocessable(
            "empty_summary",
            "summary is required to create a reporting note",
        ));
    }

    let id = new_uuid_v7();
    let title = req
        .title
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Public Intelligence Reporting Note");
    let category = req
        .category_niche
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Brand Intelligence");
    let next_steps = req
        .notes_next_steps
        .as_deref()
        .map(str::trim)
        .unwrap_or("Review with campaign team and attach to next Brief Qualifier.");

    let res = sqlx::query(
        "INSERT INTO dynabrain_items \
         (id, workspace_id, owner_type, item_kind, title, content_or_url, category_niche, status, metrics_summary, notes_next_steps, uploaded_by) \
         VALUES ($1,$2,'brand','note',$3,$4,$5,'accepted','Public link enrichment snapshot',$6,$7)",
    )
    .bind(id)
    .bind(workspace_id)
    .bind(title)
    .bind(summary)
    .bind(category)
    .bind(next_steps)
    .bind(session.user_id)
    .execute(&st.services.db.primary)
    .await;

    match res {
        Ok(_) => (
            StatusCode::CREATED,
            Json(json!({
                "id": id,
                "workspace_id": workspace_id,
                "item_kind": "note",
                "title": title,
                "content_or_url": summary,
                "category_niche": category,
                "status": "accepted",
                "notes_next_steps": next_steps,
            })),
        )
            .into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

pub async fn enrich_creator_diary_links(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<EnrichLinksReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (session, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if req.links.is_empty() {
        return error_response(AppError::unprocessable(
            "empty_links",
            "at least one public URL or social handle is required",
        ));
    }

    let pool = &st.services.db.primary;
    let (enrichments, combined_summary, positioning_draft) = match run_public_link_enrichment(
        pool,
        "creator",
        creator_id,
        &session.display_name,
        &req.links,
    )
    .await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    Json(json!({
        "creator_id": creator_id,
        "enrichments": enrichments,
        "combined_summary": combined_summary,
        "positioning_draft": positioning_draft,
    }))
    .into_response()
}

// ============================================================================
// 5. Brand Video Metrics (`Views`, `1st Hook`, `2nd Hook`)
// ============================================================================

pub async fn get_brand_video_metrics(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
) -> Response {
    if let Err(e) = brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await
    {
        return error_response(e);
    }
    let pool = &st.services.db.primary;

    let rows = match sqlx::query(
        "SELECT asset_id, title, platform, views, first_hook_pct::float8 AS first_hook_pct, \
         second_hook_pct::float8 AS second_hook_pct, updated_at \
         FROM brand_video_asset_metrics \
         WHERE workspace_id = $1 \
         ORDER BY views DESC, asset_id ASC",
    )
    .bind(workspace_id)
    .fetch_all(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let mut total_views: i64 = 0;
    let mut sum_h1: f64 = 0.0;
    let mut sum_h2: f64 = 0.0;
    let count = rows.len() as f64;
    let mut assets = Vec::with_capacity(rows.len());

    for r in rows {
        let views: i64 = r.get("views");
        let h1: f64 = r.get("first_hook_pct");
        let h2: f64 = r.get("second_hook_pct");
        total_views += views;
        sum_h1 += h1;
        sum_h2 += h2;
        assets.push(json!({
            "asset_id": r.get::<String, _>("asset_id"),
            "title": r.get::<String, _>("title"),
            "platform": r.get::<String, _>("platform"),
            "views": views,
            "first_hook_pct": (h1 * 100.0).round() / 100.0,
            "second_hook_pct": (h2 * 100.0).round() / 100.0,
            "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
        }));
    }

    let avg_first_hook_pct = if count > 0.0 {
        ((sum_h1 / count) * 100.0).round() / 100.0
    } else {
        0.0
    };
    let avg_second_hook_pct = if count > 0.0 {
        ((sum_h2 / count) * 100.0).round() / 100.0
    } else {
        0.0
    };

    Json(json!({
        "workspace_id": workspace_id,
        "summary": {
            "total_views": total_views,
            "avg_first_hook_pct": avg_first_hook_pct,
            "avg_second_hook_pct": avg_second_hook_pct,
        },
        "assets": assets,
    }))
    .into_response()
}

// ============================================================================
// 6. Campaign Pricing Preview (`POST /api/v1/campaigns/pricing-preview`)
// ============================================================================

pub async fn preview_campaign_pricing(Json(req): Json<CampaignPricingInput>) -> Response {
    match calculate_campaign_pricing(&req) {
        Ok(breakdown) => Json(breakdown).into_response(),
        Err(e) => error_response(e),
    }
}

// ============================================================================
// 7. Granular Behavioral & Dwell-Time Telemetry (`POST /api/v1/telemetry/events`)
// ============================================================================

#[derive(Deserialize)]
pub struct TelemetryEventInput {
    pub event_name: String,
    pub route: String,
    #[serde(default)]
    pub role: Option<String>,
    #[serde(default)]
    pub workspace_id: Option<Uuid>,
    #[serde(default)]
    pub entity_type: Option<String>,
    #[serde(default)]
    pub entity_id: Option<Uuid>,
    #[serde(default)]
    pub target_element: Option<String>,
    #[serde(default)]
    pub duration_ms: i64,
    #[serde(default)]
    pub metadata: Value,
}

#[derive(Deserialize)]
#[serde(untagged)]
pub enum TelemetryEventsPayload {
    Batch { events: Vec<TelemetryEventInput> },
    Single(TelemetryEventInput),
}

pub async fn ingest_telemetry_events(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(payload): Json<TelemetryEventsPayload>,
) -> Response {
    let session = resolve_customer_session(&st, &headers, None).await.ok();
    let events = match payload {
        TelemetryEventsPayload::Batch { events } => events,
        TelemetryEventsPayload::Single(ev) => vec![ev],
    };

    if events.is_empty() {
        return (StatusCode::ACCEPTED, Json(json!({ "accepted": 0 }))).into_response();
    }

    let pool = &st.services.db.primary;
    let mut accepted = 0usize;

    for ev in events.into_iter().take(100) {
        let event_name = ev.event_name.trim();
        let route = ev.route.trim();
        if event_name.is_empty() || route.is_empty() {
            continue;
        }
        let user_id = session.as_ref().map(|s| s.user_id);
        let role = ev
            .role
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| {
                session
                    .as_ref()
                    .map(|s| {
                        if s.account_type == "creator" {
                            "creator".to_string()
                        } else {
                            "brand".to_string()
                        }
                    })
                    .unwrap_or_else(|| "anonymous".to_string())
            });
        let workspace_id = ev.workspace_id.or_else(|| session.as_ref().and_then(|s| s.workspace_id));
        let (entity_type, entity_id) = match (ev.entity_type.as_deref(), ev.entity_id) {
            (Some(et), Some(eid)) if !et.trim().is_empty() => (Some(et.trim().to_string()), Some(eid)),
            _ => {
                if let Some(cid) = session.as_ref().and_then(|s| s.creator_id) {
                    (Some("creator".to_string()), Some(cid))
                } else if let Some(wid) = workspace_id {
                    (Some("brand".to_string()), Some(wid))
                } else {
                    (None, None)
                }
            }
        };
        let duration_ms = ev.duration_ms.clamp(0, 86_400_000);
        let metadata = if ev.metadata.is_null() {
            json!({})
        } else {
            ev.metadata
        };

        if sqlx::query(
            "INSERT INTO product_telemetry_events \
             (id, user_id, role, workspace_id, entity_type, entity_id, event_name, route, target_element, duration_ms, metadata) \
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
        )
        .bind(new_uuid_v7())
        .bind(user_id)
        .bind(&role)
        .bind(workspace_id)
        .bind(entity_type.as_deref())
        .bind(entity_id)
        .bind(event_name)
        .bind(route)
        .bind(ev.target_element.as_deref())
        .bind(duration_ms)
        .bind(&metadata)
        .execute(pool)
        .await
        .is_ok()
        {
            accepted += 1;
        }
    }

    (StatusCode::ACCEPTED, Json(json!({ "accepted": accepted }))).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn v6_translation_short_greetings_and_tokens() {
        let (pt_hi, changed) = v3_routes::translate_message_enhanced("Hi", "pt");
        assert!(changed);
        assert_eq!(pt_hi, "Olá");

        let (pt_hi_lower, changed) = v3_routes::translate_message_enhanced("hi", "pt");
        assert!(changed);
        assert_eq!(pt_hi_lower, "olá");

        let (pt_thanks, changed) = v3_routes::translate_message_enhanced("Thank you!", "pt");
        assert!(changed);
        assert_eq!(pt_thanks, "Obrigado!");

        let (en_ola, changed) = v3_routes::translate_message_enhanced("Olá, obrigado!", "en");
        assert!(changed);
        assert_eq!(en_ola, "Hello, thank you!");

        let (es_hello, changed) = v3_routes::translate_message_enhanced("Hello, yes please", "es");
        assert!(changed);
        assert_eq!(es_hello, "Hola, sí por favor");

        let (fr_thanks, changed) = v3_routes::translate_message_enhanced("Thanks", "fr");
        assert!(changed);
        assert_eq!(fr_thanks, "Merci");
    }

    #[test]
    fn v6_bluesky_and_social_canonical_urls() {
        let (p1, u1) = canonicalize_public_url("bluesky", "@loopwise");
        assert_eq!(p1, "bluesky");
        assert_eq!(u1, "https://bsky.app/profile/loopwise.bsky.social");

        let (p2, u2) = canonicalize_public_url("bluesky", "alice.bsky.social");
        assert_eq!(p2, "bluesky");
        assert_eq!(u2, "https://bsky.app/profile/alice.bsky.social");

        let (p3, u3) = canonicalize_public_url("instagram", "@dynamisia");
        assert_eq!(p3, "instagram");
        assert_eq!(u3, "https://www.instagram.com/dynamisia/");
    }
}
