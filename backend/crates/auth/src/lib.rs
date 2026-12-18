#![forbid(unsafe_code)]

use argon2::{
    Argon2,
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
};
use chrono::{DateTime, Duration, Utc};
use common::{AppError, b64url_decode, b64url_encode, hmac_sha256_hex, verify_hmac_sha256_hex};
use rand::Rng;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// Customer & staff password policy (`ACC-001`, `BKO-001b`, `TEC-AUTH-2`).
pub fn validate_password_policy(password: &str, is_staff: bool) -> Result<(), AppError> {
    let min_len = if is_staff { 14 } else { 12 };
    if password.chars().count() < min_len {
        return Err(AppError::unprocessable(
            "password_too_short",
            format!("password must be at least {} characters", min_len),
        ));
    }
    Ok(())
}

/// Generate 10 single-use recovery codes and their Argon2id hashes (`TEC-AUTH-3`).
pub fn generate_recovery_codes() -> Result<Vec<(String, String)>, AppError> {
    let mut rng = rand::thread_rng();
    let argon2 = Argon2::default();
    let mut out = Vec::with_capacity(10);
    for _ in 0..10 {
        let a: u32 = rng.gen_range(1000..=9999);
        let b: u32 = rng.gen_range(1000..=9999);
        let c: u32 = rng.gen_range(1000..=9999);
        let code = format!("{:04}-{:04}-{:04}", a, b, c);
        let salt = SaltString::generate(&mut rng);
        let hash = argon2
            .hash_password(code.as_bytes(), &salt)
            .map_err(|_| AppError::internal("failed to hash recovery code"))?
            .to_string();
        out.push((code, hash));
    }
    Ok(out)
}

pub fn verify_recovery_code(code: &str, stored_hash: &str) -> bool {
    let Ok(parsed) = PasswordHash::new(stored_hash) else {
        return false;
    };
    Argon2::default().verify_password(code.as_bytes(), &parsed).is_ok()
}

/// Hash a customer/staff password with Argon2id after enforcing password length policy (`ACC-001`).
pub fn hash_password(password: &str, is_staff: bool) -> Result<String, AppError> {
    validate_password_policy(password, is_staff)?;
    let mut rng = rand::thread_rng();
    let salt = SaltString::generate(&mut rng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|_| AppError::internal("failed to hash password"))
}

pub fn verify_password(password: &str, stored_hash: &str) -> bool {
    let Ok(parsed) = PasswordHash::new(stored_hash) else {
        return false;
    };
    Argon2::default().verify_password(password.as_bytes(), &parsed).is_ok()
}

/// Sign and verify customer session cookie (`dyna_sid`) with HMAC-SHA256.
pub fn sign_customer_cookie(hmac_key: &[u8], session_id: Uuid) -> String {
    let id_str = session_id.to_string();
    let sig = hmac_sha256_hex(hmac_key, id_str.as_bytes());
    format!("{}.{}", id_str, sig)
}

pub fn verify_customer_cookie(hmac_key: &[u8], raw: &str) -> Result<Uuid, AppError> {
    let Some((id_str, sig)) = raw.split_once('.') else {
        return Err(AppError::unauthorized("invalid_session", "malformed customer session cookie"));
    };
    if !verify_hmac_sha256_hex(hmac_key, id_str.as_bytes(), sig) {
        return Err(AppError::unauthorized("invalid_session", "invalid customer session signature"));
    }
    Uuid::parse_str(id_str)
        .map_err(|_| AppError::unauthorized("invalid_session", "invalid session uuid"))
}

/// Section 3.10 Tenancy & Data Access Model (`ACL-009`..`ACL-015`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum WorkspaceRole {
    Owner,
    Manager,
    Finance,
    Reviewer,
    Viewer,
}

impl WorkspaceRole {
    pub fn rank(self) -> u8 {
        match self {
            Self::Owner => 5,
            Self::Manager => 4,
            Self::Finance => 3,
            Self::Reviewer => 2,
            Self::Viewer => 1,
        }
    }

    pub fn bounded_by(self, ceiling: WorkspaceRole) -> WorkspaceRole {
        if self.rank() <= ceiling.rank() { self } else { ceiling }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum CustomerPrincipal {
    BrandMember {
        user_id: Uuid,
        workspace_id: Uuid,
        role: WorkspaceRole,
        mfa_enrolled: bool,
        impersonating: bool,
    },
    AgencyDelegated {
        user_id: Uuid,
        agency_id: Uuid,
        workspace_id: Uuid,
        agency_role: WorkspaceRole,
        role_ceiling: WorkspaceRole,
        can_pay: bool,
        mfa_enrolled: bool,
        impersonating: bool,
    },
    Creator {
        user_id: Uuid,
        creator_id: Uuid,
        impersonating: bool,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CustomerAction {
    ReadWorkspace,
    WriteCampaign,
    FundMilestone,
    ApproveDeliverable,
    WriteResults,
    ReadCreatorStats,
}

pub fn authorize_customer(
    principal: &CustomerPrincipal,
    target_workspace_id: Option<Uuid>,
    action: CustomerAction,
) -> Result<(), AppError> {
    match principal {
        CustomerPrincipal::BrandMember {
            workspace_id,
            role,
            mfa_enrolled,
            impersonating,
            ..
        } => {
            if *impersonating && action != CustomerAction::ReadWorkspace {
                return Err(AppError::forbidden(
                    "impersonation_read_only",
                    "View as sessions are strictly read-only (ACL-007)",
                ));
            }
            if let Some(tw) = target_workspace_id {
                if tw != *workspace_id {
                    return Err(AppError::forbidden("cross_tenant_denied", "workspace isolation enforced (3.10)"));
                }
            }
            match action {
                CustomerAction::ReadWorkspace => Ok(()),
                CustomerAction::WriteCampaign | CustomerAction::WriteResults => {
                    if matches!(role, WorkspaceRole::Owner | WorkspaceRole::Manager) {
                        Ok(())
                    } else {
                        Err(AppError::forbidden("forbidden", "requires Owner or Manager role"))
                    }
                }
                CustomerAction::FundMilestone => {
                    if !*mfa_enrolled {
                        return Err(AppError::forbidden("mfa_required", "TOTP required for payers (ACC-013)"));
                    }
                    if matches!(role, WorkspaceRole::Owner | WorkspaceRole::Finance) {
                        Ok(())
                    } else {
                        Err(AppError::forbidden("forbidden", "requires Owner or Finance role to fund"))
                    }
                }
                CustomerAction::ApproveDeliverable => {
                    if matches!(role, WorkspaceRole::Owner | WorkspaceRole::Manager | WorkspaceRole::Reviewer) {
                        Ok(())
                    } else {
                        Err(AppError::forbidden("forbidden", "requires Owner, Manager, or Reviewer to approve"))
                    }
                }
                CustomerAction::ReadCreatorStats => {
                    Err(AppError::forbidden("forbidden", "creator-only surface"))
                }
            }
        }
        CustomerPrincipal::AgencyDelegated {
            workspace_id,
            agency_role,
            role_ceiling,
            can_pay,
            mfa_enrolled,
            impersonating,
            ..
        } => {
            if *impersonating && action != CustomerAction::ReadWorkspace {
                return Err(AppError::forbidden("impersonation_read_only", "View as is read-only"));
            }
            if let Some(tw) = target_workspace_id {
                if tw != *workspace_id {
                    return Err(AppError::forbidden("cross_tenant_denied", "delegation scoped per workspace (ACL-010)"));
                }
            }
            let effective = agency_role.bounded_by(*role_ceiling);
            match action {
                CustomerAction::ReadWorkspace => Ok(()),
                CustomerAction::WriteCampaign | CustomerAction::WriteResults => {
                    if matches!(effective, WorkspaceRole::Owner | WorkspaceRole::Manager) {
                        Ok(())
                    } else {
                        Err(AppError::forbidden("role_ceiling_exceeded", "delegation ceiling blocks write"))
                    }
                }
                CustomerAction::FundMilestone => {
                    if !*can_pay || !*mfa_enrolled {
                        return Err(AppError::forbidden("forbidden", "agency payer authority and TOTP required"));
                    }
                    Ok(())
                }
                CustomerAction::ApproveDeliverable => {
                    if matches!(effective, WorkspaceRole::Owner | WorkspaceRole::Manager | WorkspaceRole::Reviewer) {
                        Ok(())
                    } else {
                        Err(AppError::forbidden("role_ceiling_exceeded", "delegation ceiling blocks approval"))
                    }
                }
                CustomerAction::ReadCreatorStats => Err(AppError::forbidden("forbidden", "creator-only surface")),
            }
        }
        CustomerPrincipal::Creator { impersonating, .. } => {
            if *impersonating && action != CustomerAction::ReadCreatorStats {
                return Err(AppError::forbidden("impersonation_read_only", "View as is read-only"));
            }
            match action {
                CustomerAction::ReadCreatorStats => Ok(()),
                _ => Err(AppError::forbidden("forbidden", "creator cannot access brand workspace actions (ACL-011)")),
            }
        }
    }
}

/// 5-minute HMAC capability token for `GET /api/content/{uuid}` (`TEC-API-10`, `REV-002`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContentCapabilityClaims {
    pub user_id: Uuid,
    pub workspace_id: Option<Uuid>,
    pub file_id: Uuid,
    pub variant: String, // "preview" | "original"
    pub impersonation: bool,
    pub approved: bool,
    pub exp_unix: i64,
}

pub fn mint_content_token(
    hmac_key: &[u8],
    mut claims: ContentCapabilityClaims,
    now: DateTime<Utc>,
) -> Result<String, AppError> {
    if claims.variant == "original" && (!claims.approved || claims.impersonation) {
        return Err(AppError::forbidden(
            "original_blocked",
            "original asset downloads are blocked before approval and during View as sessions (REV-002, BKO-E2E-07)",
        ));
    }
    claims.exp_unix = (now + Duration::minutes(5)).timestamp();
    let payload = serde_json::to_vec(&claims).map_err(|e| AppError::internal(e.to_string()))?;
    let b64 = b64url_encode(&payload);
    let sig = hmac_sha256_hex(hmac_key, b64.as_bytes());
    Ok(format!("{}.{}", b64, sig))
}

pub fn verify_content_token(
    hmac_key: &[u8],
    token: &str,
    now: DateTime<Utc>,
) -> Result<ContentCapabilityClaims, AppError> {
    let Some((b64, sig)) = token.split_once('.') else {
        return Err(AppError::unauthorized("invalid_token", "malformed content token"));
    };
    if !verify_hmac_sha256_hex(hmac_key, b64.as_bytes(), sig) {
        return Err(AppError::unauthorized("invalid_token", "invalid content token signature"));
    }
    let raw = b64url_decode(b64)?;
    let claims: ContentCapabilityClaims =
        serde_json::from_slice(&raw).map_err(|_| AppError::unauthorized("invalid_token", "invalid claims"))?;
    if now.timestamp() > claims.exp_unix {
        return Err(AppError::unauthorized("token_expired", "content capability token expired"));
    }
    if claims.variant == "original" && (!claims.approved || claims.impersonation) {
        return Err(AppError::forbidden("original_blocked", "original access denied"));
    }
    Ok(claims)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn password_policy_and_recovery_codes() {
        assert!(validate_password_policy("short123", false).is_err());
        assert!(validate_password_policy("twelvechars!", false).is_ok());
        assert!(validate_password_policy("thirteenchars", true).is_err());
        assert!(validate_password_policy("fourteen_chars!", true).is_ok());

        let codes = generate_recovery_codes().unwrap();
        assert_eq!(codes.len(), 10);
        assert!(verify_recovery_code(&codes[0].0, &codes[0].1));
        assert!(!verify_recovery_code("0000-0000-0000", &codes[0].1));
    }

    #[test]
    fn acl_015_cross_tenant_and_impersonation_and_rev_002() {
        let w1 = common::new_uuid_v7();
        let w2 = common::new_uuid_v7();
        let owner = CustomerPrincipal::BrandMember {
            user_id: common::new_uuid_v7(),
            workspace_id: w1,
            role: WorkspaceRole::Owner,
            mfa_enrolled: true,
            impersonating: false,
        };
        assert!(authorize_customer(&owner, Some(w1), CustomerAction::WriteCampaign).is_ok());
        assert_eq!(
            authorize_customer(&owner, Some(w2), CustomerAction::ReadWorkspace).unwrap_err().code(),
            "cross_tenant_denied"
        );

        let view_as = CustomerPrincipal::BrandMember {
            user_id: common::new_uuid_v7(),
            workspace_id: w1,
            role: WorkspaceRole::Owner,
            mfa_enrolled: true,
            impersonating: true,
        };
        assert_eq!(
            authorize_customer(&view_as, Some(w1), CustomerAction::WriteCampaign).unwrap_err().code(),
            "impersonation_read_only"
        );

        let now = Utc::now();
        let key = b"content-key";
        let unapproved_orig = ContentCapabilityClaims {
            user_id: common::new_uuid_v7(),
            workspace_id: Some(w1),
            file_id: common::new_uuid_v7(),
            variant: "original".into(),
            impersonation: false,
            approved: false,
            exp_unix: 0,
        };
        assert_eq!(mint_content_token(key, unapproved_orig, now).unwrap_err().code(), "original_blocked");

        let preview = ContentCapabilityClaims {
            user_id: common::new_uuid_v7(),
            workspace_id: Some(w1),
            file_id: common::new_uuid_v7(),
            variant: "preview".into(),
            impersonation: true,
            approved: false,
            exp_unix: 0,
        };
        let tok = mint_content_token(key, preview, now).unwrap();
        assert!(verify_content_token(key, &tok, now).is_ok());
    }
}
