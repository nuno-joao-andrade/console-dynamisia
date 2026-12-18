#![forbid(unsafe_code)]

use chrono::{DateTime, NaiveDate, Utc};
use common::{AppConfig, AppError, new_uuid_v7};
use db::{AuditEventInput, DbPools, append_audit_event, post_ledger_journal};
use domain::{
    ContentResultInput, Currency, UsageRightsMode, calculate_job_pricing,
    validate_and_calculate_results,
};
use payments::{journal_t01_m1_and_brand_fee, journal_t05_approve_release, journal_t06_stripe_transfer};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use uuid::Uuid;

#[derive(Clone)]
pub struct AppServices {
    pub config: AppConfig,
    pub db: DbPools,
}

impl AppServices {
    pub fn new(config: AppConfig, db: DbPools) -> Self {
        Self { config, db }
    }

    /// Atomic Approve = Release (`BR-06`, `FD-01`, `BKO-E2E-08`, `E2E-01`).
    /// Verifies `3/3` (plus add-on usage rights) is funded before approving and releasing payment.
    pub async fn approve_job_and_release(
        &self,
        workspace_id: Uuid,
        job_id: Uuid,
        approving_user_id: Uuid,
    ) -> Result<ApproveReleaseOutcome, AppError> {
        let mut tx = self
            .db
            .primary
            .begin()
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        let job = sqlx::query(
            "SELECT id, workspace_id, budget_minor, usage_rights_fee_minor, usage_rights_mode, \
             commission_bps, currency, status \
             FROM jobs WHERE id = $1 AND workspace_id = $2 FOR UPDATE",
        )
        .bind(job_id)
        .bind(workspace_id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?
        .ok_or_else(|| AppError::not_found("job not found"))?;

        let status: String = job.get("status");
        if status != "submitted_for_review" {
            return Err(AppError::conflict(
                "invalid_transition",
                format!("job must be submitted_for_review to approve, found {}", status),
            ));
        }

        // Verify 3/3 milestone is funded (`BR-06`, `BKO-E2E-08`)
        let m3_funded: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM milestones WHERE job_id = $1 AND kind = 'm3' AND status = 'funded')",
        )
        .bind(job_id)
        .fetch_one(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        if !m3_funded {
            return Err(AppError::conflict(
                "final_third_unfunded",
                "Waiting for the final 1/3 before approval can release payment (FD-01)",
            ));
        }

        let budget_minor: i64 = job.get("budget_minor");
        let rights_minor: i64 = job.get("usage_rights_fee_minor");
        let mode_str: String = job.get("usage_rights_mode");
        let commission_bps: i32 = job.get("commission_bps");
        let currency_str: String = job.get("currency");
        let currency = Currency::parse(currency_str.trim())?;
        let mode = if mode_str == "included" {
            UsageRightsMode::Included
        } else {
            UsageRightsMode::AddOn
        };

        let pricing = calculate_job_pricing(budget_minor, rights_minor, mode, 0, 0, 0, commission_bps)?;
        let j_t05 = journal_t05_approve_release(&pricing, currency)?;
        let j_t06 = journal_t06_stripe_transfer(pricing.creator_net_minor, currency)?;

        post_ledger_journal(&mut tx, &j_t05, Some(workspace_id), Some(job_id), "release", &job_id.to_string()).await?;
        post_ledger_journal(&mut tx, &j_t06, Some(workspace_id), Some(job_id), "transfer", &job_id.to_string()).await?;

        let release_id = new_uuid_v7();
        sqlx::query(
            "INSERT INTO releases (id, workspace_id, job_id, gross_production_minor, usage_rights_minor, \
             commission_minor, creator_net_minor, currency, released_by, status) \
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'paid')",
        )
        .bind(release_id)
        .bind(workspace_id)
        .bind(job_id)
        .bind(pricing.production_minor)
        .bind(pricing.usage_rights_minor)
        .bind(pricing.commission_minor)
        .bind(pricing.creator_net_minor)
        .bind(currency.as_str())
        .bind(approving_user_id)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query("UPDATE milestones SET status = 'released', released_at = now() WHERE job_id = $1 AND status = 'funded'")
            .bind(job_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query("UPDATE jobs SET status = 'paid', approved_at = now(), paid_at = now(), version = version + 1, updated_at = now() WHERE id = $1")
            .bind(job_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        append_audit_event(
            &mut tx,
            &AuditEventInput {
                actor_user_id: Some(approving_user_id),
                actor_roles_snapshot: vec!["brand_approver".into()],
                process_name: None,
                action: "job.approve_and_release".into(),
                target_type: "job".into(),
                target_id: job_id.to_string(),
                reason_code: None,
                audit_reason: Some("Brand approved deliverables and released milestone payment".into()),
                before_state: Some(serde_json::json!({"status": status})),
                after_state: Some(serde_json::json!({"status": "paid", "release_id": release_id, "creator_net_minor": pricing.creator_net_minor})),
            },
        )
        .await?;

        tx.commit().await.map_err(|e| AppError::internal(e.to_string()))?;

        Ok(ApproveReleaseOutcome {
            release_id,
            job_id,
            creator_net_minor: pricing.creator_net_minor,
            commission_minor: pricing.commission_minor,
            currency: currency.as_str().to_string(),
            status: "paid".into(),
        })
    }

    /// Record publication with strict `RES-001` usage-rights coverage check.
    pub async fn create_asset_publication(
        &self,
        workspace_id: Uuid,
        asset_id: Uuid,
        platform: &str,
        placement: &str,
        url: Option<&str>,
        external_id: Option<&str>,
        published_at: NaiveDate,
        user_id: Uuid,
    ) -> Result<Uuid, AppError> {
        if placement != "paid" && url.is_none() {
            return Err(AppError::unprocessable("url_required", "link is required for non-paid placements (RES-001)"));
        }
        let agreement = sqlx::query(
            "SELECT rights, ends_at FROM usage_rights_agreements WHERE asset_id = $1 AND workspace_id = $2 ORDER BY created_at DESC LIMIT 1",
        )
        .bind(asset_id)
        .bind(workspace_id)
        .fetch_optional(&self.db.primary)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        if let Some(row) = agreement {
            let rights: Vec<String> = row.get("rights");
            let ends_at: Option<DateTime<Utc>> = row.get("ends_at");
            let required_right = match placement {
                "organic" => "organic_social",
                "paid" => "paid_social",
                "website" => "website",
                "email" => "email",
                _ => return Err(AppError::unprocessable("invalid_placement", "unsupported placement")),
            };
            let expired = ends_at.map(|e| Utc::now() > e).unwrap_or(false);
            if expired || !rights.iter().any(|r| r == required_right) {
                return Err(AppError::conflict(
                    "usage_rights_not_covered",
                    format!(
                        "Your usage rights do not cover {} for this video. Ask the creator to extend (AST-006).",
                        placement
                    ),
                ));
            }
        }

        let id = new_uuid_v7();
        sqlx::query(
            "INSERT INTO asset_publications (id, workspace_id, asset_id, platform, placement, url, external_id, published_at, created_by) \
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        )
        .bind(id)
        .bind(workspace_id)
        .bind(asset_id)
        .bind(platform)
        .bind(placement)
        .bind(url)
        .bind(external_id)
        .bind(published_at)
        .bind(user_id)
        .execute(&self.db.primary)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;
        Ok(id)
    }

    /// Save append-only content result version with `RES-002`/`RES-008` validation.
    pub async fn record_asset_result(
        &self,
        workspace_id: Uuid,
        publication_id: Uuid,
        input: &ContentResultInput,
        shared_organic: bool,
        shared_ads: bool,
        user_id: Uuid,
    ) -> Result<(Uuid, domain::CalculatedRates), AppError> {
        let rates = validate_and_calculate_results(input)?;
        let id = new_uuid_v7();
        sqlx::query(
            "INSERT INTO asset_results \
             (id, workspace_id, publication_id, as_of_date, views, likes, comments, shares, saves, \
              three_second_views, complete_views, impressions, video_plays_3s, clicks, spend_minor, \
              conversions, conversion_value_minor, currency, shared_organic, shared_ads, created_by) \
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)",
        )
        .bind(id)
        .bind(workspace_id)
        .bind(publication_id)
        .bind(input.as_of_date)
        .bind(input.views)
        .bind(input.likes)
        .bind(input.comments)
        .bind(input.shares)
        .bind(input.saves)
        .bind(input.three_second_views)
        .bind(input.complete_views)
        .bind(input.impressions)
        .bind(input.video_plays_3s)
        .bind(input.clicks)
        .bind(input.spend_minor)
        .bind(input.conversions)
        .bind(input.conversion_value_minor)
        .bind(&input.currency)
        .bind(shared_organic)
        .bind(shared_ads)
        .bind(user_id)
        .execute(&self.db.primary)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;
        Ok((id, rates))
    }

    /// Publish campaign with 1/3 + brand fee ledger booking (`T-01`).
    pub async fn publish_campaign_m1(
        &self,
        workspace_id: Uuid,
        campaign_id: Uuid,
        payer_user_id: Uuid,
    ) -> Result<(), AppError> {
        let mut tx = self.db.primary.begin().await.map_err(|e| AppError::internal(e.to_string()))?;
        let row = sqlx::query(
            "SELECT budget_per_creator_minor, creator_slots, brand_fee_minor, currency, visibility FROM campaigns WHERE id = $1 AND workspace_id = $2 FOR UPDATE",
        )
        .bind(campaign_id)
        .bind(workspace_id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?
        .ok_or_else(|| AppError::not_found("campaign not found"))?;

        let budget: i64 = row.get("budget_per_creator_minor");
        let slots: i32 = row.get("creator_slots");
        let brand_fee: i64 = row.get("brand_fee_minor");
        let curr_str: String = row.get("currency");
        let vis: String = row.get("visibility");
        let currency = Currency::parse(curr_str.trim())?;
        let m1_total = (budget / 3) * (slots as i64);

        let j = journal_t01_m1_and_brand_fee(m1_total, brand_fee, currency)?;
        post_ledger_journal(&mut tx, &j, Some(workspace_id), None, "campaign_m1", &campaign_id.to_string()).await?;

        let next_status = if vis == "managed" { "matching_in_progress" } else { "open_for_applications" };
        sqlx::query("UPDATE campaigns SET status = $1, published_at = now(), version = version + 1, updated_at = now() WHERE id = $2")
            .bind(next_status)
            .bind(campaign_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        append_audit_event(
            &mut tx,
            &AuditEventInput {
                actor_user_id: Some(payer_user_id),
                actor_roles_snapshot: vec!["brand_payer".into()],
                process_name: None,
                action: "campaign.publish_m1".into(),
                target_type: "campaign".into(),
                target_id: campaign_id.to_string(),
                reason_code: None,
                audit_reason: Some("Campaign published with 1/3 milestone and brand fee funded".into()),
                before_state: None,
                after_state: Some(serde_json::json!({"status": next_status, "m1_total": m1_total, "brand_fee": brand_fee})),
            },
        )
        .await?;

        tx.commit().await.map_err(|e| AppError::internal(e.to_string()))?;
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApproveReleaseOutcome {
    pub release_id: Uuid,
    pub job_id: Uuid,
    pub creator_net_minor: i64,
    pub commission_minor: i64,
    pub currency: String,
    pub status: String,
}
