#![forbid(unsafe_code)]

pub mod matrix;
pub mod redaction;

use chrono::{DateTime, Duration, Utc};
use common::{AppError, b64url_decode, b64url_encode, hmac_sha256_hex, verify_hmac_sha256_hex};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use uuid::Uuid;

pub use matrix::{
    AccessMode, EndpointPolicy, MatrixRow, POLICY_MATRIX, StepUpFamily, TwoPersonPolicy,
    all_endpoint_policies, endpoint_policy,
};
pub use redaction::{RedactionGroup, RedactionReport, redact_field};

/// Six canonical Back Office staff roles (`B.1.2`, `FD-21`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StaffRole {
    SuperAdmin,
    Operations,
    Finance,
    Support,
    TrustSafety,
    AccountManager,
}

impl StaffRole {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::SuperAdmin => "super_admin",
            Self::Operations => "operations",
            Self::Finance => "finance",
            Self::Support => "support",
            Self::TrustSafety => "trust_safety",
            Self::AccountManager => "account_manager",
        }
    }

    pub fn parse(s: &str) -> Option<Self> {
        match s {
            "super_admin" | "SA" => Some(Self::SuperAdmin),
            "operations" | "OPS" => Some(Self::Operations),
            "finance" | "FIN" => Some(Self::Finance),
            "support" | "SUP" => Some(Self::Support),
            "trust_safety" | "TS" => Some(Self::TrustSafety),
            "account_manager" | "AM" => Some(Self::AccountManager),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ExtraPermission {
    DisputeLead,
    AiReview,
}

/// Authenticated staff session context (`BKO-001`..`BKO-018`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StaffContext {
    pub session_id: Uuid,
    pub user_id: Uuid,
    pub email: String,
    pub roles: BTreeSet<StaffRole>,
    pub extra_permissions: BTreeSet<ExtraPermission>,
    pub am_workspace_ids: BTreeSet<Uuid>,
    pub mfa_enrolled: bool,
    pub mfa_reenroll_required: bool,
    pub must_change_password: bool,
    pub created_at: DateTime<Utc>,
    pub last_active_at: DateTime<Utc>,
    pub step_up_until: BTreeMap<StepUpFamily, DateTime<Utc>>,
}

impl StaffContext {
    /// Strict 8-hour absolute max & 45-minute idle timeout (`BKO-003`, `FD-21`, `BKO-E2E-19`).
    pub fn validate_session_freshness(&self, now: DateTime<Utc>) -> Result<(), AppError> {
        if now - self.created_at > Duration::hours(8) {
            return Err(AppError::unauthorized("session_expired", "staff session exceeded 8-hour maximum lifetime"));
        }
        if now - self.last_active_at > Duration::minutes(45) {
            return Err(AppError::unauthorized("session_idle_expired", "staff session exceeded 45-minute idle timeout"));
        }
        if !self.mfa_enrolled || self.mfa_reenroll_required {
            return Err(AppError::forbidden(
                "mfa_enrollment_required",
                "TOTP two-step verification must be enrolled for all Back Office staff (BKO-002)",
            ));
        }
        if self.must_change_password {
            return Err(AppError::forbidden(
                "password_change_required",
                "initial password must be changed before accessing Back Office (BKO-001b)",
            ));
        }
        Ok(())
    }

    pub fn is_am_only_scoped(&self) -> bool {
        self.roles.contains(&StaffRole::AccountManager)
            && !self.roles.contains(&StaffRole::SuperAdmin)
            && !self.roles.contains(&StaffRole::Operations)
            && !self.roles.contains(&StaffRole::Finance)
    }

    pub fn has_step_up(&self, family: StepUpFamily, now: DateTime<Utc>) -> bool {
        self.step_up_until
            .get(&family)
            .map(|until| *until > now)
            .unwrap_or(false)
    }

    pub fn role_names(&self) -> Vec<String> {
        self.roles.iter().map(|r| r.as_str().to_string()).collect()
    }
}

/// Evaluate complete Back Office authorization for an endpoint (`B.1.3`, `B.7.1`, `Section 13.2`).
pub fn authorize_staff_request(
    ctx: &StaffContext,
    policy: &EndpointPolicy,
    target_workspace_id: Option<Uuid>,
    csrf_ok: bool,
    audit_reason: Option<&str>,
    now: DateTime<Utc>,
) -> Result<AccessMode, AppError> {
    ctx.validate_session_freshness(now)?;

    if policy.is_mutation {
        if !csrf_ok {
            return Err(AppError::forbidden("csrf_validation_failed", "valid X-CSRF-Token required on mutations"));
        }
        let reason = audit_reason.map(str::trim).unwrap_or("");
        if reason.is_empty() {
            return Err(AppError::unprocessable(
                "audit_reason_required",
                "X-Audit-Reason or audit_reason (8-1000 chars) required on every staff mutation (BKO-005)",
            ));
        }
        if reason.chars().count() < 8 || reason.chars().count() > 1000 {
            return Err(AppError::unprocessable(
                "audit_reason_required",
                "audit_reason must be between 8 and 1000 characters",
            ));
        }
    }

    // Union of effective permissions across all active roles (`B.1.3`).
    let mut best = AccessMode::Forbidden;
    for role in &ctx.roles {
        let mode = policy.mode_for_role(*role, &ctx.extra_permissions);
        if mode.rank() > best.rank() {
            best = mode;
        }
    }
    if best == AccessMode::Forbidden {
        return Err(AppError::forbidden(
            "forbidden",
            format!("caller roles lack access to {} ({})", policy.id, policy.path),
        ));
    }

    // Account Manager strict workspace containment (`BKO-016..018`, `BKO-E2E-16`).
    if best == AccessMode::AmScoped || ctx.is_am_only_scoped() {
        if let Some(wid) = target_workspace_id {
            if !ctx.am_workspace_ids.contains(&wid) {
                return Err(AppError::forbidden("forbidden", "workspace outside assigned Account Manager scope"));
            }
        }
    }

    // 10-minute per-family TOTP step-up (`BKO-002a`).
    if let Some(family) = policy.step_up {
        if !ctx.has_step_up(family, now) {
            return Err(AppError::unauthorized(
                "step_up_required",
                format!("fresh TOTP step-up required for family {:?}", family),
            ));
        }
    }

    Ok(best)
}

/// Sign and verify `__Host-dyna_admin_sid` cookie values (`BKO-003`).
pub fn sign_admin_cookie(hmac_key: &[u8], session_id: Uuid) -> String {
    let raw = b64url_encode(session_id.as_bytes());
    let sig = hmac_sha256_hex(hmac_key, raw.as_bytes());
    format!("{}.{}", raw, sig)
}

pub fn verify_admin_cookie(hmac_key: &[u8], cookie_val: &str) -> Result<Uuid, AppError> {
    let Some((raw, sig)) = cookie_val.split_once('.') else {
        return Err(AppError::unauthorized("invalid_session", "malformed admin session cookie"));
    };
    if !verify_hmac_sha256_hex(hmac_key, raw.as_bytes(), sig) {
        return Err(AppError::unauthorized("invalid_session", "invalid admin session signature"));
    }
    let bytes = b64url_decode(raw)?;
    Uuid::from_slice(&bytes).map_err(|_| AppError::unauthorized("invalid_session", "invalid session uuid"))
}

pub fn derive_csrf_token(csrf_key: &[u8], session_id: Uuid) -> String {
    hmac_sha256_hex(csrf_key, session_id.as_bytes())
}

pub fn verify_csrf_token(csrf_key: &[u8], session_id: Uuid, provided: &str) -> bool {
    verify_hmac_sha256_hex(csrf_key, session_id.as_bytes(), provided)
}

/// Validate no-self-approval (`BKO-012`, `BKO-E2E-06`).
pub fn ensure_distinct_approver(created_by: Uuid, approver_id: Uuid) -> Result<(), AppError> {
    if created_by == approver_id {
        return Err(AppError::forbidden(
            "self_approval_forbidden",
            "two-person rule requires a distinct second approver (BKO-012)",
        ));
    }
    Ok(())
}

/// Validate three-person dispute separation on contested second review (`BKO-014`, `BKO-E2E-10`).
pub fn ensure_contested_dispute_reviewer(
    ctx: &StaffContext,
    first_handler_id: Option<Uuid>,
    finance_confirmer_id: Option<Uuid>,
) -> Result<(), AppError> {
    let qualified = ctx.roles.contains(&StaffRole::SuperAdmin)
        || (ctx.roles.contains(&StaffRole::Operations)
            && ctx.extra_permissions.contains(&ExtraPermission::DisputeLead));
    if !qualified {
        return Err(AppError::forbidden(
            "forbidden",
            "contested second review requires super_admin or operations + dispute_lead (BKO-014)",
        ));
    }
    if first_handler_id == Some(ctx.user_id) || finance_confirmer_id == Some(ctx.user_id) {
        return Err(AppError::forbidden(
            "self_approval_forbidden",
            "contested second reviewer must differ from first handler and finance confirmer (BKO-014)",
        ));
    }
    Ok(())
}
