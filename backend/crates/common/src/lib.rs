#![forbid(unsafe_code)]

use base64::Engine;
use chrono::{DateTime, Utc};
use hmac::{Hmac, Mac};
use http::StatusCode;
use rand::RngCore;
use ring::aead::{AES_256_GCM, Aad, LessSafeKey, Nonce, UnboundKey};
use serde::{Deserialize, Serialize};
use sha1::Sha1;
use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;
use thiserror::Error;
use uuid::Uuid;

pub type HmacSha256 = Hmac<Sha256>;
pub type HmacSha1 = Hmac<Sha1>;

/// Canonical 9000+ technical port defaults (`TEC-PORT-1`).
pub mod ports {
    pub const MIN_TECH_PORT: u16 = 9000;
    pub const API_PORT: u16 = 9000;
    pub const ADMIN_API_PORT: u16 = 9001;
    pub const WORKER_PORT: u16 = 9002;
    pub const FRONTEND_APP_PORT: u16 = 9010;
    pub const FRONTEND_ADMIN_PORT: u16 = 9011;
    pub const PG_CONTAINER_PORT: u16 = 9020;
    pub const PG_REPLICA_PORT: u16 = 9021;
    pub const VALKEY_PORT: u16 = 9030;
    pub const GCS_EMULATOR_PORT: u16 = 9040;
    pub const CLAMAV_STUB_PORT: u16 = 9041;
    pub const FIREBASE_AUTH_EMULATOR_PORT: u16 = 9050;
    pub const FIRESTORE_EMULATOR_PORT: u16 = 9051;
    pub const PUBSUB_EMULATOR_PORT: u16 = 9052;
    pub const FIREBASE_EMULATOR_UI_PORT: u16 = 9053;
    pub const STRIPE_MOCK_PORT: u16 = 9060;
    pub const MAILPIT_SMTP_PORT: u16 = 9070;
    pub const MAILPIT_UI_PORT: u16 = 9071;
    pub const METRICS_SCRAPE_PORT: u16 = 9090;

    pub fn validate_tech_port(name: &str, port: u16) -> Result<u16, String> {
        if port < MIN_TECH_PORT {
            Err(format!(
                "TEC-PORT-1 violation: {}={} must be >= {}",
                name, port, MIN_TECH_PORT
            ))
        } else {
            Ok(port)
        }
    }
}

/// Shared pricing & schedule constants (`correction_v9` §2.1 Single Source of Truth).
pub const ORGANIC_SOCIAL_DEFAULT_CENTS: i64 = 2000;
pub const ORGANIC_SOCIAL_MIN_CENTS: i64 = 0;
pub const VALID_PAYOUT_SCHEDULES: &[&str] = &["immediate", "weekly", "per_project"];

/// Feature flags controlling v1 launch visibility (`correction_v9` §3).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeatureFlags {
    pub social_login: bool,
    pub moodboard: bool,
    pub gcal_sync: bool,
    pub notion_sync: bool,
    pub gmail_followup: bool,
}

impl Default for FeatureFlags {
    fn default() -> Self {
        Self {
            social_login: false,
            moodboard: false,
            gcal_sync: false,
            notion_sync: false,
            gmail_followup: false,
        }
    }
}

fn env_flag(name: &str, default: bool) -> bool {
    match std::env::var(name) {
        Ok(val) => match val.trim().to_ascii_lowercase().as_str() {
            "true" | "1" | "yes" | "on" => true,
            "false" | "0" | "no" | "off" => false,
            _ => default,
        },
        Err(_) => default,
    }
}

#[derive(Debug, Clone)]
pub struct AppConfig {
    pub env: String,
    pub database_url: String,
    pub replica_database_url: String,
    pub valkey_url: String,
    pub api_port: u16,
    pub admin_api_port: u16,
    pub worker_port: u16,
    pub field_kek_bytes: [u8; 32],
    pub under18_hmac_key: Vec<u8>,
    pub admin_session_hmac_key: Vec<u8>,
    pub admin_csrf_hmac_key: Vec<u8>,
    pub content_token_hmac_key: Vec<u8>,
    pub audit_sign_hmac_key: Vec<u8>,
    pub metric_catalogue_path: String,
    pub feature_flags: FeatureFlags,
}

impl AppConfig {
    pub fn from_env() -> Result<Self, String> {
        let _ = dotenvy::dotenv();
        let env = std::env::var("ENV").unwrap_or_else(|_| "dev".into());
        let database_url = std::env::var("DATABASE_URL")
            .unwrap_or_else(|_| "postgres://dynamisia:%21dynamisia123@localhost:5432/dynamisia".into());
        let replica_database_url =
            std::env::var("REPLICA_DATABASE_URL").unwrap_or_else(|_| database_url.clone());
        let valkey_port: u16 = std::env::var("VALKEY_PORT")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(ports::VALKEY_PORT);
        ports::validate_tech_port("VALKEY_PORT", valkey_port)?;
        let valkey_url = std::env::var("VALKEY_URL")
            .unwrap_or_else(|_| format!("redis://127.0.0.1:{}", valkey_port));

        let api_port: u16 = std::env::var("API_PORT")
            .or_else(|_| std::env::var("PORT"))
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(ports::API_PORT);
        let admin_api_port: u16 = std::env::var("ADMIN_API_PORT")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(ports::ADMIN_API_PORT);
        let worker_port: u16 = std::env::var("WORKER_PORT")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(ports::WORKER_PORT);

        ports::validate_tech_port("API_PORT", api_port)?;
        ports::validate_tech_port("ADMIN_API_PORT", admin_api_port)?;
        ports::validate_tech_port("WORKER_PORT", worker_port)?;

        let kek_seed = std::env::var("KMS_LOCAL_FIELD_KEK")
            .unwrap_or_else(|_| "dyna-dev-field-kek-32-byte-secret".into());
        let mut field_kek_bytes = [0u8; 32];
        let digest = Sha256::digest(kek_seed.as_bytes());
        field_kek_bytes.copy_from_slice(&digest[..32]);

        Ok(Self {
            env,
            database_url,
            replica_database_url,
            valkey_url,
            api_port,
            admin_api_port,
            worker_port,
            field_kek_bytes,
            under18_hmac_key: std::env::var("KMS_LOCAL_UNDER18_HMAC")
                .unwrap_or_else(|_| "dyna-dev-under18-hmac-pepper".into())
                .into_bytes(),
            admin_session_hmac_key: std::env::var("ADMIN_SESSION_HMAC_KEY")
                .unwrap_or_else(|_| "dyna-dev-admin-session-hmac-key".into())
                .into_bytes(),
            admin_csrf_hmac_key: std::env::var("ADMIN_CSRF_HMAC_KEY")
                .unwrap_or_else(|_| "dyna-dev-admin-csrf-hmac-key".into())
                .into_bytes(),
            content_token_hmac_key: std::env::var("CONTENT_TOKEN_HMAC_KEY")
                .unwrap_or_else(|_| "dyna-dev-content-token-hmac-key".into())
                .into_bytes(),
            audit_sign_hmac_key: std::env::var("AUDIT_SIGN_HMAC_KEY")
                .unwrap_or_else(|_| "dyna-dev-audit-sign-hmac-key".into())
                .into_bytes(),
            metric_catalogue_path: std::env::var("METRIC_CATALOGUE_PATH")
                .unwrap_or_else(|_| "docs/dynamisia_metric_catalogue_510.xlsx".into()),
            feature_flags: FeatureFlags {
                social_login: env_flag("FEATURE_SOCIAL_LOGIN", false),
                moodboard: env_flag("FEATURE_MOODBOARD", false),
                gcal_sync: env_flag("FEATURE_GCAL_SYNC", false),
                notion_sync: env_flag("FEATURE_NOTION_SYNC", false),
                gmail_followup: env_flag("FEATURE_GMAIL_FOLLOWUP", false),
            },
        })
    }
}

/// Generate a time-ordered UUIDv7 (`TEC-SCH-1`).
pub fn new_uuid_v7() -> Uuid {
    Uuid::now_v7()
}

pub fn utc_now() -> DateTime<Utc> {
    Utc::now()
}

/// RFC 9457 `application/problem+json` error payload (`TEC-API-2`, `B.7.1`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProblemDetails {
    #[serde(rename = "type")]
    pub problem_type: String,
    pub title: String,
    pub status: u16,
    pub code: String,
    pub detail: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub errors: Vec<FieldError>,
    pub request_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FieldError {
    pub field: String,
    pub message: String,
}

#[derive(Debug, Error)]
pub enum AppError {
    #[error("{code}: {detail}")]
    Problem {
        status: StatusCode,
        code: &'static str,
        title: &'static str,
        detail: String,
        errors: Vec<FieldError>,
    },
}

impl AppError {
    pub fn new(status: StatusCode, code: &'static str, title: &'static str, detail: impl Into<String>) -> Self {
        Self::Problem {
            status,
            code,
            title,
            detail: detail.into(),
            errors: Vec::new(),
        }
    }

    pub fn unauthorized(code: &'static str, detail: impl Into<String>) -> Self {
        Self::new(StatusCode::UNAUTHORIZED, code, "Unauthorized", detail)
    }

    pub fn forbidden(code: &'static str, detail: impl Into<String>) -> Self {
        Self::new(StatusCode::FORBIDDEN, code, "Forbidden", detail)
    }

    pub fn not_found(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::NOT_FOUND, "not_found", "Not Found", detail)
    }

    pub fn conflict(code: &'static str, detail: impl Into<String>) -> Self {
        Self::new(StatusCode::CONFLICT, code, "Conflict", detail)
    }

    pub fn unprocessable(code: &'static str, detail: impl Into<String>) -> Self {
        Self::new(StatusCode::UNPROCESSABLE_ENTITY, code, "Unprocessable Entity", detail)
    }

    pub fn bad_request(code: &'static str, detail: impl Into<String>) -> Self {
        Self::new(StatusCode::BAD_REQUEST, code, "Bad Request", detail)
    }

    pub fn too_many_requests(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::TOO_MANY_REQUESTS, "rate_limited", "Too Many Requests", detail)
    }

    pub fn internal(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::INTERNAL_SERVER_ERROR, "internal_error", "Internal Server Error", detail)
    }

    pub fn status(&self) -> StatusCode {
        match self {
            AppError::Problem { status, .. } => *status,
        }
    }

    pub fn code(&self) -> &'static str {
        match self {
            AppError::Problem { code, .. } => code,
        }
    }

    pub fn to_problem(&self, request_id: impl Into<String>) -> ProblemDetails {
        match self {
            AppError::Problem {
                status,
                code,
                title,
                detail,
                errors,
            } => ProblemDetails {
                problem_type: format!("https://dynamisia.com/problems/{}", code),
                title: (*title).to_string(),
                status: status.as_u16(),
                code: (*code).to_string(),
                detail: detail.clone(),
                errors: errors.clone(),
            request_id: request_id.into(),
            },
        }
    }
}

/// AES-256-GCM envelope encryption for `[sensitive]` & `[secret]` columns (`TEC-SCH-6`).
pub fn encrypt_field(kek: &[u8; 32], plaintext: &[u8], aad: &[u8]) -> Result<Vec<u8>, AppError> {
    let unbound = UnboundKey::new(&AES_256_GCM, kek)
        .map_err(|_| AppError::internal("failed to initialize field encryption key"))?;
    let key = LessSafeKey::new(unbound);
    let mut nonce_bytes = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::assume_unique_for_key(nonce_bytes);
    let mut in_out = plaintext.to_vec();
    key.seal_in_place_append_tag(nonce, Aad::from(aad), &mut in_out)
        .map_err(|_| AppError::internal("field encryption failed"))?;
    let mut out = Vec::with_capacity(12 + in_out.len());
    out.extend_from_slice(&nonce_bytes);
    out.extend_from_slice(&in_out);
    Ok(out)
}

pub fn decrypt_field(kek: &[u8; 32], ciphertext: &[u8], aad: &[u8]) -> Result<Vec<u8>, AppError> {
    if ciphertext.len() < 12 + 16 {
        return Err(AppError::internal("ciphertext too short"));
    }
    let unbound = UnboundKey::new(&AES_256_GCM, kek)
        .map_err(|_| AppError::internal("failed to initialize field decryption key"))?;
    let key = LessSafeKey::new(unbound);
    let mut nonce_bytes = [0u8; 12];
    nonce_bytes.copy_from_slice(&ciphertext[..12]);
    let nonce = Nonce::assume_unique_for_key(nonce_bytes);
    let mut buf = ciphertext[12..].to_vec();
    let pt = key
        .open_in_place(nonce, Aad::from(aad), &mut buf)
        .map_err(|_| AppError::internal("field decryption failed"))?;
    Ok(pt.to_vec())
}

pub fn hmac_sha256_hex(key: &[u8], data: &[u8]) -> String {
    let mut mac = HmacSha256::new_from_slice(key).expect("HMAC accepts any key length");
    mac.update(data);
    hex::encode(mac.finalize().into_bytes())
}

pub fn verify_hmac_sha256_hex(key: &[u8], data: &[u8], expected_hex: &str) -> bool {
    let computed = hmac_sha256_hex(key, data);
    computed.as_bytes().ct_eq(expected_hex.as_bytes()).into()
}

pub fn sha256_hex(data: &[u8]) -> String {
    hex::encode(Sha256::digest(data))
}

/// Canonicalize email for Under-18 HMAC blocklist (`BKO-128`, `BKO-E2E-17`):
/// lowercases, strips Gmail/Googlemail dot and `+tag` aliases.
pub fn canonicalize_email_for_blocklist(email: &str) -> String {
    let trimmed = email.trim().to_ascii_lowercase();
    let Some((local, domain)) = trimmed.split_once('@') else {
        return trimmed;
    };
    let norm_domain = if domain == "googlemail.com" { "gmail.com" } else { domain };
    let local_no_plus = local.split('+').next().unwrap_or(local);
    let norm_local = if norm_domain == "gmail.com" {
        local_no_plus.replace('.', "")
    } else {
        local_no_plus.to_string()
    };
    format!("{}@{}", norm_local, norm_domain)
}

pub fn canonicalize_phone_for_blocklist(phone: &str) -> String {
    phone.chars().filter(|c| c.is_ascii_digit()).collect()
}

pub fn canonicalize_handle_for_blocklist(handle: &str) -> String {
    handle.trim().trim_start_matches('@').to_ascii_lowercase()
}

pub fn under18_email_hmac(pepper: &[u8], email: &str) -> String {
    hmac_sha256_hex(pepper, canonicalize_email_for_blocklist(email).as_bytes())
}

pub fn under18_phone_hmac(pepper: &[u8], phone: &str) -> String {
    hmac_sha256_hex(pepper, canonicalize_phone_for_blocklist(phone).as_bytes())
}

pub fn under18_handle_hmac(pepper: &[u8], handle: &str) -> String {
    hmac_sha256_hex(pepper, canonicalize_handle_for_blocklist(handle).as_bytes())
}

/// RFC 6238 TOTP (6 digits, 30s step, `adjacentIntervals = 1`, `TEC-AUTH-3`).
pub fn totp_code_for_step(secret: &[u8], step: u64) -> String {
    let mut mac = HmacSha1::new_from_slice(secret).expect("HMAC-SHA1 accepts any key");
    mac.update(&step.to_be_bytes());
    let hash = mac.finalize().into_bytes();
    let offset = (hash[19] & 0x0f) as usize;
    let binary = ((hash[offset] as u32 & 0x7f) << 24)
        | ((hash[offset + 1] as u32) << 16)
        | ((hash[offset + 2] as u32) << 8)
        | (hash[offset + 3] as u32);
    format!("{:06}", binary % 1_000_000)
}

pub fn verify_totp(secret: &[u8], code: &str, unix_secs: u64) -> bool {
    if code.len() != 6 || !code.chars().all(|c| c.is_ascii_digit()) {
        return false;
    }
    let step = unix_secs / 30;
    for delta in [-1i64, 0, 1] {
        let candidate_step = (step as i64 + delta).max(0) as u64;
        let expected = totp_code_for_step(secret, candidate_step);
        if bool::from(expected.as_bytes().ct_eq(code.as_bytes())) {
            return true;
        }
    }
    false
}

pub fn b64url_encode(data: &[u8]) -> String {
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(data)
}

pub fn b64url_decode(s: &str) -> Result<Vec<u8>, AppError> {
    base64::engine::general_purpose::URL_SAFE_NO_PAD
        .decode(s)
        .map_err(|_| AppError::unauthorized("invalid_token", "malformed base64url token"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ports_enforce_9000_minimum() {
        assert!(ports::validate_tech_port("API_PORT", 9000).is_ok());
        assert!(ports::validate_tech_port("ADMIN_API_PORT", 9001).is_ok());
        assert!(ports::validate_tech_port("WORKER_PORT", 9002).is_ok());
        assert!(ports::validate_tech_port("FRONTEND_APP_PORT", 9010).is_ok());
        assert!(ports::validate_tech_port("FRONTEND_ADMIN_PORT", 9011).is_ok());
        assert!(ports::validate_tech_port("BAD_PORT", 8080).is_err());
        assert!(ports::validate_tech_port("BAD_PORT", 5174).is_err());
        assert!(ports::validate_tech_port("BAD_PORT", 3000).is_err());
    }

    #[test]
    fn field_envelope_encryption_roundtrip_and_aad_binding() {
        let kek = [42u8; 32];
        let ct = encrypt_field(&kek, b"Rua das Flores 12, Lisboa", b"creator_private_addresses").unwrap();
        let pt = decrypt_field(&kek, &ct, b"creator_private_addresses").unwrap();
        assert_eq!(pt, b"Rua das Flores 12, Lisboa");
        assert!(decrypt_field(&kek, &ct, b"wrong_table").is_err());
    }

    #[test]
    fn under18_gmail_dot_and_plus_aliases_match_deterministically() {
        let pepper = b"test-pepper";
        let h1 = under18_email_hmac(pepper, "ana@gmail.com");
        let h2 = under18_email_hmac(pepper, "A.N.A+2@gmail.com");
        let h3 = under18_email_hmac(pepper, "a.n.a+tag@googlemail.com");
        assert_eq!(h1, h2);
        assert_eq!(h1, h3);
        assert_ne!(h1, under18_email_hmac(pepper, "other@gmail.com"));
    }

    #[test]
    fn totp_accepts_adjacent_window_and_rejects_wrong_code() {
        let secret = b"SUPERSECRETKEY123456";
        let now = 1_795_370_000u64;
        let code = totp_code_for_step(secret, now / 30);
        assert!(verify_totp(secret, &code, now));
        assert!(verify_totp(secret, &code, now + 30));
        assert!(!verify_totp(secret, &code, now + 90));
        assert!(!verify_totp(secret, "000000", now));
    }
}
