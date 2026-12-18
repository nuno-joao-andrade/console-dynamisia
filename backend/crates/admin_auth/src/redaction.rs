#![forbid(unsafe_code)]

use crate::StaffRole;
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

/// Eight canonical field-level redaction groups (`B.1.6`, `Section 4.3`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RedactionGroup {
    CreatorPrivateAddress,
    CreatorSocialProfiles,
    CreatorBankDetails,
    UnmaskedMessageBody,
    InternalAdminNotes,
    FinanceAmountsAndCosts,
    AuditRequestIpUa,
    Under18Identifiers,
}

impl RedactionGroup {
    pub fn allowed_without_reveal(self, roles: &BTreeSet<StaffRole>) -> bool {
        use StaffRole::*;
        match self {
            // Always masked until POST /admin/api/reveals (BKO-023..026)
            Self::CreatorPrivateAddress
            | Self::CreatorSocialProfiles
            | Self::CreatorBankDetails
            | Self::UnmaskedMessageBody => false,
            Self::InternalAdminNotes => true,
            Self::FinanceAmountsAndCosts => {
                roles.contains(&SuperAdmin) || roles.contains(&Finance) || roles.contains(&Operations)
            }
            Self::AuditRequestIpUa => roles.contains(&SuperAdmin),
            Self::Under18Identifiers => roles.contains(&SuperAdmin) || roles.contains(&TrustSafety),
        }
    }

    pub fn can_reveal(self, roles: &BTreeSet<StaffRole>) -> bool {
        use StaffRole::*;
        match self {
            Self::CreatorPrivateAddress => {
                roles.contains(&SuperAdmin) || roles.contains(&Operations) || roles.contains(&TrustSafety)
            }
            // FD-21: Support NEVER sees creators' private socials
            Self::CreatorSocialProfiles => {
                roles.contains(&SuperAdmin) || roles.contains(&Operations) || roles.contains(&TrustSafety)
            }
            Self::CreatorBankDetails => roles.contains(&SuperAdmin) || roles.contains(&Finance),
            Self::UnmaskedMessageBody => roles.contains(&SuperAdmin) || roles.contains(&TrustSafety),
            _ => self.allowed_without_reveal(roles),
        }
    }
}

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
pub struct RedactionReport {
    pub redacted: Vec<String>,
}

pub fn redact_field<T>(
    value: Option<T>,
    field_name: &str,
    group: RedactionGroup,
    roles: &BTreeSet<StaffRole>,
    active_reveal: bool,
    report: &mut RedactionReport,
) -> Option<T> {
    let allowed = group.allowed_without_reveal(roles) || (active_reveal && group.can_reveal(roles));
    if allowed {
        value
    } else {
        report.redacted.push(field_name.to_string());
        None
    }
}
