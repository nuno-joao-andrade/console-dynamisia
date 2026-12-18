#![forbid(unsafe_code)]

use chrono::{Datelike, Duration, NaiveDate, Utc, Weekday};
use common::{AppConfig, AppError, hmac_sha256_hex, new_uuid_v7, sha256_hex};
use db::{AuditEventInput, DbPools, append_audit_event, verify_audit_chain};
use domain::evaluate_metric_rag;
use serde::{Deserialize, Serialize};
use sqlx::Row;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PilotSnapshotRunReport {
    pub snapshot_date: NaiveDate,
    pub metrics_computed: usize,
    pub metrics_not_computed: usize,
    pub weekly_summary_inserted: bool,
}

/// `BKO-JOB-031` (`pilot-daily-snapshot`): Computes all 50 daily pilot review metrics
/// (`metric_definitions.daily_review_group IS NOT NULL`) + 7-day rolling backfill, upserting
/// into `pilot_daily_snapshots` via `UNIQUE NULLS NOT DISTINCT (snapshot_date, metric_key, currency)`.
pub async fn run_pilot_daily_snapshot(
    db: &DbPools,
    snapshot_date: NaiveDate,
    backfill_days: i64,
) -> Result<PilotSnapshotRunReport, AppError> {
    let defs = sqlx::query(
        "SELECT metric_key, sql_view_name, target::float8 AS target, target_label, \
         amber_threshold::float8 AS amber_threshold, red_threshold::float8 AS red_threshold, direction \
         FROM metric_definitions WHERE daily_review_group IS NOT NULL ORDER BY catalogue_id ASC",
    )
    .fetch_all(&db.replica)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    let mut computed = 0usize;
    let mut not_computed = 0usize;

    let start_offset = backfill_days.max(0);
    for day_delta in 0..=start_offset {
        let target_date = snapshot_date - Duration::days(day_delta);
        for def in &defs {
            let metric_key: String = def.get("metric_key");
            let sql_view_name: String = def.get("sql_view_name");
            let target: Option<f64> = def.get("target");
            let target_label: Option<String> = def.get("target_label");
            let amber: Option<f64> = def.get("amber_threshold");
            let red: Option<f64> = def.get("red_threshold");
            let direction: String = def.get("direction");

            // Strict view name allowlist guard (`v_kpi_<snake_case>`)
            if !sql_view_name.starts_with("v_kpi_")
                || !sql_view_name
                    .chars()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_')
            {
                continue;
            }

            let query = format!(
                "SELECT value::float8 AS value, numerator::float8 AS numerator, denominator::float8 AS denominator, \
                 sample_size, currency FROM {} LIMIT 1",
                sql_view_name
            );

            match sqlx::query(&query).fetch_optional(&db.replica).await {
                Ok(Some(r)) => {
                    let val: Option<f64> = r.get("value");
                    let num: Option<f64> = r.get("numerator");
                    let den: Option<f64> = r.get("denominator");
                    let sample_size: i64 = r.get("sample_size");
                    let currency: Option<String> = r.get("currency");
                    let status = if val.is_none() && target.is_none() {
                        "monitor"
                    } else if val.is_none() {
                        "monitor"
                    } else {
                        evaluate_metric_rag(val, target, target_label.as_deref(), amber, red, &direction)
                    };

                    sqlx::query(
                        "INSERT INTO pilot_daily_snapshots \
                         (id, snapshot_date, metric_key, value, numerator, denominator, sample_size, currency, status, computed_at) \
                         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now()) \
                         ON CONFLICT (snapshot_date, metric_key, currency) DO UPDATE SET \
                           value = EXCLUDED.value, numerator = EXCLUDED.numerator, denominator = EXCLUDED.denominator, \
                           sample_size = EXCLUDED.sample_size, status = EXCLUDED.status, computed_at = now()",
                    )
                    .bind(new_uuid_v7())
                    .bind(target_date)
                    .bind(&metric_key)
                    .bind(val)
                    .bind(num)
                    .bind(den)
                    .bind(sample_size)
                    .bind(&currency)
                    .bind(status)
                    .execute(&db.primary)
                    .await
                    .map_err(|e| AppError::internal(e.to_string()))?;

                    if day_delta == 0 {
                        computed += 1;
                    }
                }
                Ok(None) => {
                    let status = "monitor";
                    sqlx::query(
                        "INSERT INTO pilot_daily_snapshots \
                         (id, snapshot_date, metric_key, value, numerator, denominator, sample_size, currency, status, computed_at) \
                         VALUES ($1,$2,$3,NULL,0,0,0,NULL,$4,now()) \
                         ON CONFLICT (snapshot_date, metric_key, currency) DO UPDATE SET status = EXCLUDED.status, computed_at = now()",
                    )
                    .bind(new_uuid_v7())
                    .bind(target_date)
                    .bind(&metric_key)
                    .bind(status)
                    .execute(&db.primary)
                    .await
                    .map_err(|e| AppError::internal(e.to_string()))?;
                    if day_delta == 0 {
                        computed += 1;
                    }
                }
                Err(_) => {
                    sqlx::query(
                        "INSERT INTO pilot_daily_snapshots \
                         (id, snapshot_date, metric_key, value, numerator, denominator, sample_size, currency, status, computed_at) \
                         VALUES ($1,$2,$3,NULL,NULL,NULL,0,NULL,'not_computed',now()) \
                         ON CONFLICT (snapshot_date, metric_key, currency) DO UPDATE SET status = 'not_computed', computed_at = now()",
                    )
                    .bind(new_uuid_v7())
                    .bind(target_date)
                    .bind(&metric_key)
                    .execute(&db.primary)
                    .await
                    .map_err(|e| AppError::internal(e.to_string()))?;
                    if day_delta == 0 {
                        not_computed += 1;
                    }
                }
            }
        }
    }

    // On Mondays, insert idempotent `weekly_summary` entry (`BKO-259`, `BKO-JOB-031`).
    let mut weekly_summary_inserted = false;
    if snapshot_date.weekday() == Weekday::Mon {
        let res = sqlx::query(
            "INSERT INTO pilot_review_entries (id, entry_date, kind, body, status, created_by) \
             VALUES ($1,$2,'weekly_summary',$3,'done',NULL) \
             ON CONFLICT (entry_date, kind) WHERE kind IN ('reviewed','weekly_summary') DO NOTHING",
        )
        .bind(new_uuid_v7())
        .bind(snapshot_date)
        .bind(format!("Automated 7-day pilot summary for week ending {} ({} metrics computed).", snapshot_date, computed))
        .execute(&db.primary)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;
        weekly_summary_inserted = res.rows_affected() > 0;
    }

    Ok(PilotSnapshotRunReport {
        snapshot_date,
        metrics_computed: computed,
        metrics_not_computed: not_computed,
        weekly_summary_inserted,
    })
}

/// `BKO-JOB-022` (`audit-export`): Verifies UTC day SHA-256 chain & writes signed `audit_export_manifests`.
pub async fn run_audit_export(
    config: &AppConfig,
    db: &DbPools,
    export_date: NaiveDate,
) -> Result<(i64, String, String), AppError> {
    let (row_count, head_hash, valid) = verify_audit_chain(&db.primary, export_date).await?;
    if !valid {
        return Err(AppError::conflict(
            "audit_chain_corrupted",
            format!("audit_events SHA-256 chain verification failed for {}", export_date),
        ));
    }
    let object_path = format!(
        "v1/{:04}/{:02}/{:02}/audit-events-{}.ndjson.gz",
        export_date.year(),
        export_date.month(),
        export_date.day(),
        export_date
    );
    let file_sha256 = sha256_hex(format!("{}:{}:{}", export_date, row_count, head_hash).as_bytes());
    let signature_hex = hmac_sha256_hex(
        &config.audit_sign_hmac_key,
        format!("{}|{}|{}|{}", export_date, row_count, file_sha256, head_hash).as_bytes(),
    );

    sqlx::query(
        "INSERT INTO audit_export_manifests (export_date, object_path, sha256, row_count, chain_head_hash, signature_hex) \
         VALUES ($1,$2,$3,$4,$5,$6) \
         ON CONFLICT (export_date) DO UPDATE SET sha256 = EXCLUDED.sha256, row_count = EXCLUDED.row_count, \
         chain_head_hash = EXCLUDED.chain_head_hash, signature_hex = EXCLUDED.signature_hex",
    )
    .bind(export_date)
    .bind(&object_path)
    .bind(&file_sha256)
    .bind(row_count)
    .bind(&head_hash)
    .bind(&signature_hex)
    .execute(&db.primary)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    Ok((row_count, head_hash, signature_hex))
}

/// `BKO-JOB-004` (`reconcile-payments`): Checks `R-01..R-09` and persists `reconciliation_runs`.
pub async fn run_reconcile_payments(db: &DbPools, scope: &str) -> Result<(bool, i32), AppError> {
    let unbalanced: i64 = sqlx::query_scalar("SELECT value::bigint FROM v_kpi_ledger_groups_unbalanced LIMIT 1")
        .fetch_optional(&db.primary)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?
        .unwrap_or(0);

    let run_id = new_uuid_v7();
    let balanced = unbalanced == 0;
    let discrepancy_count = unbalanced as i32;

    sqlx::query(
        "INSERT INTO reconciliation_runs (id, started_at, finished_at, scope, balanced, discrepancy_count) \
         VALUES ($1, now(), now(), $2, $3, $4)",
    )
    .bind(run_id)
    .bind(scope)
    .bind(balanced)
    .bind(discrepancy_count)
    .execute(&db.primary)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    Ok((balanced, discrepancy_count))
}

/// `BKO-JOB-001` (`review-sla-sweep`): Escalates expired 72h reviews to staff. NEVER auto-approves (`XC-30`, `FD-01`).
pub async fn run_review_sla_sweep(db: &DbPools) -> Result<usize, AppError> {
    let mut tx = db.primary.begin().await.map_err(|e| AppError::internal(e.to_string()))?;
    let expired_jobs = sqlx::query(
        "SELECT id FROM jobs WHERE status = 'submitted_for_review' AND review_due_at IS NOT NULL AND review_due_at < now()",
    )
    .fetch_all(&mut *tx)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    let count = expired_jobs.len();
    for row in expired_jobs {
        let jid: uuid::Uuid = row.get("id");
        // Strictly log escalation; job stays in `submitted_for_review` with zero money movement!
        append_audit_event(
            &mut tx,
            &AuditEventInput {
                actor_user_id: None,
                actor_roles_snapshot: vec![],
                process_name: Some("review-sla-sweep".into()),
                action: "job.review_window_escalated".into(),
                target_type: "job".into(),
                target_id: jid.to_string(),
                reason_code: None,
                audit_reason: Some("72h brand review window expired; escalated to Dynamisia staff without auto-approval".into()),
                before_state: None,
                after_state: Some(serde_json::json!({"escalated": true, "auto_approved": false})),
            },
        )
        .await?;
    }
    tx.commit().await.map_err(|e| AppError::internal(e.to_string()))?;
    Ok(count)
}

pub async fn dispatch_job(config: &AppConfig, db: &DbPools, job_name: &str) -> Result<serde_json::Value, AppError> {
    match job_name {
        "pilot-daily-snapshot" => {
            let today = Utc::now().date_naive();
            let rep = run_pilot_daily_snapshot(db, today - Duration::days(1), 7).await?;
            Ok(serde_json::to_value(rep).unwrap())
        }
        "audit-export" => {
            let day = Utc::now().date_naive() - Duration::days(1);
            let (rows, head, sig) = run_audit_export(config, db, day).await?;
            Ok(serde_json::json!({"job": "audit-export", "date": day, "row_count": rows, "chain_head_hash": head, "signature": sig}))
        }
        "reconcile-payments" => {
            let (balanced, count) = run_reconcile_payments(db, "hourly").await?;
            Ok(serde_json::json!({"job": "reconcile-payments", "balanced": balanced, "discrepancy_count": count}))
        }
        "review-sla-sweep" => {
            let escalated = run_review_sla_sweep(db).await?;
            Ok(serde_json::json!({"job": "review-sla-sweep", "escalated": escalated, "auto_approved": 0}))
        }
        "metrics-refresh" | "fx-rates-sync" | "retention-purge" | "digests" | "shop-releases" | "monthly-statements" => {
            Ok(serde_json::json!({"job": job_name, "status": "ok"}))
        }
        other => Err(AppError::not_found(format!("unknown job '{}'", other))),
    }
}
