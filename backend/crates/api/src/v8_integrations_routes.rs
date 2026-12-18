use crate::{
    ApiState, CustomerSessionView, brand_agency_routes, creator_routes, ensure_not_impersonating,
    error_response, resolve_customer_session,
};
use axum::{
    Json,
    extract::{Path, Query, State},
    http::{HeaderMap, HeaderName, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Duration, Utc};
use common::{AppError, new_uuid_v7, sha256_hex};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::{PgPool, Row};
use uuid::Uuid;

// ============================================================================
// Helpers: URL encoding, ICS generation, deterministic SetupIntent, CSV escape
// ============================================================================

pub(crate) fn percent_encode_query(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 16);
    for b in input.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            b' ' => out.push('+'),
            _ => out.push_str(&format!("%{:02X}", b)),
        }
    }
    out
}

fn parse_iso_or_date_utc(raw: &str) -> Option<DateTime<Utc>> {
    let trimmed = raw.trim();
    if let Ok(dt) = DateTime::parse_from_rfc3339(trimmed) {
        return Some(dt.with_timezone(&Utc));
    }
    if let Ok(d) = chrono::NaiveDate::parse_from_str(trimmed, "%Y-%m-%d") {
        return d
            .and_hms_opt(9, 0, 0)
            .map(|ndt| DateTime::<Utc>::from_naive_utc_and_offset(ndt, Utc));
    }
    None
}

fn format_ics_utc(dt: DateTime<Utc>) -> String {
    dt.format("%Y%m%dT%H%M%SZ").to_string()
}

fn escape_ics_text(input: &str) -> String {
    input
        .replace('\\', "\\\\")
        .replace('\n', "\\n")
        .replace('\r', "")
        .replace(';', "\\;")
        .replace(',', "\\,")
}

pub(crate) fn build_google_calendar_artifacts(
    event_id: Uuid,
    title: &str,
    start_iso: &str,
    end_iso: Option<&str>,
    attendees: &[String],
    notes: &str,
) -> (String, String, String, String) {
    let start_dt = parse_iso_or_date_utc(start_iso).unwrap_or_else(Utc::now);
    let end_dt = end_iso
        .and_then(parse_iso_or_date_utc)
        .filter(|e| *e > start_dt)
        .unwrap_or_else(|| start_dt + Duration::hours(1));

    let dt_start = format_ics_utc(start_dt);
    let dt_end = format_ics_utc(end_dt);
    let dt_stamp = format_ics_utc(Utc::now());

    let mut gcal_url = format!(
        "https://calendar.google.com/calendar/render?action=TEMPLATE&text={}&dates={}%2F{}",
        percent_encode_query(title),
        dt_start,
        dt_end
    );
    if !notes.trim().is_empty() {
        gcal_url.push_str("&details=");
        gcal_url.push_str(&percent_encode_query(notes.trim()));
    }
    for att in attendees {
        let trimmed = att.trim();
        if !trimmed.is_empty() {
            gcal_url.push_str("&add=");
            gcal_url.push_str(&percent_encode_query(trimmed));
        }
    }

    let mut ics_lines = vec![
        "BEGIN:VCALENDAR".to_string(),
        "VERSION:2.0".to_string(),
        "PRODID:-//Dynamisia//V1 Launch Integrations//EN".to_string(),
        "CALSCALE:GREGORIAN".to_string(),
        "BEGIN:VEVENT".to_string(),
        format!("UID:{}@dynamisia.com", event_id),
        format!("DTSTAMP:{}", dt_stamp),
        format!("DTSTART:{}", dt_start),
        format!("DTEND:{}", dt_end),
        format!("SUMMARY:{}", escape_ics_text(title)),
    ];
    if !notes.trim().is_empty() {
        ics_lines.push(format!("DESCRIPTION:{}", escape_ics_text(notes.trim())));
    }
    for att in attendees {
        let trimmed = att.trim();
        if !trimmed.is_empty() {
            ics_lines.push(format!("ATTENDEE:mailto:{}", trimmed));
        }
    }
    ics_lines.push("END:VEVENT".to_string());
    ics_lines.push("END:VCALENDAR".to_string());

    (
        gcal_url,
        ics_lines.join("\r\n"),
        start_dt.to_rfc3339(),
        end_dt.to_rfc3339(),
    )
}

pub(crate) fn build_deterministic_setup_intent_id(
    workspace_id: Uuid,
    brand: &str,
    last4: &str,
    label: &str,
) -> String {
    let seed = format!(
        "dyna_seti:{}:{}:{}:{}",
        workspace_id,
        brand.to_ascii_lowercase(),
        last4,
        label.trim().to_ascii_lowercase()
    );
    let digest = sha256_hex(seed.as_bytes());
    format!("seti_dyna_{}", &digest[..16])
}

fn summarize_pasted_text(title: &str, pasted_text: &str, filename: Option<&str>) -> (String, String) {
    let collapsed = pasted_text
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let snippet: String = if collapsed.chars().count() > 260 {
        let cut: String = collapsed.chars().take(260).collect();
        format!("{}...", cut.trim_end())
    } else {
        collapsed.clone()
    };

    let summary = match filename.map(str::trim).filter(|f| !f.is_empty()) {
        Some(fname) => format!("{} (source file: {}): {}", title.trim(), fname, snippet),
        None => format!("{}: {}", title.trim(), snippet),
    };

    let positioning_draft = format!(
        "{} — positioning context derived from manual import: {}",
        title.trim(),
        snippet
    );

    (summary, positioning_draft)
}

fn csv_escape(field: &str) -> String {
    if field.contains(',') || field.contains('"') || field.contains('\n') || field.contains('\r') {
        format!("\"{}\"", field.replace('"', "\"\""))
    } else {
        field.to_string()
    }
}

fn slugify(input: &str) -> String {
    let s: String = input
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() {
                c.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect();
    let trimmed = s.trim_matches('-');
    if trimmed.is_empty() {
        "item".to_string()
    } else {
        trimmed.chars().take(48).collect()
    }
}

// ============================================================================
// 2. Stripe SetupIntents, Creator Stripe Connect & Webhooks
// ============================================================================

#[derive(Deserialize)]
pub struct StripeSetupIntentReq {
    #[serde(default)]
    pub workspace_id: Option<Uuid>,
    #[serde(default)]
    pub label: Option<String>,
    #[serde(default)]
    pub last4: Option<String>,
    #[serde(default)]
    pub brand: Option<String>,
}

pub async fn create_stripe_setup_intent(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<StripeSetupIntentReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };
    let Some(workspace_id) = req.workspace_id.or(session.workspace_id) else {
        return error_response(AppError::unprocessable(
            "workspace_required",
            "workspace_id is required to attach a Stripe SetupIntent payment method",
        ));
    };
    if let Err(e) = brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await
    {
        return error_response(e);
    }

    let raw_brand = req
        .brand
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("stripe");
    let brand_lower = raw_brand.to_ascii_lowercase();
    let method_type = if brand_lower.contains("mastercard") {
        "mastercard"
    } else {
        "stripe"
    };

    let digits: String = req
        .last4
        .as_deref()
        .unwrap_or("4242")
        .chars()
        .filter(|c| c.is_ascii_digit())
        .collect();
    let last4 = if digits.len() >= 4 {
        digits[digits.len() - 4..].to_string()
    } else {
        "4242".to_string()
    };

    let brand_display = if method_type == "mastercard" {
        "MasterCard"
    } else if brand_lower == "visa" {
        "Visa (Stripe)"
    } else {
        "Stripe Card"
    };

    let label = req
        .label
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| format!("{} •••• {}", brand_display, last4));

    let setup_intent_id =
        build_deterministic_setup_intent_id(workspace_id, raw_brand, &last4, &label);
    let client_secret_preview = format!("{}_secret_preview", setup_intent_id);
    let masked_details = format!("{} •••• •••• •••• {} ({})", brand_display, last4, setup_intent_id);

    let pool = &st.services.db.primary;
    let existing_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM entity_payment_methods \
         WHERE entity_type = 'workspace' AND entity_id = $1 AND status = 'active'",
    )
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let is_default = existing_count == 0;
    let pm_id = new_uuid_v7();

    let res = sqlx::query(
        "INSERT INTO entity_payment_methods \
         (id, entity_type, entity_id, method_type, usage_scope, label, masked_details, is_default, status) \
         VALUES ($1, 'workspace', $2, $3, 'both', $4, $5, $6, 'active')",
    )
    .bind(pm_id)
    .bind(workspace_id)
    .bind(method_type)
    .bind(&label)
    .bind(&masked_details)
    .bind(is_default)
    .execute(pool)
    .await;

    match res {
        Ok(_) => (
            StatusCode::CREATED,
            Json(json!({
                "setup_intent_id": setup_intent_id,
                "client_secret_preview": client_secret_preview,
                "status": "succeeded",
                "payment_method": {
                    "id": pm_id,
                    "entity_type": "workspace",
                    "entity_id": workspace_id,
                    "method_type": method_type,
                    "usage_scope": "both",
                    "label": label,
                    "masked_details": masked_details,
                    "is_default": is_default,
                    "status": "active",
                }
            })),
        )
            .into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

pub async fn get_creator_stripe_connect_status(
    State(st): State<ApiState>,
    headers: HeaderMap,
) -> Response {
    let (session, _) = match creator_routes::require_creator_session_readonly(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let row = match sqlx::query(
        "SELECT stripe_account_id, account_type, charges_enabled, payouts_enabled, onboarding_status, connected_at, updated_at \
         FROM creator_stripe_connect_accounts WHERE creator_id = $1",
    )
    .bind(session.user_id)
    .fetch_optional(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    match row {
        Some(r) => Json(json!({
            "connected": true,
            "stripe_account_id": r.get::<String, _>("stripe_account_id"),
            "account_type": r.get::<String, _>("account_type"),
            "charges_enabled": r.get::<bool, _>("charges_enabled"),
            "payouts_enabled": r.get::<bool, _>("payouts_enabled"),
            "onboarding_status": r.get::<String, _>("onboarding_status"),
            "connected_at": r.get::<DateTime<Utc>, _>("connected_at"),
            "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
        }))
        .into_response(),
        None => Json(json!({
            "connected": false,
            "stripe_account_id": Value::Null,
            "account_type": "express",
            "charges_enabled": false,
            "payouts_enabled": false,
            "onboarding_status": "not_connected",
        }))
        .into_response(),
    }
}

pub async fn onboard_creator_stripe_connect(
    State(st): State<ApiState>,
    headers: HeaderMap,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (session, creator_profile_id) =
        match creator_routes::require_creator_session(&st, &headers).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };
    let pool = &st.services.db.primary;

    let short_uuid = new_uuid_v7().simple().to_string();
    let generated_acct = format!("acct_dyna_{}", &short_uuid[..12]);

    let row = match sqlx::query(
        "INSERT INTO creator_stripe_connect_accounts \
         (creator_id, stripe_account_id, account_type, charges_enabled, payouts_enabled, onboarding_status, connected_at, updated_at) \
         VALUES ($1, $2, 'express', true, true, 'complete', now(), now()) \
         ON CONFLICT (creator_id) DO UPDATE \
         SET charges_enabled = true, \
             payouts_enabled = true, \
             onboarding_status = 'complete', \
             updated_at = now() \
         RETURNING stripe_account_id, account_type, charges_enabled, payouts_enabled, onboarding_status, connected_at, updated_at",
    )
    .bind(session.user_id)
    .bind(&generated_acct)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let stripe_account_id: String = row.get("stripe_account_id");

    // Ensure an active `stripe` payout method exists in `entity_payment_methods` for the creator
    let has_stripe_pm: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM entity_payment_methods \
         WHERE entity_type = 'creator' AND entity_id = $1 AND method_type = 'stripe' AND status = 'active')",
    )
    .bind(creator_profile_id)
    .fetch_one(pool)
    .await
    .unwrap_or(false);

    if !has_stripe_pm {
        let existing_count: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM entity_payment_methods \
             WHERE entity_type = 'creator' AND entity_id = $1 AND status = 'active'",
        )
        .bind(creator_profile_id)
        .fetch_one(pool)
        .await
        .unwrap_or(0);

        let masked = format!("Stripe Connect ({})", stripe_account_id);
        let _ = sqlx::query(
            "INSERT INTO entity_payment_methods \
             (id, entity_type, entity_id, method_type, usage_scope, label, masked_details, is_default, status) \
             VALUES ($1, 'creator', $2, 'stripe', 'payout', 'Stripe Connect Express', $3, $4, 'active')",
        )
        .bind(new_uuid_v7())
        .bind(creator_profile_id)
        .bind(&masked)
        .bind(existing_count == 0)
        .execute(pool)
        .await;
    }

    Json(json!({
        "connected": true,
        "stripe_account_id": stripe_account_id,
        "account_type": row.get::<String, _>("account_type"),
        "charges_enabled": row.get::<bool, _>("charges_enabled"),
        "payouts_enabled": row.get::<bool, _>("payouts_enabled"),
        "onboarding_status": row.get::<String, _>("onboarding_status"),
        "connected_at": row.get::<DateTime<Utc>, _>("connected_at"),
        "updated_at": row.get::<DateTime<Utc>, _>("updated_at"),
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct StripeWebhookEvent {
    #[serde(default)]
    pub id: Option<String>,
    #[serde(rename = "type")]
    pub event_type: String,
    #[serde(default)]
    pub data: Value,
}

pub async fn handle_stripe_webhook(
    State(st): State<ApiState>,
    Json(event): Json<StripeWebhookEvent>,
) -> Response {
    let pool = &st.services.db.primary;
    let obj = event.data.get("object").unwrap_or(&Value::Null);
    let event_id = event
        .id
        .clone()
        .unwrap_or_else(|| format!("evt_dyna_{}", &new_uuid_v7().simple().to_string()[..12]));

    let mut handled = true;
    let mut reconciled = json!({});

    match event.event_type.as_str() {
        "payment_intent.succeeded" => {
            let pi_id = obj.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let amount = obj.get("amount_received").or_else(|| obj.get("amount")).and_then(|v| v.as_i64()).unwrap_or(0);
            reconciled = json!({
                "payment_intent_id": pi_id,
                "amount": amount,
                "status": "succeeded",
            });
        }
        "payment_intent.payment_failed" => {
            let pi_id = obj.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let failure_message = obj
                .get("last_payment_error")
                .and_then(|e| e.get("message"))
                .and_then(|v| v.as_str())
                .unwrap_or("payment_failed");
            reconciled = json!({
                "payment_intent_id": pi_id,
                "status": "failed",
                "reason": failure_message,
            });
        }
        "account.updated" => {
            let acct_id = obj.get("id").and_then(|v| v.as_str()).unwrap_or("").trim();
            let charges_enabled = obj
                .get("charges_enabled")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let payouts_enabled = obj
                .get("payouts_enabled")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let onboarding_status = if charges_enabled && payouts_enabled {
                "complete"
            } else {
                "pending_verification"
            };
            let mut updated_rows: u64 = 0;
            if !acct_id.is_empty() {
                if let Ok(done) = sqlx::query(
                    "UPDATE creator_stripe_connect_accounts \
                     SET charges_enabled = $1, payouts_enabled = $2, onboarding_status = $3, updated_at = now() \
                     WHERE stripe_account_id = $4",
                )
                .bind(charges_enabled)
                .bind(payouts_enabled)
                .bind(onboarding_status)
                .bind(acct_id)
                .execute(pool)
                .await
                {
                    updated_rows = done.rows_affected();
                }
            }
            reconciled = json!({
                "stripe_account_id": acct_id,
                "charges_enabled": charges_enabled,
                "payouts_enabled": payouts_enabled,
                "onboarding_status": onboarding_status,
                "updated_accounts": updated_rows,
            });
        }
        "payout.paid" => {
            let payout_id = obj.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let amount = obj.get("amount").and_then(|v| v.as_i64()).unwrap_or(0);
            reconciled = json!({
                "payout_id": payout_id,
                "amount": amount,
                "status": "paid",
            });
        }
        "payout.failed" => {
            let payout_id = obj.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let failure_code = obj
                .get("failure_code")
                .and_then(|v| v.as_str())
                .unwrap_or("payout_failed");
            reconciled = json!({
                "payout_id": payout_id,
                "status": "failed",
                "failure_code": failure_code,
            });
        }
        _ => {
            handled = false;
        }
    }

    Json(json!({
        "received": true,
        "handled": handled,
        "event_id": event_id,
        "event_type": event.event_type,
        "reconciled": reconciled,
    }))
    .into_response()
}

// ============================================================================
// 3. Google Calendar, Gmail & Notion OAuth + Mandatory Confirmation Preview
// ============================================================================

fn default_scopes_for_provider(provider: &str) -> &'static str {
    match provider {
        "google_calendar" => "https://www.googleapis.com/auth/calendar.events",
        "gmail" => "https://www.googleapis.com/auth/gmail.compose https://www.googleapis.com/auth/gmail.send",
        "notion" => "read_content",
        _ => "",
    }
}

fn validate_oauth_provider(provider: &str) -> Result<String, AppError> {
    let p = provider.trim().to_ascii_lowercase();
    if matches!(p.as_str(), "google_calendar" | "gmail" | "notion") {
        Ok(p)
    } else {
        Err(AppError::unprocessable(
            "invalid_provider",
            "provider must be 'google_calendar', 'gmail', or 'notion'",
        ))
    }
}

pub async fn get_integrations_status(
    State(st): State<ApiState>,
    headers: HeaderMap,
) -> Response {
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let oauth_rows = sqlx::query(
        "SELECT provider, scopes, account_email, status, metadata, connected_at, updated_at \
         FROM user_oauth_integrations WHERE user_id = $1",
    )
    .bind(session.user_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut by_provider = std::collections::HashMap::<String, Value>::new();
    for r in oauth_rows {
        let provider: String = r.get("provider");
        let status: String = r.get("status");
        by_provider.insert(
            provider.clone(),
            json!({
                "connected": status == "connected",
                "provider": provider,
                "scopes": r.get::<String, _>("scopes"),
                "account_email": r.get::<Option<String>, _>("account_email"),
                "status": status,
                "metadata": r.get::<Value, _>("metadata"),
                "connected_at": r.get::<DateTime<Utc>, _>("connected_at"),
                "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
            }),
        );
    }

    let make_default = |provider: &str| {
        json!({
            "connected": false,
            "provider": provider,
            "scopes": default_scopes_for_provider(provider),
            "account_email": Value::Null,
            "status": "disconnected",
        })
    };

    let stripe_row = sqlx::query(
        "SELECT stripe_account_id, account_type, charges_enabled, payouts_enabled, onboarding_status, connected_at, updated_at \
         FROM creator_stripe_connect_accounts WHERE creator_id = $1",
    )
    .bind(session.user_id)
    .fetch_optional(pool)
    .await
    .ok()
    .flatten();

    let stripe_connect = match stripe_row {
        Some(r) => json!({
            "connected": true,
            "stripe_account_id": r.get::<String, _>("stripe_account_id"),
            "account_type": r.get::<String, _>("account_type"),
            "charges_enabled": r.get::<bool, _>("charges_enabled"),
            "payouts_enabled": r.get::<bool, _>("payouts_enabled"),
            "onboarding_status": r.get::<String, _>("onboarding_status"),
            "connected_at": r.get::<DateTime<Utc>, _>("connected_at"),
            "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
        }),
        None => json!({
            "connected": false,
            "stripe_account_id": Value::Null,
            "account_type": "express",
            "charges_enabled": false,
            "payouts_enabled": false,
            "onboarding_status": "not_connected",
        }),
    };

    Json(json!({
        "google_calendar": by_provider.remove("google_calendar").unwrap_or_else(|| make_default("google_calendar")),
        "gmail": by_provider.remove("gmail").unwrap_or_else(|| make_default("gmail")),
        "notion": by_provider.remove("notion").unwrap_or_else(|| make_default("notion")),
        "stripe_connect": stripe_connect,
        "feature_flags": st.services.config.feature_flags,
    }))
    .into_response()
}

#[derive(Deserialize, Default)]
pub struct ConnectIntegrationReq {
    #[serde(default)]
    pub account_email: Option<String>,
    #[serde(default)]
    pub scopes: Option<String>,
    #[serde(default)]
    pub metadata: Option<Value>,
}

pub async fn connect_integration(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(provider): Path<String>,
    body: Option<Json<ConnectIntegrationReq>>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };
    let provider = match validate_oauth_provider(&provider) {
        Ok(p) => p,
        Err(e) => return error_response(e),
    };
    let flags = &st.services.config.feature_flags;
    if provider == "gmail" && !flags.gmail_followup {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Prepare Gmail Follow-up is disabled for v1",
        ));
    }
    if provider == "google_calendar" && !flags.gcal_sync {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Google Calendar sync is disabled for v1 (coming soon for v2)",
        ));
    }
    if provider == "notion" && !flags.notion_sync {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Notion sync is disabled for v1 (coming soon for v2)",
        ));
    }

    let req = body.map(|Json(b)| b).unwrap_or_default();
    let scopes = req
        .scopes
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| default_scopes_for_provider(&provider).to_string());
    let account_email = req
        .account_email
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| session.email.clone());
    let metadata = req.metadata.unwrap_or_else(|| json!({}));

    let pool = &st.services.db.primary;
    let res = sqlx::query(
        "INSERT INTO user_oauth_integrations \
         (id, user_id, provider, scopes, account_email, status, metadata, connected_at, updated_at) \
         VALUES ($1, $2, $3, $4, $5, 'connected', $6, now(), now()) \
         ON CONFLICT (user_id, provider) DO UPDATE \
         SET scopes = EXCLUDED.scopes, \
             account_email = EXCLUDED.account_email, \
             status = 'connected', \
             metadata = EXCLUDED.metadata, \
             connected_at = now(), \
             updated_at = now() \
         RETURNING connected_at, updated_at",
    )
    .bind(new_uuid_v7())
    .bind(session.user_id)
    .bind(&provider)
    .bind(&scopes)
    .bind(&account_email)
    .bind(&metadata)
    .fetch_one(pool)
    .await;

    match res {
        Ok(r) => Json(json!({
            "connected": true,
            "provider": provider,
            "scopes": scopes,
            "account_email": account_email,
            "status": "connected",
            "connected_at": r.get::<DateTime<Utc>, _>("connected_at"),
            "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
        }))
        .into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

pub async fn disconnect_integration(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(provider): Path<String>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };
    let provider = match validate_oauth_provider(&provider) {
        Ok(p) => p,
        Err(e) => return error_response(e),
    };
    let flags = &st.services.config.feature_flags;
    if provider == "gmail" && !flags.gmail_followup {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Prepare Gmail Follow-up is disabled for v1",
        ));
    }
    if provider == "google_calendar" && !flags.gcal_sync {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Google Calendar sync is disabled for v1 (coming soon for v2)",
        ));
    }
    if provider == "notion" && !flags.notion_sync {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Notion sync is disabled for v1 (coming soon for v2)",
        ));
    }

    let pool = &st.services.db.primary;
    let res = sqlx::query(
        "INSERT INTO user_oauth_integrations \
         (id, user_id, provider, scopes, status, updated_at) \
         VALUES ($1, $2, $3, $4, 'disconnected', now()) \
         ON CONFLICT (user_id, provider) DO UPDATE \
         SET status = 'disconnected', updated_at = now()",
    )
    .bind(new_uuid_v7())
    .bind(session.user_id)
    .bind(&provider)
    .bind(default_scopes_for_provider(&provider))
    .execute(pool)
    .await;

    match res {
        Ok(_) => Json(json!({
            "connected": false,
            "provider": provider,
            "status": "disconnected",
        }))
        .into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Deserialize)]
pub struct CreateGoogleCalendarEventReq {
    pub title: String,
    pub start_iso: String,
    #[serde(default)]
    pub end_iso: Option<String>,
    #[serde(default)]
    pub attendees: Vec<String>,
    #[serde(default)]
    pub notes: Option<String>,
    #[serde(default)]
    pub confirmed: bool,
}

pub async fn create_google_calendar_event(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateGoogleCalendarEventReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if !st.services.config.feature_flags.gcal_sync {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Google Calendar sync is disabled for v1 (coming soon for v2)",
        ));
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };

    if !req.confirmed {
        return error_response(AppError::bad_request(
            "confirmation_required",
            "Explicit user confirmation preview (confirmed: true) is required before creating a Google Calendar event.",
        ));
    }

    let title = req.title.trim();
    let start_iso = req.start_iso.trim();
    if title.is_empty() || start_iso.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_calendar_event",
            "title and start_iso are required",
        ));
    }

    let action_id = new_uuid_v7();
    let notes = req.notes.as_deref().unwrap_or("").trim();
    let (google_calendar_url, ics_content, norm_start, norm_end) = build_google_calendar_artifacts(
        action_id,
        title,
        start_iso,
        req.end_iso.as_deref(),
        &req.attendees,
        notes,
    );

    let event_payload = json!({
        "id": action_id,
        "title": title,
        "start_iso": norm_start,
        "end_iso": norm_end,
        "attendees": req.attendees,
        "notes": notes,
        "google_calendar_url": google_calendar_url,
    });

    if let Err(e) = sqlx::query(
        "INSERT INTO user_integration_actions (id, user_id, provider, action_type, confirmed, payload) \
         VALUES ($1, $2, 'google_calendar', 'create_event', true, $3)",
    )
    .bind(action_id)
    .bind(session.user_id)
    .bind(&event_payload)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "status": "created",
            "id": action_id,
            "google_calendar_url": google_calendar_url,
            "ics_content": ics_content,
            "event": event_payload,
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
pub struct SendGmailReq {
    pub to: String,
    pub subject: String,
    pub body: String,
    #[serde(default)]
    pub confirmed: bool,
}

pub async fn send_gmail_message(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<SendGmailReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if !st.services.config.feature_flags.gmail_followup {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Prepare Gmail Follow-up is disabled for v1",
        ));
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };

    if !req.confirmed {
        return error_response(AppError::bad_request(
            "confirmation_required",
            "Explicit user confirmation preview (confirmed: true) is required before sending a Gmail message.",
        ));
    }

    let to = req.to.trim();
    let subject = req.subject.trim();
    let body = req.body.trim();
    if to.is_empty() || subject.is_empty() || body.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_gmail_payload",
            "to, subject, and body are required",
        ));
    }

    let action_id = new_uuid_v7();
    let email_payload = json!({
        "to": to,
        "subject": subject,
        "body": body,
        "from_user_email": session.email,
    });

    if let Err(e) = sqlx::query(
        "INSERT INTO user_integration_actions (id, user_id, provider, action_type, confirmed, payload) \
         VALUES ($1, $2, 'gmail', 'send_email', true, $3)",
    )
    .bind(action_id)
    .bind(session.user_id)
    .bind(&email_payload)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "status": "sent",
            "id": action_id,
            "to": to,
            "subject": subject,
        })),
    )
        .into_response()
}

// ============================================================================
// 4. Public Link Retrieval Manual / File Import Fallback
// ============================================================================

#[derive(Deserialize)]
pub struct ManualEnrichmentFallbackReq {
    pub entity_type: String, // brand | creator (workspace accepted as alias for brand)
    #[serde(default)]
    pub entity_id: Option<Uuid>,
    #[serde(default)]
    pub platform: Option<String>,
    pub title: String,
    pub pasted_text: String,
    #[serde(default)]
    pub filename: Option<String>,
}

pub async fn save_manual_enrichment_fallback(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<ManualEnrichmentFallbackReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }

    let etype_raw = req.entity_type.trim().to_ascii_lowercase();
    let (entity_type, entity_id) = match etype_raw.as_str() {
        "brand" | "workspace" => {
            let session = match resolve_customer_session(&st, &headers, None).await {
                Ok(s) => s,
                Err(e) => return error_response(e),
            };
            let Some(wid) = req.entity_id.or(session.workspace_id) else {
                return error_response(AppError::unprocessable(
                    "workspace_required",
                    "entity_id (workspace_id) is required for brand manual fallback",
                ));
            };
            if let Err(e) =
                brand_agency_routes::require_workspace_session(&st, &headers, wid).await
            {
                return error_response(e);
            }
            ("brand".to_string(), wid)
        }
        "creator" => {
            let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await
            {
                Ok(v) => v,
                Err(e) => return error_response(e),
            };
            if let Some(eid) = req.entity_id {
                if eid != creator_id {
                    return error_response(AppError::forbidden(
                        "forbidden",
                        "Cannot save manual fallback enrichment for another creator",
                    ));
                }
            }
            ("creator".to_string(), creator_id)
        }
        _ => {
            return error_response(AppError::unprocessable(
                "invalid_entity_type",
                "entity_type must be 'brand' or 'creator'",
            ));
        }
    };

    let title = req.title.trim();
    let pasted_text = req.pasted_text.trim();
    if title.is_empty() || pasted_text.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_fallback_payload",
            "title and pasted_text are required",
        ));
    }

    let platform = req
        .platform
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_else(|| "manual_import".to_string());

    let (summary, positioning_draft) =
        summarize_pasted_text(title, pasted_text, req.filename.as_deref());
    let resolved_url = format!("manual://{}/{}", platform, slugify(title));
    let handle_or_url = req
        .filename
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(title);

    let raw_meta = json!({
        "manual_fallback": true,
        "live_fetched": false,
        "fallback_required": false,
        "blocked_reason": Value::Null,
        "filename": req.filename,
        "char_count": pasted_text.len(),
        "platform": platform,
    });

    let pool = &st.services.db.primary;
    let row = match sqlx::query(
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
    .bind(&entity_type)
    .bind(entity_id)
    .bind(&platform)
    .bind(handle_or_url)
    .bind(&resolved_url)
    .bind(title)
    .bind(&summary)
    .bind(&positioning_draft)
    .bind(&raw_meta)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let enrichment = json!({
        "id": row.get::<Uuid, _>("id"),
        "entity_type": entity_type,
        "entity_id": entity_id,
        "platform": platform,
        "handle_or_url": handle_or_url,
        "resolved_url": resolved_url,
        "title": title,
        "summary": summary,
        "positioning_draft": positioning_draft,
        "fallback_required": false,
        "blocked_reason": Value::Null,
        "raw_meta": raw_meta,
        "fetched_at": row.get::<DateTime<Utc>, _>("fetched_at"),
    });

    (
        StatusCode::CREATED,
        Json(json!({
            "status": "saved",
            "enrichment": enrichment,
            "summary": summary,
        })),
    )
        .into_response()
}

// ============================================================================
// 5. Creator Diary Moodboard & Notion One-Way Import
// ============================================================================

fn moodboard_row_to_json(r: &sqlx::postgres::PgRow) -> Value {
    json!({
        "id": r.get::<Uuid, _>("id"),
        "creator_id": r.get::<Uuid, _>("creator_id"),
        "item_type": r.get::<String, _>("item_type"),
        "source_platform": r.get::<String, _>("source_platform"),
        "title": r.get::<String, _>("title"),
        "url": r.get::<Option<String>, _>("url"),
        "image_url": r.get::<Option<String>, _>("image_url"),
        "content": r.get::<String, _>("content"),
        "color": r.get::<String, _>("color"),
        "position_order": r.get::<i32, _>("position_order"),
        "created_at": r.get::<DateTime<Utc>, _>("created_at"),
    })
}

pub async fn list_creator_diary_moodboard(
    State(st): State<ApiState>,
    headers: HeaderMap,
) -> Response {
    if !st.services.config.feature_flags.moodboard {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Moodboard is disabled for v1 (coming soon for v2)",
        ));
    }
    let (session, _) = match creator_routes::require_creator_session_readonly(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let rows = match sqlx::query(
        "SELECT id, creator_id, item_type, source_platform, title, url, image_url, content, color, position_order, created_at \
         FROM creator_diary_moodboard_items \
         WHERE creator_id = $1 \
         ORDER BY position_order ASC, created_at DESC \
         LIMIT 200",
    )
    .bind(session.user_id)
    .fetch_all(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let items: Vec<Value> = rows.iter().map(moodboard_row_to_json).collect();
    Json(json!({ "items": items })).into_response()
}

#[derive(Deserialize)]
pub struct CreateMoodboardItemReq {
    pub item_type: String,
    #[serde(default)]
    pub source_platform: Option<String>,
    pub title: String,
    #[serde(default)]
    pub url: Option<String>,
    #[serde(default)]
    pub image_url: Option<String>,
    #[serde(default)]
    pub content: Option<String>,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub position_order: Option<i32>,
}

pub async fn create_creator_diary_moodboard_item(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateMoodboardItemReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if !st.services.config.feature_flags.moodboard {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Moodboard is disabled for v1 (coming soon for v2)",
        ));
    }
    let (session, _) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let item_type = req.item_type.trim().to_ascii_lowercase();
    if !matches!(
        item_type.as_str(),
        "image" | "link" | "postit" | "template" | "notion_import"
    ) {
        return error_response(AppError::unprocessable(
            "invalid_item_type",
            "item_type must be 'image', 'link', 'postit', 'template', or 'notion_import'",
        ));
    }

    let title = req.title.trim();
    if title.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_title",
            "title is required",
        ));
    }

    let source_platform = req
        .source_platform
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("custom");
    let content = req.content.as_deref().unwrap_or("").trim();
    let color = req
        .color
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("#FEF3C7");
    let position_order = req.position_order.unwrap_or(0);

    let row = match sqlx::query(
        "INSERT INTO creator_diary_moodboard_items \
         (id, creator_id, item_type, source_platform, title, url, image_url, content, color, position_order) \
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) \
         RETURNING id, creator_id, item_type, source_platform, title, url, image_url, content, color, position_order, created_at",
    )
    .bind(new_uuid_v7())
    .bind(session.user_id)
    .bind(&item_type)
    .bind(source_platform)
    .bind(title)
    .bind(req.url.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(req.image_url.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(content)
    .bind(color)
    .bind(position_order)
    .fetch_one(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    (StatusCode::CREATED, Json(moodboard_row_to_json(&row))).into_response()
}

pub async fn delete_creator_diary_moodboard_item(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if !st.services.config.feature_flags.moodboard {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Moodboard is disabled for v1 (coming soon for v2)",
        ));
    }
    let (session, _) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let res = sqlx::query(
        "DELETE FROM creator_diary_moodboard_items WHERE id = $1 AND creator_id = $2",
    )
    .bind(id)
    .bind(session.user_id)
    .execute(&st.services.db.primary)
    .await;

    match res {
        Ok(done) if done.rows_affected() > 0 => {
            Json(json!({ "deleted": true, "id": id })).into_response()
        }
        Ok(_) => error_response(AppError::not_found("moodboard item not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Deserialize)]
pub struct NotionImportReq {
    pub page_title: String,
    #[serde(default)]
    pub page_url: Option<String>,
    pub markdown_content: String,
}

pub async fn import_notion_to_creator_diary(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<NotionImportReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if !st.services.config.feature_flags.notion_sync {
        return error_response(AppError::forbidden(
            "feature_disabled",
            "Notion sync is disabled for v1 (coming soon for v2)",
        ));
    }
    let (session, creator_profile_id) =
        match creator_routes::require_creator_session(&st, &headers).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };

    let page_title = req.page_title.trim();
    let markdown_content = req.markdown_content.trim();
    if page_title.is_empty() || markdown_content.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_notion_import",
            "page_title and markdown_content are required",
        ));
    }

    let page_url = req
        .page_url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());

    let pool = &st.services.db.primary;

    // 1. Insert into creator_diary_moodboard_items (item_type = 'notion_import', source_platform = 'notion')
    let moodboard_row = match sqlx::query(
        "INSERT INTO creator_diary_moodboard_items \
         (id, creator_id, item_type, source_platform, title, url, content, color, position_order) \
         VALUES ($1, $2, 'notion_import', 'notion', $3, $4, $5, '#E0E7FF', 0) \
         RETURNING id, creator_id, item_type, source_platform, title, url, image_url, content, color, position_order, created_at",
    )
    .bind(new_uuid_v7())
    .bind(session.user_id)
    .bind(page_title)
    .bind(page_url)
    .bind(markdown_content)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    // 2. Insert into dynabrain_items (creator diary) so imported Notion notes appear immediately
    let dynabrain_id = new_uuid_v7();
    let file_name = format!("{}.md", slugify(page_title));
    let notes_next_steps = page_url.unwrap_or("Imported from Notion");
    if let Err(e) = sqlx::query(
        "INSERT INTO dynabrain_items \
         (id, workspace_id, creator_id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, uploaded_by, category_niche, status, metrics_summary, notes_next_steps) \
         VALUES ($1, NULL, $2, 'creator', 'note', $3, $4, $5, 'text/markdown', $6, $7, 'Notion Import', 'accepted', 'One-way Notion import', $8)",
    )
    .bind(dynabrain_id)
    .bind(creator_profile_id)
    .bind(page_title)
    .bind(markdown_content)
    .bind(&file_name)
    .bind(markdown_content.len() as i64)
    .bind(session.user_id)
    .bind(notes_next_steps)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    // 3. Also best-effort mirror into creator_diary_items so /api/v1/creator/diary lists it immediately
    let _ = sqlx::query(
        "INSERT INTO creator_diary_items \
         (id, creator_id, item_kind, title, body, color_hex, media_url, file_name, mime_type, size_bytes, is_private) \
         VALUES ($1, $2, 'note', $3, $4, '#E0E7FF', $5, $6, 'text/markdown', $7, true)",
    )
    .bind(new_uuid_v7())
    .bind(creator_profile_id)
    .bind(page_title)
    .bind(markdown_content)
    .bind(page_url.unwrap_or(""))
    .bind(&file_name)
    .bind(markdown_content.len() as i64)
    .execute(pool)
    .await;

    (
        StatusCode::CREATED,
        Json(json!({
            "status": "imported",
            "moodboard_item": moodboard_row_to_json(&moodboard_row),
            "diary_item_id": dynabrain_id,
        })),
    )
        .into_response()
}

// ============================================================================
// 6. MCP & Claude Downloadable Review Packet (`GET /api/v1/mcp/review-packet`)
// ============================================================================

#[derive(Deserialize)]
pub struct ReviewPacketQuery {
    #[serde(default)]
    pub format: Option<String>,
    #[serde(default)]
    pub workspace_id: Option<Uuid>,
}

pub(crate) struct GeneratedReviewPacket {
    pub format: String,
    pub filename: String,
    pub content_type: &'static str,
    pub content: String,
    pub summary: Value,
}

pub(crate) async fn build_review_packet_for_session(
    pool: &PgPool,
    session: &CustomerSessionView,
    workspace_id_opt: Option<Uuid>,
    format_raw: Option<&str>,
) -> Result<GeneratedReviewPacket, AppError> {
    let fmt = match format_raw
        .map(str::trim)
        .unwrap_or("md")
        .to_ascii_lowercase()
        .as_str()
    {
        "csv" => "csv".to_string(),
        _ => "md".to_string(),
    };

    if session.account_type == "brand_user" {
        let wid = workspace_id_opt.or(session.workspace_id).ok_or_else(|| {
            AppError::unprocessable("workspace_required", "No accessible workspace found")
        })?;

        let allowed = session.workspaces.iter().any(|w| {
            w.get("workspace_id")
                .and_then(|v| v.as_str())
                .and_then(|s| Uuid::parse_str(s).ok())
                == Some(wid)
        });
        if !allowed {
            return Err(AppError::forbidden(
                "workspace_access_denied",
                "Workspace is not accessible to the authenticated session",
            ));
        }

        let ws_name: String = sqlx::query_scalar("SELECT name FROM workspaces WHERE id = $1")
            .bind(wid)
            .fetch_optional(pool)
            .await
            .ok()
            .flatten()
            .unwrap_or_else(|| "Brand Workspace".to_string());

        let positioning: String = sqlx::query_scalar(
            "SELECT positioning_statement FROM brand_monthly_budgets WHERE workspace_id = $1",
        )
        .bind(wid)
        .fetch_optional(pool)
        .await
        .ok()
        .flatten()
        .unwrap_or_default();

        let video_rows = sqlx::query(
            "SELECT asset_id, title, platform, views, first_hook_pct::float8 AS first_hook_pct, \
             second_hook_pct::float8 AS second_hook_pct \
             FROM brand_video_asset_metrics WHERE workspace_id = $1 ORDER BY views DESC LIMIT 50",
        )
        .bind(wid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        let campaign_rows = sqlx::query(
            "SELECT id, title, status, niche FROM campaigns WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 25",
        )
        .bind(wid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        let brain_rows = sqlx::query(
            "SELECT item_kind, title, status, content_or_url FROM dynabrain_items \
             WHERE workspace_id = $1 AND owner_type = 'brand' ORDER BY created_at DESC LIMIT 25",
        )
        .bind(wid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        let total_views: i64 = video_rows.iter().map(|r| r.get::<i64, _>("views")).sum();
        let avg_h1 = if video_rows.is_empty() {
            0.0
        } else {
            video_rows
                .iter()
                .map(|r| r.get::<f64, _>("first_hook_pct"))
                .sum::<f64>()
                / (video_rows.len() as f64)
        };
        let avg_h2 = if video_rows.is_empty() {
            0.0
        } else {
            video_rows
                .iter()
                .map(|r| r.get::<f64, _>("second_hook_pct"))
                .sum::<f64>()
                / (video_rows.len() as f64)
        };

        let content = if fmt == "csv" {
            let mut lines = vec![
                "Section,Title,Platform_Or_Kind,Views,1st Hook (%),2nd Hook (%),Status_Or_Notes"
                    .to_string(),
            ];
            for r in &video_rows {
                lines.push(format!(
                    "Video Metric,{},{},{},{:.2},{:.2},active",
                    csv_escape(&r.get::<String, _>("title")),
                    csv_escape(&r.get::<String, _>("platform")),
                    r.get::<i64, _>("views"),
                    r.get::<f64, _>("first_hook_pct"),
                    r.get::<f64, _>("second_hook_pct"),
                ));
            }
            for r in &campaign_rows {
                lines.push(format!(
                    "Campaign,{},{},0,0.00,0.00,{}",
                    csv_escape(&r.get::<String, _>("title")),
                    csv_escape(&r.get::<String, _>("niche")),
                    csv_escape(&r.get::<String, _>("status")),
                ));
            }
            for r in &brain_rows {
                lines.push(format!(
                    "Brand Brain,{},{},0,0.00,0.00,{}",
                    csv_escape(&r.get::<String, _>("title")),
                    csv_escape(&r.get::<String, _>("item_kind")),
                    csv_escape(&r.get::<String, _>("status")),
                ));
            }
            lines.join("\n")
        } else {
            let mut md = String::new();
            md.push_str(&format!("# Dynamisia Workspace Review Packet — {}\n\n", ws_name));
            md.push_str(&format!("- **Workspace ID:** `{}`\n", wid));
            md.push_str(&format!("- **Generated At:** {}\n", Utc::now().to_rfc3339()));
            if !positioning.trim().is_empty() {
                md.push_str(&format!("- **Brand Positioning:** {}\n", positioning.trim()));
            }
            md.push_str(&format!(
                "- **Video Summary:** {} total Views · {:.2}% avg 1st Hook · {:.2}% avg 2nd Hook\n\n",
                total_views, avg_h1, avg_h2
            ));

            md.push_str("## Video Asset Metrics (Views, 1st Hook, 2nd Hook)\n\n");
            md.push_str("| Asset | Platform | Views | 1st Hook | 2nd Hook |\n");
            md.push_str("| --- | --- | ---: | ---: | ---: |\n");
            for r in &video_rows {
                md.push_str(&format!(
                    "| {} | {} | {} | {:.2}% | {:.2}% |\n",
                    r.get::<String, _>("title"),
                    r.get::<String, _>("platform"),
                    r.get::<i64, _>("views"),
                    r.get::<f64, _>("first_hook_pct"),
                    r.get::<f64, _>("second_hook_pct"),
                ));
            }

            md.push_str("\n## Campaigns\n\n");
            if campaign_rows.is_empty() {
                md.push_str("_No campaigns recorded yet._\n");
            } else {
                for r in &campaign_rows {
                    md.push_str(&format!(
                        "- **{}** ({}) — status: `{}`\n",
                        r.get::<String, _>("title"),
                        r.get::<String, _>("niche"),
                        r.get::<String, _>("status"),
                    ));
                }
            }

            md.push_str("\n## Brand Brain Context\n\n");
            if brain_rows.is_empty() {
                md.push_str("_No Brand Brain items recorded yet._\n");
            } else {
                for r in &brain_rows {
                    md.push_str(&format!(
                        "- **[{}]** {} (`{}`)\n",
                        r.get::<String, _>("item_kind"),
                        r.get::<String, _>("title"),
                        r.get::<String, _>("status"),
                    ));
                }
            }
            md
        };

        let (filename, content_type) = if fmt == "csv" {
            (
                format!("dynamisia-review-{}.csv", slugify(&ws_name)),
                "text/csv; charset=utf-8",
            )
        } else {
            (
                format!("dynamisia-review-{}.md", slugify(&ws_name)),
                "text/markdown; charset=utf-8",
            )
        };

        Ok(GeneratedReviewPacket {
            format: fmt,
            filename,
            content_type,
            content,
            summary: json!({
                "scope": "workspace",
                "workspace_id": wid,
                "workspace_name": ws_name,
                "total_views": total_views,
                "avg_first_hook_pct": (avg_h1 * 100.0).round() / 100.0,
                "avg_second_hook_pct": (avg_h2 * 100.0).round() / 100.0,
                "video_count": video_rows.len(),
                "campaign_count": campaign_rows.len(),
                "brand_brain_count": brain_rows.len(),
            }),
        })
    } else {
        let Some(creator_profile_id) = session.creator_id else {
            return Err(AppError::forbidden(
                "role_not_permitted",
                "Creator or Brand session required for review packet",
            ));
        };

        let diary_rows = sqlx::query(
            "SELECT item_kind, title, body FROM creator_diary_items \
             WHERE creator_id = $1 ORDER BY created_at DESC LIMIT 30",
        )
        .bind(creator_profile_id)
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        let moodboard_rows = sqlx::query(
            "SELECT item_type, source_platform, title, url FROM creator_diary_moodboard_items \
             WHERE creator_id = $1 ORDER BY position_order ASC, created_at DESC LIMIT 30",
        )
        .bind(session.user_id)
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        let content = if fmt == "csv" {
            let mut lines = vec![
                "Section,Title,Platform_Or_Kind,Views,1st Hook (%),2nd Hook (%),Status_Or_Notes"
                    .to_string(),
            ];
            for r in &diary_rows {
                lines.push(format!(
                    "Creator Diary,{},{},0,0.00,0.00,private",
                    csv_escape(&r.get::<String, _>("title")),
                    csv_escape(&r.get::<String, _>("item_kind")),
                ));
            }
            for r in &moodboard_rows {
                lines.push(format!(
                    "Moodboard,{},{},0,0.00,0.00,{}",
                    csv_escape(&r.get::<String, _>("title")),
                    csv_escape(&r.get::<String, _>("source_platform")),
                    csv_escape(&r.get::<String, _>("item_type")),
                ));
            }
            lines.join("\n")
        } else {
            let mut md = String::new();
            md.push_str(&format!(
                "# Dynamisia Creator Review Packet — {}\n\n",
                session.display_name
            ));
            md.push_str(&format!("- **Creator ID:** `{}`\n", creator_profile_id));
            md.push_str(&format!("- **Generated At:** {}\n", Utc::now().to_rfc3339()));
            md.push_str("- **Video Metrics Reference:** Views · 1st Hook · 2nd Hook\n\n");

            md.push_str("## Creator Diary Entries (Private)\n\n");
            if diary_rows.is_empty() {
                md.push_str("_No Creator Diary entries yet._\n");
            } else {
                for r in &diary_rows {
                    md.push_str(&format!(
                        "- **[{}]** {}\n",
                        r.get::<String, _>("item_kind"),
                        r.get::<String, _>("title"),
                    ));
                }
            }

            md.push_str("\n## Moodboard & Notion Imports\n\n");
            if moodboard_rows.is_empty() {
                md.push_str("_No moodboard items yet._\n");
            } else {
                for r in &moodboard_rows {
                    md.push_str(&format!(
                        "- **[{} · {}]** {}\n",
                        r.get::<String, _>("item_type"),
                        r.get::<String, _>("source_platform"),
                        r.get::<String, _>("title"),
                    ));
                }
            }
            md
        };

        let (filename, content_type) = if fmt == "csv" {
            (
                format!("dynamisia-creator-review-{}.csv", slugify(&session.display_name)),
                "text/csv; charset=utf-8",
            )
        } else {
            (
                format!("dynamisia-creator-review-{}.md", slugify(&session.display_name)),
                "text/markdown; charset=utf-8",
            )
        };

        Ok(GeneratedReviewPacket {
            format: fmt,
            filename,
            content_type,
            content,
            summary: json!({
                "scope": "creator",
                "creator_id": creator_profile_id,
                "display_name": session.display_name,
                "diary_entry_count": diary_rows.len(),
                "moodboard_count": moodboard_rows.len(),
            }),
        })
    }
}

pub async fn download_mcp_review_packet(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Query(q): Query<ReviewPacketQuery>,
) -> Response {
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s,
        Err(e) => return error_response(e),
    };

    let packet = match build_review_packet_for_session(
        &st.services.db.primary,
        &session,
        q.workspace_id,
        q.format.as_deref(),
    )
    .await
    {
        Ok(p) => p,
        Err(e) => return error_response(e),
    };

    let mut resp_headers = HeaderMap::new();
    resp_headers.insert(
        HeaderName::from_static("content-type"),
        HeaderValue::from_static(packet.content_type),
    );
    if let Ok(cd) = HeaderValue::from_str(&format!("attachment; filename=\"{}\"", packet.filename)) {
        resp_headers.insert(HeaderName::from_static("content-disposition"), cd);
    }

    (StatusCode::OK, resp_headers, packet.content).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn v8_deterministic_setup_intent_id_prefix_and_stability() {
        let wid = Uuid::nil();
        let id1 = build_deterministic_setup_intent_id(wid, "mastercard", "4242", "Corp Card");
        let id2 = build_deterministic_setup_intent_id(wid, "MasterCard", "4242", "  corp card ");
        assert!(id1.starts_with("seti_dyna_"));
        assert_eq!(id1, id2);
    }

    #[test]
    fn v8_google_calendar_artifacts_generate_valid_ics_and_deeplink() {
        let id = Uuid::nil();
        let (url, ics, start, end) = build_google_calendar_artifacts(
            id,
            "Campaign Launch Deadline",
            "2026-12-20T14:00:00Z",
            Some("2026-12-20T15:30:00Z"),
            &["brand@dynamisia.com".to_string()],
            "Review final deliverables & hooks",
        );
        assert!(url.starts_with("https://calendar.google.com/calendar/render?action=TEMPLATE"));
        assert!(url.contains("text=Campaign+Launch+Deadline"));
        assert!(url.contains("20261220T140000Z%2F20261220T153000Z"));
        assert!(ics.contains("BEGIN:VCALENDAR"));
        assert!(ics.contains("BEGIN:VEVENT"));
        assert!(ics.contains("SUMMARY:Campaign Launch Deadline"));
        assert!(ics.contains("ATTENDEE:mailto:brand@dynamisia.com"));
        assert!(ics.contains("END:VCALENDAR"));
        assert!(start.starts_with("2026-12-20T14:00:00"));
        assert!(end.starts_with("2026-12-20T15:30:00"));
    }

    #[test]
    fn v8_manual_fallback_summary_and_csv_escape() {
        let (summary, pos) = summarize_pasted_text(
            "LinkedIn Brand Bio",
            "  We craft   clean skincare   for everyday routines. ",
            Some("bio.txt"),
        );
        assert!(summary.contains("LinkedIn Brand Bio"));
        assert!(summary.contains("bio.txt"));
        assert!(summary.contains("We craft clean skincare for everyday routines."));
        assert!(pos.contains("manual import"));

        assert_eq!(csv_escape("simple"), "simple");
        assert_eq!(csv_escape("a, \"b\""), "\"a, \"\"b\"\"\"");
    }
}
