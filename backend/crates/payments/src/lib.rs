#![forbid(unsafe_code)]

use common::{AppError, new_uuid_v7};
use domain::{
    Currency, DisputeSettlement, JobPricingBreakdown, LedgerAccount, LedgerDirection, LedgerJournal,
    LedgerLine,
};
use serde::{Deserialize, Serialize};

fn debit(account: LedgerAccount, amount_minor: i64, currency: Currency) -> LedgerLine {
    LedgerLine { account, direction: LedgerDirection::Debit, amount_minor, currency }
}

fn credit(account: LedgerAccount, amount_minor: i64, currency: Currency) -> LedgerLine {
    LedgerLine { account, direction: LedgerDirection::Credit, amount_minor, currency }
}

/// `T-01`: Campaign publish 1/3 + deferred brand fee (`BR-06`, `B.4.3`).
pub fn journal_t01_m1_and_brand_fee(m1_minor: i64, brand_fee_minor: i64, currency: Currency) -> Result<LedgerJournal, AppError> {
    let mut lines = vec![
        debit(LedgerAccount::ProcessorClearing, m1_minor + brand_fee_minor, currency),
        credit(LedgerAccount::PayerFundsHeld, m1_minor, currency),
    ];
    if brand_fee_minor > 0 {
        lines.push(credit(LedgerAccount::BrandFeeDeferred, brand_fee_minor, currency));
    }
    let j = LedgerJournal { entry_group_id: new_uuid_v7(), template_code: "T-01".into(), lines };
    j.validate()?;
    Ok(j)
}

/// `T-02`: 2/3 funding + shipping quote (`FD-04`, `B.4.3`).
pub fn journal_t02_m2_and_shipping(m2_minor: i64, shipping_quote_minor: i64, currency: Currency) -> Result<LedgerJournal, AppError> {
    let mut lines = vec![
        debit(LedgerAccount::ProcessorClearing, m2_minor + shipping_quote_minor, currency),
        credit(LedgerAccount::PayerFundsHeld, m2_minor, currency),
    ];
    if shipping_quote_minor > 0 {
        lines.push(credit(LedgerAccount::ShippingPrepaid, shipping_quote_minor, currency));
    }
    let j = LedgerJournal { entry_group_id: new_uuid_v7(), template_code: "T-02".into(), lines };
    j.validate()?;
    Ok(j)
}

/// `T-03`: Final 3/3 + add-on usage rights (`BR-06`, `BR-15`).
pub fn journal_t03_m3_and_rights(m3_and_rights_minor: i64, currency: Currency) -> Result<LedgerJournal, AppError> {
    let j = LedgerJournal {
        entry_group_id: new_uuid_v7(),
        template_code: "T-03".into(),
        lines: vec![
            debit(LedgerAccount::ProcessorClearing, m3_and_rights_minor, currency),
            credit(LedgerAccount::PayerFundsHeld, m3_and_rights_minor, currency),
        ],
    };
    j.validate()?;
    Ok(j)
}

/// `T-04`: Brand fee revenue recognised when first job enters In production (`CAN-005`).
pub fn journal_t04_recognise_brand_fee(brand_fee_minor: i64, currency: Currency) -> Result<LedgerJournal, AppError> {
    let j = LedgerJournal {
        entry_group_id: new_uuid_v7(),
        template_code: "T-04".into(),
        lines: vec![
            debit(LedgerAccount::BrandFeeDeferred, brand_fee_minor, currency),
            credit(LedgerAccount::PlatformFeeRevenue, brand_fee_minor, currency),
        ],
    };
    j.validate()?;
    Ok(j)
}

/// `T-05`: Atomic Approve = Release (`BR-06`, `FD-01`, `BR-15`).
pub fn journal_t05_approve_release(pricing: &JobPricingBreakdown, currency: Currency) -> Result<LedgerJournal, AppError> {
    let total_held = pricing.creator_net_minor + pricing.commission_minor;
    let mut lines = vec![
        debit(LedgerAccount::PayerFundsHeld, total_held, currency),
        credit(LedgerAccount::CreatorPayable, pricing.creator_net_minor, currency),
    ];
    if pricing.commission_minor > 0 {
        lines.push(credit(LedgerAccount::PlatformCommissionRevenue, pricing.commission_minor, currency));
    }
    let j = LedgerJournal { entry_group_id: new_uuid_v7(), template_code: "T-05".into(), lines };
    j.validate()?;
    Ok(j)
}

/// `T-06`: Stripe Connect transfer to creator (`FD-01`).
pub fn journal_t06_stripe_transfer(creator_net_minor: i64, currency: Currency) -> Result<LedgerJournal, AppError> {
    let j = LedgerJournal {
        entry_group_id: new_uuid_v7(),
        template_code: "T-06".into(),
        lines: vec![
            debit(LedgerAccount::CreatorPayable, creator_net_minor, currency),
            credit(LedgerAccount::ProcessorClearing, creator_net_minor, currency),
        ],
    };
    j.validate()?;
    Ok(j)
}

/// `T-07`: Pre-approval dispute settlement (`FD-02`, `BKO-E2E-09`).
pub fn journal_t07_dispute_settlement(s: &DisputeSettlement, currency: Currency) -> Result<LedgerJournal, AppError> {
    let mut lines = vec![debit(LedgerAccount::PayerFundsHeld, s.funded_minor, currency)];
    if s.creator_net_minor > 0 {
        lines.push(credit(LedgerAccount::CreatorPayable, s.creator_net_minor, currency));
    }
    if s.commission_minor > 0 {
        lines.push(credit(LedgerAccount::PlatformCommissionRevenue, s.commission_minor, currency));
    }
    if s.refund_minor > 0 {
        lines.push(credit(LedgerAccount::RefundsPayable, s.refund_minor, currency));
    }
    let j = LedgerJournal { entry_group_id: new_uuid_v7(), template_code: "T-07".into(), lines };
    j.validate()?;
    Ok(j)
}

/// `T-08`: Refund settled (`B.4.3`).
pub fn journal_t08_refund_settled(refund_minor: i64, currency: Currency) -> Result<LedgerJournal, AppError> {
    let j = LedgerJournal {
        entry_group_id: new_uuid_v7(),
        template_code: "T-08".into(),
        lines: vec![
            debit(LedgerAccount::RefundsPayable, refund_minor, currency),
            credit(LedgerAccount::ProcessorClearing, refund_minor, currency),
        ],
    };
    j.validate()?;
    Ok(j)
}

/// `T-09`: Stripe processing fee absorbed by Dynamisia (`BR-19`, `FD-14`).
pub fn journal_t09_processor_fee(fee_minor: i64, currency: Currency) -> Result<LedgerJournal, AppError> {
    let j = LedgerJournal {
        entry_group_id: new_uuid_v7(),
        template_code: "T-09".into(),
        lines: vec![
            debit(LedgerAccount::ProcessorFees, fee_minor, currency),
            credit(LedgerAccount::ProcessorClearing, fee_minor, currency),
        ],
    };
    j.validate()?;
    Ok(j)
}

/// `T-14a` & `T-14b`: Manual bank payout sent & settled (`BKO-E2E-06`).
pub fn journal_t14a_manual_payout_sent(net_minor: i64, currency: Currency) -> Result<LedgerJournal, AppError> {
    let j = LedgerJournal {
        entry_group_id: new_uuid_v7(),
        template_code: "T-14a".into(),
        lines: vec![
            debit(LedgerAccount::CreatorPayable, net_minor, currency),
            credit(LedgerAccount::ManualPayoutClearing, net_minor, currency),
        ],
    };
    j.validate()?;
    Ok(j)
}

pub fn journal_t14b_manual_payout_settled(net_minor: i64, wire_fee_minor: i64, currency: Currency) -> Result<LedgerJournal, AppError> {
    let mut lines = vec![debit(LedgerAccount::ManualPayoutClearing, net_minor, currency)];
    if wire_fee_minor > 0 {
        lines.push(debit(LedgerAccount::ProcessorFees, wire_fee_minor, currency));
    }
    lines.push(credit(LedgerAccount::BankOperating, net_minor + wire_fee_minor, currency));
    let j = LedgerJournal { entry_group_id: new_uuid_v7(), template_code: "T-14b".into(), lines };
    j.validate()?;
    Ok(j)
}

/// `T-18`: Real carrier shipping cost adjustment (`FD-17`, `BKO-E2E-33`).
pub fn journal_t18_shipping_adjustment(delta_minor: i64, dynamisia_fault: bool, currency: Currency) -> Result<LedgerJournal, AppError> {
    let j = if dynamisia_fault {
        LedgerJournal {
            entry_group_id: new_uuid_v7(),
            template_code: "T-18".into(),
            lines: vec![
                debit(LedgerAccount::ShippingCostAbsorbed, delta_minor, currency),
                credit(LedgerAccount::BankOperating, delta_minor, currency),
            ],
        }
    } else {
        LedgerJournal {
            entry_group_id: new_uuid_v7(),
            template_code: "T-18".into(),
            lines: vec![
                debit(LedgerAccount::ProcessorClearing, delta_minor, currency),
                credit(LedgerAccount::ShippingPrepaid, delta_minor, currency),
            ],
        }
    };
    j.validate()?;
    Ok(j)
}

/// Two-person threshold check (`BKO-020`, `BKO-E2E-06`).
pub fn requires_two_person_approval(amount_minor: i64, currency: Currency) -> bool {
    amount_minor >= currency.two_person_threshold_minor()
}

/// Reconciliation checks `R-01..R-09` (`B.4.7`, `BKO-152`, `BKO-E2E-15`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReconciliationInput {
    pub currency: Currency,
    pub unbalanced_groups: i64,
    pub funded_milestones_minor: i64,
    pub ledger_payer_held_minor: i64,
    pub unpaid_releases_minor: i64,
    pub ledger_creator_payable_minor: i64,
    pub shipping_prepaid_expected_minor: i64,
    pub ledger_shipping_prepaid_minor: i64,
    pub approved_without_release_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReconciliationDiscrepancy {
    pub check_code: &'static str,
    pub currency: Currency,
    pub expected_minor: i64,
    pub actual_minor: i64,
}

pub fn run_reconciliation_checks(input: &ReconciliationInput) -> Vec<ReconciliationDiscrepancy> {
    let mut failures = Vec::new();
    if input.unbalanced_groups != 0 {
        failures.push(ReconciliationDiscrepancy {
            check_code: "R-01",
            currency: input.currency,
            expected_minor: 0,
            actual_minor: input.unbalanced_groups,
        });
    }
    if input.funded_milestones_minor != input.ledger_payer_held_minor {
        failures.push(ReconciliationDiscrepancy {
            check_code: "R-02",
            currency: input.currency,
            expected_minor: input.funded_milestones_minor,
            actual_minor: input.ledger_payer_held_minor,
        });
    }
    if input.unpaid_releases_minor != input.ledger_creator_payable_minor {
        failures.push(ReconciliationDiscrepancy {
            check_code: "R-03",
            currency: input.currency,
            expected_minor: input.unpaid_releases_minor,
            actual_minor: input.ledger_creator_payable_minor,
        });
    }
    if input.shipping_prepaid_expected_minor != input.ledger_shipping_prepaid_minor {
        failures.push(ReconciliationDiscrepancy {
            check_code: "R-08",
            currency: input.currency,
            expected_minor: input.shipping_prepaid_expected_minor,
            actual_minor: input.ledger_shipping_prepaid_minor,
        });
    }
    if input.approved_without_release_count != 0 {
        failures.push(ReconciliationDiscrepancy {
            check_code: "R-09",
            currency: input.currency,
            expected_minor: 0,
            actual_minor: input.approved_without_release_count,
        });
    }
    failures
}

/// Payout circuit-breaker (`BKO-152`, `BKO-E2E-15`).
pub fn ensure_reconciliation_clean(open_discrepancies: i64) -> Result<(), AppError> {
    if open_discrepancies > 0 {
        return Err(AppError::conflict(
            "reconciliation_blocked",
            "payouts and refunds are blocked while financial reconciliation discrepancies are open (BKO-152)",
        ));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use domain::{UsageRightsMode, calculate_dispute_settlement, calculate_job_pricing};

    #[test]
    fn journals_and_two_person_thresholds_and_circuit_breaker() {
        let p = calculate_job_pricing(30_000, 10_000, UsageRightsMode::AddOn, 2_000, 1_290, 250, 1_500).unwrap();
        assert!(journal_t01_m1_and_brand_fee(p.m1_minor, p.brand_fee_minor, Currency::EUR).is_ok());
        assert!(journal_t02_m2_and_shipping(p.m2_minor, p.shipping_quote_minor, Currency::EUR).is_ok());
        assert!(journal_t03_m3_and_rights(p.m3_minor + p.usage_rights_minor, Currency::EUR).is_ok());
        assert!(journal_t04_recognise_brand_fee(2_000, Currency::EUR).is_ok());
        assert!(journal_t05_approve_release(&p, Currency::EUR).is_ok());
        assert!(journal_t06_stripe_transfer(p.creator_net_minor, Currency::EUR).is_ok());
        let s = calculate_dispute_settlement(20_000, 10_000, 1_500).unwrap();
        assert!(journal_t07_dispute_settlement(&s, Currency::EUR).is_ok());
        assert!(journal_t08_refund_settled(10_000, Currency::EUR).is_ok());
        assert!(journal_t09_processor_fee(950, Currency::EUR).is_ok());
        assert!(journal_t14a_manual_payout_sent(125_000, Currency::EUR).is_ok());
        assert!(journal_t14b_manual_payout_settled(125_000, 1_500, Currency::EUR).is_ok());
        assert!(journal_t18_shipping_adjustment(250, false, Currency::EUR).is_ok());

        // BKO-E2E-06 thresholds
        assert!(requires_two_person_approval(125_000, Currency::EUR));
        assert!(!requires_two_person_approval(105_000, Currency::USD));
        assert!(requires_two_person_approval(110_000, Currency::USD));

        // BKO-E2E-15 circuit breaker
        let disc = run_reconciliation_checks(&ReconciliationInput {
            currency: Currency::EUR,
            unbalanced_groups: 0,
            funded_milestones_minor: 30_000,
            ledger_payer_held_minor: 29_000,
            unpaid_releases_minor: 0,
            ledger_creator_payable_minor: 0,
            shipping_prepaid_expected_minor: 1_290,
            ledger_shipping_prepaid_minor: 1_290,
            approved_without_release_count: 0,
        });
        assert_eq!(disc.len(), 1);
        assert_eq!(disc[0].check_code, "R-02");
        assert_eq!(ensure_reconciliation_clean(disc.len() as i64).unwrap_err().code(), "reconciliation_blocked");
    }
}
