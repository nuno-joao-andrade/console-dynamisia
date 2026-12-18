#![forbid(unsafe_code)]

use chrono::{DateTime, NaiveDate, Utc};
use common::{AppError, new_uuid_v7, sha256_hex};
use domain::{LedgerDirection, LedgerJournal};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::{PgPool, Postgres, Row, Transaction, postgres::PgPoolOptions};
use uuid::Uuid;

pub static MIGRATOR: sqlx::migrate::Migrator = sqlx::migrate!("../../migrations");

#[derive(Clone)]
pub struct DbPools {
    pub primary: PgPool,
    pub replica: PgPool,
}

impl DbPools {
    pub async fn connect(primary_url: &str, replica_url: &str) -> Result<Self, AppError> {
        let primary = PgPoolOptions::new()
            .max_connections(10)
            .connect(primary_url)
            .await
            .map_err(|e| AppError::internal(format!("primary db connect failed: {}", e)))?;
        let replica = if replica_url == primary_url {
            primary.clone()
        } else {
            PgPoolOptions::new()
                .max_connections(5)
                .connect(replica_url)
                .await
                .map_err(|e| AppError::internal(format!("replica db connect failed: {}", e)))?
        };
        Ok(Self { primary, replica })
    }

    pub async fn run_migrations(&self) -> Result<(), AppError> {
        MIGRATOR
            .run(&self.primary)
            .await
            .map_err(|e| AppError::internal(format!("migration failed: {}", e)))
    }
}

/// Set Section 3.10 RLS session GUCs on a transaction (`TEC-AZ-3`).
pub async fn set_rls_customer_context(
    tx: &mut Transaction<'_, Postgres>,
    user_id: Uuid,
    workspace_id: Option<Uuid>,
    creator_id: Option<Uuid>,
) -> Result<(), AppError> {
    sqlx::query("SELECT set_config('app.principal_kind', 'customer', true)")
        .execute(&mut **tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;
    sqlx::query("SELECT set_config('app.user_id', $1, true)")
        .bind(user_id.to_string())
        .execute(&mut **tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;
    if let Some(wid) = workspace_id {
        sqlx::query("SELECT set_config('app.workspace_id', $1, true)")
            .bind(wid.to_string())
            .execute(&mut **tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;
    }
    if let Some(cid) = creator_id {
        sqlx::query("SELECT set_config('app.creator_id', $1, true)")
            .bind(cid.to_string())
            .execute(&mut **tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;
    }
    Ok(())
}

/// Set Back Office staff RLS GUCs on a transaction (`BKO-016..018`).
pub async fn set_rls_staff_context(
    tx: &mut Transaction<'_, Postgres>,
    staff_user_id: Uuid,
    am_scoped: bool,
) -> Result<(), AppError> {
    sqlx::query("SELECT set_config('app.staff_user_id', $1, true)")
        .bind(staff_user_id.to_string())
        .execute(&mut **tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;
    sqlx::query("SELECT set_config('app.staff_am_scoped', $1, true)")
        .bind(if am_scoped { "true" } else { "false" })
        .execute(&mut **tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuditEventInput {
    pub actor_user_id: Option<Uuid>,
    pub actor_roles_snapshot: Vec<String>,
    pub process_name: Option<String>,
    pub action: String,
    pub target_type: String,
    pub target_id: String,
    pub reason_code: Option<String>,
    pub audit_reason: Option<String>,
    pub before_state: Option<Value>,
    pub after_state: Option<Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuditEventRow {
    pub id: Uuid,
    pub event_date: NaiveDate,
    pub seq_in_day: i64,
    pub action: String,
    pub target_type: String,
    pub target_id: String,
    pub prev_hash: String,
    pub row_hash: String,
    pub created_at: DateTime<Utc>,
}

/// Append a SHA-256 hash-chained row into `audit_events` (`BKO-006a`, `TEC-SCH-5`).
pub async fn append_audit_event(
    tx: &mut Transaction<'_, Postgres>,
    input: &AuditEventInput,
) -> Result<AuditEventRow, AppError> {
    let now = Utc::now();
    let event_date = now.date_naive();

    // Serialize daily chain tip per UTC day via advisory transaction lock
    let lock_key = event_date.num_days_from_ce_compat();
    sqlx::query("SELECT pg_advisory_xact_lock($1)")
        .bind(lock_key)
        .execute(&mut **tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

    let prev = sqlx::query(
        "SELECT seq_in_day, row_hash FROM audit_events WHERE event_date = $1 ORDER BY seq_in_day DESC LIMIT 1",
    )
    .bind(event_date)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    let (seq_in_day, prev_hash) = match prev {
        Some(row) => (
            row.get::<i64, _>("seq_in_day") + 1,
            row.get::<String, _>("row_hash"),
        ),
        None => (1i64, "0".repeat(64)),
    };

    let id = new_uuid_v7();
    let canonical = serde_json::json!({
        "id": id.to_string(),
        "event_date": event_date.to_string(),
        "seq_in_day": seq_in_day,
        "actor_user_id": input.actor_user_id.map(|u| u.to_string()),
        "process_name": input.process_name,
        "action": input.action,
        "target_type": input.target_type,
        "target_id": input.target_id,
        "reason_code": input.reason_code,
        "audit_reason": input.audit_reason,
    });
    let payload = format!("{}|{}", prev_hash, canonical);
    let row_hash = sha256_hex(payload.as_bytes());

    sqlx::query(
        "INSERT INTO audit_events \
         (id, event_date, seq_in_day, actor_user_id, actor_roles_snapshot, process_name, action, \
          target_type, target_id, reason_code, audit_reason, before_state, after_state, prev_hash, row_hash, created_at) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)",
    )
    .bind(id)
    .bind(event_date)
    .bind(seq_in_day)
    .bind(input.actor_user_id)
    .bind(&input.actor_roles_snapshot)
    .bind(&input.process_name)
    .bind(&input.action)
    .bind(&input.target_type)
    .bind(&input.target_id)
    .bind(&input.reason_code)
    .bind(&input.audit_reason)
    .bind(&input.before_state)
    .bind(&input.after_state)
    .bind(&prev_hash)
    .bind(&row_hash)
    .bind(now)
    .execute(&mut **tx)
    .await
    .map_err(|e| AppError::internal(format!("audit insert failed: {}", e)))?;

    Ok(AuditEventRow {
        id,
        event_date,
        seq_in_day,
        action: input.action.clone(),
        target_type: input.target_type.clone(),
        target_id: input.target_id.clone(),
        prev_hash,
        row_hash,
        created_at: now,
    })
}

/// Verify the daily SHA-256 hash chain for `event_date` (`BKO-232`, `BKO-API-116`).
pub async fn verify_audit_chain(pool: &PgPool, event_date: NaiveDate) -> Result<(i64, String, bool), AppError> {
    let rows = sqlx::query(
        "SELECT id, seq_in_day, actor_user_id, process_name, action, target_type, target_id, \
         reason_code, audit_reason, prev_hash, row_hash \
         FROM audit_events WHERE event_date = $1 ORDER BY seq_in_day ASC",
    )
    .bind(event_date)
    .fetch_all(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    let mut expected_prev = "0".repeat(64);
    let mut head = expected_prev.clone();
    for (idx, row) in rows.iter().enumerate() {
        let seq: i64 = row.get("seq_in_day");
        let prev_hash: String = row.get("prev_hash");
        let row_hash: String = row.get("row_hash");
        if seq != (idx as i64) + 1 || prev_hash != expected_prev {
            return Ok((rows.len() as i64, head, false));
        }
        let id: Uuid = row.get("id");
        let actor: Option<Uuid> = row.get("actor_user_id");
        let canonical = serde_json::json!({
            "id": id.to_string(),
            "event_date": event_date.to_string(),
            "seq_in_day": seq,
            "actor_user_id": actor.map(|u| u.to_string()),
            "process_name": row.get::<Option<String>, _>("process_name"),
            "action": row.get::<String, _>("action"),
            "target_type": row.get::<String, _>("target_type"),
            "target_id": row.get::<String, _>("target_id"),
            "reason_code": row.get::<Option<String>, _>("reason_code"),
            "audit_reason": row.get::<Option<String>, _>("audit_reason"),
        });
        let recomputed = sha256_hex(format!("{}|{}", prev_hash, canonical).as_bytes());
        if recomputed != row_hash {
            return Ok((rows.len() as i64, head, false));
        }
        expected_prev = row_hash.clone();
        head = row_hash;
    }
    Ok((rows.len() as i64, head, true))
}

/// Insert an atomic, balanced double-entry `LedgerJournal` into `ledger_entries` (`B.4.3`).
pub async fn post_ledger_journal(
    tx: &mut Transaction<'_, Postgres>,
    journal: &LedgerJournal,
    workspace_id: Option<Uuid>,
    job_id: Option<Uuid>,
    ref_type: &str,
    ref_id: &str,
) -> Result<(), AppError> {
    journal.validate()?;
    for line in &journal.lines {
        let dir = match line.direction {
            LedgerDirection::Debit => "debit",
            LedgerDirection::Credit => "credit",
        };
        sqlx::query(
            "INSERT INTO ledger_entries \
             (id, entry_group_id, template_code, account_code, account, direction, amount_minor, currency, \
              workspace_id, job_id, ref_type, ref_id) \
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
        )
        .bind(new_uuid_v7())
        .bind(journal.entry_group_id)
        .bind(&journal.template_code)
        .bind(line.account.code())
        .bind(line.account.name())
        .bind(dir)
        .bind(line.amount_minor)
        .bind(line.currency.as_str())
        .bind(workspace_id)
        .bind(job_id)
        .bind(ref_type)
        .bind(ref_id)
        .execute(&mut **tx)
        .await
        .map_err(|e| AppError::internal(format!("ledger insert failed: {}", e)))?;
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MetricDefinitionRow {
    pub metric_key: String,
    pub catalogue_id: String,
    pub name: String,
    pub domain: String,
    pub metric_group: String,
    pub group_colour: String,
    pub sub_group: String,
    pub chart_type: String,
    pub is_north_star: bool,
    pub definition: String,
    pub sql_view_name: String,
    pub unit: String,
    pub grain: String,
    pub phase: String,
    pub source: String,
    pub daily_review_group: Option<String>,
    pub target: Option<f64>,
    pub target_label: Option<String>,
    pub amber_threshold: Option<f64>,
    pub red_threshold: Option<f64>,
    pub direction: String,
    pub customer_audience: String,
    pub allowed_filters: Vec<String>,
    pub owner_role: String,
    pub visibility_roles: Vec<String>,
    pub version: i32,
    pub status: String,
}

pub async fn list_metrics_for_roles(
    pool: &PgPool,
    roles: &[String],
    domain: Option<&str>,
    daily_only: bool,
) -> Result<Vec<MetricDefinitionRow>, AppError> {
    let rows = sqlx::query(
        "SELECT metric_key, catalogue_id, name, domain, metric_group, group_colour, sub_group, chart_type, is_north_star, \
         definition, sql_view_name, unit, grain, phase, source, \
         daily_review_group, target::float8 AS target, target_label, amber_threshold::float8 AS amber_threshold, \
         red_threshold::float8 AS red_threshold, direction, customer_audience, allowed_filters, owner_role, \
         visibility_roles, version, status \
         FROM metric_definitions \
         WHERE visibility_roles && $1 \
           AND ($2::text IS NULL OR domain = $2) \
           AND (NOT $3 OR daily_review_group IS NOT NULL) \
         ORDER BY catalogue_id ASC",
    )
    .bind(roles)
    .bind(domain)
    .bind(daily_only)
    .fetch_all(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    Ok(rows
        .into_iter()
        .map(|r| MetricDefinitionRow {
            metric_key: r.get("metric_key"),
            catalogue_id: r.get("catalogue_id"),
            name: r.get("name"),
            domain: r.get("domain"),
            metric_group: r.get("metric_group"),
            group_colour: r.get("group_colour"),
            sub_group: r.get("sub_group"),
            chart_type: r.get("chart_type"),
            is_north_star: r.get("is_north_star"),
            definition: r.get("definition"),
            sql_view_name: r.get("sql_view_name"),
            unit: r.get("unit"),
            grain: r.get("grain"),
            phase: r.get("phase"),
            source: r.get("source"),
            daily_review_group: r.get("daily_review_group"),
            target: r.get("target"),
            target_label: r.get("target_label"),
            amber_threshold: r.get("amber_threshold"),
            red_threshold: r.get("red_threshold"),
            direction: r.get("direction"),
            customer_audience: r.get("customer_audience"),
            allowed_filters: r.get("allowed_filters"),
            owner_role: r.get("owner_role"),
            visibility_roles: r.get("visibility_roles"),
            version: r.get("version"),
            status: r.get("status"),
        })
        .collect())
}

pub async fn list_customer_metrics(pool: &PgPool, audience: &str) -> Result<Vec<MetricDefinitionRow>, AppError> {
    let rows = sqlx::query(
        "SELECT metric_key, catalogue_id, name, domain, metric_group, group_colour, sub_group, chart_type, is_north_star, \
         definition, sql_view_name, unit, grain, phase, source, \
         daily_review_group, target::float8 AS target, target_label, amber_threshold::float8 AS amber_threshold, \
         red_threshold::float8 AS red_threshold, direction, customer_audience, allowed_filters, owner_role, \
         visibility_roles, version, status \
         FROM metric_definitions \
         WHERE customer_audience IN ($1, 'both') \
         ORDER BY catalogue_id ASC",
    )
    .bind(audience)
    .fetch_all(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    Ok(rows
        .into_iter()
        .map(|r| MetricDefinitionRow {
            metric_key: r.get("metric_key"),
            catalogue_id: r.get("catalogue_id"),
            name: r.get("name"),
            domain: r.get("domain"),
            metric_group: r.get("metric_group"),
            group_colour: r.get("group_colour"),
            sub_group: r.get("sub_group"),
            chart_type: r.get("chart_type"),
            is_north_star: r.get("is_north_star"),
            definition: r.get("definition"),
            sql_view_name: r.get("sql_view_name"),
            unit: r.get("unit"),
            grain: r.get("grain"),
            phase: r.get("phase"),
            source: r.get("source"),
            daily_review_group: r.get("daily_review_group"),
            target: r.get("target"),
            target_label: r.get("target_label"),
            amber_threshold: r.get("amber_threshold"),
            red_threshold: r.get("red_threshold"),
            direction: r.get("direction"),
            customer_audience: r.get("customer_audience"),
            allowed_filters: r.get("allowed_filters"),
            owner_role: r.get("owner_role"),
            visibility_roles: r.get("visibility_roles"),
            version: r.get("version"),
            status: r.get("status"),
        })
        .collect())
}

trait DateLockKey {
    fn num_days_from_ce_compat(&self) -> i64;
}

impl DateLockKey for NaiveDate {
    fn num_days_from_ce_compat(&self) -> i64 {
        use chrono::Datelike;
        self.num_days_from_ce() as i64
    }
}
