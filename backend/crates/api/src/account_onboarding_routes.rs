use crate::{
    ApiState, ensure_not_impersonating, error_response, extract_customer_cookie,
    issue_customer_session_response, resolve_customer_session,
};
use auth::{generate_recovery_codes, hash_password, verify_customer_cookie, verify_password};
use axum::{
    Json,
    extract::{Path, Query, State},
    http::{HeaderMap, HeaderName, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Duration, Utc};
use common::{AppError, new_uuid_v7, sha256_hex, under18_email_hmac};
use db::{AuditEventInput, append_audit_event};
use masking::mask_contacts;
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::Row;
use uuid::Uuid;

fn make_six_digit_code() -> String {
    let raw = new_uuid_v7().as_u128();
    let num = (raw % 900_000) + 100_000;
    format!("{:06}", num)
}

pub(crate) async fn issue_email_verify_code(
    pool: &sqlx::PgPool,
    user_id: Uuid,
    email: &str,
) -> Result<String, AppError> {
    let code = make_six_digit_code();
    let hash = sha256_hex(format!("verify:{}:{}", user_id, code).as_bytes());
    let expires = Utc::now() + Duration::hours(24);
    sqlx::query(
        "INSERT INTO auth_action_tokens (id, user_id, purpose, token_hash, payload, expires_at) \
         VALUES ($1,$2,'email_verify',$3,$4,$5)",
    )
    .bind(new_uuid_v7())
    .bind(user_id)
    .bind(&hash)
    .bind(json!({ "email": email }))
    .bind(expires)
    .execute(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;
    Ok(code)
}

// ============================================================================
// 1. Email Verification, Password Reset, Social Login & Invitations (B4, D-53)
// ============================================================================

#[derive(Deserialize, Default)]
pub struct VerifyEmailReq {
    pub code: Option<String>,
    pub token: Option<String>,
}

pub async fn verify_email(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<VerifyEmailReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let raw_input = req
        .code
        .as_deref()
        .or(req.token.as_deref())
        .map(str::trim)
        .unwrap_or("");
    if raw_input.is_empty() {
        return error_response(AppError::unprocessable(
            "missing_code",
            "please enter the verification code from your email",
        ));
    }

    let pool = &st.services.db.primary;
    let session = resolve_customer_session(&st, &headers, None).await.ok();

    let token_row = if let Some(ref view) = session {
        let scoped_hash = sha256_hex(format!("verify:{}:{}", view.user_id, raw_input).as_bytes());
        let plain_hash = sha256_hex(raw_input.as_bytes());
        sqlx::query(
            "SELECT id, user_id FROM auth_action_tokens \
             WHERE user_id = $1 AND purpose = 'email_verify' AND consumed_at IS NULL AND expires_at > now() \
               AND (token_hash = $2 OR token_hash = $3) \
             ORDER BY created_at DESC LIMIT 1",
        )
        .bind(view.user_id)
        .bind(&scoped_hash)
        .bind(&plain_hash)
        .fetch_optional(pool)
        .await
        .unwrap_or(None)
    } else {
        let plain_hash = sha256_hex(raw_input.as_bytes());
        sqlx::query(
            "SELECT id, user_id FROM auth_action_tokens \
             WHERE purpose = 'email_verify' AND consumed_at IS NULL AND expires_at > now() AND token_hash = $1 \
             ORDER BY created_at DESC LIMIT 1",
        )
        .bind(&plain_hash)
        .fetch_optional(pool)
        .await
        .unwrap_or(None)
    };

    let target_user_id = match token_row {
        Some(row) => {
            let tid: Uuid = row.get("id");
            let uid: Uuid = row.get("user_id");
            let _ = sqlx::query("UPDATE auth_action_tokens SET consumed_at = now() WHERE id = $1")
                .bind(tid)
                .execute(pool)
                .await;
            uid
        }
        None => {
            return error_response(AppError::unprocessable(
                "invalid_verification_code",
                "verification code is invalid or expired; request a new code and try again",
            ));
        }
    };

    if let Err(e) = sqlx::query(
        "UPDATE users SET email_verified = true, email_verified_at = COALESCE(email_verified_at, now()), \
         status = CASE WHEN status = 'pending_verification' THEN 'active' ELSE status END, updated_at = now() \
         WHERE id = $1",
    )
    .bind(target_user_id)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "email_verified": true,
        "user_id": target_user_id,
    }))
    .into_response()
}

pub async fn resend_verification(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let code = match issue_email_verify_code(&st.services.db.primary, view.user_id, &view.email).await {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let delivery = crate::email_sender::send_verification_email(&view.email, &code).await;

    let mut payload = json!({
        "status": "sent",
        "email": view.email,
        "email_delivered": delivery.delivered,
        "provider": delivery.provider,
        "cooldown_seconds": 60,
    });
    if st.services.config.env == "dev" && !delivery.delivered {
        payload["verification_hint"] = json!(code);
        payload["dev_code"] = json!(code);
    }
    Json(payload).into_response()
}

#[derive(Deserialize)]
pub struct PasswordResetRequestReq {
    pub email: String,
}

pub async fn request_password_reset(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<PasswordResetRequestReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let email = req.email.trim().to_ascii_lowercase();
    if email.is_empty() || !email.contains('@') {
        return error_response(AppError::unprocessable("invalid_email", "please enter a valid email address"));
    }

    let pool = &st.services.db.primary;
    let mut dev_token: Option<String> = None;
    if let Ok(Some(row)) = sqlx::query(
        "SELECT id, account_type FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL",
    )
    .bind(&email)
    .fetch_optional(pool)
    .await
    {
        let acct_type: String = row.get("account_type");
        if acct_type != "staff" {
            let uid: Uuid = row.get("id");
            let token = format!("rst-{}", new_uuid_v7());
            let hash = sha256_hex(token.as_bytes());
            let _ = sqlx::query(
                "INSERT INTO auth_action_tokens (id, user_id, purpose, token_hash, payload, expires_at) \
                 VALUES ($1,$2,'password_reset',$3,$4,$5)",
            )
            .bind(new_uuid_v7())
            .bind(uid)
            .bind(&hash)
            .bind(json!({ "email": email }))
            .bind(Utc::now() + Duration::hours(2))
            .execute(pool)
            .await;
            if st.services.config.env == "dev" {
                dev_token = Some(token);
            }
        }
    }

    let mut resp = json!({
        "status": "sent",
        "message": "Check your inbox. If an account matches that email, a reset token has been sent.",
    });
    if let Some(tok) = dev_token {
        resp["reset_hint"] = json!(tok);
    }
    Json(resp).into_response()
}

#[derive(Deserialize)]
pub struct PasswordResetConfirmReq {
    pub token: String,
    pub new_password: String,
}

pub async fn confirm_password_reset(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<PasswordResetConfirmReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let token_clean = req.token.trim();
    if token_clean.is_empty() {
        return error_response(AppError::unprocessable("missing_token", "reset token is required"));
    }
    let pw_hash = match hash_password(&req.new_password, false) {
        Ok(h) => h,
        Err(e) => return error_response(e),
    };

    let pool = &st.services.db.primary;
    let hash = sha256_hex(token_clean.as_bytes());
    let row = match sqlx::query(
        "SELECT id, user_id FROM auth_action_tokens \
         WHERE purpose = 'password_reset' AND token_hash = $1 AND consumed_at IS NULL AND expires_at > now()",
    )
    .bind(&hash)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => {
            return error_response(AppError::unprocessable(
                "invalid_reset_token",
                "reset link or code is invalid or expired",
            ));
        }
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let tid: Uuid = row.get("id");
    let uid: Uuid = row.get("user_id");

    let mut tx = match pool.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO local_user_credentials (user_id, password_hash, updated_at) VALUES ($1,$2,now()) \
         ON CONFLICT (user_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = now()",
    )
    .bind(uid)
    .bind(&pw_hash)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = sqlx::query("UPDATE auth_action_tokens SET consumed_at = now() WHERE id = $1")
        .bind(tid)
        .execute(&mut *tx)
        .await;

    let _ = sqlx::query("UPDATE user_sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL")
        .bind(uid)
        .execute(&mut *tx)
        .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    issue_customer_session_response(&st, uid, StatusCode::OK).await
}

#[derive(Deserialize)]
pub struct SocialLoginReq {
    pub provider: String, // "google" | "linkedin"
    pub email: String,
    pub full_name: Option<String>,
    pub role: Option<String>, // "brand" | "agency" | "creator"
    pub company_name: Option<String>,
    pub terms_accepted: Option<bool>,
    pub age_confirmed_18_plus: Option<bool>,
}

pub async fn auth_social(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<SocialLoginReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if !st.services.config.feature_flags.social_login {
        return error_response(AppError::forbidden(
            "social_login_disabled",
            "Social login is disabled for v1; sign in with email and password",
        ));
    }
    let provider = req.provider.trim().to_ascii_lowercase();
    if !matches!(provider.as_str(), "google" | "linkedin") {
        return error_response(AppError::unprocessable(
            "unsupported_provider",
            "provider must be google or linkedin",
        ));
    }
    let pool = &st.services.db.primary;
    let enabled: bool = sqlx::query_scalar(
        "SELECT enabled FROM feature_flags WHERE key = 'feature_social_login'",
    )
    .fetch_optional(pool)
    .await
    .unwrap_or(None)
    .unwrap_or(false);
    if !enabled {
        return error_response(AppError::forbidden(
            "social_login_disabled",
            "Social login is disabled for v1; sign in with email and password",
        ));
    }

    let email = req.email.trim().to_ascii_lowercase();
    if email.is_empty() || !email.contains('@') {
        return error_response(AppError::unprocessable(
            "invalid_email",
            "please enter a valid email address",
        ));
    }

    if let Ok(Some(row)) = sqlx::query(
        "SELECT id, account_type, status FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL",
    )
    .bind(&email)
    .fetch_optional(pool)
    .await
    {
        let acct_type: String = row.get("account_type");
        if acct_type == "staff" {
            return error_response(AppError::forbidden(
                "staff_social_login_blocked",
                "staff accounts cannot use Google or LinkedIn sign-in; use email, password, and 2FA on the Back Office",
            ));
        }
        let status: String = row.get("status");
        if status == "suspended" || status == "banned" || status == "closed" {
            return error_response(AppError::forbidden("account_inactive", "this account is not active"));
        }
        let uid: Uuid = row.get("id");
        let _ = sqlx::query(
            "UPDATE users SET email_verified = true, email_verified_at = COALESCE(email_verified_at, now()), updated_at = now() WHERE id = $1",
        )
        .bind(uid)
        .execute(pool)
        .await;
        return issue_customer_session_response(&st, uid, StatusCode::OK).await;
    }

    // First-time social sign-in requires explicit role and consent ticks (ACC-006, D-53)
    let Some(role_raw) = req.role.as_deref().map(str::trim).filter(|s| !s.is_empty()) else {
        return error_response(AppError::unprocessable(
            "social_role_required",
            "please choose brand, agency, or creator and accept Terms to finish creating your account",
        ));
    };
    if req.terms_accepted != Some(true) {
        return error_response(AppError::unprocessable(
            "terms_required",
            "please accept the Dynamisia Terms of Service and Privacy Policy",
        ));
    }
    let account_type = match role_raw {
        "brand" | "agency" => "brand_user",
        "creator" => "creator",
        _ => {
            return error_response(AppError::unprocessable(
                "invalid_role",
                "role must be brand, agency, or creator",
            ));
        }
    };
    if role_raw == "creator" {
        if req.age_confirmed_18_plus != Some(true) {
            return error_response(AppError::forbidden(
                "under_18_blocked",
                "creators on Dynamisia must confirm they are 18 or older",
            ));
        }
        let plain_sha = sha256_hex(email.as_bytes());
        let keyed_sha = under18_email_hmac(&st.services.config.under18_hmac_key, &email);
        let blocked: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM under_18_blocklist WHERE (email_hmac = $1 OR email_hmac = $2) AND retain_until >= CURRENT_DATE)",
        )
        .bind(&plain_sha)
        .bind(&keyed_sha)
        .fetch_one(pool)
        .await
        .unwrap_or(false);
        if blocked {
            return error_response(AppError::forbidden(
                "under_18_blocked",
                "registration cannot proceed for this email address",
            ));
        }
    }

    let fallback_name = email.split('@').next().unwrap_or("Member");
    let display_name = req
        .full_name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(fallback_name);
    let first_name = display_name.split_whitespace().next().unwrap_or(display_name);
    let uid = new_uuid_v7();

    let mut tx = match pool.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified, email_verified_at) \
         VALUES ($1,$2,$3,$4,$5,$6,true,now())",
    )
    .bind(uid)
    .bind(format!("{}-{}", provider, uid))
    .bind(&email)
    .bind(account_type)
    .bind(first_name)
    .bind(display_name)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    if role_raw == "brand" {
        let wid = new_uuid_v7();
        let wname = req
            .company_name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(display_name);
        let _ = sqlx::query("INSERT INTO workspaces (id, name) VALUES ($1,$2)")
            .bind(wid)
            .bind(wname)
            .execute(&mut *tx)
            .await;
        let _ = sqlx::query(
            "INSERT INTO memberships (id, workspace_id, user_id, role) VALUES ($1,$2,$3,'owner')",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(uid)
        .execute(&mut *tx)
        .await;
    } else if role_raw == "agency" {
        // Y2 / AGS-001: NO auto-created client workspace!
        let aid = new_uuid_v7();
        let ag_name = req
            .company_name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(display_name);
        let _ = sqlx::query("INSERT INTO agencies (id, name) VALUES ($1,$2)")
            .bind(aid)
            .bind(ag_name)
            .execute(&mut *tx)
            .await;
        let _ = sqlx::query(
            "INSERT INTO agency_members (id, agency_id, user_id, role) VALUES ($1,$2,$3,'agency_owner')",
        )
        .bind(new_uuid_v7())
        .bind(aid)
        .bind(uid)
        .execute(&mut *tx)
        .await;
    } else {
        // B1: draft status, payouts_active = false
        let _ = sqlx::query(
            "INSERT INTO creator_profiles (id, user_id, short_name, verification_status, payouts_active, age_18_confirmed_at) \
             VALUES ($1,$2,$3,'draft',false,now())",
        )
        .bind(new_uuid_v7())
        .bind(uid)
        .bind(display_name)
        .execute(&mut *tx)
        .await;
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    issue_customer_session_response(&st, uid, StatusCode::CREATED).await
}

pub async fn get_invitation_preview(
    State(st): State<ApiState>,
    Path(token): Path<String>,
) -> Response {
    let hash = sha256_hex(token.trim().as_bytes());
    let row = sqlx::query(
        "SELECT t.id, t.purpose, t.payload, t.expires_at, t.consumed_at, u.display_name AS inviter_name \
         FROM auth_action_tokens t JOIN users u ON u.id = t.user_id \
         WHERE t.token_hash = $1 AND t.purpose IN ('workspace_invite','agency_invite')",
    )
    .bind(&hash)
    .fetch_optional(&st.services.db.primary)
    .await
    .unwrap_or(None);

    let Some(r) = row else {
        return error_response(AppError::not_found("invitation link not found or expired"));
    };
    let consumed: Option<DateTime<Utc>> = r.get("consumed_at");
    let expires: DateTime<Utc> = r.get("expires_at");
    if consumed.is_some() || expires <= Utc::now() {
        return error_response(AppError::conflict(
            "invitation_expired",
            "this invitation has already been used or expired",
        ));
    }

    Json(json!({
        "purpose": r.get::<String, _>("purpose"),
        "inviter_name": r.get::<String, _>("inviter_name"),
        "payload": r.get::<Value, _>("payload"),
        "expires_at": expires,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct AcceptInvitationReq {
    pub token: String,
    pub decision: Option<String>, // "accept" | "decline"
    pub display_name: Option<String>,
    pub password: Option<String>,
}

pub async fn accept_invitation(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<AcceptInvitationReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let hash = sha256_hex(req.token.trim().as_bytes());
    let pool = &st.services.db.primary;
    let row = match sqlx::query(
        "SELECT id, purpose, payload, expires_at, consumed_at \
         FROM auth_action_tokens \
         WHERE token_hash = $1 AND purpose IN ('workspace_invite','agency_invite')",
    )
    .bind(&hash)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("invitation not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let tid: Uuid = row.get("id");
    let consumed: Option<DateTime<Utc>> = row.get("consumed_at");
    let expires: DateTime<Utc> = row.get("expires_at");
    if consumed.is_some() || expires <= Utc::now() {
        return error_response(AppError::conflict(
            "invitation_expired",
            "invitation already used or expired",
        ));
    }

    if req.decision.as_deref() == Some("decline") {
        let _ = sqlx::query("UPDATE auth_action_tokens SET consumed_at = now() WHERE id = $1")
            .bind(tid)
            .execute(pool)
            .await;
        return Json(json!({ "status": "declined" })).into_response();
    }

    let purpose: String = row.get("purpose");
    let payload: Value = row.get("payload");
    let invite_email = payload
        .get("email")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    let role = payload
        .get("role")
        .and_then(|v| v.as_str())
        .unwrap_or("manager");

    let session_uid = resolve_customer_session(&st, &headers, None)
        .await
        .ok()
        .map(|v| v.user_id);

    let mut tx = match pool.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let uid: Uuid = if let Some(u) = session_uid {
        u
    } else if let Some(existing_id) = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL",
    )
    .bind(&invite_email)
    .fetch_optional(&mut *tx)
    .await
    .unwrap_or(None)
    {
        if let Some(ref pw) = req.password {
            if !pw.is_empty() {
                let pw_hash = match hash_password(pw, false) {
                    Ok(h) => h,
                    Err(e) => return error_response(e),
                };
                let _ = sqlx::query(
                    "INSERT INTO local_user_credentials (user_id, password_hash, updated_at) VALUES ($1,$2,now()) \
                     ON CONFLICT (user_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = now()",
                )
                .bind(existing_id)
                .bind(&pw_hash)
                .execute(&mut *tx)
                .await;
            }
        }
        existing_id
    } else {
        let Some(ref pw) = req.password else {
            return error_response(AppError::unprocessable(
                "password_required",
                "please choose a password (12+ characters) to activate your invited account",
            ));
        };
        let pw_hash = match hash_password(pw, false) {
            Ok(h) => h,
            Err(e) => return error_response(e),
        };
        let new_uid = new_uuid_v7();
        let dname = req
            .display_name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&invite_email);
        let fname = dname.split_whitespace().next().unwrap_or("Member");
        if let Err(e) = sqlx::query(
            "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified, email_verified_at) \
             VALUES ($1,$2,$3,'brand_user',$4,$5,true,now())",
        )
        .bind(new_uid)
        .bind(format!("invite-{}", new_uid))
        .bind(&invite_email)
        .bind(fname)
        .bind(dname)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
        let _ = sqlx::query("INSERT INTO local_user_credentials (user_id, password_hash) VALUES ($1,$2)")
            .bind(new_uid)
            .bind(&pw_hash)
            .execute(&mut *tx)
            .await;
        new_uid
    };

    if purpose == "workspace_invite" {
        if let Some(wid) = payload
            .get("workspace_id")
            .and_then(|v| v.as_str())
            .and_then(|s| Uuid::parse_str(s).ok())
        {
            let clean_role = if matches!(role, "owner" | "manager" | "finance" | "reviewer" | "viewer") {
                role
            } else {
                "manager"
            };
            let _ = sqlx::query(
                "INSERT INTO memberships (id, workspace_id, user_id, role, status) VALUES ($1,$2,$3,$4,'active') \
                 ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = EXCLUDED.role, status = 'active', updated_at = now()",
            )
            .bind(new_uuid_v7())
            .bind(wid)
            .bind(uid)
            .bind(clean_role)
            .execute(&mut *tx)
            .await;
        }
    } else if purpose == "agency_invite" {
        if let Some(aid) = payload
            .get("agency_id")
            .and_then(|v| v.as_str())
            .and_then(|s| Uuid::parse_str(s).ok())
        {
            let clean_role = if matches!(
                role,
                "agency_owner" | "agency_manager" | "agency_finance" | "agency_viewer"
            ) {
                role
            } else {
                "agency_manager"
            };
            let _ = sqlx::query(
                "INSERT INTO agency_members (id, agency_id, user_id, role, status) VALUES ($1,$2,$3,$4,'active') \
                 ON CONFLICT (agency_id, user_id) DO UPDATE SET role = EXCLUDED.role, status = 'active'",
            )
            .bind(new_uuid_v7())
            .bind(aid)
            .bind(uid)
            .bind(clean_role)
            .execute(&mut *tx)
            .await;
        }
    }

    let _ = sqlx::query("UPDATE auth_action_tokens SET consumed_at = now() WHERE id = $1")
        .bind(tid)
        .execute(&mut *tx)
        .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    issue_customer_session_response(&st, uid, StatusCode::OK).await
}

// ============================================================================
// 2. Role Onboarding Forms: Brand, Agency, Creator (B4, ONB-001, D-47, D-09)
// ============================================================================

#[derive(Deserialize)]
pub struct BrandOnboardingReq {
    pub name: Option<String>,
    pub website_url: Option<String>,
    pub industry: Option<String>,
    pub company_stage: Option<String>,
    pub country: Option<String>,
    pub time_zone: Option<String>,
    pub currency: Option<String>,
    pub vat_id: Option<String>,
    pub legal_entity_name: Option<String>,
    pub description: Option<String>,
    pub product_summary: Option<String>,
    pub target_audience: Option<String>,
    pub tone_of_voice: Option<String>,
}

pub async fn submit_brand_onboarding(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<BrandOnboardingReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let Some(wid) = view.workspace_id else {
        return error_response(AppError::not_found("no brand workspace found"));
    };
    let pool = &st.services.db.primary;
    let size_tier = match req.company_stage.as_deref().unwrap_or("small") {
        "solo" => "solo",
        "mid" | "growth" => "mid",
        "enterprise" => "enterprise",
        _ => "small",
    };
    let country = req
        .country
        .as_deref()
        .map(str::trim)
        .filter(|c| c.len() == 2)
        .map(|c| c.to_ascii_uppercase())
        .unwrap_or_else(|| "PT".into());
    let currency = req
        .currency
        .as_deref()
        .filter(|c| matches!(*c, "EUR" | "USD" | "GBP"))
        .unwrap_or("EUR");

    if let Err(e) = sqlx::query(
        "UPDATE workspaces SET \
           name = COALESCE($1, name), \
           industry = COALESCE($2, industry), \
           size_tier = $3, \
           country = $4, \
           default_currency = $5, \
           time_zone = COALESCE($6, time_zone), \
           onboarding_completed_at = COALESCE(onboarding_completed_at, now()), \
           updated_at = now() \
         WHERE id = $7",
    )
    .bind(req.name.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(req.industry.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(size_tier)
    .bind(&country)
    .bind(currency)
    .bind(req.time_zone.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(wid)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let mut steps = 2i32;
    for opt in [&req.website_url, &req.description, &req.tone_of_voice] {
        if opt.as_deref().map(|s| !s.trim().is_empty()).unwrap_or(false) {
            steps += 1;
        }
    }

    let _ = sqlx::query(
        "INSERT INTO brand_profiles (workspace_id, website, description, tone_of_voice, completion_steps, updated_at) \
         VALUES ($1,$2,$3,$4,$5,now()) \
         ON CONFLICT (workspace_id) DO UPDATE SET \
           website = COALESCE(EXCLUDED.website, brand_profiles.website), \
           description = COALESCE(EXCLUDED.description, brand_profiles.description), \
           tone_of_voice = COALESCE(EXCLUDED.tone_of_voice, brand_profiles.tone_of_voice), \
           completion_steps = GREATEST(EXCLUDED.completion_steps, brand_profiles.completion_steps), \
           updated_at = now()",
    )
    .bind(wid)
    .bind(&req.website_url)
    .bind(&req.description)
    .bind(&req.tone_of_voice)
    .bind(steps)
    .execute(pool)
    .await;

    let _ = sqlx::query(
        "INSERT INTO brand_monthly_budgets (workspace_id, vat_number, legal_entity_name, product_summary, target_audience, updated_at) \
         VALUES ($1,$2,$3,$4,$5,now()) \
         ON CONFLICT (workspace_id) DO UPDATE SET \
           vat_number = COALESCE(NULLIF($2,''), brand_monthly_budgets.vat_number), \
           legal_entity_name = COALESCE(NULLIF($3,''), brand_monthly_budgets.legal_entity_name), \
           product_summary = COALESCE(NULLIF($4,''), brand_monthly_budgets.product_summary), \
           target_audience = COALESCE(NULLIF($5,''), brand_monthly_budgets.target_audience), \
           updated_at = now()",
    )
    .bind(wid)
    .bind(req.vat_id.as_deref().unwrap_or("").trim())
    .bind(req.legal_entity_name.as_deref().or(req.name.as_deref()).unwrap_or("").trim())
    .bind(req.product_summary.as_deref().unwrap_or("").trim())
    .bind(req.target_audience.as_deref().unwrap_or("").trim())
    .execute(pool)
    .await;

    Json(json!({
        "workspace_id": wid,
        "onboarding_completed": true,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct AgencyOnboardingReq {
    pub name: Option<String>,
    pub website: Option<String>,
    pub country: Option<String>,
    pub time_zone: Option<String>,
    pub currency: Option<String>,
    pub team_size: Option<String>,
    pub contact_name: Option<String>,
    pub contact_email: Option<String>,
    pub typical_clients_band: Option<String>,
    pub focus_niches: Option<Vec<String>>,
    pub services: Option<Vec<String>>,
}

pub async fn submit_agency_onboarding(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<AgencyOnboardingReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let Some(aid) = view.agency_id else {
        return error_response(AppError::forbidden("agency_required", "agency account required"));
    };
    let country = req
        .country
        .as_deref()
        .map(str::trim)
        .filter(|c| c.len() == 2)
        .map(|c| c.to_ascii_uppercase())
        .unwrap_or_else(|| "PT".into());
    let currency = req
        .currency
        .as_deref()
        .filter(|c| matches!(*c, "EUR" | "USD" | "GBP"))
        .unwrap_or("EUR");
    let services = req
        .services
        .or(req.focus_niches)
        .unwrap_or_default();

    if let Err(e) = sqlx::query(
        "UPDATE agencies SET \
           name = COALESCE($1, name), \
           website = COALESCE($2, website), \
           country = $3, \
           default_currency = $4, \
           time_zone = COALESCE($5, time_zone), \
           team_size = COALESCE($6, team_size), \
           contact_name = COALESCE($7, contact_name), \
           contact_email = COALESCE($8, contact_email), \
           typical_clients_band = COALESCE($9, typical_clients_band), \
           services = $10, \
           onboarding_completed_at = COALESCE(onboarding_completed_at, now()), \
           updated_at = now() \
         WHERE id = $11",
    )
    .bind(req.name.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(req.website.as_deref().map(str::trim))
    .bind(&country)
    .bind(currency)
    .bind(req.time_zone.as_deref().map(str::trim))
    .bind(req.team_size.as_deref().map(str::trim))
    .bind(req.contact_name.as_deref().map(str::trim))
    .bind(req.contact_email.as_deref().map(str::trim))
    .bind(req.typical_clients_band.as_deref().map(str::trim))
    .bind(&services)
    .bind(aid)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "agency_id": aid,
        "onboarding_completed": true,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct SocialLinkInput {
    pub platform: String,
    pub handle: String,
    pub url: String,
}

#[derive(Deserialize)]
pub struct ShippingAddressInput {
    pub recipient_name: String,
    pub street_line1: String,
    pub street_line2: Option<String>,
    pub city: String,
    pub postal_code: String,
    pub country: String,
    pub phone: String,
}

#[derive(Deserialize)]
pub struct CreatorOnboardingReq {
    pub short_name: Option<String>,
    pub legal_first_name: Option<String>,
    pub legal_surname: Option<String>,
    pub handle: Option<String>,
    pub bio: Option<String>,
    pub city: Option<String>,
    pub country: Option<String>,
    pub languages: Option<Vec<String>>,
    pub niches: Option<Vec<String>>,
    pub formats: Option<Vec<String>>,
    pub capabilities: Option<Vec<String>>,
    pub starting_fee_minor: Option<i64>,
    pub turnaround_days: Option<i32>,
    pub usage_rights_12m_minor: Option<i64>,
    pub social_links: Option<Vec<SocialLinkInput>>,
    pub shipping_address: Option<ShippingAddressInput>,
}

pub async fn submit_creator_onboarding_profile(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreatorOnboardingReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let Some(creator_id) = view.creator_id else {
        return error_response(AppError::forbidden("creator_required", "creator account required"));
    };

    let pool = &st.services.db.primary;
    let mut tx = match pool.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let masked_bio = req
        .bio
        .as_deref()
        .map(|b| mask_contacts(b.trim(), None).masked_text);
    let country = req
        .country
        .as_deref()
        .map(str::trim)
        .filter(|c| c.len() == 2)
        .map(|c| c.to_ascii_uppercase());

    if let Err(e) = sqlx::query(
        "UPDATE creator_profiles SET \
           short_name = COALESCE($1, short_name), \
           legal_first_name = COALESCE($2, legal_first_name), \
           legal_surname = COALESCE($3, legal_surname), \
           handle = COALESCE($4, handle), \
           bio = COALESCE($5, bio), \
           city = COALESCE($6, city), \
           country = COALESCE($7, country), \
           languages = COALESCE($8, languages), \
           niches = COALESCE($9, niches), \
           formats = COALESCE($10, formats), \
           capabilities = COALESCE($11, capabilities), \
           starting_fee_minor = COALESCE($12, starting_fee_minor), \
           turnaround_days = COALESCE($13, turnaround_days), \
           onboarding_completed_at = COALESCE(onboarding_completed_at, now()), \
           verification_status = CASE WHEN verification_status = 'draft' AND COALESCE($5, bio) <> '' THEN 'pending_review' ELSE verification_status END, \
           updated_at = now() \
         WHERE id = $14",
    )
    .bind(req.short_name.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(req.legal_first_name.as_deref().map(str::trim))
    .bind(req.legal_surname.as_deref().map(str::trim))
    .bind(req.handle.as_deref().map(str::trim))
    .bind(masked_bio.as_deref())
    .bind(req.city.as_deref().map(str::trim))
    .bind(country.as_deref())
    .bind(req.languages.as_deref())
    .bind(req.niches.as_deref())
    .bind(req.formats.as_deref())
    .bind(req.capabilities.as_deref())
    .bind(req.starting_fee_minor.map(|v| v.max(5_000)))
    .bind(req.turnaround_days.map(|v| v.clamp(1, 30)))
    .bind(creator_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    // Idempotent +15 Dyna Stars Newcomer Welcome Grant on creator onboarding
    let _ = sqlx::query(
        "INSERT INTO dyna_stars_ledger \
         (id, creator_id, source_type, source_id, label, stars_delta, remaining_stars, earned_at, expires_at, status, note) \
         VALUES ($1, $2, 'welcome_bonus', 'onboarding_welcome', 'Newcomer Welcome Grant', 15, 15, now(), now() + interval '6 months', 'active', \
                 'Automatic +15 Dyna Stars newcomer welcome grant (valid 6 months)') \
         ON CONFLICT (creator_id, source_type, source_id) DO NOTHING",
    )
    .bind(new_uuid_v7())
    .bind(creator_id)
    .execute(&mut *tx)
    .await;

    // Auto-compute 3m (0.6x), 6m (0.8x), 12m (1.0x), perpetual (1.5x) tiers for paid_social (D-09)
    if let Some(base12) = req.usage_rights_12m_minor {
        let base = base12.max(0);
        let tiers = [
            ("3m", ((base as f64) * 0.6).round() as i64),
            ("6m", ((base as f64) * 0.8).round() as i64),
            ("12m", base),
            ("perpetual", ((base as f64) * 1.5).round() as i64),
        ];
        for (term, amt) in tiers {
            let _ = sqlx::query(
                "INSERT INTO creator_usage_rights_rates (id, creator_id, right_kind, offered, max_term, term, amount_minor, currency, updated_at) \
                 VALUES ($1,$2,'paid_social',true,'perpetual',$3,$4,'EUR',now()) \
                 ON CONFLICT (creator_id, right_kind, term) DO UPDATE \
                 SET offered = true, amount_minor = EXCLUDED.amount_minor, updated_at = now()",
            )
            .bind(new_uuid_v7())
            .bind(creator_id)
            .bind(term)
            .bind(amt)
            .execute(&mut *tx)
            .await;
        }
    }

    if let Some(ref socials) = req.social_links {
        for s in socials {
            if s.handle.trim().is_empty() && s.url.trim().is_empty() {
                continue;
            }
            let plat = s.platform.trim().to_ascii_lowercase();
            let valid_plat = if matches!(
                plat.as_str(),
                "tiktok" | "instagram" | "youtube" | "facebook" | "linkedin" | "x" | "pinterest" | "snapchat"
            ) {
                plat
            } else {
                "other".into()
            };
            let _ = sqlx::query(
                "INSERT INTO creator_social_profiles (id, creator_id, platform, handle_encrypted, url_encrypted) \
                 VALUES ($1,$2,$3,$4,$5)",
            )
            .bind(new_uuid_v7())
            .bind(creator_id)
            .bind(&valid_plat)
            .bind(s.handle.trim().as_bytes())
            .bind(s.url.trim().as_bytes())
            .execute(&mut *tx)
            .await;
        }
    }

    if let Some(ref addr) = req.shipping_address {
        if !addr.street_line1.trim().is_empty() {
            let ac = if addr.country.trim().len() == 2 {
                addr.country.trim().to_ascii_uppercase()
            } else {
                "PT".into()
            };
            let _ = sqlx::query(
                "INSERT INTO creator_private_addresses \
                 (id, creator_id, recipient_name_encrypted, street_line1_encrypted, street_line2_encrypted, \
                  city_encrypted, postal_code_encrypted, country, phone_encrypted, updated_at) \
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now()) \
                 ON CONFLICT (creator_id) DO UPDATE SET \
                   recipient_name_encrypted = EXCLUDED.recipient_name_encrypted, \
                   street_line1_encrypted = EXCLUDED.street_line1_encrypted, \
                   street_line2_encrypted = EXCLUDED.street_line2_encrypted, \
                   city_encrypted = EXCLUDED.city_encrypted, \
                   postal_code_encrypted = EXCLUDED.postal_code_encrypted, \
                   country = EXCLUDED.country, \
                   phone_encrypted = EXCLUDED.phone_encrypted, \
                   updated_at = now()",
            )
            .bind(new_uuid_v7())
            .bind(creator_id)
            .bind(addr.recipient_name.trim().as_bytes())
            .bind(addr.street_line1.trim().as_bytes())
            .bind(addr.street_line2.as_deref().map(|s| s.trim().as_bytes()))
            .bind(addr.city.trim().as_bytes())
            .bind(addr.postal_code.trim().as_bytes())
            .bind(&ac)
            .bind(addr.phone.trim().as_bytes())
            .execute(&mut *tx)
            .await;
        }
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "creator_id": creator_id,
        "onboarding_completed": true,
    }))
    .into_response()
}

// ============================================================================
// 3. Account Security, GDPR, Push Alerts, Access Requests, Team Insights, Agency Billing
// ============================================================================

#[derive(Deserialize)]
pub struct ChangePasswordReq {
    pub current_password: String,
    pub new_password: String,
}

pub async fn change_account_password(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<ChangePasswordReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let stored: Option<String> = sqlx::query_scalar(
        "SELECT password_hash FROM local_user_credentials WHERE user_id = $1",
    )
    .bind(view.user_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);

    if let Some(ref cur_hash) = stored {
        if !verify_password(&req.current_password, cur_hash) {
            return error_response(AppError::unauthorized(
                "invalid_current_password",
                "current password does not match",
            ));
        }
    }

    let new_hash = match hash_password(&req.new_password, false) {
        Ok(h) => h,
        Err(e) => return error_response(e),
    };
    let current_sid = extract_customer_cookie(&headers)
        .and_then(|c| verify_customer_cookie(&st.services.config.content_token_hmac_key, &c).ok());

    let _ = sqlx::query(
        "INSERT INTO local_user_credentials (user_id, password_hash, updated_at) VALUES ($1,$2,now()) \
         ON CONFLICT (user_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = now()",
    )
    .bind(view.user_id)
    .bind(&new_hash)
    .execute(pool)
    .await;

    if let Some(sid) = current_sid {
        let _ = sqlx::query(
            "UPDATE user_sessions SET revoked_at = now() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL",
        )
        .bind(view.user_id)
        .bind(sid)
        .execute(pool)
        .await;
    }

    Json(json!({ "status": "password_updated" })).into_response()
}

/// Hardened MFA challenge verifier enforcing:
/// 1. Per-user 5-attempt -> 15-minute brute-force lockout (`locked_until`).
/// 2. Strict single-use RFC 6238 TOTP replay protection (`last_used_step`).
/// 3. Optional single-use Argon2id recovery code fallback (`used_at IS NULL`).
pub(crate) async fn verify_user_mfa_challenge(
    pool: &sqlx::PgPool,
    user_id: Uuid,
    raw_code: &str,
    allow_unverified: bool,
) -> Result<(), AppError> {
    let row = sqlx::query(
        "SELECT secret_base32, verified_at, last_used_step, failed_attempts, locked_until \
         FROM user_totp_factors WHERE user_id = $1",
    )
    .bind(user_id)
    .fetch_optional(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?
    .ok_or_else(|| {
        AppError::bad_request(
            "mfa_setup_not_started",
            "Start 2FA setup first to generate a QR code and setup key.",
        )
    })?;

    let verified_at: Option<DateTime<Utc>> = row.get("verified_at");
    if !allow_unverified && verified_at.is_none() {
        return Err(AppError::bad_request(
            "mfa_not_verified",
            "Two-factor authentication is not verified for this account.",
        ));
    }

    let locked_until: Option<DateTime<Utc>> = row.get("locked_until");
    if let Some(until) = locked_until {
        if until > Utc::now() {
            return Err(AppError::new(
                StatusCode::TOO_MANY_REQUESTS,
                "mfa_locked",
                "Too Many Requests",
                "Too many failed 2FA attempts. Please wait 15 minutes before trying again.",
            ));
        }
    }

    let secret_base32: String = row.get("secret_base32");
    let last_used_step: Option<i64> = row.get("last_used_step");
    let failed_attempts: i32 = row.get("failed_attempts");
    let trimmed = raw_code.trim();
    let now_unix = Utc::now().timestamp().max(0) as u64;

    if let Some(matched_step) =
        crate::totp_qr::verify_totp_code_strict(&secret_base32, trimmed, now_unix, last_used_step)
    {
        let _ = sqlx::query(
            "UPDATE user_totp_factors \
             SET last_used_step = GREATEST(COALESCE(last_used_step, -1), $1), \
                 failed_attempts = 0, \
                 locked_until = NULL, \
                 updated_at = now() \
             WHERE user_id = $2",
        )
        .bind(matched_step)
        .bind(user_id)
        .execute(pool)
        .await;
        return Ok(());
    }

    // Recovery code fallback (only after enrollment is active, strictly single-use)
    if !allow_unverified && trimmed.len() >= 10 {
        let rc_rows = sqlx::query(
            "SELECT id, code_hash FROM user_recovery_codes \
             WHERE user_id = $1 AND used_at IS NULL",
        )
        .bind(user_id)
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        for rc in rc_rows {
            let rc_id: Uuid = rc.get("id");
            let rc_hash: String = rc.get("code_hash");
            if verify_password(trimmed, &rc_hash) {
                let consumed = sqlx::query(
                    "UPDATE user_recovery_codes SET used_at = now() \
                     WHERE id = $1 AND used_at IS NULL",
                )
                .bind(rc_id)
                .execute(pool)
                .await
                .map(|r| r.rows_affected() > 0)
                .unwrap_or(false);
                if consumed {
                    let _ = sqlx::query(
                        "UPDATE user_totp_factors \
                         SET failed_attempts = 0, locked_until = NULL, updated_at = now() \
                         WHERE user_id = $1",
                    )
                    .bind(user_id)
                    .execute(pool)
                    .await;
                    return Ok(());
                }
            }
        }
    }

    let next_attempts = failed_attempts.saturating_add(1);
    if next_attempts >= 5 {
        let _ = sqlx::query(
            "UPDATE user_totp_factors \
             SET failed_attempts = $1, locked_until = now() + interval '15 minutes', updated_at = now() \
             WHERE user_id = $2",
        )
        .bind(next_attempts)
        .bind(user_id)
        .execute(pool)
        .await;
        return Err(AppError::new(
            StatusCode::TOO_MANY_REQUESTS,
            "mfa_locked",
            "Too Many Requests",
            "Too many failed 2FA attempts. Account 2FA verification is locked for 15 minutes.",
        ));
    }

    let _ = sqlx::query(
        "UPDATE user_totp_factors SET failed_attempts = $1, updated_at = now() WHERE user_id = $2",
    )
    .bind(next_attempts)
    .bind(user_id)
    .execute(pool)
    .await;

    Err(AppError::bad_request(
        "invalid_totp_code",
        "Invalid or already-used 6-digit authenticator code. Please try the next code in your authenticator app.",
    ))
}

pub async fn enroll_account_2fa(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    // Prevent silent rotation/overwrite of an already-enrolled active TOTP secret
    let already_enrolled: bool =
        sqlx::query_scalar("SELECT mfa_enrolled FROM users WHERE id = $1")
            .bind(view.user_id)
            .fetch_optional(pool)
            .await
            .ok()
            .flatten()
            .unwrap_or(false);
    if already_enrolled {
        return error_response(AppError::conflict(
            "mfa_already_enrolled",
            "Two-factor authentication is already active. Verify and disable it first to rotate your authenticator.",
        ));
    }

    let secret_base32 = crate::totp_qr::generate_totp_secret_base32();
    let otpauth_uri = crate::totp_qr::build_otpauth_uri(&view.email, &secret_base32);
    let qr_svg_data_uri = crate::totp_qr::render_qr_svg_data_uri(&otpauth_uri);

    if let Err(e) = sqlx::query(
        "INSERT INTO user_totp_factors (user_id, secret_base32, verified_at, last_used_step, failed_attempts, locked_until, created_at, updated_at) \
         VALUES ($1, $2, NULL, NULL, 0, NULL, now(), now()) \
         ON CONFLICT (user_id) DO UPDATE SET \
           secret_base32 = EXCLUDED.secret_base32, \
           verified_at = NULL, \
           last_used_step = NULL, \
           failed_attempts = 0, \
           locked_until = NULL, \
           updated_at = now()",
    )
    .bind(view.user_id)
    .bind(&secret_base32)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "pending_verification": true,
        "mfa_enrolled": false,
        "secret_base32": secret_base32,
        "otpauth_uri": otpauth_uri,
        "qr_svg_data_uri": qr_svg_data_uri,
        "issuer": "Dynamisia",
        "account_email": view.email,
        "recovery_codes": [],
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct Verify2faReq {
    pub code: String,
}

pub async fn verify_account_2fa(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<Verify2faReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    if let Err(e) = verify_user_mfa_challenge(pool, view.user_id, &req.code, true).await {
        return error_response(e);
    }

    let codes = match generate_recovery_codes() {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let _ = sqlx::query("DELETE FROM user_recovery_codes WHERE user_id = $1")
        .bind(view.user_id)
        .execute(pool)
        .await;
    let mut plain_codes = Vec::with_capacity(codes.len());
    for (plain, hash) in codes {
        plain_codes.push(plain);
        let _ = sqlx::query(
            "INSERT INTO user_recovery_codes (id, user_id, code_hash) VALUES ($1,$2,$3)",
        )
        .bind(new_uuid_v7())
        .bind(view.user_id)
        .bind(&hash)
        .execute(pool)
        .await;
    }
    let _ = sqlx::query(
        "UPDATE user_totp_factors SET verified_at = now(), updated_at = now() WHERE user_id = $1",
    )
    .bind(view.user_id)
    .execute(pool)
    .await;
    let _ = sqlx::query("UPDATE users SET mfa_enrolled = true, updated_at = now() WHERE id = $1")
        .bind(view.user_id)
        .execute(pool)
        .await;

    Json(json!({
        "mfa_enrolled": true,
        "recovery_codes": plain_codes,
    }))
    .into_response()
}

#[derive(Deserialize, Default)]
pub struct Disable2faReq {
    #[serde(default)]
    pub code: String,
}

pub async fn disable_account_2fa(
    State(st): State<ApiState>,
    headers: HeaderMap,
    payload: Option<Json<Disable2faReq>>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let code = payload.map(|Json(p)| p.code).unwrap_or_default();
    if code.trim().is_empty() {
        return error_response(AppError::bad_request(
            "mfa_code_required",
            "Enter a live 6-digit authenticator code or recovery code to disable 2FA.",
        ));
    }
    if let Err(e) = verify_user_mfa_challenge(pool, view.user_id, &code, false).await {
        return error_response(e);
    }

    let _ = sqlx::query("DELETE FROM user_totp_factors WHERE user_id = $1")
        .bind(view.user_id)
        .execute(pool)
        .await;
    let _ = sqlx::query("DELETE FROM user_recovery_codes WHERE user_id = $1")
        .bind(view.user_id)
        .execute(pool)
        .await;
    let _ = sqlx::query("UPDATE users SET mfa_enrolled = false, updated_at = now() WHERE id = $1")
        .bind(view.user_id)
        .execute(pool)
        .await;
    Json(json!({ "mfa_enrolled": false })).into_response()
}

pub async fn list_account_sessions(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let current_sid = extract_customer_cookie(&headers)
        .and_then(|c| verify_customer_cookie(&st.services.config.content_token_hmac_key, &c).ok());
    let rows = sqlx::query(
        "SELECT id, surface, user_agent, ip_address, last_active_at, expires_at, created_at \
         FROM user_sessions WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now() \
         ORDER BY last_active_at DESC LIMIT 20",
    )
    .bind(view.user_id)
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();

    let items: Vec<Value> = rows
        .into_iter()
        .map(|s| {
            let sid: Uuid = s.get("id");
            json!({
                "id": sid,
                "surface": s.get::<String, _>("surface"),
                "user_agent": s.get::<Option<String>, _>("user_agent"),
                "ip_address": s.get::<Option<String>, _>("ip_address"),
                "is_current": Some(sid) == current_sid,
                "last_active_at": s.get::<DateTime<Utc>, _>("last_active_at"),
                "expires_at": s.get::<DateTime<Utc>, _>("expires_at"),
                "created_at": s.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    Json(json!({ "items": items })).into_response()
}

pub async fn revoke_account_session(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(session_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let _ = sqlx::query(
        "UPDATE user_sessions SET revoked_at = now() WHERE id = $1 AND user_id = $2",
    )
    .bind(session_id)
    .bind(view.user_id)
    .execute(&st.services.db.primary)
    .await;
    Json(json!({ "revoked": true, "session_id": session_id })).into_response()
}

pub async fn export_account_data(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let _ = sqlx::query(
        "INSERT INTO data_subject_requests (id, user_id, request_type, status, notes) \
         VALUES ($1,$2,'export','completed','Self-service JSON export downloaded from Account settings')",
    )
    .bind(new_uuid_v7())
    .bind(view.user_id)
    .execute(pool)
    .await;

    let user_row = sqlx::query(
        "SELECT id, email, first_name, last_name, display_name, account_type, locale, display_currency, date_format, country, email_verified, mfa_enrolled, push_notifications_enabled, created_at \
         FROM users WHERE id = $1",
    )
    .bind(view.user_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);

    let notifications_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM notifications WHERE user_id = $1")
        .bind(view.user_id)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    let tickets_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM support_tickets WHERE requester_id = $1")
        .bind(view.user_id)
        .fetch_one(pool)
        .await
        .unwrap_or(0);

    let export = json!({
        "exported_at": Utc::now(),
        "platform": "Dynamisia",
        "account": user_row.map(|r| json!({
            "user_id": r.get::<Uuid, _>("id"),
            "email": r.get::<String, _>("email"),
            "first_name": r.get::<String, _>("first_name"),
            "last_name": r.get::<String, _>("last_name"),
            "display_name": r.get::<String, _>("display_name"),
            "account_type": r.get::<String, _>("account_type"),
            "locale": r.get::<String, _>("locale"),
            "display_currency": r.get::<String, _>("display_currency").trim(),
            "date_format": r.get::<String, _>("date_format").trim(),
            "country": r.get::<String, _>("country").trim(),
            "email_verified": r.get::<bool, _>("email_verified"),
            "mfa_enrolled": r.get::<bool, _>("mfa_enrolled"),
            "push_notifications_enabled": r.get::<bool, _>("push_notifications_enabled"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        })),
        "workspaces": view.workspaces,
        "agency_id": view.agency_id,
        "creator_id": view.creator_id,
        "summary": {
            "notifications_count": notifications_cnt,
            "support_tickets_count": tickets_cnt,
        }
    });
    Json(export).into_response()
}

#[derive(Deserialize, Default)]
pub struct DeleteAccountReq {
    pub confirmation: Option<String>,
}

pub async fn delete_account(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<DeleteAccountReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if let Some(ref c) = req.confirmation {
        if c.trim().to_ascii_uppercase() != "DELETE" {
            return error_response(AppError::unprocessable(
                "confirmation_required",
                "type DELETE to confirm closing your account",
            ));
        }
    }

    let pool = &st.services.db.primary;
    let mut tx = match pool.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let _ = sqlx::query(
        "INSERT INTO data_subject_requests (id, user_id, request_type, status, notes) \
         VALUES ($1,$2,'deletion','received','Customer requested account closure from Account settings')",
    )
    .bind(new_uuid_v7())
    .bind(view.user_id)
    .execute(&mut *tx)
    .await;

    let _ = sqlx::query(
        "UPDATE users SET status = 'closed', deleted_at = now(), updated_at = now() WHERE id = $1",
    )
    .bind(view.user_id)
    .execute(&mut *tx)
    .await;

    let _ = sqlx::query("UPDATE user_sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL")
        .bind(view.user_id)
        .execute(&mut *tx)
        .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    let mut resp_headers = HeaderMap::new();
    resp_headers.insert(
        HeaderName::from_static("set-cookie"),
        HeaderValue::from_static("dyna_sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"),
    );
    (StatusCode::OK, resp_headers, Json(json!({ "status": "account_closed" }))).into_response()
}

#[derive(Deserialize)]
pub struct TogglePushReq {
    pub enabled: bool,
}

pub async fn toggle_push_notifications(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<TogglePushReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let _ = sqlx::query(
        "UPDATE users SET push_notifications_enabled = $1, updated_at = now() WHERE id = $2",
    )
    .bind(req.enabled)
    .bind(view.user_id)
    .execute(&st.services.db.primary)
    .await;
    Json(json!({ "push_notifications_enabled": req.enabled })).into_response()
}

#[derive(Deserialize)]
pub struct CreateAccessRequestReq {
    pub requested_route: String,
    pub target_scope: Option<String>,
    pub workspace_id: Option<Uuid>,
    pub reason: Option<String>,
}

pub async fn create_access_request(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateAccessRequestReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let route = req.requested_route.trim();
    if route.is_empty() {
        return error_response(AppError::unprocessable("missing_route", "requested_route is required"));
    }
    let scope = match req.target_scope.as_deref() {
        Some("super_admin") => "super_admin",
        Some("workspace_owner") => "workspace_owner",
        _ if route.starts_with("/admin") => "super_admin",
        _ => "workspace_owner",
    };
    let id = new_uuid_v7();
    let reason = req.reason.as_deref().unwrap_or("").trim();
    if let Err(e) = sqlx::query(
        "INSERT INTO access_requests (id, user_id, requested_route, target_scope, workspace_id, reason, status) \
         VALUES ($1,$2,$3,$4,$5,$6,'pending')",
    )
    .bind(id)
    .bind(view.user_id)
    .bind(route)
    .bind(scope)
    .bind(req.workspace_id.or(view.workspace_id))
    .bind(reason)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "id": id,
            "target_scope": scope,
            "status": "pending",
        })),
    )
        .into_response()
}

#[derive(Deserialize, Default)]
pub struct TeamInsightsQuery {
    pub workspace_id: Option<Uuid>,
}

pub async fn list_team_insights(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Query(q): Query<TeamInsightsQuery>,
) -> Response {
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let rows = if let Some(cid) = view.creator_id {
        sqlx::query(
            "SELECT id, target_kind, campaign_id, metric_key, kind, topic, title, body, acknowledged_at, created_at \
             FROM team_insights WHERE target_kind = 'creator' AND creator_id = $1 ORDER BY created_at DESC LIMIT 20",
        )
        .bind(cid)
        .fetch_all(pool)
        .await
        .unwrap_or_default()
    } else if let Some(wid) = q.workspace_id.or(view.workspace_id) {
        sqlx::query(
            "SELECT id, target_kind, campaign_id, metric_key, kind, topic, title, body, acknowledged_at, created_at \
             FROM team_insights WHERE target_kind = 'brand' AND workspace_id = $1 ORDER BY created_at DESC LIMIT 20",
        )
        .bind(wid)
        .fetch_all(pool)
        .await
        .unwrap_or_default()
    } else {
        Vec::new()
    };

    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "target_kind": r.get::<String, _>("target_kind"),
                "campaign_id": r.get::<Option<Uuid>, _>("campaign_id"),
                "metric_key": r.get::<Option<String>, _>("metric_key"),
                "kind": r.get::<String, _>("kind"),
                "topic": r.get::<String, _>("topic"),
                "title": r.get::<String, _>("title"),
                "body": r.get::<String, _>("body"),
                "acknowledged": r.get::<Option<DateTime<Utc>>, _>("acknowledged_at").is_some(),
                "acknowledged_at": r.get::<Option<DateTime<Utc>>, _>("acknowledged_at"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    Json(json!({ "items": items })).into_response()
}

pub async fn ack_team_insight(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(insight_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let updated = if let Some(cid) = view.creator_id {
        sqlx::query(
            "UPDATE team_insights SET acknowledged_at = COALESCE(acknowledged_at, now()) \
             WHERE id = $1 AND creator_id = $2",
        )
        .bind(insight_id)
        .bind(cid)
        .execute(pool)
        .await
    } else {
        let allowed_ws: Vec<Uuid> = view
            .workspaces
            .iter()
            .filter_map(|w| w.get("workspace_id").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()))
            .collect();
        sqlx::query(
            "UPDATE team_insights SET acknowledged_at = COALESCE(acknowledged_at, now()) \
             WHERE id = $1 AND workspace_id = ANY($2)",
        )
        .bind(insight_id)
        .bind(&allowed_ws)
        .execute(pool)
        .await
    };

    match updated {
        Ok(_) => Json(json!({ "id": insight_id, "acknowledged": true })).into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Deserialize, Default)]
pub struct RequestClientBillingReq {
    pub note: Option<String>,
}

pub async fn request_agency_client_billing(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<RequestClientBillingReq>,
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
    let pool = &st.services.db.primary;
    let delegated: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM delegations WHERE agency_id = $1 AND workspace_id = $2 AND status = 'active')",
    )
    .bind(agency_id)
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(false);
    if !delegated {
        return error_response(AppError::forbidden(
            "delegation_required",
            "no active agency delegation for this client workspace",
        ));
    }

    let ag_name = view
        .agency_name
        .clone()
        .unwrap_or_else(|| "Partner agency".into());
    let note_txt = req
        .note
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Agency requested permission to fund campaign milestones on behalf of this client.");

    let mut tx = match pool.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(view.user_id),
            actor_roles_snapshot: vec!["agency_admin".into()],
            process_name: None,
            action: "agency.request_billing_authority".into(),
            target_type: "workspace".into(),
            target_id: workspace_id.to_string(),
            reason_code: None,
            audit_reason: Some(note_txt.to_string()),
            before_state: Some(json!({ "can_pay": false })),
            after_state: Some(json!({ "billing_requested_by_agency_id": agency_id })),
        },
    )
    .await;

    // Notify brand workspace owners so they can approve agency billing (Y3 / AGY-05)
    let owners: Vec<Uuid> = sqlx::query_scalar(
        "SELECT user_id FROM memberships WHERE workspace_id = $1 AND role = 'owner' AND status = 'active'",
    )
    .bind(workspace_id)
    .fetch_all(&mut *tx)
    .await
    .unwrap_or_default();

    for owner_id in owners {
        let _ = sqlx::query(
            "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
             VALUES ($1,$2,'agency.billing_requested',$3,$4,'#/b/people')",
        )
        .bind(new_uuid_v7())
        .bind(owner_id)
        .bind(format!("{} requested to pay for campaigns", ag_name))
        .bind(note_txt)
        .execute(&mut *tx)
        .await;
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "workspace_id": workspace_id,
            "agency_id": agency_id,
            "status": "requested",
        })),
    )
        .into_response()
}
