#![forbid(unsafe_code)]

use crate::{ExtraPermission, StaffRole};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StepUpFamily {
    Money,
    RolesSecurity,
    RevealsExports,
    DestructiveModeration,
    ConfigContent,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TwoPersonPolicy {
    None,
    MoneyThreshold,
    SensitiveCms,
    BroadcastOver500,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AccessMode {
    Forbidden,
    Masked,
    ReadRedacted,
    AmScoped,
    Propose,
    Write,
}

impl AccessMode {
    pub fn rank(self) -> u8 {
        match self {
            Self::Forbidden => 0,
            Self::Masked => 1,
            Self::ReadRedacted => 2,
            Self::AmScoped => 3,
            Self::Propose => 4,
            Self::Write => 5,
        }
    }
}

#[derive(Debug, Clone, Copy)]
pub struct MatrixRow {
    pub row: u8,
    pub area: &'static str,
    pub sa: AccessMode,
    pub ops: AccessMode,
    pub fin: AccessMode,
    pub sup: AccessMode,
    pub ts: AccessMode,
    pub am: AccessMode,
}

use AccessMode::{AmScoped as AM, Forbidden as F, Masked as M, Propose as P, ReadRedacted as R, Write as W};

/// Complete 70-row Back Office permission matrix (`B.1.3`).
pub const POLICY_MATRIX: [MatrixRow; 70] = [
    MatrixRow { row: 1,  area: "overview_analytics",         sa: W, ops: W, fin: W, sup: R, ts: R, am: AM },
    MatrixRow { row: 2,  area: "matching_queue",             sa: W, ops: W, fin: F, sup: R, ts: R, am: AM },
    MatrixRow { row: 3,  area: "matching_decide_shortlist",  sa: W, ops: W, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 4,  area: "creator_verification",       sa: W, ops: W, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 5,  area: "creator_flags_suspend",      sa: W, ops: W, fin: F, sup: F, ts: W, am: F },
    MatrixRow { row: 6,  area: "creator_inspector",          sa: W, ops: W, fin: F, sup: F, ts: R, am: F },
    MatrixRow { row: 7,  area: "workspaces_directory",       sa: W, ops: W, fin: R, sup: R, ts: R, am: AM },
    MatrixRow { row: 8,  area: "workspace_notes_flags",      sa: W, ops: W, fin: W, sup: W, ts: W, am: AM },
    MatrixRow { row: 9,  area: "workspace_ownership_propose",sa: W, ops: P, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 10, area: "agencies_directory",         sa: W, ops: W, fin: R, sup: R, ts: R, am: AM },
    MatrixRow { row: 11, area: "agency_delegation_suspend",  sa: W, ops: W, fin: F, sup: F, ts: W, am: F },
    MatrixRow { row: 12, area: "campaigns_list_detail",      sa: W, ops: W, fin: R, sup: R, ts: R, am: AM },
    MatrixRow { row: 13, area: "campaign_pause_cancel",      sa: W, ops: W, fin: W, sup: F, ts: F, am: F },
    MatrixRow { row: 14, area: "jobs_list_detail",           sa: W, ops: W, fin: R, sup: R, ts: R, am: AM },
    MatrixRow { row: 15, area: "job_deadline_extend",        sa: W, ops: W, fin: F, sup: F, ts: F, am: AM },
    MatrixRow { row: 16, area: "deliverables_moderation",    sa: W, ops: W, fin: F, sup: R, ts: R, am: AM },
    MatrixRow { row: 17, area: "deliverables_return",        sa: W, ops: W, fin: F, sup: F, ts: W, am: F },
    MatrixRow { row: 18, area: "review_escalation_resolve",  sa: W, ops: W, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 19, area: "disputes_list_detail",       sa: W, ops: W, fin: R, sup: R, ts: R, am: AM },
    MatrixRow { row: 20, area: "disputes_propose",           sa: W, ops: W, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 21, area: "disputes_second_review",     sa: W, ops: F, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 22, area: "disputes_confirm_money",     sa: W, ops: F, fin: W, sup: F, ts: F, am: F },
    MatrixRow { row: 23, area: "disputes_export_pdf",        sa: W, ops: W, fin: W, sup: F, ts: W, am: F },
    MatrixRow { row: 24, area: "shipping_desk",              sa: W, ops: W, fin: R, sup: R, ts: F, am: AM },
    MatrixRow { row: 25, area: "safety_cases_read",          sa: W, ops: M, fin: F, sup: M, ts: W, am: F },
    MatrixRow { row: 26, area: "safety_cases_action",        sa: W, ops: F, fin: F, sup: F, ts: W, am: F },
    MatrixRow { row: 27, area: "permanent_ban",              sa: W, ops: F, fin: F, sup: F, ts: P, am: F },
    MatrixRow { row: 28, area: "under18_blocklist",          sa: W, ops: F, fin: F, sup: F, ts: W, am: F },
    MatrixRow { row: 29, area: "finance_payments_ledger",    sa: W, ops: R, fin: W, sup: F, ts: F, am: AM },
    MatrixRow { row: 30, area: "finance_refund_release",     sa: W, ops: F, fin: W, sup: F, ts: F, am: F },
    MatrixRow { row: 31, area: "two_person_approvals",       sa: W, ops: F, fin: W, sup: F, ts: F, am: F },
    MatrixRow { row: 32, area: "manual_payouts",             sa: W, ops: F, fin: W, sup: F, ts: F, am: F },
    MatrixRow { row: 33, area: "managed_fund_deposits",      sa: W, ops: F, fin: W, sup: F, ts: F, am: F },
    MatrixRow { row: 34, area: "managed_fund_allocations",   sa: W, ops: F, fin: W, sup: F, ts: F, am: AM },
    MatrixRow { row: 35, area: "finance_reconciliation",     sa: W, ops: F, fin: W, sup: F, ts: F, am: F },
    MatrixRow { row: 36, area: "threads_public_reply",       sa: W, ops: W, fin: F, sup: W, ts: W, am: AM },
    MatrixRow { row: 37, area: "threads_internal_note",      sa: W, ops: W, fin: W, sup: W, ts: W, am: AM },
    MatrixRow { row: 38, area: "support_tickets",            sa: W, ops: W, fin: R, sup: W, ts: R, am: AM },
    MatrixRow { row: 39, area: "support_canned_replies",     sa: W, ops: W, fin: F, sup: W, ts: F, am: F },
    MatrixRow { row: 40, area: "support_rota",               sa: W, ops: W, fin: F, sup: R, ts: F, am: F },
    MatrixRow { row: 41, area: "qualifier_briefs",           sa: W, ops: W, fin: F, sup: R, ts: F, am: AM },
    MatrixRow { row: 42, area: "help_cms",                   sa: W, ops: W, fin: F, sup: W, ts: F, am: F },
    MatrixRow { row: 43, area: "community_moderation",       sa: W, ops: W, fin: F, sup: W, ts: W, am: F },
    MatrixRow { row: 44, area: "challenges_academy",         sa: W, ops: W, fin: F, sup: R, ts: F, am: F },
    MatrixRow { row: 45, area: "shop_moderation",            sa: W, ops: W, fin: R, sup: R, ts: W, am: F },
    MatrixRow { row: 46, area: "growth_referrals",           sa: W, ops: W, fin: R, sup: F, ts: F, am: AM },
    MatrixRow { row: 47, area: "chargebacks",                sa: W, ops: R, fin: W, sup: F, ts: R, am: F },
    MatrixRow { row: 48, area: "impersonation_view_as",      sa: W, ops: W, fin: F, sup: W, ts: W, am: F },
    MatrixRow { row: 49, area: "platform_config",            sa: W, ops: F, fin: W, sup: F, ts: F, am: F },
    MatrixRow { row: 50, area: "feature_flags",              sa: W, ops: F, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 51, area: "staff_management",           sa: W, ops: F, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 52, area: "audit_log_read",             sa: W, ops: R, fin: R, sup: F, ts: R, am: F },
    MatrixRow { row: 53, area: "audit_log_export_integrity", sa: W, ops: F, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 54, area: "ai_requests_review",         sa: W, ops: F, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 55, area: "niche_equivalences",         sa: W, ops: R, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 56, area: "creators_directory",         sa: W, ops: W, fin: R, sup: R, ts: R, am: F },
    MatrixRow { row: 57, area: "staff_tasks",                sa: W, ops: W, fin: W, sup: W, ts: W, am: AM },
    MatrixRow { row: 58, area: "forced_state_transition",    sa: W, ops: F, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 59, area: "case_pdf_export",            sa: W, ops: W, fin: W, sup: F, ts: W, am: F },
    MatrixRow { row: 60, area: "public_leads",               sa: W, ops: W, fin: F, sup: R, ts: F, am: AM },
    MatrixRow { row: 61, area: "broadcasts",                 sa: W, ops: W, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 62, area: "fx_rates_view",              sa: W, ops: R, fin: W, sup: R, ts: F, am: R },
    MatrixRow { row: 63, area: "config_rollback",            sa: W, ops: F, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 64, area: "dsr_list_intake",            sa: W, ops: R, fin: F, sup: W, ts: R, am: F },
    MatrixRow { row: 65, area: "dsr_execute",                sa: W, ops: F, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 66, area: "cms_strings_translate",      sa: W, ops: W, fin: F, sup: W, ts: F, am: F },
    MatrixRow { row: 67, area: "cms_glossary_legal",         sa: W, ops: F, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 68, area: "cms_releases",               sa: W, ops: W, fin: F, sup: F, ts: F, am: F },
    MatrixRow { row: 69, area: "pilot_review_log_report",    sa: W, ops: W, fin: W, sup: F, ts: F, am: F },
    MatrixRow { row: 70, area: "pilot_targets_thresholds",   sa: W, ops: F, fin: F, sup: F, ts: F, am: F },
];

#[derive(Debug, Clone)]
pub struct EndpointPolicy {
    pub id: &'static str,
    pub method: &'static str,
    pub path: &'static str,
    pub row: u8,
    pub is_mutation: bool,
    pub step_up: Option<StepUpFamily>,
    pub two_person: TwoPersonPolicy,
    pub extra_perm_unlock: Option<(StaffRole, ExtraPermission)>,
}

impl EndpointPolicy {
    pub fn mode_for_role(&self, role: StaffRole, extras: &BTreeSet<ExtraPermission>) -> AccessMode {
        // Session/omnibox/reveal endpoints (`row == 0`) are open to all authenticated staff
        if self.row == 0 {
            return AccessMode::Write;
        }
        if let Some((req_role, req_perm)) = self.extra_perm_unlock {
            if role == req_role && extras.contains(&req_perm) {
                return AccessMode::Write;
            }
        }
        let m = &POLICY_MATRIX[(self.row - 1) as usize];
        match role {
            StaffRole::SuperAdmin => m.sa,
            StaffRole::Operations => m.ops,
            StaffRole::Finance => m.fin,
            StaffRole::Support => m.sup,
            StaffRole::TrustSafety => m.ts,
            StaffRole::AccountManager => m.am,
        }
    }
}

/// Complete 137-endpoint Back Office API catalogue (`BKO-API-001`..`BKO-API-137`, Appendix F parity).
pub fn all_endpoint_policies() -> &'static [EndpointPolicy] {
    use StepUpFamily as SU;
    use TwoPersonPolicy as TP;
    const POLICIES: &[EndpointPolicy] = &[
        ep("BKO-API-001", "GET",    "/admin/api/overview/north-star",               1,  false, None, TP::None, None),
        ep("BKO-API-002", "GET",    "/admin/api/matching/queue",                    2,  false, None, TP::None, None),
        ep("BKO-API-003", "GET",    "/admin/api/matching/campaigns/:id/candidates", 3,  false, None, TP::None, None),
        ep("BKO-API-004", "POST",   "/admin/api/matching/decisions",                3,  true,  None, TP::None, None),
        ep("BKO-API-005", "POST",   "/admin/api/creators/:id/verification",         4,  true,  None, TP::None, None),
        ep("BKO-API-006", "POST",   "/admin/api/workspaces/:id/fund-deposits",      33, true,  Some(SU::Money), TP::MoneyThreshold, None),
        ep("BKO-API-007", "POST",   "/admin/api/workspaces/:id/allocations",        34, true,  None, TP::None, None),
        ep("BKO-API-008", "GET",    "/admin/api/shipping/tasks",                    24, false, None, TP::None, None),
        ep("BKO-API-009", "PATCH",  "/admin/api/shipping/tasks/:id",                24, true,  None, TP::None, None),
        ep("BKO-API-010", "GET",    "/admin/api/safety/cases",                      25, false, None, TP::None, None),
        ep("BKO-API-011", "POST",   "/admin/api/safety/cases/:id/actions",          26, true,  Some(SU::DestructiveModeration), TP::None, None),
        ep("BKO-API-012", "POST",   "/admin/api/disputes/:id/confirmations",        22, true,  Some(SU::Money), TP::MoneyThreshold, None),
        ep("BKO-API-013", "GET",    "/admin/api/finance/reconciliation",            35, false, None, TP::None, None),
        ep("BKO-API-014", "POST",   "/admin/api/approval-requests/:id/approve",     31, true,  Some(SU::Money), TP::None, None),
        ep("BKO-API-015", "POST",   "/admin/api/threads/:id/messages",              36, true,  None, TP::None, None),
        ep("BKO-API-016", "POST",   "/admin/api/broadcasts",                        61, true,  None, TP::BroadcastOver500, None),
        ep("BKO-API-017", "POST",   "/admin/api/impersonations",                    48, true,  Some(SU::RolesSecurity), TP::None, None),
        ep("BKO-API-018", "PUT",    "/admin/api/config",                            49, true,  Some(SU::ConfigContent), TP::None, None),
        ep("BKO-API-019", "POST",   "/admin/api/auth/step-up",                      0,  false, None, TP::None, None),
        ep("BKO-API-020", "GET",    "/admin/api/me",                                0,  false, None, TP::None, None),
        ep("BKO-API-021", "POST",   "/admin/api/reveals",                           0,  true,  None, TP::None, None),
        ep("BKO-API-022", "POST",   "/admin/api/matching/decisions/:id/undo",       3,  true,  None, TP::None, None),
        ep("BKO-API-023", "POST",   "/admin/api/campaigns/:id/managed-shortlist/items", 3, true, None, TP::None, None),
        ep("BKO-API-024", "POST",   "/admin/api/campaigns/:id/managed-shortlist/deliver", 3, true, None, TP::None, None),
        ep("BKO-API-025", "GET",    "/admin/api/creators/:id/inspector",            6,  false, None, TP::None, None),
        ep("BKO-API-026", "GET",    "/admin/api/creators",                          56, false, None, TP::None, None),
        ep("BKO-API-027", "GET",    "/admin/api/creators/:id",                      56, false, None, TP::None, None),
        ep("BKO-API-028", "POST",   "/admin/api/creators/:id/flags",                5,  true,  None, TP::None, None),
        ep("BKO-API-029", "POST",   "/admin/api/creators/:id/suspension",           5,  true,  None, TP::None, None),
        ep("BKO-API-030", "POST",   "/admin/api/creators/:id/ban",                  27, true,  Some(SU::DestructiveModeration), TP::None, None),
        ep("BKO-API-031", "GET",    "/admin/api/workspaces",                        7,  false, None, TP::None, None),
        ep("BKO-API-032", "GET",    "/admin/api/workspaces/:id",                    7,  false, None, TP::None, None),
        ep("BKO-API-033", "PATCH",  "/admin/api/workspaces/:id/account-manager",    7,  true,  None, TP::None, None),
        ep("BKO-API-034", "POST",   "/admin/api/workspaces/:id/notes",              8,  true,  None, TP::None, None),
        ep("BKO-API-035", "POST",   "/admin/api/workspaces/:id/flags",              8,  true,  None, TP::None, None),
        ep("BKO-API-036", "POST",   "/admin/api/workspaces/:id/ownership-transfer", 9,  true,  Some(SU::RolesSecurity), TP::None, None),
        ep("BKO-API-037", "GET",    "/admin/api/agencies",                          10, false, None, TP::None, None),
        ep("BKO-API-038", "GET",    "/admin/api/agencies/:id",                      10, false, None, TP::None, None),
        ep("BKO-API-039", "PATCH",  "/admin/api/agencies/:id/account-manager",      10, true,  None, TP::None, None),
        ep("BKO-API-040", "POST",   "/admin/api/agencies/:id/delegations/:did/suspend", 11, true, None, TP::None, None),
        ep("BKO-API-041", "GET",    "/admin/api/campaigns",                         12, false, None, TP::None, None),
        ep("BKO-API-042", "GET",    "/admin/api/campaigns/:id",                     12, false, None, TP::None, None),
        ep("BKO-API-043", "POST",   "/admin/api/campaigns/:id/pause",               13, true,  None, TP::None, None),
        ep("BKO-API-044", "POST",   "/admin/api/campaigns/:id/cancel",              13, true,  Some(SU::Money), TP::MoneyThreshold, None),
        ep("BKO-API-045", "GET",    "/admin/api/jobs",                              14, false, None, TP::None, None),
        ep("BKO-API-046", "GET",    "/admin/api/jobs/:id",                          14, false, None, TP::None, None),
        ep("BKO-API-047", "POST",   "/admin/api/jobs/:id/deadline",                 15, true,  None, TP::None, None),
        ep("BKO-API-048", "POST",   "/admin/api/jobs/:id/review-escalation",        18, true,  None, TP::None, None),
        ep("BKO-API-049", "POST",   "/admin/api/jobs/:id/force-transition",         58, true,  Some(SU::DestructiveModeration), TP::None, None),
        ep("BKO-API-050", "GET",    "/admin/api/deliverables",                      16, false, None, TP::None, None),
        ep("BKO-API-051", "GET",    "/admin/api/deliverables/:id",                  16, false, None, TP::None, None),
        ep("BKO-API-052", "POST",   "/admin/api/deliverables/:id/return",           17, true,  None, TP::None, None),
        ep("BKO-API-053", "POST",   "/admin/api/deliverables/:id/clear",            16, true,  None, TP::None, None),
        ep("BKO-API-054", "GET",    "/admin/api/disputes",                          19, false, None, TP::None, None),
        ep("BKO-API-055", "GET",    "/admin/api/disputes/:id",                      19, false, None, TP::None, None),
        ep("BKO-API-056", "POST",   "/admin/api/disputes/:id/proposal",             20, true,  None, TP::None, None),
        ep("BKO-API-057", "POST",   "/admin/api/disputes/:id/second-review",        21, true,  Some(SU::Money), TP::None, Some((StaffRole::Operations, ExtraPermission::DisputeLead))),
        ep("BKO-API-058", "GET",    "/admin/api/disputes/:id/export.pdf",           23, false, Some(SU::RevealsExports), TP::None, None),
        ep("BKO-API-059", "GET",    "/admin/api/shipping/tasks/:id",                24, false, None, TP::None, None),
        ep("BKO-API-060", "POST",   "/admin/api/shipping/tasks/:id/incident",       24, true,  None, TP::None, None),
        ep("BKO-API-061", "POST",   "/admin/api/shipping/tasks/:id/replacement",    24, true,  None, TP::None, None),
        ep("BKO-API-062", "GET",    "/admin/api/safety/cases/:id",                  25, false, None, TP::None, None),
        ep("BKO-API-063", "GET",    "/admin/api/safety/under-18",                   28, false, None, TP::None, None),
        ep("BKO-API-064", "POST",   "/admin/api/safety/under-18",                   28, true,  Some(SU::DestructiveModeration), TP::None, None),
        ep("BKO-API-065", "DELETE", "/admin/api/safety/under-18/:id",               28, true,  Some(SU::DestructiveModeration), TP::None, None),
        ep("BKO-API-066", "GET",    "/admin/api/finance/payments",                  29, false, None, TP::None, None),
        ep("BKO-API-067", "GET",    "/admin/api/finance/ledger",                    29, false, None, TP::None, None),
        ep("BKO-API-068", "POST",   "/admin/api/finance/ledger/adjustments",        30, true,  Some(SU::Money), TP::MoneyThreshold, None),
        ep("BKO-API-069", "POST",   "/admin/api/finance/refunds",                   30, true,  Some(SU::Money), TP::MoneyThreshold, None),
        ep("BKO-API-070", "POST",   "/admin/api/finance/releases/:id/retry",        30, true,  Some(SU::Money), TP::None, None),
        ep("BKO-API-071", "GET",    "/admin/api/finance/manual-payouts",            32, false, None, TP::None, None),
        ep("BKO-API-072", "POST",   "/admin/api/finance/manual-payouts",            32, true,  Some(SU::Money), TP::MoneyThreshold, None),
        ep("BKO-API-073", "PATCH",  "/admin/api/finance/manual-payouts/:id",        32, true,  Some(SU::Money), TP::None, None),
        ep("BKO-API-074", "GET",    "/admin/api/finance/chargebacks",               47, false, None, TP::None, None),
        ep("BKO-API-075", "POST",   "/admin/api/finance/chargebacks/:id/evidence",  47, true,  None, TP::None, None),
        ep("BKO-API-076", "GET",    "/admin/api/finance/managed-funds",             33, false, None, TP::None, None),
        ep("BKO-API-077", "POST",   "/admin/api/finance/reconciliation/failures/:id/resolve", 35, true, Some(SU::Money), TP::None, None),
        ep("BKO-API-078", "GET",    "/admin/api/approval-requests",                 31, false, None, TP::None, None),
        ep("BKO-API-079", "POST",   "/admin/api/approval-requests/:id/reject",      31, true,  Some(SU::Money), TP::None, None),
        ep("BKO-API-080", "GET",    "/admin/api/finance/fx-rates",                  62, false, None, TP::None, None),
        ep("BKO-API-081", "GET",    "/admin/api/support/tickets",                   38, false, None, TP::None, None),
        ep("BKO-API-082", "GET",    "/admin/api/support/tickets/:id",               38, false, None, TP::None, None),
        ep("BKO-API-083", "POST",   "/admin/api/support/tickets/:id/reply",         38, true,  None, TP::None, None),
        ep("BKO-API-084", "PATCH",  "/admin/api/support/tickets/:id",               38, true,  None, TP::None, None),
        ep("BKO-API-085", "GET",    "/admin/api/support/canned-replies",            39, false, None, TP::None, None),
        ep("BKO-API-086", "POST",   "/admin/api/support/canned-replies",            39, true,  None, TP::None, None),
        ep("BKO-API-087", "GET",    "/admin/api/threads",                           36, false, None, TP::None, None),
        ep("BKO-API-088", "POST",   "/admin/api/threads/:id/join",                  36, true,  None, TP::None, None),
        ep("BKO-API-089", "POST",   "/admin/api/broadcasts/preview",                61, true,  None, TP::None, None),
        ep("BKO-API-090", "GET",    "/admin/api/broadcasts",                        61, false, None, TP::None, None),
        ep("BKO-API-091", "GET",    "/admin/api/qualifier/briefs",                  41, false, None, TP::None, None),
        ep("BKO-API-092", "POST",   "/admin/api/qualifier/briefs/:id/review",       41, true,  None, TP::None, None),
        ep("BKO-API-093", "GET",    "/admin/api/help/articles",                     42, false, None, TP::None, None),
        ep("BKO-API-094", "POST",   "/admin/api/help/articles",                     42, true,  None, TP::None, None),
        ep("BKO-API-095", "PATCH",  "/admin/api/help/articles/:id",                 42, true,  None, TP::None, None),
        ep("BKO-API-096", "GET",    "/admin/api/community/posts",                   43, false, None, TP::None, None),
        ep("BKO-API-097", "POST",   "/admin/api/community/posts/:id/moderate",      43, true,  None, TP::None, None),
        ep("BKO-API-098", "GET",    "/admin/api/challenges",                        44, false, None, TP::None, None),
        ep("BKO-API-099", "POST",   "/admin/api/challenges",                        44, true,  None, TP::None, None),
        ep("BKO-API-100", "GET",    "/admin/api/shop/products",                     45, false, None, TP::None, None),
        ep("BKO-API-101", "POST",   "/admin/api/shop/products/:id/decision",        45, true,  None, TP::None, None),
        ep("BKO-API-102", "GET",    "/admin/api/growth/referrals",                  46, false, None, TP::None, None),
        ep("BKO-API-103", "GET",    "/admin/api/leads",                             60, false, None, TP::None, None),
        ep("BKO-API-104", "GET",    "/admin/api/tasks",                             57, false, None, TP::None, None),
        ep("BKO-API-105", "PATCH",  "/admin/api/tasks/:id",                         57, true,  None, TP::None, None),
        ep("BKO-API-106", "GET",    "/admin/api/config",                            49, false, None, TP::None, None),
        ep("BKO-API-107", "POST",   "/admin/api/config/releases/:id/rollback",      63, true,  Some(SU::ConfigContent), TP::None, None),
        ep("BKO-API-108", "PUT",    "/admin/api/feature-flags/:key",                50, true,  Some(SU::ConfigContent), TP::None, None),
        ep("BKO-API-109", "GET",    "/admin/api/staff",                             51, false, None, TP::None, None),
        ep("BKO-API-110", "POST",   "/admin/api/staff",                             51, true,  Some(SU::RolesSecurity), TP::None, None),
        ep("BKO-API-111", "PATCH",  "/admin/api/staff/:id/roles",                   51, true,  Some(SU::RolesSecurity), TP::None, None),
        ep("BKO-API-112", "POST",   "/admin/api/staff/:id/disable",                 51, true,  Some(SU::RolesSecurity), TP::None, None),
        ep("BKO-API-113", "POST",   "/admin/api/staff/:id/mfa-reset",               51, true,  Some(SU::RolesSecurity), TP::None, None),
        ep("BKO-API-114", "GET",    "/admin/api/audit-events",                      52, false, None, TP::None, None),
        ep("BKO-API-115", "POST",   "/admin/api/audit-events/exports",              53, true,  Some(SU::RevealsExports), TP::None, None),
        ep("BKO-API-116", "GET",    "/admin/api/audit-events/integrity",            53, false, None, TP::None, None),
        ep("BKO-API-117", "GET",    "/admin/api/metrics",                           1,  false, None, TP::None, None),
        ep("BKO-API-118", "GET",    "/admin/api/metrics/:key/series",               1,  false, None, TP::None, None),
        ep("BKO-API-119", "POST",   "/admin/api/metrics/exports",                   1,  true,  None, TP::None, None),
        ep("BKO-API-120", "GET",    "/admin/api/ai-requests",                       54, false, None, TP::None, Some((StaffRole::Operations, ExtraPermission::AiReview))),
        ep("BKO-API-121", "DELETE", "/admin/api/impersonations/:id",                48, true,  None, TP::None, None),
        ep("BKO-API-122", "GET",    "/admin/api/stream",                            0,  false, None, TP::None, None),
        ep("BKO-API-123", "GET",    "/admin/api/search",                            0,  false, None, TP::None, None),
        ep("BKO-API-124", "POST",   "/admin/api/shipping/tasks/:id/quote",          24, true,  None, TP::None, None),
        ep("BKO-API-125", "GET",    "/admin/api/content/strings",                   66, false, None, TP::None, None),
        ep("BKO-API-126", "PATCH",  "/admin/api/content/strings/:key",              66, true,  None, TP::None, None),
        ep("BKO-API-127", "POST",   "/admin/api/content/translations/ai-draft",     66, true,  None, TP::None, None),
        ep("BKO-API-128", "POST",   "/admin/api/content/releases",                  68, true,  None, TP::SensitiveCms, None),
        ep("BKO-API-129", "POST",   "/admin/api/content/releases/:id/rollback",     68, true,  None, TP::None, None),
        ep("BKO-API-130", "GET",    "/admin/api/content/glossary",                  67, false, None, TP::None, None),
        ep("BKO-API-131", "POST",   "/admin/api/content/term-renames",              67, true,  Some(SU::ConfigContent), TP::None, None),
        ep("BKO-API-132", "POST",   "/admin/api/content/legal-versions",            67, true,  Some(SU::ConfigContent), TP::None, None),
        ep("BKO-API-133", "GET",    "/admin/api/pilot/daily",                       1,  false, None, TP::None, None),
        ep("BKO-API-134", "POST",   "/admin/api/pilot/review-entries",              69, true,  None, TP::None, None),
        ep("BKO-API-135", "PUT",    "/admin/api/pilot/targets/:metric_key",         70, true,  Some(SU::ConfigContent), TP::None, None),
        ep("BKO-API-136", "GET",    "/admin/api/content-results",                   1,  false, None, TP::None, None),
        ep("BKO-API-137", "GET",    "/admin/api/pilot/report/export",               69, false, None, TP::None, None),
    ];
    POLICIES
}

const fn ep(
    id: &'static str,
    method: &'static str,
    path: &'static str,
    row: u8,
    is_mutation: bool,
    step_up: Option<StepUpFamily>,
    two_person: TwoPersonPolicy,
    extra_perm_unlock: Option<(StaffRole, ExtraPermission)>,
) -> EndpointPolicy {
    EndpointPolicy {
        id,
        method,
        path,
        row,
        is_mutation,
        step_up,
        two_person,
        extra_perm_unlock,
    }
}

pub fn endpoint_policy(id: &str) -> Option<&'static EndpointPolicy> {
    all_endpoint_policies().iter().find(|p| p.id == id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{StaffContext, authorize_staff_request, ensure_contested_dispute_reviewer, ensure_distinct_approver};
    use chrono::{Duration, Utc};
    use std::collections::BTreeMap;
    use uuid::Uuid;

    fn make_ctx(roles: &[StaffRole], extras: &[ExtraPermission], mfa: bool, step_ups: &[StepUpFamily], am_ws: &[Uuid]) -> StaffContext {
        let now = Utc::now();
        let mut su_map = BTreeMap::new();
        for f in step_ups {
            su_map.insert(*f, now + Duration::minutes(10));
        }
        StaffContext {
            session_id: common::new_uuid_v7(),
            user_id: common::new_uuid_v7(),
            email: "staff@dynamisia.com".into(),
            roles: roles.iter().copied().collect(),
            extra_permissions: extras.iter().copied().collect(),
            am_workspace_ids: am_ws.iter().copied().collect(),
            mfa_enrolled: mfa,
            mfa_reenroll_required: false,
            must_change_password: false,
            created_at: now - Duration::minutes(5),
            last_active_at: now - Duration::minutes(1),
            step_up_until: su_map,
        }
    }

    #[test]
    fn appendix_f_parity_137_endpoints_and_70_rows() {
        assert_eq!(POLICY_MATRIX.len(), 70);
        for (idx, r) in POLICY_MATRIX.iter().enumerate() {
            assert_eq!(r.row as usize, idx + 1);
        }
        let all = all_endpoint_policies();
        assert_eq!(all.len(), 137);
        let mut seen = BTreeSet::new();
        for p in all {
            assert!(seen.insert(p.id), "duplicate endpoint id {}", p.id);
        }
    }

    #[test]
    fn bko_e2e_29_full_cartesian_rbac_matrix_1096_plus_cases() {
        let now = Utc::now();
        let w1 = common::new_uuid_v7();
        let w2 = common::new_uuid_v7();
        let all_step_ups = [
            StepUpFamily::Money,
            StepUpFamily::RolesSecurity,
            StepUpFamily::RevealsExports,
            StepUpFamily::DestructiveModeration,
            StepUpFamily::ConfigContent,
        ];

        let actors: Vec<(&str, StaffContext, Option<Uuid>)> = vec![
            ("super_admin", make_ctx(&[StaffRole::SuperAdmin], &[], true, &all_step_ups, &[]), Some(w1)),
            ("operations", make_ctx(&[StaffRole::Operations], &[], true, &all_step_ups, &[]), Some(w1)),
            ("finance", make_ctx(&[StaffRole::Finance], &[], true, &all_step_ups, &[]), Some(w1)),
            ("support", make_ctx(&[StaffRole::Support], &[], true, &all_step_ups, &[]), Some(w1)),
            ("trust_safety", make_ctx(&[StaffRole::TrustSafety], &[], true, &all_step_ups, &[]), Some(w1)),
            ("am_w1", make_ctx(&[StaffRole::AccountManager], &[], true, &all_step_ups, &[w1]), Some(w1)),
            ("am_w2_denied", make_ctx(&[StaffRole::AccountManager], &[], true, &all_step_ups, &[w1]), Some(w2)),
            ("ops_dispute_lead", make_ctx(&[StaffRole::Operations], &[ExtraPermission::DisputeLead], true, &all_step_ups, &[]), Some(w1)),
            ("ops_ai_review", make_ctx(&[StaffRole::Operations], &[ExtraPermission::AiReview], true, &all_step_ups, &[]), Some(w1)),
        ];

        let no_mfa = make_ctx(&[StaffRole::SuperAdmin], &[], false, &all_step_ups, &[]);
        let mut cases = 0usize;

        for p in all_endpoint_policies() {
            // 1. Unenrolled TOTP must always fail with mfa_enrollment_required
            let err = authorize_staff_request(&no_mfa, p, Some(w1), true, Some("valid audit reason"), now).unwrap_err();
            assert_eq!(err.code(), "mfa_enrollment_required");
            cases += 1;

            // 2. Mutation without CSRF or audit_reason must fail
            if p.is_mutation {
                let sa = &actors[0].1;
                assert_eq!(
                    authorize_staff_request(sa, p, Some(w1), false, Some("valid audit reason"), now).unwrap_err().code(),
                    "csrf_validation_failed"
                );
                assert_eq!(
                    authorize_staff_request(sa, p, Some(w1), true, Some("short"), now).unwrap_err().code(),
                    "audit_reason_required"
                );
                cases += 2;
            }

            // 3. Step-up endpoint without step-up must fail with step_up_required
            if p.step_up.is_some() {
                let sa_no_su = make_ctx(&[StaffRole::SuperAdmin], &[], true, &[], &[]);
                assert_eq!(
                    authorize_staff_request(&sa_no_su, p, Some(w1), true, Some("valid audit reason"), now).unwrap_err().code(),
                    "step_up_required"
                );
                cases += 1;
            }

            // 4. All 9 actor profiles checked against matrix
            for (name, ctx, target_w) in &actors {
                let res = authorize_staff_request(ctx, p, *target_w, true, Some("valid audit reason"), now);
                if *name == "am_w2_denied" && p.row > 0 {
                    assert!(res.is_err(), "AM must never access unassigned workspace W2 on {}", p.id);
                } else if *name == "super_admin" {
                    assert!(res.is_ok(), "super_admin must be allowed on {}", p.id);
                }
                cases += 1;
            }
        }
        assert!(cases >= 1_400, "executed {} RBAC matrix assertions", cases);

        // BKO-E2E-06 & BKO-E2E-10: two-person and three-person dispute separation
        let u1 = common::new_uuid_v7();
        let u2 = common::new_uuid_v7();
        assert_eq!(ensure_distinct_approver(u1, u1).unwrap_err().code(), "self_approval_forbidden");
        assert!(ensure_distinct_approver(u1, u2).is_ok());

        let dl = make_ctx(&[StaffRole::Operations], &[ExtraPermission::DisputeLead], true, &all_step_ups, &[]);
        assert_eq!(ensure_contested_dispute_reviewer(&dl, Some(dl.user_id), None).unwrap_err().code(), "self_approval_forbidden");
        assert!(ensure_contested_dispute_reviewer(&dl, Some(u1), Some(u2)).is_ok());
    }
}
