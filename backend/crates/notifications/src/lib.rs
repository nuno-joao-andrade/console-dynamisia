#![forbid(unsafe_code)]

use common::AppError;
use masking::validate_copy_hygiene;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotificationTemplate {
    pub code: &'static str,
    pub audience: &'static str,
    pub default_title: &'static str,
    pub default_body: &'static str,
}

/// Core verified notification catalogue (`Part 21.2`, `B.10`, `FD-06`).
pub const CATALOGUE: &[NotificationTemplate] = &[
    NotificationTemplate { code: "N-ACC-04", audience: "all", default_title: "Sign-in temporarily locked", default_body: "Five failed sign-in attempts locked your account for 15 minutes." },
    NotificationTemplate { code: "N-ACC-05", audience: "all", default_title: "Recovery code used", default_body: "A two-step verification recovery code was used. Re-enrol TOTP on your next sign-in." },
    NotificationTemplate { code: "N-ACC-07", audience: "all", default_title: "New device sign-in", default_body: "A sign-in occurred from a new device." },
    NotificationTemplate { code: "N-BRD-01", audience: "brand", default_title: "New creator application", default_body: "{creator_short_name} applied to your campaign." },
    NotificationTemplate { code: "N-BRD-04", audience: "brand", default_title: "Deliverables submitted for review", default_body: "{creator_short_name} submitted deliverables for your review within 72 hours." },
    NotificationTemplate { code: "N-BRD-07", audience: "brand", default_title: "Managed shortlist ready", default_body: "Your Dynamisia shortlist is ready to review." },
    NotificationTemplate { code: "N-BRD-17", audience: "brand", default_title: "Product received by creator", default_body: "{creator_short_name} confirmed receipt of the shipment." },
    NotificationTemplate { code: "N-BRD-20", audience: "brand", default_title: "Add content results", default_body: "Your {checkpoint} content results checkpoint is due for {asset_title}." },
    NotificationTemplate { code: "N-CRT-05", audience: "creator", default_title: "New campaign invitation", default_body: "You have been invited to a campaign on Dynamisia." },
    NotificationTemplate { code: "N-CRT-11", audience: "creator", default_title: "Deliverables approved", default_body: "Your deliverables were approved by the brand." },
    NotificationTemplate { code: "N-CRT-13", audience: "creator", default_title: "Payment released", default_body: "{amount} has been released to your payout account." },
    NotificationTemplate { code: "N-CRT-28", audience: "creator", default_title: "Brand shared content results", default_body: "New performance results are available in My stats." },
    NotificationTemplate { code: "N-PAY-01", audience: "brand", default_title: "1/3 funding needed", default_body: "Fund the first 1/3 milestone ({amount}) to open your campaign." },
    NotificationTemplate { code: "N-PAY-02", audience: "brand", default_title: "2/3 funding needed", default_body: "Fund 2/3 ({amount}) to start production and shipping." },
    NotificationTemplate { code: "N-PAY-04", audience: "brand", default_title: "Final 1/3 funding needed", default_body: "Deliverables arrived. Fund the final 1/3 ({amount}) so approval can release payment." },
    NotificationTemplate { code: "N-PAY-08", audience: "brand", default_title: "Refund processed", default_body: "A refund of {amount} has been issued." },
    NotificationTemplate { code: "N-DSP-04", audience: "all", default_title: "Dispute outcome confirmed", default_body: "The dispute decision has been finalised by Dynamisia." },
    NotificationTemplate { code: "N-TS-03", audience: "all", default_title: "Account safety notice", default_body: "Keep all communication and payments inside Dynamisia." },
    NotificationTemplate { code: "N-BRC-01", audience: "all", default_title: "Dynamisia update", default_body: "{body}" },
    NotificationTemplate { code: "N-STF-02", audience: "staff", default_title: "Managed shortlist approaching 48h SLA", default_body: "A managed match shortlist is due soon." },
    NotificationTemplate { code: "N-STF-05", audience: "staff", default_title: "72h review window escalated", default_body: "A brand review window expired without auto-approval. Staff follow-up required." },
    NotificationTemplate { code: "N-STF-08", audience: "staff", default_title: "Support ticket SLA alert", default_body: "Ticket {ticket_id} requires a first reply within 24 hours." },
    NotificationTemplate { code: "N-STF-10", audience: "staff", default_title: "Reconciliation discrepancy detected", default_body: "Financial reconciliation found {count} discrepancy. Payouts are paused." },
    NotificationTemplate { code: "N-STF-16", audience: "staff", default_title: "Shipping quote required", default_body: "Creator confirmed shipping job {job_id}. Enter carrier quote." },
    NotificationTemplate { code: "N-STF-19", audience: "staff", default_title: "Configuration or copy published", default_body: "Release {release} was published by {actor}." },
    NotificationTemplate { code: "N-STF-22", audience: "staff", default_title: "Security alert", default_body: "{detail}" },
    NotificationTemplate { code: "N-STF-23", audience: "staff", default_title: "Under-18 blocklist hit", default_body: "A blocked minor identifier attempted registration or update." },
    NotificationTemplate { code: "N-STF-25", audience: "staff", default_title: "Daily pilot review digest (07:30)", default_body: "{red_count} red metrics, {amber_count} amber metrics, {stuck_count} stuck items." },
];

pub fn render_notification(
    code: &str,
    vars: &BTreeMap<String, String>,
) -> Result<(String, String), AppError> {
    let tpl = CATALOGUE
        .iter()
        .find(|t| t.code == code)
        .ok_or_else(|| AppError::not_found(format!("unknown notification code {}", code)))?;
    let mut title = tpl.default_title.to_string();
    let mut body = tpl.default_body.to_string();
    for (k, v) in vars {
        let placeholder = format!("{{{}}}", k);
        title = title.replace(&placeholder, v);
        body = body.replace(&placeholder, v);
    }
    validate_copy_hygiene(&title, &[])?;
    validate_copy_hygiene(&body, &[])?;
    Ok((title, body))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_notification_templates_pass_copy_hygiene() {
        for tpl in CATALOGUE {
            assert!(validate_copy_hygiene(tpl.default_title, &[]).is_ok(), "{}", tpl.code);
            assert!(validate_copy_hygiene(tpl.default_body, &[]).is_ok(), "{}", tpl.code);
        }
        let mut vars = BTreeMap::new();
        vars.insert("red_count".into(), "1".into());
        vars.insert("amber_count".into(), "2".into());
        vars.insert("stuck_count".into(), "3".into());
        let (t, b) = render_notification("N-STF-25", &vars).unwrap();
        assert!(t.contains("07:30"));
        assert!(b.contains("1 red metrics"));
    }
}
