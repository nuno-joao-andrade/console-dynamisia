#![forbid(unsafe_code)]

use chrono::{DateTime, Duration, Utc};
use common::AppError;
use domain::ShippingStatus;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// Brand-safe shipping DTO (`BR-16`, `FD-03`, `BKO-136`): structurally omits ALL creator address & phone keys!
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BrandShippingView {
    pub task_id: Uuid,
    pub job_id: Uuid,
    pub status: ShippingStatus,
    pub carrier: Option<String>,
    pub tracking_number: Option<String>,
    pub tracking_url: Option<String>,
    pub quoted_cost_minor: Option<i64>,
    pub actual_cost_minor: Option<i64>,
    pub currency: String,
    pub shipped_at: Option<DateTime<Utc>>,
    pub delivered_at: Option<DateTime<Utc>>,
}

/// Real carrier cost delta calculation (`FD-17`, `BKO-E2E-33`).
pub fn shipping_adjustment_minor(quoted_cost_minor: i64, actual_cost_minor: i64, dynamisia_fault: bool) -> (i64, &'static str) {
    let delta = actual_cost_minor - quoted_cost_minor;
    if dynamisia_fault && delta > 0 {
        (delta, "dynamisia")
    } else {
        (delta, "brand")
    }
}

/// 30-day post-Paid/Cancelled address reveal lock (`JOB-008`, `TEC-SCH-11`).
pub fn is_address_reveal_locked(job_closed_at: Option<DateTime<Utc>>, now: DateTime<Utc>) -> bool {
    match job_closed_at {
        Some(closed) => now > closed + Duration::days(30),
        None => false,
    }
}

/// Transition shipping task with strict `FD-04` 2/3 + shipping funding gate (no override).
pub fn transition_shipping(
    current: ShippingStatus,
    next: ShippingStatus,
    m2_and_shipping_funded: bool,
) -> Result<ShippingStatus, AppError> {
    current.transition(next, m2_and_shipping_funded)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bko_e2e_04_brand_view_has_zero_address_or_phone_keys() {
        let view = BrandShippingView {
            task_id: common::new_uuid_v7(),
            job_id: common::new_uuid_v7(),
            status: ShippingStatus::Shipped,
            carrier: Some("DHL".into()),
            tracking_number: Some("DHL-12345".into()),
            tracking_url: Some("https://track.dhl.example/12345".into()),
            quoted_cost_minor: Some(1_290),
            actual_cost_minor: Some(1_540),
            currency: "EUR".into(),
            shipped_at: Some(Utc::now()),
            delivered_at: None,
        };
        let json = serde_json::to_string(&view).unwrap();
        for forbidden in ["address", "street", "postal", "phone", "city"] {
            assert!(!json.contains(forbidden), "brand shipping DTO must never expose {}", forbidden);
        }
        assert_eq!(shipping_adjustment_minor(1_290, 1_540, false), (250, "brand"));
        assert_eq!(shipping_adjustment_minor(1_290, 1_540, true), (250, "dynamisia"));
        let now = Utc::now();
        assert!(!is_address_reveal_locked(Some(now - Duration::days(10)), now));
        assert!(is_address_reveal_locked(Some(now - Duration::days(31)), now));
    }
}
