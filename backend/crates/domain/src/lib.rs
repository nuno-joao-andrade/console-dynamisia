#![forbid(unsafe_code)]

use chrono::{DateTime, NaiveDate, Utc};
use common::AppError;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use uuid::Uuid;

/// Settlement currency (`CUR-001`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub enum Currency {
    EUR,
    USD,
    GBP,
}

impl Currency {
    pub fn as_str(&self) -> &'static str {
        match self {
            Currency::EUR => "EUR",
            Currency::USD => "USD",
            Currency::GBP => "GBP",
        }
    }

    pub fn parse(s: &str) -> Result<Self, AppError> {
        match s {
            "EUR" => Ok(Currency::EUR),
            "USD" => Ok(Currency::USD),
            "GBP" => Ok(Currency::GBP),
            other => Err(AppError::unprocessable("unsupported_currency", format!("unsupported currency: {}", other))),
        }
    }

    /// Two-person approval threshold (`BKO-020`, `BKO-E2E-06`).
    pub fn two_person_threshold_minor(&self) -> i64 {
        match self {
            Currency::EUR => 100_000,
            Currency::USD => 110_000,
            Currency::GBP => 90_000,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Money {
    pub amount_minor: i64,
    pub currency: Currency,
}

impl Money {
    pub fn new(amount_minor: i64, currency: Currency) -> Result<Self, AppError> {
        if amount_minor < 0 {
            return Err(AppError::unprocessable("negative_amount", "money minor units cannot be negative"));
        }
        Ok(Self { amount_minor, currency })
    }
}

/// Usage-rights pricing mode (`BR-15`, `FD-10`, `BKO-E2E-25`, `BKO-E2E-26`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum UsageRightsMode {
    Included,
    AddOn,
}

/// Exact integer milestone & usage-rights split (`B.4.2`, `BR-06`, `BR-15`, `FD-04`, `FD-10`, `FD-17`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct JobPricingBreakdown {
    pub budget_minor: i64,
    pub production_minor: i64,
    pub usage_rights_minor: i64,
    pub usage_rights_mode: UsageRightsMode,
    pub brand_fee_minor: i64,
    pub shipping_quote_minor: i64,
    pub shipping_adjustment_minor: i64,
    pub m1_minor: i64,
    pub m2_minor: i64,
    pub m3_minor: i64,
    pub commission_bps: i32,
    pub commission_minor: i64,
    pub creator_net_minor: i64,
    pub payer_total_minor: i64,
    pub m1_plus_brand_fee_minor: i64,
    pub m2_plus_shipping_minor: i64,
    pub m3_settlement_minor: i64,
}

pub fn calculate_job_pricing(
    budget_minor: i64,
    usage_rights_minor: i64,
    mode: UsageRightsMode,
    brand_fee_minor: i64,
    shipping_quote_minor: i64,
    shipping_adjustment_minor: i64,
    commission_bps: i32,
) -> Result<JobPricingBreakdown, AppError> {
    if budget_minor <= 0 {
        return Err(AppError::unprocessable("invalid_budget", "budget must be positive"));
    }
    if usage_rights_minor < 0 || brand_fee_minor < 0 || shipping_quote_minor < 0 {
        return Err(AppError::unprocessable("invalid_fee", "fees cannot be negative"));
    }
    if !(0..=10_000).contains(&commission_bps) {
        return Err(AppError::unprocessable("invalid_commission_bps", "commission bps out of range"));
    }

    let production_minor = match mode {
        UsageRightsMode::Included => {
            if usage_rights_minor >= budget_minor {
                return Err(AppError::conflict(
                    "usage_rights_exceeds_budget",
                    "in included mode, usage-rights fee R must be strictly less than campaign budget B",
                ));
            }
            budget_minor - usage_rights_minor
        }
        UsageRightsMode::AddOn => budget_minor,
    };

    // Cumulative thirds over B (`B.4.2`): M1 = floor(B/3), M2 = floor(B/3), M3 = B - M1 - M2
    let m1_minor = budget_minor / 3;
    let m2_minor = budget_minor / 3;
    let m3_minor = budget_minor - m1_minor - m2_minor;

    // 0% commission on R; commission applies to production P only (`BR-15`, `FD-10`).
    let commission_minor = (production_minor * commission_bps as i64 + 5_000) / 10_000;
    let creator_net_minor = match mode {
        UsageRightsMode::Included => (production_minor - commission_minor) + usage_rights_minor,
        UsageRightsMode::AddOn => (production_minor - commission_minor) + usage_rights_minor,
    };

    let m1_plus_brand_fee_minor = m1_minor + brand_fee_minor;
    let m2_plus_shipping_minor = m2_minor + shipping_quote_minor;
    let m3_addon_rights = match mode {
        UsageRightsMode::Included => 0,
        UsageRightsMode::AddOn => usage_rights_minor,
    };
    let m3_settlement_minor = m3_minor + m3_addon_rights + shipping_adjustment_minor;
    let payer_total_minor = m1_plus_brand_fee_minor + m2_plus_shipping_minor + m3_settlement_minor;

    Ok(JobPricingBreakdown {
        budget_minor,
        production_minor,
        usage_rights_minor,
        usage_rights_mode: mode,
        brand_fee_minor,
        shipping_quote_minor,
        shipping_adjustment_minor,
        m1_minor,
        m2_minor,
        m3_minor,
        commission_bps,
        commission_minor,
        creator_net_minor,
        payer_total_minor,
        m1_plus_brand_fee_minor,
        m2_plus_shipping_minor,
        m3_settlement_minor,
    })
}

/// Dispute settlement split (`BKO-E2E-09`, `B.9.3`): creator_gross + refund == funded.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct DisputeSettlement {
    pub funded_minor: i64,
    pub creator_gross_minor: i64,
    pub commission_minor: i64,
    pub creator_net_minor: i64,
    pub refund_minor: i64,
}

pub fn calculate_dispute_settlement(
    funded_minor: i64,
    creator_gross_minor: i64,
    commission_bps: i32,
) -> Result<DisputeSettlement, AppError> {
    if creator_gross_minor < 0 || creator_gross_minor > funded_minor {
        return Err(AppError::unprocessable(
            "amount_exceeds_funded",
            "creator gross settlement must be between 0 and funded amount",
        ));
    }
    let commission_minor = (creator_gross_minor * commission_bps as i64 + 5_000) / 10_000;
    let creator_net_minor = creator_gross_minor - commission_minor;
    let refund_minor = funded_minor - creator_gross_minor;
    Ok(DisputeSettlement {
        funded_minor,
        creator_gross_minor,
        commission_minor,
        creator_net_minor,
        refund_minor,
    })
}

// ============================================================================
// 16-Account Double-Entry Ledger Engine (`B.4.3`, `T-01..T-18`, `T-99`)
// ============================================================================
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum LedgerAccount {
    ProcessorClearing,
    BankOperating,
    PayerFundsHeld,
    ManagedFundUnallocated,
    ManagedFundAllocated,
    BrandFeeDeferred,
    CreatorPayable,
    ManualPayoutClearing,
    RefundsPayable,
    ShippingPrepaid,
    PlatformFeeRevenue,
    PlatformCommissionRevenue,
    ProcessorFees,
    ShippingCostAbsorbed,
    ChargebackLosses,
    FxGainLoss,
}

impl LedgerAccount {
    pub fn code(&self) -> i32 {
        match self {
            Self::ProcessorClearing => 1100,
            Self::BankOperating => 1200,
            Self::PayerFundsHeld => 2100,
            Self::ManagedFundUnallocated => 2110,
            Self::ManagedFundAllocated => 2120,
            Self::BrandFeeDeferred => 2200,
            Self::CreatorPayable => 2300,
            Self::ManualPayoutClearing => 2310,
            Self::RefundsPayable => 2400,
            Self::ShippingPrepaid => 2500,
            Self::PlatformFeeRevenue => 4100,
            Self::PlatformCommissionRevenue => 4200,
            Self::ProcessorFees => 5100,
            Self::ShippingCostAbsorbed => 5200,
            Self::ChargebackLosses => 5250,
            Self::FxGainLoss => 5300,
        }
    }

    pub fn name(&self) -> &'static str {
        match self {
            Self::ProcessorClearing => "processor_clearing",
            Self::BankOperating => "bank_operating",
            Self::PayerFundsHeld => "payer_funds_held",
            Self::ManagedFundUnallocated => "managed_fund_unallocated",
            Self::ManagedFundAllocated => "managed_fund_allocated",
            Self::BrandFeeDeferred => "brand_fee_deferred",
            Self::CreatorPayable => "creator_payable",
            Self::ManualPayoutClearing => "manual_payout_clearing",
            Self::RefundsPayable => "refunds_payable",
            Self::ShippingPrepaid => "shipping_prepaid",
            Self::PlatformFeeRevenue => "platform_fee_revenue",
            Self::PlatformCommissionRevenue => "platform_commission_revenue",
            Self::ProcessorFees => "processor_fees",
            Self::ShippingCostAbsorbed => "shipping_cost_absorbed",
            Self::ChargebackLosses => "chargeback_losses",
            Self::FxGainLoss => "fx_gain_loss",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum LedgerDirection {
    Debit,
    Credit,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct LedgerLine {
    pub account: LedgerAccount,
    pub direction: LedgerDirection,
    pub amount_minor: i64,
    pub currency: Currency,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct LedgerJournal {
    pub entry_group_id: Uuid,
    pub template_code: String,
    pub lines: Vec<LedgerLine>,
}

impl LedgerJournal {
    pub fn validate(&self) -> Result<(), AppError> {
        if self.lines.len() < 2 {
            return Err(AppError::unprocessable("invalid_journal", "journal must have at least 2 lines"));
        }
        let mut by_currency: BTreeMap<Currency, i64> = BTreeMap::new();
        for line in &self.lines {
            if line.amount_minor <= 0 {
                return Err(AppError::unprocessable("invalid_journal_amount", "ledger amount must be > 0"));
            }
            let signed = match line.direction {
                LedgerDirection::Debit => line.amount_minor,
                LedgerDirection::Credit => -line.amount_minor,
            };
            *by_currency.entry(line.currency).or_insert(0) += signed;
        }
        for (curr, delta) in by_currency {
            if delta != 0 {
                return Err(AppError::conflict(
                    "ledger_unbalanced",
                    format!("journal {} unbalanced for {}: delta {}", self.template_code, curr.as_str(), delta),
                ));
            }
        }
        Ok(())
    }
}

// ============================================================================
// Part 23 & B.5 State Machines
// ============================================================================
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum JobStatus {
    AwaitingConfirmation,
    AwaitingFunding,
    InProduction,
    SubmittedForReview,
    RevisionRequested,
    Approved,
    ApprovedPaymentPending,
    Paid,
    Disputed,
    Declined,
    Expired,
    Cancelled,
}

impl JobStatus {
    pub fn can_transition_to(self, next: JobStatus) -> bool {
        use JobStatus::*;
        matches!(
            (self, next),
            (AwaitingConfirmation, AwaitingFunding | Declined | Expired | Cancelled)
                | (AwaitingFunding, InProduction | Disputed | Cancelled)
                | (InProduction, SubmittedForReview | Disputed | Cancelled)
                | (SubmittedForReview, RevisionRequested | Approved | ApprovedPaymentPending | Paid | Disputed | Cancelled)
                | (RevisionRequested, SubmittedForReview | Disputed | Cancelled)
                | (Approved, Paid | ApprovedPaymentPending)
                | (ApprovedPaymentPending, Paid)
                | (Disputed, InProduction | SubmittedForReview | Paid | Cancelled)
        )
    }

    /// Disputes are strictly allowed ONLY before approval (`BR-17`, `FD-02`, `BKO-E2E-09`).
    pub fn can_open_dispute(self) -> bool {
        use JobStatus::*;
        matches!(self, AwaitingFunding | InProduction | SubmittedForReview | RevisionRequested)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ShippingStatus {
    QuoteNeeded,
    QuoteReady,
    ReadyToShip,
    Shipped,
    Delivered,
    Incident,
    Cancelled,
}

impl ShippingStatus {
    /// Shipping NEVER starts before 2/3 + quote is funded (`FD-04`, `BKO-132`, `BKO-E2E-04`).
    pub fn transition(self, next: ShippingStatus, m2_and_shipping_funded: bool) -> Result<ShippingStatus, AppError> {
        use ShippingStatus::*;
        if next == Shipped && !m2_and_shipping_funded {
            return Err(AppError::conflict(
                "shipping_not_funded",
                "cannot mark shipped before 2/3 milestone and shipping quote are funded (no override)",
            ));
        }
        let ok = matches!(
            (self, next),
            (QuoteNeeded, QuoteReady | Cancelled)
                | (QuoteReady, ReadyToShip | Cancelled)
                | (ReadyToShip, Shipped | Cancelled)
                | (Shipped, Delivered | Incident)
                | (Incident, Shipped | Delivered | Cancelled)
        );
        if ok {
            Ok(next)
        } else {
            Err(AppError::conflict(
                "invalid_transition",
                format!("invalid shipping transition {:?} -> {:?}", self, next),
            ))
        }
    }
}

/// Recurring cycle cap (`FD-21`, `CYC-001`, `BKO-E2E-22`).
pub fn validate_recurring_cycles(cycles: i32, budget_mode: &str) -> Result<(), AppError> {
    if cycles < 1 {
        return Err(AppError::unprocessable("invalid_cycles", "recurring cycles must be >= 1"));
    }
    if budget_mode == "pay_per_campaign" && cycles > 10 {
        return Err(AppError::unprocessable(
            "recurring_cap_exceeded",
            "pay-per-campaign recurring delivery is capped at 10 cycles; use admin_managed_fund for more",
        ));
    }
    Ok(())
}

/// Review window expiry action guard (`BKO-E2E-08`, `XC-30`, `FD-01`): NEVER auto-approve.
pub fn validate_approval_expiry_action(action: &str) -> Result<(), AppError> {
    if action == "auto_approve" {
        return Err(AppError::unprocessable(
            "auto_approve_forbidden",
            "review timeout never approves deliverables or releases money automatically (FD-01)",
        ));
    }
    if action != "escalate_to_admin" {
        return Err(AppError::unprocessable("invalid_config_value", "unsupported approval_expiry_action"));
    }
    Ok(())
}

// ============================================================================
// Manual Pilot Matching Hard Filters (`BR-18`, `FD-07`, `FD-16`, `FD-21`, `BKO-064`)
// ============================================================================
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MatchingCandidateInput {
    pub creator_verification_status: String,
    pub creator_availability: String,
    pub active_jobs_count: i32,
    pub max_concurrent_jobs: i32,
    pub creator_niches: Vec<String>,
    pub campaign_target_niche: String,
    pub equivalent_niches: BTreeSet<String>,
    pub is_creator_application: bool,
    pub has_dyna_cross_niche_recommendation: bool,
    pub creator_portfolio_policy: String,
    pub campaign_portfolio_policy: String,
    pub campaign_required_rights: Vec<String>,
    pub campaign_rights_term: String,
    pub creator_offered_rights: BTreeMap<String, String>, // right -> max_term
    pub creator_priced_rights: BTreeSet<String>,
}

fn term_rank(term: &str) -> i32 {
    match term {
        "3m" => 1,
        "6m" => 2,
        "12m" => 3,
        "perpetual" => 4,
        _ => 0,
    }
}

pub fn evaluate_hard_filters(input: &MatchingCandidateInput) -> Result<&'static str, AppError> {
    // 1. Creator profile MUST be approved before matching (`FD-21`, `BKO-E2E-12`).
    if input.creator_verification_status != "approved" {
        return Err(AppError::conflict(
            "creator_not_reviewed",
            "creator profile must be approved before approving application or match",
        ));
    }
    // 2. Availability & capacity (`BKO-064`).
    if input.creator_availability != "available" || input.active_jobs_count >= input.max_concurrent_jobs {
        return Err(AppError::conflict("capacity_full", "creator is unavailable or at job capacity"));
    }
    // 3. Portfolio two-sided requirement (`RGT-005`).
    if input.creator_portfolio_policy == "portfolio_required"
        && input.campaign_portfolio_policy == "no_portfolio"
    {
        return Err(AppError::conflict(
            "hard_filter_failed",
            "creator requires portfolio use, but campaign sets no_portfolio",
        ));
    }
    // 4. Usage rights offered, max term & price configured (`FD-16`, `BKO-E2E-26`, `BKO-E2E-32`).
    let req_rank = term_rank(&input.campaign_rights_term);
    for right in &input.campaign_required_rights {
        let Some(max_term) = input.creator_offered_rights.get(right) else {
            return Err(AppError::conflict(
                "hard_filter_failed",
                format!("creator does not offer required usage right '{}'", right),
            ));
        };
        if term_rank(max_term) < req_rank {
            return Err(AppError::conflict(
                "hard_filter_failed",
                format!(
                    "creator max term '{}' for '{}' is below campaign term '{}'",
                    max_term, right, input.campaign_rights_term
                ),
            ));
        }
        if !input.creator_priced_rights.contains(right) {
            return Err(AppError::conflict(
                "hard_filter_failed",
                format!("Rights fee to agree: missing creator fee for '{}'", right),
            ));
        }
    }
    // 5. Niche gate + symmetric equivalences + apply-only Dyna cross-niche (`FD-07`, `BKO-E2E-11`).
    let direct_match = input
        .creator_niches
        .iter()
        .any(|n| n.eq_ignore_ascii_case(&input.campaign_target_niche));
    let equiv_match = input
        .creator_niches
        .iter()
        .any(|n| input.equivalent_niches.contains(&n.to_ascii_lowercase()));
    let cross_niche_ok = input.is_creator_application && input.has_dyna_cross_niche_recommendation;

    if !direct_match && !equiv_match && !cross_niche_ok {
        return Err(AppError::conflict(
            "hard_filter_failed",
            "creator niche does not match campaign target_niche or configured equivalences",
        ));
    }
    // Pilot UI badge: NEVER exposes a numeric score (`BR-18`, `BKO-E2E-03`, `D-59`).
    Ok("Matched by Dynamisia")
}

// ============================================================================
// Content Results Validation & Calculated Rates (`12.3`, `RES-001..008`)
// ============================================================================
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContentResultInput {
    pub placement: String,
    pub published_at: NaiveDate,
    pub as_of_date: NaiveDate,
    pub views: Option<i64>,
    pub likes: Option<i64>,
    pub comments: Option<i64>,
    pub shares: Option<i64>,
    pub saves: Option<i64>,
    pub three_second_views: Option<i64>,
    pub complete_views: Option<i64>,
    pub impressions: Option<i64>,
    pub video_plays_3s: Option<i64>,
    pub clicks: Option<i64>,
    pub spend_minor: Option<i64>,
    pub conversions: Option<i64>,
    pub conversion_value_minor: Option<i64>,
    pub currency: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CalculatedRates {
    pub engagement_rate_pct: Option<f64>,
    pub hook_rate_pct: Option<f64>,
    pub completion_rate_pct: Option<f64>,
    pub ctr_pct: Option<f64>,
    pub cpm: Option<f64>,
    pub cpc: Option<f64>,
    pub cpa: Option<f64>,
    pub roas: Option<f64>,
}

pub fn validate_and_calculate_results(input: &ContentResultInput) -> Result<CalculatedRates, AppError> {
    if input.as_of_date < input.published_at {
        return Err(AppError::unprocessable(
            "invalid_as_of_date",
            "as_of_date cannot be before published_at (RES-008)",
        ));
    }
    if input.placement == "organic" && input.views.is_none() {
        return Err(AppError::unprocessable("missing_views", "organic results require views (RES-002)"));
    }
    if input.placement == "paid" && (input.impressions.is_none() || input.spend_minor.is_none()) {
        return Err(AppError::unprocessable(
            "missing_paid_fields",
            "paid results require impressions and spend_minor (RES-002)",
        ));
    }
    if (input.spend_minor.is_some() || input.conversion_value_minor.is_some()) && input.currency.is_none() {
        return Err(AppError::unprocessable("missing_currency", "currency required when spend or conversion value is set"));
    }
    if let Some(v) = input.views {
        if v < 0 {
            return Err(AppError::unprocessable("negative_views", "views must be >= 0"));
        }
        for (name, val) in [
            ("likes", input.likes),
            ("comments", input.comments),
            ("complete_views", input.complete_views),
            ("three_second_views", input.three_second_views),
        ] {
            if let Some(n) = val {
                if n < 0 || n > v {
                    return Err(AppError::unprocessable(
                        "impossible_metric_value",
                        format!("{} ({}) cannot exceed views ({}) (RES-008)", name, n, v),
                    ));
                }
            }
        }
    }
    if let Some(imp) = input.impressions {
        if imp < 0 {
            return Err(AppError::unprocessable("negative_impressions", "impressions must be >= 0"));
        }
        if let Some(cl) = input.clicks {
            if cl < 0 || cl > imp {
                return Err(AppError::unprocessable(
                    "impossible_metric_value",
                    format!("clicks ({}) cannot exceed impressions ({}) (RES-008)", cl, imp),
                ));
            }
        }
    }

    let views = input.views.unwrap_or(0);
    let impressions = input.impressions.unwrap_or(0);
    let clicks = input.clicks.unwrap_or(0);
    let spend_major = input.spend_minor.map(|s| s as f64 / 100.0);
    let conv_val_major = input.conversion_value_minor.map(|v| v as f64 / 100.0);

    let engagement_rate_pct = if views > 0 {
        let sum = input.likes.unwrap_or(0)
            + input.comments.unwrap_or(0)
            + input.shares.unwrap_or(0)
            + input.saves.unwrap_or(0);
        Some((sum as f64 / views as f64) * 100.0)
    } else {
        None
    };
    let hook_rate_pct = if input.placement == "paid" {
        if impressions > 0 {
            input.video_plays_3s.map(|p| (p as f64 / impressions as f64) * 100.0)
        } else {
            None
        }
    } else if views > 0 {
        input.three_second_views.map(|p| (p as f64 / views as f64) * 100.0)
    } else {
        None
    };
    let completion_rate_pct = if views > 0 {
        input.complete_views.map(|c| (c as f64 / views as f64) * 100.0)
    } else {
        None
    };
    let ctr_pct = if impressions > 0 {
        Some((clicks as f64 / impressions as f64) * 100.0)
    } else {
        None
    };
    let cpm = match (spend_major, impressions) {
        (Some(sp), imp) if imp > 0 => Some((sp / imp as f64) * 1000.0),
        _ => None,
    };
    let cpc = match (spend_major, clicks) {
        (Some(sp), cl) if cl > 0 => Some(sp / cl as f64),
        _ => None,
    };
    let cpa = match (spend_major, input.conversions) {
        (Some(sp), Some(cv)) if cv > 0 => Some(sp / cv as f64),
        _ => None,
    };
    let roas = match (conv_val_major, spend_major) {
        (Some(cv), Some(sp)) if sp > 0.0 => Some(cv / sp),
        _ => None,
    };

    Ok(CalculatedRates {
        engagement_rate_pct,
        hook_rate_pct,
        completion_rate_pct,
        ctr_pct,
        cpm,
        cpc,
        cpa,
        roas,
    })
}

/// Small-sample marker rule (`BKO-254`, `RES-007`).
pub fn is_small_sample(sample_size: i64) -> bool {
    sample_size < 5
}

/// Evaluate daily pilot metric RAG status (`BKO-257`, `BKO-279`).
pub fn evaluate_metric_rag(
    value: Option<f64>,
    target: Option<f64>,
    target_label: Option<&str>,
    amber_threshold: Option<f64>,
    red_threshold: Option<f64>,
    direction: &str,
) -> &'static str {
    let Some(v) = value else {
        return "not_computed";
    };
    if direction == "monitor" || target.is_none() {
        return "monitor";
    }
    let t = target.unwrap();
    let strict = target_label
        .map(|lbl| lbl.starts_with('>') || lbl.starts_with('<'))
        .unwrap_or(false);

    match direction {
        "higher" => {
            let meets_target = if strict { v > t } else { v >= t };
            if meets_target {
                "green"
            } else if let Some(amber) = amber_threshold {
                if v >= amber { "amber" } else { "red" }
            } else if let Some(red) = red_threshold {
                if v > red { "amber" } else { "red" }
            } else {
                "red"
            }
        }
        "lower" => {
            let meets_target = if strict { v < t } else { v <= t };
            if meets_target {
                "green"
            } else if let Some(amber) = amber_threshold {
                if v <= amber { "amber" } else { "red" }
            } else if let Some(red) = red_threshold {
                if v < red { "amber" } else { "red" }
            } else {
                "red"
            }
        }
        _ => "monitor",
    }
}

/// Check live FX display freshness (< 24 h per `CUR-004`, `BKO-E2E-27`).
pub fn format_display_currency_approx(
    amount_minor: i64,
    rate_micros: i64,
    fetched_at: DateTime<Utc>,
    now: DateTime<Utc>,
) -> Option<i64> {
    if (now - fetched_at).num_seconds() > 86_400 || rate_micros <= 0 {
        return None;
    }
    Some((amount_minor as i128 * rate_micros as i128 / 1_000_000) as i64)
}

// ============================================================================
// Campaign Pricing, Milestone Splits & Platform Fee Math (`correction_v6` 3.3)
// ============================================================================
fn default_creator_count() -> i32 {
    1
}

fn default_milestone_count() -> i32 {
    3
}

fn default_currency_code() -> String {
    "EUR".to_string()
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CampaignPricingInput {
    pub per_creator_budget_minor: i64,
    #[serde(default = "default_creator_count")]
    pub creator_count: i32,
    #[serde(default = "default_milestone_count")]
    pub milestone_count: i32,
    #[serde(default)]
    pub platform_fee_minor: Option<i64>,
    #[serde(default = "default_currency_code")]
    pub currency: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CampaignPricingBreakdown {
    pub currency: String,
    pub per_creator_budget_minor: i64,
    pub creator_count: i32,
    pub milestone_count: i32,
    pub creator_budget_minor: i64,
    pub milestones_minor: Vec<i64>,
    pub milestone_1_minor: i64,
    pub milestone_2_minor: i64,
    pub milestone_3_minor: i64,
    pub platform_fee_minor: i64,
    pub due_now_minor: i64,
    pub scheduled_future_minor: i64,
    pub total_brand_cost_minor: i64,
    pub creator_fee_pct: i32,
    pub creator_fee_deduction_minor: i64,
    pub creator_net_payout_minor: i64,
    pub per_creator_net_payout_minor: i64,
}

/// Deterministic, itemized campaign pricing engine (`correction_v6` Section 3.3).
/// Guarantees:
/// - `sum(milestones_minor) == creator_budget_minor`
/// - `due_now_minor == milestone_1_minor + platform_fee_minor`
/// - `scheduled_future_minor == sum(milestones_minor[1..])`
/// - `due_now_minor + scheduled_future_minor == total_brand_cost_minor == creator_budget_minor + platform_fee_minor`
/// - `creator_fee_deduction_minor + creator_net_payout_minor == creator_budget_minor`
pub fn calculate_campaign_pricing(
    input: &CampaignPricingInput,
) -> Result<CampaignPricingBreakdown, AppError> {
    if input.per_creator_budget_minor <= 0 {
        return Err(AppError::unprocessable(
            "invalid_budget",
            "per_creator_budget_minor must be positive",
        ));
    }
    if input.creator_count < 1 {
        return Err(AppError::unprocessable(
            "invalid_creator_count",
            "creator_count must be at least 1",
        ));
    }
    let milestone_count = if input.milestone_count <= 0 {
        3
    } else {
        input.milestone_count
    };
    if milestone_count > 12 {
        return Err(AppError::unprocessable(
            "invalid_milestone_count",
            "milestone_count must be between 1 and 12",
        ));
    }

    let creator_count_i64 = i64::from(input.creator_count);
    let creator_budget_minor = input
        .per_creator_budget_minor
        .checked_mul(creator_count_i64)
        .ok_or_else(|| AppError::unprocessable("budget_overflow", "creator budget overflow"))?;

    let platform_fee_minor = match input.platform_fee_minor {
        Some(fee) if fee < 0 => {
            return Err(AppError::unprocessable(
                "invalid_platform_fee",
                "platform_fee_minor cannot be negative",
            ));
        }
        Some(fee) => fee,
        // Base fee €20 (2000) for 1 creator, +€15 (1500) per additional creator
        None => 2_000 + (creator_count_i64 - 1) * 1_500,
    };

    let mc = i64::from(milestone_count);
    let base_milestone = creator_budget_minor / mc;
    let remainder = creator_budget_minor % mc;
    let mut milestones_minor = Vec::with_capacity(milestone_count as usize);
    for idx in 0..milestone_count {
        // Place any remainder minor units on Milestone 1 so sum(milestones) == creator_budget_minor exactly
        let amt = if idx == 0 {
            base_milestone + remainder
        } else {
            base_milestone
        };
        milestones_minor.push(amt);
    }

    let milestone_1_minor = milestones_minor.first().copied().unwrap_or(0);
    let milestone_2_minor = milestones_minor.get(1).copied().unwrap_or(0);
    let milestone_3_minor = milestones_minor.get(2).copied().unwrap_or(0);

    let due_now_minor = milestone_1_minor + platform_fee_minor;
    let scheduled_future_minor: i64 = milestones_minor.iter().skip(1).sum();
    let total_brand_cost_minor = creator_budget_minor + platform_fee_minor;

    let creator_fee_pct: i32 = 15;
    let creator_fee_deduction_minor = (creator_budget_minor * i64::from(creator_fee_pct)) / 100;
    let creator_net_payout_minor = creator_budget_minor - creator_fee_deduction_minor;
    let per_creator_fee = (input.per_creator_budget_minor * i64::from(creator_fee_pct)) / 100;
    let per_creator_net_payout_minor = input.per_creator_budget_minor - per_creator_fee;

    let currency = if input.currency.trim().is_empty() {
        "EUR".to_string()
    } else {
        input.currency.trim().to_ascii_uppercase()
    };

    Ok(CampaignPricingBreakdown {
        currency,
        per_creator_budget_minor: input.per_creator_budget_minor,
        creator_count: input.creator_count,
        milestone_count,
        creator_budget_minor,
        milestones_minor,
        milestone_1_minor,
        milestone_2_minor,
        milestone_3_minor,
        platform_fee_minor,
        due_now_minor,
        scheduled_future_minor,
        total_brand_cost_minor,
        creator_fee_pct,
        creator_fee_deduction_minor,
        creator_net_payout_minor,
        per_creator_net_payout_minor,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::Duration;

    #[test]
    fn bko_e2e_25_usage_rights_add_on_math() {
        // B = EUR 300 (30000), R = EUR 100 (10000) add_on, brand fee EUR 20 (2000), shipping EUR 12.90 (1290)
        let p = calculate_job_pricing(30_000, 10_000, UsageRightsMode::AddOn, 2_000, 1_290, 0, 1_500).unwrap();
        assert_eq!(p.production_minor, 30_000);
        assert_eq!(p.commission_minor, 4_500); // 15% of 300 = 45; 0% on R!
        assert_eq!(p.creator_net_minor, 35_500); // 255 + 100 = EUR 355
        assert_eq!(p.m1_plus_brand_fee_minor, 12_000); // 100 + 20
        assert_eq!(p.m2_plus_shipping_minor, 11_290); // 100 + 12.90
        assert_eq!(p.m3_settlement_minor, 20_000); // 100 + 100 add_on R
        assert_eq!(p.payer_total_minor, 43_290); // EUR 432.90
    }

    #[test]
    fn bko_e2e_26_usage_rights_included_and_ceiling() {
        // B = EUR 300, R = EUR 100 included -> P = 200, comm = 30, creator net = 170 + 100 = 270
        let p = calculate_job_pricing(30_000, 10_000, UsageRightsMode::Included, 2_000, 0, 0, 1_500).unwrap();
        assert_eq!(p.production_minor, 20_000);
        assert_eq!(p.commission_minor, 3_000);
        assert_eq!(p.creator_net_minor, 27_000);
        assert_eq!(p.payer_total_minor, 32_000);

        // Included R >= B MUST fail with usage_rights_exceeds_budget
        let err = calculate_job_pricing(30_000, 30_000, UsageRightsMode::Included, 2_000, 0, 0, 1_500).unwrap_err();
        assert_eq!(err.code(), "usage_rights_exceeds_budget");
    }

    #[test]
    fn bko_e2e_33_real_shipping_cost_adjustment() {
        // Quote 12.90 paid with 2/3, actual 15.40 -> +2.50 adjustment on 3/3
        let p = calculate_job_pricing(30_000, 0, UsageRightsMode::AddOn, 2_000, 1_290, 250, 1_500).unwrap();
        assert_eq!(p.m2_plus_shipping_minor, 11_290);
        assert_eq!(p.m3_settlement_minor, 10_250);
        assert_eq!(p.payer_total_minor, 33_540);
    }

    #[test]
    fn bko_e2e_09_dispute_settlement_and_pre_approval_rule() {
        let s = calculate_dispute_settlement(20_000, 10_000, 1_500).unwrap();
        assert_eq!(s.commission_minor, 1_500);
        assert_eq!(s.creator_net_minor, 8_500);
        assert_eq!(s.refund_minor, 10_000);
        assert_eq!(s.creator_gross_minor + s.refund_minor, s.funded_minor);
        assert!(JobStatus::InProduction.can_open_dispute());
        assert!(!JobStatus::Approved.can_open_dispute());
        assert!(!JobStatus::Paid.can_open_dispute());
    }

    #[test]
    fn bko_e2e_04_shipping_blocked_before_2_3_funding() {
        let err = ShippingStatus::ReadyToShip
            .transition(ShippingStatus::Shipped, false)
            .unwrap_err();
        assert_eq!(err.code(), "shipping_not_funded");
        assert_eq!(
            ShippingStatus::ReadyToShip.transition(ShippingStatus::Shipped, true).unwrap(),
            ShippingStatus::Shipped
        );
    }

    #[test]
    fn bko_e2e_11_12_32_hard_filters_and_zero_numeric_score() {
        let mut offered = BTreeMap::new();
        offered.insert("paid_social".into(), "6m".into());
        let mut priced = BTreeSet::new();
        priced.insert("paid_social".into());

        let base = MatchingCandidateInput {
            creator_verification_status: "pending_review".into(),
            creator_availability: "available".into(),
            active_jobs_count: 0,
            max_concurrent_jobs: 3,
            creator_niches: vec!["saas".into()],
            campaign_target_niche: "restaurants".into(),
            equivalent_niches: BTreeSet::new(),
            is_creator_application: true,
            has_dyna_cross_niche_recommendation: false,
            creator_portfolio_policy: "flexible".into(),
            campaign_portfolio_policy: "allowed".into(),
            campaign_required_rights: vec!["paid_social".into()],
            campaign_rights_term: "6m".into(),
            creator_offered_rights: offered,
            creator_priced_rights: priced,
        };

        // BKO-E2E-12: pending_review blocked
        assert_eq!(evaluate_hard_filters(&base).unwrap_err().code(), "creator_not_reviewed");

        // BKO-E2E-11: niche mismatch blocked
        let mut approved = base.clone();
        approved.creator_verification_status = "approved".into();
        assert_eq!(evaluate_hard_filters(&approved).unwrap_err().code(), "hard_filter_failed");

        // BKO-E2E-11: apply-only Dyna cross-niche unlocks
        let mut dyna = approved.clone();
        dyna.has_dyna_cross_niche_recommendation = true;
        assert_eq!(evaluate_hard_filters(&dyna).unwrap(), "Matched by Dynamisia");

        // BKO-E2E-11: invitation (not application) cannot use Dyna cross-niche
        dyna.is_creator_application = false;
        assert_eq!(evaluate_hard_filters(&dyna).unwrap_err().code(), "hard_filter_failed");

        // BKO-E2E-32: 12m campaign rejected when creator max term is 6m
        let mut long_term = approved.clone();
        long_term.campaign_target_niche = "saas".into();
        long_term.campaign_rights_term = "12m".into();
        assert_eq!(evaluate_hard_filters(&long_term).unwrap_err().code(), "hard_filter_failed");
    }

    #[test]
    fn ledger_journal_enforces_zero_sum_per_currency() {
        let balanced = LedgerJournal {
            entry_group_id: common::new_uuid_v7(),
            template_code: "T-05".into(),
            lines: vec![
                LedgerLine { account: LedgerAccount::PayerFundsHeld, direction: LedgerDirection::Debit, amount_minor: 30_000, currency: Currency::EUR },
                LedgerLine { account: LedgerAccount::CreatorPayable, direction: LedgerDirection::Credit, amount_minor: 25_500, currency: Currency::EUR },
                LedgerLine { account: LedgerAccount::PlatformCommissionRevenue, direction: LedgerDirection::Credit, amount_minor: 4_500, currency: Currency::EUR },
            ],
        };
        assert!(balanced.validate().is_ok());

        let unbalanced = LedgerJournal {
            entry_group_id: common::new_uuid_v7(),
            template_code: "T-05".into(),
            lines: vec![
                LedgerLine { account: LedgerAccount::PayerFundsHeld, direction: LedgerDirection::Debit, amount_minor: 30_000, currency: Currency::EUR },
                LedgerLine { account: LedgerAccount::CreatorPayable, direction: LedgerDirection::Credit, amount_minor: 25_000, currency: Currency::EUR },
            ],
        };
        assert_eq!(unbalanced.validate().unwrap_err().code(), "ledger_unbalanced");
    }

    #[test]
    fn res_006_and_res_008_results_rates_and_validation() {
        let valid = ContentResultInput {
            placement: "paid".into(),
            published_at: NaiveDate::from_ymd_opt(2026, 11, 1).unwrap(),
            as_of_date: NaiveDate::from_ymd_opt(2026, 11, 8).unwrap(),
            views: Some(10_000),
            likes: Some(400),
            comments: Some(50),
            shares: Some(30),
            saves: Some(20),
            three_second_views: Some(3_000),
            complete_views: Some(2_000),
            impressions: Some(20_000),
            video_plays_3s: Some(6_000),
            clicks: Some(400),
            spend_minor: Some(25_000), // EUR 250
            conversions: Some(20),
            conversion_value_minor: Some(100_000), // EUR 1000
            currency: Some("EUR".into()),
        };
        let rates = validate_and_calculate_results(&valid).unwrap();
        assert!((rates.engagement_rate_pct.unwrap() - 5.0).abs() < 1e-6);
        assert!((rates.hook_rate_pct.unwrap() - 30.0).abs() < 1e-6);
        assert!((rates.ctr_pct.unwrap() - 2.0).abs() < 1e-6);
        assert!((rates.cpa.unwrap() - 12.50).abs() < 1e-6);
        assert!((rates.roas.unwrap() - 4.0).abs() < 1e-6);

        // RES-008 impossible likes > views rejected
        let mut bad = valid.clone();
        bad.likes = Some(15_000);
        assert_eq!(validate_and_calculate_results(&bad).unwrap_err().code(), "impossible_metric_value");
    }

    #[test]
    fn fx_display_staleness_24h_guard() {
        let now = Utc::now();
        assert_eq!(format_display_currency_approx(25_500, 6_000_000, now - Duration::hours(2), now), Some(153_000));
        assert_eq!(format_display_currency_approx(25_500, 6_000_000, now - Duration::hours(25), now), None);
    }

    #[test]
    fn v6_campaign_pricing_single_creator_exact_reconciliation() {
        // 1 creator x €300 (30000), 3 milestones, €20 (2000) base platform fee
        let p = calculate_campaign_pricing(&CampaignPricingInput {
            per_creator_budget_minor: 30_000,
            creator_count: 1,
            milestone_count: 3,
            platform_fee_minor: None,
            currency: "EUR".into(),
        })
        .unwrap();
        assert_eq!(p.creator_budget_minor, 30_000);
        assert_eq!(p.milestones_minor, vec![10_000, 10_000, 10_000]);
        assert_eq!(p.milestone_1_minor, 10_000);
        assert_eq!(p.milestone_2_minor, 10_000);
        assert_eq!(p.milestone_3_minor, 10_000);
        assert_eq!(p.platform_fee_minor, 2_000);
        assert_eq!(p.due_now_minor, 12_000); // €100 M1 + €20 fee = €120
        assert_eq!(p.scheduled_future_minor, 20_000); // €100 M2 + €100 M3 = €200
        assert_eq!(p.total_brand_cost_minor, 32_000); // €300 + €20 = €320
        assert_eq!(p.due_now_minor + p.scheduled_future_minor, p.total_brand_cost_minor);
        assert_eq!(p.creator_fee_pct, 15);
        assert_eq!(p.creator_fee_deduction_minor, 4_500);
        assert_eq!(p.creator_net_payout_minor, 25_500); // €255
        assert_eq!(p.per_creator_net_payout_minor, 25_500);
    }

    #[test]
    fn v6_campaign_pricing_multi_creator_and_custom_fee() {
        // 3 creators x €300 = €900, default fee = €20 + 2*€15 = €50 (5000)
        let p = calculate_campaign_pricing(&CampaignPricingInput {
            per_creator_budget_minor: 30_000,
            creator_count: 3,
            milestone_count: 3,
            platform_fee_minor: None,
            currency: "EUR".into(),
        })
        .unwrap();
        assert_eq!(p.creator_budget_minor, 90_000);
        assert_eq!(p.milestones_minor, vec![30_000, 30_000, 30_000]);
        assert_eq!(p.platform_fee_minor, 5_000);
        assert_eq!(p.due_now_minor, 35_000);
        assert_eq!(p.scheduled_future_minor, 60_000);
        assert_eq!(p.total_brand_cost_minor, 95_000);
        assert_eq!(p.due_now_minor + p.scheduled_future_minor, p.total_brand_cost_minor);
        assert_eq!(p.creator_fee_deduction_minor, 13_500);
        assert_eq!(p.creator_net_payout_minor, 76_500);

        // Configurable flat fee override (€20)
        let flat = calculate_campaign_pricing(&CampaignPricingInput {
            per_creator_budget_minor: 25_000,
            creator_count: 2,
            milestone_count: 3,
            platform_fee_minor: Some(2_000),
            currency: "USD".into(),
        })
        .unwrap();
        assert_eq!(flat.creator_budget_minor, 50_000);
        assert_eq!(flat.milestones_minor.iter().sum::<i64>(), 50_000);
        assert_eq!(flat.milestone_1_minor, 16_668);
        assert_eq!(flat.milestone_2_minor, 16_666);
        assert_eq!(flat.milestone_3_minor, 16_666);
        assert_eq!(flat.due_now_minor, 18_668);
        assert_eq!(flat.scheduled_future_minor, 33_332);
        assert_eq!(flat.total_brand_cost_minor, 52_000);
        assert_eq!(flat.due_now_minor + flat.scheduled_future_minor, flat.total_brand_cost_minor);
    }

    #[test]
    fn v6_campaign_pricing_multi_milestone_invariants_and_validation() {
        for mc in [1, 2, 3, 4, 5] {
            let p = calculate_campaign_pricing(&CampaignPricingInput {
                per_creator_budget_minor: 10_001,
                creator_count: 2,
                milestone_count: mc,
                platform_fee_minor: Some(2_000),
                currency: "EUR".into(),
            })
            .unwrap();
            assert_eq!(p.milestones_minor.len(), mc as usize);
            assert_eq!(p.milestones_minor.iter().sum::<i64>(), p.creator_budget_minor);
            assert_eq!(p.due_now_minor + p.scheduled_future_minor, p.total_brand_cost_minor);
            assert_eq!(p.creator_fee_deduction_minor + p.creator_net_payout_minor, p.creator_budget_minor);
        }

        // Validation guards
        assert!(calculate_campaign_pricing(&CampaignPricingInput {
            per_creator_budget_minor: 0,
            creator_count: 1,
            milestone_count: 3,
            platform_fee_minor: None,
            currency: "EUR".into(),
        })
        .is_err());
        assert!(calculate_campaign_pricing(&CampaignPricingInput {
            per_creator_budget_minor: 10_000,
            creator_count: 0,
            milestone_count: 3,
            platform_fee_minor: None,
            currency: "EUR".into(),
        })
        .is_err());
    }
}
