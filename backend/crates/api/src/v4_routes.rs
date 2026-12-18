use crate::{
    ApiState, brand_agency_routes, creator_routes, ensure_not_impersonating, error_response,
    resolve_customer_session, v3_routes,
};
use axum::{
    Json,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, NaiveDate, NaiveDateTime, Utc};
use common::{AppError, new_uuid_v7};
use masking::mask_contacts;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value, json};
use sqlx::Row;
use uuid::Uuid;

pub(crate) const MAX_DIARY_MEDIA_BYTES: i64 = 500 * 1024 * 1024; // 500 MB

// ============================================================================
// Pure Domain Helpers (Multi-Creator Fee, Multi-Objective, Brief Synthesis,
// Brand Brain State Transitions & Diary Privacy Checks)
// ============================================================================

/// Multi-creator platform fee formula (`correction_v4` Section 2):
/// 1 creator = EUR 20 (2000), each additional creator = +EUR 15 (+1500).
pub(crate) fn calculate_brand_fee_minor(creator_slots: i32) -> i64 {
    let slots = i64::from(creator_slots.max(1));
    2000 + (slots - 1) * 1500
}

/// Normalize single + multi-objective campaign inputs so both `objective` and `objectives`
/// stay synchronized and non-empty.
pub(crate) fn normalize_campaign_objectives(
    objective: &str,
    objectives: Option<Vec<String>>,
) -> (String, Vec<String>) {
    let mut normalized: Vec<String> = Vec::new();
    if let Some(list) = objectives {
        for raw in list {
            let trimmed = raw.trim();
            if !trimmed.is_empty()
                && !normalized
                    .iter()
                    .any(|existing| existing.eq_ignore_ascii_case(trimmed))
            {
                normalized.push(trimmed.to_string());
            }
        }
    }
    if normalized.is_empty() {
        let fallback = objective.trim();
        let primary = if fallback.is_empty() {
            "Product awareness".to_string()
        } else {
            fallback.to_string()
        };
        normalized.push(primary.clone());
        return (primary, normalized);
    }
    let primary = normalized[0].clone();
    (primary, normalized)
}

pub(crate) struct BriefSynthInput<'a> {
    pub title: &'a str,
    pub objective: &'a str,
    pub objectives: &'a [String],
    pub target_niche: &'a str,
    pub creator_slots: i32,
    pub revisions_included: i32,
    pub usage_rights: &'a [String],
    pub usage_rights_term: &'a str,
    pub formats: &'a [String],
    pub delivery_type: &'a str,
    pub languages: &'a [String],
    pub countries: &'a [String],
}

fn value_is_meaningful(v: &Value) -> bool {
    match v {
        Value::Null => false,
        Value::String(s) => !s.trim().is_empty(),
        Value::Array(a) => !a.is_empty(),
        Value::Object(m) => m.values().any(value_is_meaningful),
        _ => true,
    }
}

pub(crate) fn is_empty_brief_sections(val: &Option<Value>) -> bool {
    match val {
        None => true,
        Some(v) => !value_is_meaningful(v),
    }
}

/// Synthesize a complete, structured campaign brief from campaign metadata and overlay
/// any provided non-empty keys so no campaign (including legacy rows such as "donut ice")
/// ever displays a blank brief.
pub(crate) fn synthesize_brief_sections(
    input: &BriefSynthInput<'_>,
    provided: Option<&Value>,
) -> Value {
    let title = if input.title.trim().is_empty() {
        "Campaign"
    } else {
        input.title.trim()
    };
    let niche = if input.target_niche.trim().is_empty() {
        "Consumer"
    } else {
        input.target_niche.trim()
    };
    let objectives_vec: Vec<String> = if !input.objectives.is_empty() {
        input
            .objectives
            .iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect()
    } else if !input.objective.trim().is_empty() {
        vec![input.objective.trim().to_string()]
    } else {
        vec!["Product awareness".to_string()]
    };
    let objectives_summary = objectives_vec.join(", ");
    let slots = input.creator_slots.max(1);
    let revisions = input.revisions_included.max(0);
    let rights: Vec<String> = if input.usage_rights.is_empty() {
        vec!["organic_social".to_string()]
    } else {
        input.usage_rights.to_vec()
    };
    let rights_term = if input.usage_rights_term.trim().is_empty() {
        "12m"
    } else {
        input.usage_rights_term.trim()
    };
    let formats: Vec<String> = if input.formats.is_empty() {
        vec!["9:16 vertical video".to_string()]
    } else {
        input.formats.to_vec()
    };
    let languages: Vec<String> = if input.languages.is_empty() {
        vec!["en".to_string()]
    } else {
        input.languages.to_vec()
    };
    let countries: Vec<String> = if input.countries.is_empty() {
        vec!["PT".to_string()]
    } else {
        input.countries.to_vec()
    };
    let delivery_label = match input.delivery_type.trim().to_ascii_lowercase().as_str() {
        "raw" => "raw footage",
        "both" => "edited cut + raw footage",
        _ => "edited video",
    };

    let mut sections = Map::new();
    sections.insert(
        "summary".into(),
        json!(format!(
            "Authentic vertical UGC brief for {} focused on {} in the {} niche.",
            title, objectives_summary, niche
        )),
    );
    sections.insert("objective".into(), json!(objectives_summary));
    sections.insert("objectives".into(), json!(objectives_vec));
    sections.insert("target_niche".into(), json!(niche));
    sections.insert(
        "audience".into(),
        json!(format!(
            "Core {} shoppers looking for honest, natural product proof in everyday settings.",
            niche
        )),
    );
    sections.insert(
        "opening_hooks".into(),
        json!([
            format!(
                "Open in natural daylight showing {} in real use within the first 2 seconds.",
                title
            ),
            "Lead with the everyday problem this product solves before revealing the outcome.",
            "Close with a calm, honest takeaway and clear call to action."
        ]),
    );
    sections.insert(
        "deliverables".into(),
        json!(format!(
            "{} creator slot(s) · {} ({}) with clean voice audio and readable captions.",
            slots,
            formats.join(", "),
            delivery_label
        )),
    );
    sections.insert(
        "usage_rights".into(),
        json!(format!("{} ({} term)", rights.join(", "), rights_term)),
    );
    sections.insert(
        "dos_and_donts".into(),
        json!([
            "Film in bright natural light with clear framing and unscripted energy.",
            "Follow brand guidelines and avoid unverified claims or competitor mentions."
        ]),
    );
    sections.insert(
        "revisions".into(),
        json!(format!("{} included revision round(s)", revisions)),
    );
    sections.insert("formats".into(), json!(formats));
    sections.insert("languages".into(), json!(languages));
    sections.insert("countries".into(), json!(countries));

    if let Some(Value::Object(provided_map)) = provided {
        for (k, v) in provided_map {
            if value_is_meaningful(v) {
                sections.insert(k.clone(), v.clone());
            }
        }
    }

    Value::Object(sections)
}

/// Real persisted state transition for Brand Brain Accept actions.
pub(crate) fn next_dynabrain_accept_status(current: &str) -> &'static str {
    match current.trim().to_ascii_lowercase().as_str() {
        "accepted" | "ready_for_campaign" => "ready_for_campaign",
        _ => "accepted",
    }
}

/// Detect explicit diary URI references that are forbidden in campaign deliverable submissions.
pub(crate) fn references_diary_uri(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    lower.contains("diary://") || lower.contains("/creator/diary/")
}

/// Extract UUID-shaped tokens from text so deliverable submissions can be checked against
/// `creator_diary_items` IDs.
pub(crate) fn extract_uuids_from_text(text: &str) -> Vec<Uuid> {
    let mut found = Vec::new();
    let bytes = text.as_bytes();
    if bytes.len() < 36 {
        return found;
    }
    for i in 0..=(bytes.len() - 36) {
        if bytes[i + 8] == b'-'
            && bytes[i + 13] == b'-'
            && bytes[i + 18] == b'-'
            && bytes[i + 23] == b'-'
        {
            if let Ok(slice) = std::str::from_utf8(&bytes[i..(i + 36)]) {
                if let Ok(u) = Uuid::parse_str(slice) {
                    if !found.contains(&u) {
                        found.push(u);
                    }
                }
            }
        }
    }
    found
}

/// Parse RFC3339, `YYYY-MM-DDTHH:MM(:SS)`, or `YYYY-MM-DD` strings into UTC `DateTime<Utc>`.
pub(crate) fn parse_flexible_datetime(raw: &str) -> Option<DateTime<Utc>> {
    let s = raw.trim();
    if s.is_empty() {
        return None;
    }
    if let Ok(dt) = DateTime::parse_from_rfc3339(s) {
        return Some(dt.with_timezone(&Utc));
    }
    if let Ok(ndt) = NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M:%S") {
        return Some(DateTime::<Utc>::from_naive_utc_and_offset(ndt, Utc));
    }
    if let Ok(ndt) = NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M") {
        return Some(DateTime::<Utc>::from_naive_utc_and_offset(ndt, Utc));
    }
    if let Ok(nd) = NaiveDate::parse_from_str(s, "%Y-%m-%d") {
        if let Some(ndt) = nd.and_hms_opt(9, 0, 0) {
            return Some(DateTime::<Utc>::from_naive_utc_and_offset(ndt, Utc));
        }
    }
    None
}

// ============================================================================
// 1. Brand Brain Structured State Transitions (`PATCH /api/v1/workspaces/:wid/dynabrain/:item_id`)
// ============================================================================

#[derive(Deserialize, Default)]
pub struct UpdateDynaBrainItemReq {
    #[serde(default)]
    pub action: Option<String>, // e.g. "accept"
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub category_niche: Option<String>,
    #[serde(default)]
    pub metrics_summary: Option<String>,
    #[serde(default)]
    pub notes_next_steps: Option<String>,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub content_or_url: Option<String>,
    #[serde(default)]
    pub item_kind: Option<String>,
}

pub async fn update_workspace_dynabrain(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, item_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<UpdateDynaBrainItemReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, role) =
        match brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };
    if !v3_routes::can_upload_brand_files(&role) {
        return error_response(AppError::forbidden(
            "rbac_forbidden",
            "your workspace role does not permit updating Brand Brain items",
        ));
    }

    let pool = &st.services.db.primary;
    let current_status: Option<String> = sqlx::query_scalar(
        "SELECT status FROM dynabrain_items WHERE id = $1 AND workspace_id = $2 AND owner_type = 'brand'",
    )
    .bind(item_id)
    .bind(workspace_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);

    let Some(cur_status) = current_status else {
        return error_response(AppError::not_found("Brand Brain item not found"));
    };

    let next_status: String = if let Some(ref explicit) = req.status {
        let s = explicit.trim().to_ascii_lowercase();
        if !matches!(
            s.as_str(),
            "pending" | "in_review" | "accepted" | "ready_for_campaign" | "archived"
        ) {
            return error_response(AppError::unprocessable(
                "invalid_status",
                "status must be pending, in_review, accepted, ready_for_campaign, or archived",
            ));
        }
        s
    } else if req
        .action
        .as_deref()
        .map(|a| a.trim().eq_ignore_ascii_case("accept"))
        .unwrap_or(false)
    {
        next_dynabrain_accept_status(&cur_status).to_string()
    } else {
        cur_status
    };

    let next_kind = if let Some(ref k) = req.item_kind {
        let clean = k.trim().to_ascii_lowercase();
        if !matches!(
            clean.as_str(),
            "document"
                | "link"
                | "note"
                | "guideline"
                | "contact"
                | "image"
                | "idea"
                | "campaign_concept"
                | "metric"
        ) {
            return error_response(AppError::unprocessable(
                "invalid_item_kind",
                "unsupported Brand Brain item_kind",
            ));
        }
        Some(clean)
    } else {
        None
    };

    let next_title = req
        .title
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    let next_content = req.content_or_url.as_deref().map(|s| s.trim().to_string());
    let next_cat = req
        .category_niche
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    let next_metrics = req.metrics_summary.as_deref().map(|s| s.trim().to_string());
    let next_notes = req.notes_next_steps.as_deref().map(|s| s.trim().to_string());

    let row = match sqlx::query(
        "UPDATE dynabrain_items \
         SET status = $1, \
             item_kind = COALESCE($2, item_kind), \
             title = COALESCE($3, title), \
             content_or_url = COALESCE($4, content_or_url), \
             category_niche = COALESCE($5, category_niche), \
             metrics_summary = COALESCE($6, metrics_summary), \
             notes_next_steps = COALESCE($7, notes_next_steps), \
             updated_at = now() \
         WHERE id = $8 AND workspace_id = $9 AND owner_type = 'brand' \
         RETURNING id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, \
                   uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at",
    )
    .bind(&next_status)
    .bind(next_kind.as_deref())
    .bind(next_title.as_deref())
    .bind(next_content.as_deref())
    .bind(next_cat.as_deref())
    .bind(next_metrics.as_deref())
    .bind(next_notes.as_deref())
    .bind(item_id)
    .bind(workspace_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("Brand Brain item not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    Json(v3_routes::dynabrain_row_to_json(&row)).into_response()
}

// ============================================================================
// 2. Brand Goals Interactive Checklist & Progress
//    (`PATCH /api/v1/workspaces/:wid/goals/:goal_id/checklist`)
// ============================================================================

#[derive(Deserialize, Serialize, Clone)]
pub struct BrandGoalChecklistInput {
    #[serde(default)]
    pub id: Option<String>,
    #[serde(default)]
    pub label: Option<String>,
    #[serde(default)]
    pub text: Option<String>,
    #[serde(default)]
    pub done: bool,
}

#[derive(Deserialize)]
pub struct UpdateBrandGoalChecklistReq {
    #[serde(default)]
    pub checklist: Option<Vec<BrandGoalChecklistInput>>,
    #[serde(default)]
    pub current_value: Option<f64>,
    #[serde(default)]
    pub status: Option<String>,
}

pub async fn update_brand_goal_checklist(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, goal_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<UpdateBrandGoalChecklistReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await
    {
        return error_response(e);
    }

    let checklist_json: Option<Value> = req.checklist.map(|items| {
        let normalized: Vec<Value> = items
            .into_iter()
            .filter_map(|item| {
                let lbl = item
                    .label
                    .as_deref()
                    .or(item.text.as_deref())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())?;
                let cid = item
                    .id
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string)
                    .unwrap_or_else(|| format!("chk-{}", new_uuid_v7()));
                Some(json!({
                    "id": cid,
                    "label": lbl,
                    "done": item.done,
                }))
            })
            .collect();
        Value::Array(normalized)
    });

    let status_clean = if let Some(ref st_raw) = req.status {
        let s = st_raw.trim().to_ascii_lowercase();
        if !matches!(s.as_str(), "active" | "completed" | "archived") {
            return error_response(AppError::unprocessable(
                "invalid_status",
                "status must be active, completed, or archived",
            ));
        }
        Some(s)
    } else {
        None
    };

    let row = match sqlx::query(
        "UPDATE goals \
         SET checklist = COALESCE($1, checklist), \
             current_value = COALESCE($2, current_value), \
             status = COALESCE($3, status), \
             updated_at = now() \
         WHERE id = $4 AND workspace_id = $5 \
         RETURNING id, title, kpi_name, baseline_value::float8 AS baseline_value, \
                   target_value::float8 AS target_value, current_value::float8 AS current_value, \
                   checklist, deadline, status",
    )
    .bind(&checklist_json)
    .bind(req.current_value)
    .bind(status_clean.as_deref())
    .bind(goal_id)
    .bind(workspace_id)
    .fetch_optional(&st.services.db.primary)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("brand goal not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    Json(json!({
        "id": row.get::<Uuid, _>("id"),
        "title": row.get::<String, _>("title"),
        "kpi_name": row.get::<String, _>("kpi_name"),
        "baseline_value": row.get::<f64, _>("baseline_value"),
        "target_value": row.get::<f64, _>("target_value"),
        "current_value": row.get::<f64, _>("current_value"),
        "checklist": row.get::<Value, _>("checklist"),
        "deadline": row.get::<NaiveDate, _>("deadline"),
        "status": row.get::<String, _>("status"),
    }))
    .into_response()
}

// ============================================================================
// 3. Brand Social Handles & US EIN Tax / Flexible Default Direct Payment
// ============================================================================

#[derive(Deserialize)]
pub struct BrandSocialHandleInput {
    #[serde(default)]
    pub id: Option<String>,
    pub platform: String,
    pub handle: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub notes: String,
}

#[derive(Deserialize)]
#[serde(untagged)]
pub enum SaveBrandSocialHandlesReq {
    Array(Vec<BrandSocialHandleInput>),
    Wrapped {
        #[serde(alias = "handles")]
        social_handles: Vec<BrandSocialHandleInput>,
    },
}

pub async fn save_brand_social_handles(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<SaveBrandSocialHandlesReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await
    {
        return error_response(e);
    }

    let raw_items = match req {
        SaveBrandSocialHandlesReq::Array(v) => v,
        SaveBrandSocialHandlesReq::Wrapped { social_handles } => social_handles,
    };

    let clean: Vec<Value> = raw_items
        .into_iter()
        .filter_map(|item| {
            let platform = item.platform.trim();
            let handle = item.handle.trim();
            if platform.is_empty() || handle.is_empty() {
                return None;
            }
            let id = item
                .id
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(str::to_string)
                .unwrap_or_else(|| format!("sh-{}", new_uuid_v7()));
            Some(json!({
                "id": id,
                "platform": platform,
                "handle": handle,
                "url": item.url.trim(),
                "notes": item.notes.trim(),
            }))
        })
        .collect();
    let handles_json = Value::Array(clean);

    if let Err(e) = sqlx::query(
        "INSERT INTO brand_profiles (workspace_id, social_handles, updated_at) \
         VALUES ($1,$2,now()) \
         ON CONFLICT (workspace_id) DO UPDATE SET social_handles = EXCLUDED.social_handles, updated_at = now()",
    )
    .bind(workspace_id)
    .bind(&handles_json)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "workspace_id": workspace_id,
        "social_handles": handles_json,
    }))
    .into_response()
}

#[derive(Deserialize, Default)]
pub struct SaveBrandBillingPrefsReq {
    #[serde(default)]
    pub ein_number: Option<String>,
    #[serde(default)]
    pub tax_mode: Option<String>,
    #[serde(default)]
    pub default_payment_method_type: Option<String>,
    #[serde(default)]
    pub auto_pay_enabled: Option<bool>,
}

pub async fn save_brand_billing_prefs(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<SaveBrandBillingPrefsReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, role) =
        match brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };
    if !v3_routes::can_manage_payment_methods(&role) {
        return error_response(AppError::forbidden(
            "rbac_forbidden",
            "only authorized workspace billing roles can update payment and EIN preferences",
        ));
    }

    let pm_type = if let Some(ref t) = req.default_payment_method_type {
        let clean = t.trim().to_ascii_lowercase();
        if !matches!(clean.as_str(), "card" | "bank_account") {
            return error_response(AppError::unprocessable(
                "invalid_payment_method_type",
                "default_payment_method_type must be card or bank_account",
            ));
        }
        Some(clean)
    } else {
        None
    };

    let ein_clean = req.ein_number.as_deref().map(|s| s.trim().to_string());
    let tax_mode_clean = if let Some(ref tm) = req.tax_mode {
        let clean = tm.trim().to_ascii_lowercase();
        if !matches!(
            clean.as_str(),
            "us_ein_pending" | "us_ein_configured" | "deferred"
        ) {
            return error_response(AppError::unprocessable(
                "invalid_tax_mode",
                "tax_mode must be us_ein_pending, us_ein_configured, or deferred",
            ));
        }
        Some(clean)
    } else if ein_clean.as_deref().map(|s| !s.is_empty()).unwrap_or(false) {
        Some("us_ein_configured".to_string())
    } else {
        None
    };

    let pool = &st.services.db.primary;
    let row = match sqlx::query(
        "INSERT INTO brand_profiles \
         (workspace_id, ein_number, tax_mode, default_payment_method_type, auto_pay_enabled, updated_at) \
         VALUES ($1, COALESCE($2, ''), COALESCE($3, 'us_ein_pending'), COALESCE($4, 'card'), COALESCE($5, true), now()) \
         ON CONFLICT (workspace_id) DO UPDATE SET \
           ein_number = COALESCE($2, brand_profiles.ein_number), \
           tax_mode = COALESCE($3, brand_profiles.tax_mode), \
           default_payment_method_type = COALESCE($4, brand_profiles.default_payment_method_type), \
           auto_pay_enabled = COALESCE($5, brand_profiles.auto_pay_enabled), \
           updated_at = now() \
         RETURNING ein_number, tax_mode, default_payment_method_type, auto_pay_enabled",
    )
    .bind(workspace_id)
    .bind(ein_clean.as_deref())
    .bind(tax_mode_clean.as_deref())
    .bind(pm_type.as_deref())
    .bind(req.auto_pay_enabled)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    Json(json!({
        "workspace_id": workspace_id,
        "ein_number": row.get::<String, _>("ein_number"),
        "tax_mode": row.get::<String, _>("tax_mode"),
        "default_payment_method_type": row.get::<String, _>("default_payment_method_type"),
        "auto_pay_enabled": row.get::<bool, _>("auto_pay_enabled"),
    }))
    .into_response()
}

/// Set any saved payment method (card or bank_account / sepa_debit) as the default direct payment method.
pub async fn set_default_payment_method(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, pm_id)): Path<(Uuid, String)>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, role) =
        match brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };
    if !v3_routes::can_manage_payment_methods(&role) {
        return error_response(AppError::forbidden(
            "rbac_forbidden",
            "only authorized workspace billing roles can update default payment methods",
        ));
    }

    let pool = &st.services.db.primary;
    let existing: Value = sqlx::query_scalar::<_, Value>(
        "SELECT saved_payment_methods FROM brand_profiles WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None)
    .unwrap_or_else(|| json!([]));

    let mut list: Vec<Value> = existing.as_array().cloned().unwrap_or_default();
    let mut matched_kind: Option<String> = None;
    for item in &mut list {
        let is_target = item.get("id").and_then(|v| v.as_str()) == Some(pm_id.as_str());
        if is_target {
            matched_kind = item
                .get("kind")
                .and_then(|v| v.as_str())
                .map(str::to_string);
        }
        if let Some(obj) = item.as_object_mut() {
            obj.insert("is_default".into(), Value::Bool(is_target));
        }
    }

    let Some(kind) = matched_kind else {
        return error_response(AppError::not_found("payment method not found"));
    };

    let default_type = if matches!(kind.as_str(), "bank_account" | "sepa_debit") {
        "bank_account"
    } else {
        "card"
    };
    let list_json = Value::Array(list);

    if let Err(e) = sqlx::query(
        "UPDATE brand_profiles \
         SET saved_payment_methods = $1, default_payment_method_type = $2, updated_at = now() \
         WHERE workspace_id = $3",
    )
    .bind(&list_json)
    .bind(default_type)
    .bind(workspace_id)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "default_id": pm_id,
        "default_payment_method_type": default_type,
        "saved_payment_methods": list_json,
    }))
    .into_response()
}

// ============================================================================
// 4. Creator Diary ("The Creator Brain" - Strictly Private + Calendar Alert Sync)
// ============================================================================

pub(crate) fn diary_row_to_json(r: &sqlx::postgres::PgRow) -> Value {
    json!({
        "id": r.get::<Uuid, _>("id"),
        "creator_id": r.get::<Uuid, _>("creator_id"),
        "item_kind": r.get::<String, _>("item_kind"),
        "title": r.get::<String, _>("title"),
        "body": r.get::<String, _>("body"),
        "color_hex": r.get::<String, _>("color_hex"),
        "position_order": r.get::<i32, _>("position_order"),
        "media_url": r.get::<String, _>("media_url"),
        "file_name": r.get::<String, _>("file_name"),
        "mime_type": r.get::<String, _>("mime_type"),
        "size_bytes": r.get::<i64, _>("size_bytes"),
        "calendar_alert_at": r.get::<Option<DateTime<Utc>>, _>("calendar_alert_at"),
        "calendar_category": r.get::<String, _>("calendar_category"),
        "alert_completed": r.get::<bool, _>("alert_completed"),
        "is_private": r.get::<bool, _>("is_private"),
        "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
    })
}

fn validate_diary_file(file_name: &str, size_bytes: i64) -> Result<(), AppError> {
    let lower = file_name.trim().to_ascii_lowercase();
    if lower.ends_with(".svg") || lower.ends_with(".html") || lower.ends_with(".htm") {
        return Err(AppError::unprocessable(
            "forbidden_file_type",
            "SVG and HTML files are forbidden (DEC-13)",
        ));
    }
    if size_bytes < 0 || size_bytes > MAX_DIARY_MEDIA_BYTES {
        return Err(AppError::unprocessable(
            "media_size_exceeded",
            "Creator Diary media items support up to 500 MB per file",
        ));
    }
    Ok(())
}

pub(crate) fn default_diary_theme() -> Value {
    json!({
        "preset": "warm_linen",
        "cover": "#FDE6D6",
        "page_style": "ruled",
        "accent": "#E9849A",
    })
}

pub(crate) fn is_valid_hex_color(raw: &str) -> bool {
    let s = raw.trim();
    if !s.starts_with('#') {
        return false;
    }
    let hex = &s[1..];
    (hex.len() == 3 || hex.len() == 6) && hex.bytes().all(|b| b.is_ascii_hexdigit())
}

#[derive(Deserialize, Default)]
pub struct DiaryThemeInput {
    #[serde(default)]
    pub preset: Option<String>,
    #[serde(default)]
    pub cover: Option<String>,
    #[serde(default)]
    pub page_style: Option<String>,
    #[serde(default)]
    pub accent: Option<String>,
}

pub(crate) fn validate_and_normalize_diary_theme(input: &DiaryThemeInput) -> Result<Value, AppError> {
    let preset_raw = input
        .preset
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "warm_linen".to_string());

    let (default_cover, default_style, default_accent) = match preset_raw.as_str() {
        "warm_linen" => ("#FDE6D6", "ruled", "#E9849A"),
        "botanical_sage" | "sage_botanical" => ("#D7E8D8", "dotted", "#238A68"),
        "midnight_ink" | "midnight_studio" => ("#1E293B", "grid", "#72C0F1"),
        "soft_cloud" => ("#E6F0FA", "blank", "#1E5FA8"),
        "editorial_kraft" => ("#EFE3CE", "ruled", "#B4693E"),
        "blush_atelier" => ("#FCE7F3", "ruled", "#D9668A"),
        "ocean_ink" => ("#E0F2FE", "dotted", "#0284C7"),
        "classic_ivory" => ("#FEF9EF", "blank", "#B45309"),
        "lavender_calm" => ("#EDE9FE", "dotted", "#7C3AED"),
        "custom" => ("#FDE6D6", "ruled", "#E9849A"),
        _ => {
            return Err(AppError::unprocessable(
                "invalid_diary_theme_preset",
                "preset must be warm_linen, botanical_sage, sage_botanical, midnight_ink, midnight_studio, soft_cloud, editorial_kraft, blush_atelier, ocean_ink, classic_ivory, lavender_calm, or custom",
            ));
        }
    };

    let page_style = input
        .page_style
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| default_style.to_string());
    if !matches!(page_style.as_str(), "ruled" | "dotted" | "grid" | "blank") {
        return Err(AppError::unprocessable(
            "invalid_page_style",
            "page_style must be ruled, dotted, grid, or blank",
        ));
    }

    let cover = match input.cover.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(c) => {
            if !is_valid_hex_color(c) {
                return Err(AppError::unprocessable(
                    "invalid_cover_color",
                    "cover must be a valid hex color such as #FDE6D6",
                ));
            }
            c.to_ascii_uppercase()
        }
        None => default_cover.to_string(),
    };

    let accent = match input.accent.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(a) => {
            if !is_valid_hex_color(a) {
                return Err(AppError::unprocessable(
                    "invalid_accent_color",
                    "accent must be a valid hex color such as #E9849A",
                ));
            }
            a.to_ascii_uppercase()
        }
        None => default_accent.to_string(),
    };

    Ok(json!({
        "preset": preset_raw,
        "cover": cover,
        "page_style": page_style,
        "accent": accent,
    }))
}

pub async fn update_creator_diary_theme(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<DiaryThemeInput>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let theme = match validate_and_normalize_diary_theme(&req) {
        Ok(t) => t,
        Err(e) => return error_response(e),
    };

    let row = match sqlx::query(
        "UPDATE creator_profiles \
         SET diary_theme = $1, updated_at = now() \
         WHERE id = $2 \
         RETURNING diary_theme",
    )
    .bind(&theme)
    .bind(creator_id)
    .fetch_optional(&st.services.db.primary)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("creator profile not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    Json(json!({
        "diary_theme": row.get::<Value, _>("diary_theme"),
    }))
    .into_response()
}

pub async fn list_creator_diary(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session_readonly(&st, &headers).await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let pool = &st.services.db.primary;
    let diary_theme: Value = sqlx::query_scalar::<_, Value>(
        "SELECT diary_theme FROM creator_profiles WHERE id = $1",
    )
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None)
    .filter(|v| v.is_object())
    .unwrap_or_else(default_diary_theme);

    let rows = match sqlx::query(
        "SELECT id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
         file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, alert_completed, \
         is_private, created_at, updated_at \
         FROM creator_diary_items \
         WHERE creator_id = $1 \
         ORDER BY position_order ASC, created_at DESC LIMIT 300",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let items: Vec<Value> = rows.iter().map(diary_row_to_json).collect();
    Json(json!({
        "items": items,
        "diary_theme": diary_theme,
        "max_media_bytes": MAX_DIARY_MEDIA_BYTES,
        "is_private_vault": true,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct CreateCreatorDiaryItemReq {
    #[serde(default)]
    pub item_kind: Option<String>,
    pub title: String,
    #[serde(default)]
    pub body: String,
    #[serde(default)]
    pub color_hex: Option<String>,
    #[serde(default)]
    pub position_order: Option<i32>,
    #[serde(default)]
    pub media_url: String,
    #[serde(default)]
    pub file_name: String,
    #[serde(default)]
    pub mime_type: String,
    #[serde(default)]
    pub size_bytes: i64,
    #[serde(default)]
    pub calendar_alert_at: Option<String>,
    #[serde(default)]
    pub calendar_category: Option<String>,
}

pub async fn create_creator_diary_item(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateCreatorDiaryItemReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let title = req.title.trim();
    if title.is_empty() {
        return error_response(AppError::unprocessable("invalid_title", "title is required"));
    }

    let kind = req
        .item_kind
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "note".into());
    if !matches!(
        kind.as_str(),
        "note"
            | "post_it"
            | "idea"
            | "link"
            | "screenshot"
            | "image"
            | "pdf"
            | "video"
            | "audio"
            | "media"
    ) {
        return error_response(AppError::unprocessable(
            "invalid_item_kind",
            "item_kind must be note, post_it, idea, link, screenshot, image, pdf, video, audio, or media",
        ));
    }

    if let Err(e) = validate_diary_file(&req.file_name, req.size_bytes) {
        return error_response(e);
    }

    let alert_at = match req.calendar_alert_at.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(raw) => match parse_flexible_datetime(raw) {
            Some(dt) => Some(dt),
            None => {
                return error_response(AppError::unprocessable(
                    "invalid_calendar_alert_at",
                    "calendar_alert_at must be an ISO-8601 timestamp or YYYY-MM-DD date",
                ));
            }
        },
        None => None,
    };

    let color_hex = req
        .color_hex
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty() && s.len() <= 16)
        .unwrap_or("#FEF3C7");
    let calendar_category = req
        .calendar_category
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "custom".into());

    let id = new_uuid_v7();
    let row = match sqlx::query(
        "INSERT INTO creator_diary_items \
         (id, creator_id, item_kind, title, body, color_hex, position_order, media_url, file_name, \
          mime_type, size_bytes, calendar_alert_at, calendar_category, alert_completed, is_private) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,false,true) \
         RETURNING id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
                   file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, \
                   alert_completed, is_private, created_at, updated_at",
    )
    .bind(id)
    .bind(creator_id)
    .bind(&kind)
    .bind(title)
    .bind(req.body.trim())
    .bind(color_hex)
    .bind(req.position_order.unwrap_or(0))
    .bind(req.media_url.trim())
    .bind(req.file_name.trim())
    .bind(req.mime_type.trim())
    .bind(req.size_bytes.max(0))
    .bind(alert_at)
    .bind(&calendar_category)
    .fetch_one(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    (StatusCode::CREATED, Json(diary_row_to_json(&row))).into_response()
}

#[derive(Deserialize, Default)]
pub struct UpdateCreatorDiaryItemReq {
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub body: Option<String>,
    #[serde(default)]
    pub item_kind: Option<String>,
    #[serde(default)]
    pub color_hex: Option<String>,
    #[serde(default)]
    pub position_order: Option<i32>,
    #[serde(default)]
    pub media_url: Option<String>,
    #[serde(default)]
    pub file_name: Option<String>,
    #[serde(default)]
    pub mime_type: Option<String>,
    #[serde(default)]
    pub size_bytes: Option<i64>,
    #[serde(default)]
    pub calendar_alert_at: Option<String>,
    #[serde(default)]
    pub clear_calendar_alert: Option<bool>,
    #[serde(default)]
    pub calendar_category: Option<String>,
    #[serde(default)]
    pub alert_completed: Option<bool>,
}

pub async fn update_creator_diary_item(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(item_id): Path<Uuid>,
    Json(req): Json<UpdateCreatorDiaryItemReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    if let Some(ref fname) = req.file_name {
        if let Err(e) = validate_diary_file(fname, req.size_bytes.unwrap_or(0)) {
            return error_response(e);
        }
    } else if let Some(sz) = req.size_bytes {
        if let Err(e) = validate_diary_file("", sz) {
            return error_response(e);
        }
    }

    let next_kind = if let Some(ref k) = req.item_kind {
        let clean = k.trim().to_ascii_lowercase();
        if !matches!(
            clean.as_str(),
            "note"
                | "post_it"
                | "idea"
                | "link"
                | "screenshot"
                | "image"
                | "pdf"
                | "video"
                | "audio"
                | "media"
        ) {
            return error_response(AppError::unprocessable(
                "invalid_item_kind",
                "unsupported diary item_kind",
            ));
        }
        Some(clean)
    } else {
        None
    };

    let clear_alert = req.clear_calendar_alert.unwrap_or(false)
        || req
            .calendar_alert_at
            .as_deref()
            .map(|s| s.trim().is_empty())
            .unwrap_or(false);

    let parsed_alert = match req
        .calendar_alert_at
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        Some(raw) => match parse_flexible_datetime(raw) {
            Some(dt) => Some(dt),
            None => {
                return error_response(AppError::unprocessable(
                    "invalid_calendar_alert_at",
                    "calendar_alert_at must be an ISO-8601 timestamp or YYYY-MM-DD date",
                ));
            }
        },
        None => None,
    };

    let row = match sqlx::query(
        "UPDATE creator_diary_items \
         SET title = COALESCE($1, title), \
             body = COALESCE($2, body), \
             item_kind = COALESCE($3, item_kind), \
             color_hex = COALESCE($4, color_hex), \
             position_order = COALESCE($5, position_order), \
             media_url = COALESCE($6, media_url), \
             file_name = COALESCE($7, file_name), \
             mime_type = COALESCE($8, mime_type), \
             size_bytes = COALESCE($9, size_bytes), \
             calendar_alert_at = CASE WHEN $10 THEN NULL ELSE COALESCE($11, calendar_alert_at) END, \
             calendar_category = COALESCE($12, calendar_category), \
             alert_completed = COALESCE($13, alert_completed), \
             updated_at = now() \
         WHERE id = $14 AND creator_id = $15 \
         RETURNING id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
                   file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, \
                   alert_completed, is_private, created_at, updated_at",
    )
    .bind(req.title.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(req.body.as_deref().map(str::trim))
    .bind(next_kind.as_deref())
    .bind(req.color_hex.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(req.position_order)
    .bind(req.media_url.as_deref().map(str::trim))
    .bind(req.file_name.as_deref().map(str::trim))
    .bind(req.mime_type.as_deref().map(str::trim))
    .bind(req.size_bytes.map(|v| v.max(0)))
    .bind(clear_alert)
    .bind(parsed_alert)
    .bind(
        req.calendar_category
            .as_deref()
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty()),
    )
    .bind(req.alert_completed)
    .bind(item_id)
    .bind(creator_id)
    .fetch_optional(&st.services.db.primary)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("diary item not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    Json(diary_row_to_json(&row)).into_response()
}

pub async fn delete_creator_diary_item(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(item_id): Path<Uuid>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let res = sqlx::query("DELETE FROM creator_diary_items WHERE id = $1 AND creator_id = $2")
        .bind(item_id)
        .bind(creator_id)
        .execute(&st.services.db.primary)
        .await;

    match res {
        Ok(done) if done.rows_affected() > 0 => {
            Json(json!({ "id": item_id, "deleted": true })).into_response()
        }
        Ok(_) => error_response(AppError::not_found("diary item not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

// ============================================================================
// 5. Creator Goals & KPIs Progress Pinpoint / History + Performance Ingestion
//    (`PATCH /api/v1/creator/goals/:goal_id/progress`,
//     `GET /api/v1/creator/performance`,
//     `POST /api/v1/creator/performance/ingest`)
// ============================================================================

pub(crate) fn compute_recent_delta(history: &Value) -> i32 {
    let Some(arr) = history.as_array() else {
        return 0;
    };
    if let Some(last) = arr.last() {
        if let Some(d) = last.get("delta").and_then(|v| v.as_i64()) {
            return d as i32;
        }
        let last_val = last.get("value").and_then(|v| v.as_i64()).unwrap_or(0);
        if arr.len() >= 2 {
            let prev_val = arr[arr.len() - 2]
                .get("value")
                .and_then(|v| v.as_i64())
                .unwrap_or(0);
            return (last_val - prev_val) as i32;
        }
        return last_val as i32;
    }
    0
}

#[derive(Deserialize, Default)]
pub struct UpdateCreatorGoalProgressReq {
    #[serde(default)]
    pub current_value: Option<i32>,
    #[serde(default)]
    pub delta: Option<i32>,
    #[serde(default)]
    pub note: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
    #[serde(default)]
    pub metric_unit: Option<String>,
    #[serde(default)]
    pub kpi_category: Option<String>,
    #[serde(default)]
    pub recorded_at: Option<String>,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub metric_label: Option<String>,
    #[serde(default)]
    pub target_value: Option<i32>,
    #[serde(default)]
    pub checklist: Option<Vec<v3_routes::GoalChecklistItem>>,
    #[serde(default)]
    pub status: Option<String>,
}

pub async fn update_creator_goal_progress(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(goal_id): Path<Uuid>,
    Json(req): Json<UpdateCreatorGoalProgressReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let existing = match sqlx::query(
        "SELECT id, title, metric_label, current_value, target_value, deadline, status, checklist, \
         history, notes, metric_unit, kpi_category \
         FROM creator_goals WHERE id = $1 AND creator_id = $2",
    )
    .bind(goal_id)
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("creator goal not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let prev_val: i32 = existing.get("current_value");
    let prev_target: i32 = existing.get("target_value");
    let target_val = req
        .target_value
        .map(|v| v.max(1))
        .unwrap_or(prev_target);
    let prev_status: String = existing.get("status");
    let mut history_vec: Vec<Value> = existing
        .get::<Value, _>("history")
        .as_array()
        .cloned()
        .unwrap_or_default();

    let next_val = if let Some(cv) = req.current_value {
        cv.max(0)
    } else if let Some(d) = req.delta {
        (prev_val + d).max(0)
    } else {
        prev_val
    };
    let actual_delta = next_val - prev_val;

    let recorded_ts = match req
        .recorded_at
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        Some(raw) => match parse_flexible_datetime(raw) {
            Some(dt) => dt,
            None => {
                return error_response(AppError::unprocessable(
                    "invalid_recorded_at",
                    "recorded_at must be an ISO-8601 timestamp or YYYY-MM-DD date",
                ));
            }
        },
        None => Utc::now(),
    };

    let entry_note = req
        .note
        .as_deref()
        .map(str::trim)
        .unwrap_or("")
        .to_string();

    let should_append_history = req.current_value.is_some()
        || req.delta.is_some()
        || !entry_note.is_empty()
        || req
            .recorded_at
            .as_deref()
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false);

    if should_append_history {
        history_vec.push(json!({
            "recorded_at": recorded_ts.to_rfc3339(),
            "value": next_val,
            "delta": actual_delta,
            "note": entry_note,
        }));
    }
    let history_json = Value::Array(history_vec);

    let next_status = if let Some(ref s) = req.status {
        let clean = s.trim().to_ascii_lowercase();
        if !matches!(clean.as_str(), "active" | "completed" | "archived") {
            return error_response(AppError::unprocessable(
                "invalid_status",
                "status must be active, completed, or archived",
            ));
        }
        clean
    } else if next_val >= target_val {
        "completed".to_string()
    } else if prev_status == "completed" {
        "active".to_string()
    } else {
        prev_status
    };

    let next_checklist: Option<Value> = req.checklist.map(|items| {
        let clean: Vec<v3_routes::GoalChecklistItem> = items
            .into_iter()
            .filter(|i| !i.text.trim().is_empty())
            .map(|i| v3_routes::GoalChecklistItem {
                text: i.text.trim().to_string(),
                done: i.done,
            })
            .collect();
        serde_json::to_value(clean).unwrap_or_else(|_| json!([]))
    });

    let next_notes = req.notes.as_deref().map(|s| s.trim().to_string());
    let next_unit = req.metric_unit.as_deref().map(|s| s.trim().to_string());
    let next_category = req
        .kpi_category
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty());
    let next_title = req
        .title
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    let next_metric_label = req
        .metric_label
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);

    let updated = match sqlx::query(
        "UPDATE creator_goals \
         SET current_value = $1, \
             target_value = $2, \
             history = $3, \
             status = $4, \
             checklist = COALESCE($5, checklist), \
             notes = COALESCE($6, notes), \
             metric_unit = COALESCE($7, metric_unit), \
             kpi_category = COALESCE($8, kpi_category), \
             title = COALESCE($9, title), \
             metric_label = COALESCE($10, metric_label) \
         WHERE id = $11 AND creator_id = $12 \
         RETURNING id, title, metric_label, current_value, target_value, deadline, status, \
                   checklist, history, notes, metric_unit, kpi_category",
    )
    .bind(next_val)
    .bind(target_val)
    .bind(&history_json)
    .bind(&next_status)
    .bind(&next_checklist)
    .bind(next_notes.as_deref())
    .bind(next_unit.as_deref())
    .bind(next_category.as_deref())
    .bind(next_title.as_deref())
    .bind(next_metric_label.as_deref())
    .bind(goal_id)
    .bind(creator_id)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let ret_history: Value = updated.get("history");
    let recent_delta = compute_recent_delta(&ret_history);
    let ret_cur: i32 = updated.get("current_value");
    let ret_target: i32 = updated.get("target_value");
    let progress_pct = if ret_target > 0 {
        (((ret_cur as f64 / ret_target as f64) * 100.0).round() as i32).clamp(0, 100)
    } else {
        0
    };

    Json(json!({
        "goal_id": updated.get::<Uuid, _>("id"),
        "title": updated.get::<String, _>("title"),
        "metric_label": updated.get::<String, _>("metric_label"),
        "current_value": ret_cur,
        "target_value": ret_target,
        "progress_pct": progress_pct,
        "deadline": updated.get::<NaiveDate, _>("deadline"),
        "status": updated.get::<String, _>("status"),
        "notes": updated.get::<String, _>("notes"),
        "metric_unit": updated.get::<String, _>("metric_unit"),
        "kpi_category": updated.get::<String, _>("kpi_category"),
        "checklist": updated.get::<Value, _>("checklist"),
        "history": ret_history,
        "recent_delta": recent_delta,
    }))
    .into_response()
}

pub async fn delete_creator_goal(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(goal_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let res = sqlx::query("DELETE FROM creator_goals WHERE id = $1 AND creator_id = $2")
        .bind(goal_id)
        .bind(creator_id)
        .execute(&st.services.db.primary)
        .await;
    match res {
        Ok(done) if done.rows_affected() > 0 => {
            Json(json!({ "deleted": true, "goal_id": goal_id })).into_response()
        }
        Ok(_) => error_response(AppError::not_found("creator goal not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

pub async fn delete_creator_performance_record(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(record_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let res = sqlx::query(
        "DELETE FROM creator_performance_uploads WHERE id = $1 AND creator_id = $2",
    )
    .bind(record_id)
    .bind(creator_id)
    .execute(&st.services.db.primary)
    .await;
    match res {
        Ok(done) if done.rows_affected() > 0 => {
            Json(json!({ "deleted": true, "record_id": record_id })).into_response()
        }
        Ok(_) => error_response(AppError::not_found("performance record not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Debug, Clone, Deserialize, Serialize, Default)]
pub struct PerformanceRowInput {
    #[serde(default, alias = "recorded_date")]
    pub date: Option<String>,
    #[serde(default)]
    pub platform: Option<String>,
    #[serde(default, alias = "campaign", alias = "post", alias = "title")]
    pub campaign_or_post: Option<String>,
    #[serde(default)]
    pub views: i64,
    #[serde(default, alias = "3s_views", alias = "views_3s", alias = "hook_views")]
    pub three_sec_views: i64,
    #[serde(default)]
    pub likes: i64,
    #[serde(default)]
    pub comments: i64,
    #[serde(default)]
    pub shares: i64,
    #[serde(default, alias = "deliverables")]
    pub deliverables_completed: i32,
    #[serde(default, alias = "engagement_rate")]
    pub engagement_rate_pct: Option<f64>,
    #[serde(default)]
    pub raw_metrics: Option<Value>,
}

#[derive(Deserialize, Default)]
pub struct IngestCreatorPerformanceReq {
    #[serde(default)]
    pub csv_text: Option<String>,
    #[serde(default)]
    pub rows: Option<Vec<PerformanceRowInput>>,
    #[serde(default)]
    pub source_name: Option<String>,
}

fn split_csv_line(line: &str, delim: char) -> Vec<String> {
    let mut fields = Vec::new();
    let mut cur = String::new();
    let mut in_quotes = false;
    let mut chars = line.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '"' {
            if in_quotes && chars.peek() == Some(&'"') {
                cur.push('"');
                chars.next();
            } else {
                in_quotes = !in_quotes;
            }
        } else if c == delim && !in_quotes {
            fields.push(cur.trim().to_string());
            cur.clear();
        } else {
            cur.push(c);
        }
    }
    fields.push(cur.trim().to_string());
    fields
}

fn parse_csv_i64(raw: &str) -> i64 {
    let clean: String = raw
        .trim()
        .chars()
        .filter(|c| c.is_ascii_digit() || *c == '-')
        .collect();
    clean.parse::<i64>().unwrap_or(0).max(0)
}

fn parse_csv_f64(raw: &str) -> Option<f64> {
    let trimmed = raw.trim().trim_end_matches('%').replace(',', ".");
    if trimmed.is_empty() {
        return None;
    }
    trimmed.parse::<f64>().ok().filter(|v| v.is_finite() && *v >= 0.0)
}

fn round2(val: f64) -> f64 {
    (val * 100.0).round() / 100.0
}

pub(crate) fn parse_performance_csv(csv_text: &str) -> Result<Vec<PerformanceRowInput>, AppError> {
    let lines: Vec<&str> = csv_text
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .collect();
    if lines.len() < 2 {
        return Err(AppError::unprocessable(
            "invalid_performance_csv",
            "Provide a CSV header row and at least one performance data row",
        ));
    }

    let header_line = lines[0];
    let delim = if header_line.matches(';').count() > header_line.matches(',').count() {
        ';'
    } else {
        ','
    };

    let headers: Vec<String> = split_csv_line(header_line, delim)
        .into_iter()
        .map(|h| {
            h.trim_start_matches('\u{feff}')
                .trim()
                .to_ascii_lowercase()
                .replace([' ', '-'], "_")
        })
        .collect();

    let col_idx = |names: &[&str]| -> Option<usize> {
        headers.iter().position(|h| names.iter().any(|n| h == n))
    };

    let idx_date = col_idx(&["date", "recorded_date", "day", "period"]);
    let idx_platform = col_idx(&["platform", "channel", "network"]);
    let idx_post = col_idx(&[
        "campaign_or_post",
        "campaign",
        "post",
        "title",
        "video",
        "content",
    ]);
    let idx_views = col_idx(&["views", "impressions", "total_views", "plays"]);
    let idx_3s = col_idx(&[
        "three_sec_views",
        "3s_views",
        "views_3s",
        "hook_views",
        "three_second_views",
    ]);
    let idx_likes = col_idx(&["likes"]);
    let idx_comments = col_idx(&["comments"]);
    let idx_shares = col_idx(&["shares", "reposts"]);
    let idx_deliv = col_idx(&[
        "deliverables_completed",
        "deliverables",
        "videos",
        "posts_completed",
    ]);
    let idx_er = col_idx(&[
        "engagement_rate_pct",
        "engagement_rate",
        "er_pct",
        "er",
    ]);

    let mut out = Vec::new();
    for line in &lines[1..] {
        let cols = split_csv_line(line, delim);
        if cols.iter().all(|c| c.is_empty()) {
            continue;
        }
        let get_col = |idx: Option<usize>| -> String {
            idx.and_then(|i| cols.get(i))
                .cloned()
                .unwrap_or_default()
        };

        let views = parse_csv_i64(&get_col(idx_views));
        let three_sec_views = parse_csv_i64(&get_col(idx_3s));
        let likes = parse_csv_i64(&get_col(idx_likes));
        let comments = parse_csv_i64(&get_col(idx_comments));
        let shares = parse_csv_i64(&get_col(idx_shares));
        let deliverables_completed = parse_csv_i64(&get_col(idx_deliv))
            .min(i32::MAX as i64) as i32;
        let er_raw = parse_csv_f64(&get_col(idx_er));
        let engagement_rate_pct = match er_raw {
            Some(v) => Some(round2(v)),
            None if views > 0 && (likes + comments + shares) > 0 => {
                Some(round2(((likes + comments + shares) as f64 / views as f64) * 100.0))
            }
            None => Some(0.0),
        };

        let date_str = get_col(idx_date);
        let platform_str = get_col(idx_platform);
        let post_str = get_col(idx_post);

        let mut raw_map = Map::new();
        for (i, h) in headers.iter().enumerate() {
            if let Some(v) = cols.get(i) {
                if !h.is_empty() && !v.is_empty() {
                    raw_map.insert(h.clone(), Value::String(v.clone()));
                }
            }
        }

        out.push(PerformanceRowInput {
            date: if date_str.is_empty() { None } else { Some(date_str) },
            platform: if platform_str.is_empty() { None } else { Some(platform_str) },
            campaign_or_post: if post_str.is_empty() { None } else { Some(post_str) },
            views,
            three_sec_views,
            likes,
            comments,
            shares,
            deliverables_completed,
            engagement_rate_pct,
            raw_metrics: Some(Value::Object(raw_map)),
        });
    }

    if out.is_empty() {
        return Err(AppError::unprocessable(
            "empty_performance_csv",
            "No valid performance rows were found in the uploaded CSV",
        ));
    }
    Ok(out)
}

pub(crate) fn compute_performance_summary(rows: &[Value]) -> Value {
    let mut total_views = 0i64;
    let mut total_3s_views = 0i64;
    let mut total_likes = 0i64;
    let mut total_comments = 0i64;
    let mut total_shares = 0i64;
    let mut total_deliverables = 0i64;
    let mut er_sum = 0.0f64;
    let mut er_count = 0usize;

    for row in rows {
        let views = row.get("views").and_then(|v| v.as_i64()).unwrap_or(0);
        let v3s = row.get("three_sec_views").and_then(|v| v.as_i64()).unwrap_or(0);
        let likes = row.get("likes").and_then(|v| v.as_i64()).unwrap_or(0);
        let comments = row.get("comments").and_then(|v| v.as_i64()).unwrap_or(0);
        let shares = row.get("shares").and_then(|v| v.as_i64()).unwrap_or(0);
        let deliv = row
            .get("deliverables_completed")
            .and_then(|v| v.as_i64())
            .unwrap_or(0);
        let er = row
            .get("engagement_rate_pct")
            .and_then(|v| v.as_f64())
            .unwrap_or(0.0);

        total_views += views;
        total_3s_views += v3s;
        total_likes += likes;
        total_comments += comments;
        total_shares += shares;
        total_deliverables += deliv;
        if er > 0.0 || views > 0 {
            let effective_er = if er > 0.0 {
                er
            } else if views > 0 {
                ((likes + comments + shares) as f64 / views as f64) * 100.0
            } else {
                0.0
            };
            er_sum += effective_er;
            er_count += 1;
        }
    }

    let avg_hook_rate_pct = if total_views > 0 {
        round2(((total_3s_views as f64 / total_views as f64) * 100.0).min(100.0))
    } else {
        0.0
    };
    let avg_engagement_rate_pct = if er_count > 0 {
        round2(er_sum / er_count as f64)
    } else if total_views > 0 {
        round2(((total_likes + total_comments + total_shares) as f64 / total_views as f64) * 100.0)
    } else {
        0.0
    };

    json!({
        "total_views": total_views,
        "total_3s_views": total_3s_views,
        "total_likes": total_likes,
        "total_comments": total_comments,
        "total_shares": total_shares,
        "avg_hook_rate_pct": avg_hook_rate_pct,
        "avg_engagement_rate_pct": avg_engagement_rate_pct,
        "total_deliverables": total_deliverables,
        "rows_count": rows.len(),
    })
}

fn perf_upload_row_to_json(r: &sqlx::postgres::PgRow) -> Value {
    let views: i64 = r.get("views");
    let v3s: i64 = r.get("three_sec_views");
    let hook_rate_pct = if views > 0 {
        round2(((v3s as f64 / views as f64) * 100.0).min(100.0))
    } else {
        0.0
    };
    json!({
        "id": r.get::<Uuid, _>("id"),
        "creator_id": r.get::<Uuid, _>("creator_id"),
        "source_name": r.get::<String, _>("source_name"),
        "platform": r.get::<String, _>("platform"),
        "recorded_date": r.get::<NaiveDate, _>("recorded_date"),
        "campaign_or_post": r.get::<String, _>("campaign_or_post"),
        "views": views,
        "three_sec_views": v3s,
        "likes": r.get::<i64, _>("likes"),
        "comments": r.get::<i64, _>("comments"),
        "shares": r.get::<i64, _>("shares"),
        "deliverables_completed": r.get::<i32, _>("deliverables_completed"),
        "engagement_rate_pct": r.get::<f64, _>("engagement_rate_pct"),
        "hook_rate_pct": hook_rate_pct,
        "raw_metrics": r.get::<Value, _>("raw_metrics"),
        "created_at": r.get::<DateTime<Utc>, _>("created_at"),
    })
}

pub(crate) async fn load_creator_performance_data(
    pool: &sqlx::PgPool,
    creator_id: Uuid,
) -> (Vec<Value>, Value) {
    let rows_raw = sqlx::query(
        "SELECT id, creator_id, source_name, platform, recorded_date, campaign_or_post, \
         views, three_sec_views, likes, comments, shares, deliverables_completed, \
         engagement_rate_pct::float8 AS engagement_rate_pct, raw_metrics, created_at \
         FROM creator_performance_uploads \
         WHERE creator_id = $1 \
         ORDER BY recorded_date DESC, created_at DESC LIMIT 200",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let rows: Vec<Value> = rows_raw.iter().map(perf_upload_row_to_json).collect();
    let summary = compute_performance_summary(&rows);
    (rows, summary)
}

pub async fn get_creator_performance(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session_readonly(&st, &headers).await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let (rows, summary) = load_creator_performance_data(&st.services.db.primary, creator_id).await;
    Json(json!({
        "rows": rows,
        "summary": summary,
    }))
    .into_response()
}

pub async fn ingest_creator_performance(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<IngestCreatorPerformanceReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let parsed_rows: Vec<PerformanceRowInput> = if let Some(ref csv) = req.csv_text {
        if !csv.trim().is_empty() {
            match parse_performance_csv(csv) {
                Ok(r) => r,
                Err(e) => return error_response(e),
            }
        } else {
            req.rows.unwrap_or_default()
        }
    } else {
        req.rows.unwrap_or_default()
    };

    if parsed_rows.is_empty() {
        return error_response(AppError::unprocessable(
            "empty_performance_payload",
            "Provide either csv_text or non-empty rows to ingest performance data",
        ));
    }

    let source_name = req
        .source_name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Manual upload")
        .to_string();

    let pool = &st.services.db.primary;
    let mut tx = match pool.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let mut inserted_rows: Vec<Value> = Vec::with_capacity(parsed_rows.len());
    let mut batch_views = 0i64;
    let mut batch_deliverables = 0i64;

    for row_in in parsed_rows.into_iter().take(500) {
        let recorded_date = row_in
            .date
            .as_deref()
            .and_then(|d| {
                NaiveDate::parse_from_str(d.trim(), "%Y-%m-%d")
                    .ok()
                    .or_else(|| parse_flexible_datetime(d).map(|dt| dt.date_naive()))
            })
            .unwrap_or_else(|| Utc::now().date_naive());
        let platform = row_in
            .platform
            .as_deref()
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "general".to_string());
        let campaign_or_post = row_in
            .campaign_or_post
            .as_deref()
            .map(str::trim)
            .unwrap_or("")
            .to_string();
        let views = row_in.views.max(0);
        let v3s = row_in.three_sec_views.max(0);
        if v3s > views {
            return error_response(AppError::unprocessable(
                "invalid_kpi_ratio",
                "three_sec_views cannot exceed total views",
            ));
        }
        let likes = row_in.likes.max(0);
        let comments = row_in.comments.max(0);
        let shares = row_in.shares.max(0);
        let deliv = row_in.deliverables_completed.max(0);
        let er_pct = match row_in.engagement_rate_pct {
            Some(v) if v.is_finite() && v > 0.0 => round2(v.min(999.99)),
            _ if views > 0 && (likes + comments + shares) > 0 => {
                round2((((likes + comments + shares) as f64 / views as f64) * 100.0).min(999.99))
            }
            _ => 0.0,
        };
        let raw_metrics = row_in.raw_metrics.unwrap_or_else(|| json!({}));

        batch_views += views;
        batch_deliverables += i64::from(deliv);

        let id = new_uuid_v7();
        let db_row = match sqlx::query(
            "INSERT INTO creator_performance_uploads \
             (id, creator_id, source_name, platform, recorded_date, campaign_or_post, \
              views, three_sec_views, likes, comments, shares, deliverables_completed, \
              engagement_rate_pct, raw_metrics) \
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::float8::numeric(8,2),$14) \
             RETURNING id, creator_id, source_name, platform, recorded_date, campaign_or_post, \
                       views, three_sec_views, likes, comments, shares, deliverables_completed, \
                       engagement_rate_pct::float8 AS engagement_rate_pct, raw_metrics, created_at",
        )
        .bind(id)
        .bind(creator_id)
        .bind(&source_name)
        .bind(&platform)
        .bind(recorded_date)
        .bind(&campaign_or_post)
        .bind(views)
        .bind(v3s)
        .bind(likes)
        .bind(comments)
        .bind(shares)
        .bind(deliv)
        .bind(er_pct)
        .bind(&raw_metrics)
        .fetch_one(&mut *tx)
        .await
        {
            Ok(r) => r,
            Err(e) => return error_response(AppError::internal(e.to_string())),
        };
        inserted_rows.push(perf_upload_row_to_json(&db_row));
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    let (all_rows, summary) = load_creator_performance_data(pool, creator_id).await;
    let total_views = summary.get("total_views").and_then(|v| v.as_i64()).unwrap_or(0);
    let total_deliverables = summary
        .get("total_deliverables")
        .and_then(|v| v.as_i64())
        .unwrap_or(0);
    let avg_hook_rate = summary
        .get("avg_hook_rate_pct")
        .and_then(|v| v.as_f64())
        .unwrap_or(0.0);
    let avg_er = summary
        .get("avg_engagement_rate_pct")
        .and_then(|v| v.as_f64())
        .unwrap_or(0.0);

    // Automatically sync matching active KPI goals with ingested performance metrics
    let goal_rows = sqlx::query(
        "SELECT id, title, metric_label, metric_unit, kpi_category, current_value, target_value, status, history \
         FROM creator_goals WHERE creator_id = $1 AND status <> 'archived'",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut synced_goals: Vec<Value> = Vec::new();
    let now_rfc3339 = Utc::now().to_rfc3339();

    for gr in goal_rows {
        let gid: Uuid = gr.get("id");
        let title: String = gr.get("title");
        let metric_label: String = gr.get("metric_label");
        let metric_unit: String = gr.get("metric_unit");
        let kpi_category: String = gr.get("kpi_category");
        let prev_val: i32 = gr.get("current_value");
        let target_val: i32 = gr.get("target_value");
        let prev_status: String = gr.get("status");
        let mut history_vec: Vec<Value> = gr
            .get::<Value, _>("history")
            .as_array()
            .cloned()
            .unwrap_or_default();

        let hay = format!(
            "{} {} {} {}",
            title, metric_label, metric_unit, kpi_category
        )
        .to_ascii_lowercase();

        let matched_new_val: Option<i32> = if (hay.contains("hook")
            || hay.contains("3s")
            || hay.contains("thumbstop"))
            && avg_hook_rate > 0.0
        {
            Some(avg_hook_rate.round() as i32)
        } else if (hay.contains("engagement") || hay.contains("interaction") || hay.contains("er%"))
            && avg_er > 0.0
        {
            Some(avg_er.round() as i32)
        } else if (hay.contains("view") || hay.contains("impression") || hay.contains("reach"))
            && batch_views > 0
        {
            Some(total_views.min(i32::MAX as i64) as i32)
        } else if (hay.contains("deliverable")
            || hay.contains("video")
            || hay.contains("campaign")
            || hay.contains("brief")
            || hay.contains("post"))
            && batch_deliverables > 0
        {
            let summed = (i64::from(prev_val) + batch_deliverables)
                .max(total_deliverables)
                .min(i32::MAX as i64) as i32;
            Some(summed)
        } else {
            None
        };

        if let Some(new_val) = matched_new_val {
            let delta = new_val - prev_val;
            history_vec.push(json!({
                "recorded_at": now_rfc3339,
                "value": new_val,
                "delta": delta,
                "note": format!("Synced from performance upload ({})", source_name),
            }));
            let next_status = if new_val >= target_val {
                "completed".to_string()
            } else {
                prev_status
            };
            let _ = sqlx::query(
                "UPDATE creator_goals SET current_value = $1, history = $2, status = $3 WHERE id = $4 AND creator_id = $5",
            )
            .bind(new_val)
            .bind(Value::Array(history_vec))
            .bind(&next_status)
            .bind(gid)
            .bind(creator_id)
            .execute(pool)
            .await;

            synced_goals.push(json!({
                "goal_id": gid,
                "title": title,
                "previous_value": prev_val,
                "current_value": new_val,
                "delta": delta,
                "status": next_status,
            }));
        }
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "inserted_count": inserted_rows.len(),
            "inserted_rows": inserted_rows,
            "rows": all_rows,
            "summary": summary,
            "synced_goals": synced_goals,
        })),
    )
        .into_response()
}

// ============================================================================
// 6. Creator Structured Multi-Platform Social Accounts, Auto-URL Normalization
//    & Safe Public Profile Enrichment
// ============================================================================

pub(crate) fn clean_social_handle(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let without_query = trimmed.split(['?', '#']).next().unwrap_or(trimmed);
    let candidate = if without_query.contains("://")
        || without_query.to_ascii_lowercase().starts_with("www.")
        || without_query.to_ascii_lowercase().starts_with("instagram.com/")
        || without_query.to_ascii_lowercase().starts_with("tiktok.com/")
        || without_query.to_ascii_lowercase().starts_with("youtube.com/")
        || without_query.to_ascii_lowercase().starts_with("x.com/")
        || without_query.to_ascii_lowercase().starts_with("twitter.com/")
        || without_query.to_ascii_lowercase().starts_with("bsky.app/")
        || without_query.to_ascii_lowercase().starts_with("pinterest.com/")
        || without_query.to_ascii_lowercase().starts_with("linkedin.com/")
    {
        without_query
            .trim_end_matches('/')
            .rsplit('/')
            .next()
            .unwrap_or(without_query)
    } else {
        without_query
    };
    candidate
        .trim()
        .trim_start_matches('@')
        .trim_matches('/')
        .to_string()
}

pub(crate) fn normalize_social_handle_and_url(
    platform: &str,
    handle: &str,
    profile_url: &str,
) -> (String, String) {
    let clean = clean_social_handle(handle);
    let url_trimmed = profile_url.trim();
    let clean_from_url = if clean.is_empty() && !url_trimmed.is_empty() {
        clean_social_handle(url_trimmed)
    } else {
        clean
    };

    let plat = platform.trim().to_ascii_lowercase();
    let canonical_url = if !url_trimmed.is_empty() {
        if url_trimmed.starts_with("https://") || url_trimmed.starts_with("http://") {
            url_trimmed.to_string()
        } else if url_trimmed.starts_with("www.") || url_trimmed.contains('.') {
            format!("https://{}", url_trimmed.trim_start_matches('/'))
        } else {
            canonical_profile_url_for_platform(&plat, &clean_from_url)
        }
    } else {
        canonical_profile_url_for_platform(&plat, &clean_from_url)
    };

    let display_handle = if !clean_from_url.is_empty() {
        if handle.trim().starts_with('@') {
            format!("@{}", clean_from_url)
        } else {
            clean_from_url
        }
    } else {
        handle.trim().to_string()
    };

    (display_handle, canonical_url)
}

fn canonical_profile_url_for_platform(plat_lower: &str, clean_handle: &str) -> String {
    if clean_handle.is_empty() {
        return String::new();
    }
    match plat_lower {
        "instagram" | "ig" => format!("https://www.instagram.com/{}/", clean_handle),
        "tiktok" | "tt" => format!("https://www.tiktok.com/@{}", clean_handle),
        "youtube" | "yt" => format!("https://www.youtube.com/@{}", clean_handle),
        "x" | "twitter" => format!("https://x.com/{}", clean_handle),
        "bluesky" | "bsky" => format!("https://bsky.app/profile/{}", clean_handle),
        "pinterest" => format!("https://www.pinterest.com/{}/", clean_handle),
        "linkedin" => format!("https://www.linkedin.com/in/{}/", clean_handle),
        "facebook" => format!("https://www.facebook.com/{}", clean_handle),
        "snapchat" => format!("https://www.snapchat.com/add/{}", clean_handle),
        _ => String::new(),
    }
}

pub(crate) fn social_account_row_to_json(r: &sqlx::postgres::PgRow) -> Value {
    let platform: String = r.get("platform");
    let handle: String = r.get("handle");
    let stored_url: String = r.get("profile_url");
    let (_, normalized_url) = normalize_social_handle_and_url(&platform, &handle, &stored_url);
    json!({
        "id": r.get::<Uuid, _>("id"),
        "creator_id": r.get::<Uuid, _>("creator_id"),
        "platform": platform,
        "handle": handle,
        "profile_url": normalized_url,
        "channel_kind": r.get::<String, _>("channel_kind"),
        "followers_count": r.get::<Option<i32>, _>("followers_count"),
        "metrics_json": r.get::<Value, _>("metrics_json"),
        "notes": r.get::<String, _>("notes"),
        "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
    })
}

pub async fn list_creator_social_accounts(
    State(st): State<ApiState>,
    headers: HeaderMap,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session_readonly(&st, &headers).await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let rows = match sqlx::query(
        "SELECT id, creator_id, platform, handle, profile_url, channel_kind, followers_count, \
         metrics_json, notes, created_at, updated_at \
         FROM creator_social_accounts WHERE creator_id = $1 ORDER BY created_at DESC LIMIT 100",
    )
    .bind(creator_id)
    .fetch_all(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let items: Vec<Value> = rows.iter().map(social_account_row_to_json).collect();
    Json(json!({ "items": items })).into_response()
}

#[derive(Deserialize)]
pub struct CreateCreatorSocialAccountReq {
    pub platform: String,
    pub handle: String,
    #[serde(default)]
    pub profile_url: String,
    #[serde(default)]
    pub channel_kind: Option<String>,
    #[serde(default)]
    pub followers_count: Option<i32>,
    #[serde(default)]
    pub metrics_json: Option<Value>,
    #[serde(default)]
    pub notes: String,
}

pub async fn create_creator_social_account(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateCreatorSocialAccountReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let platform = req.platform.trim();
    let handle_raw = req.handle.trim();
    if platform.is_empty() || handle_raw.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_social_account",
            "platform and handle are required",
        ));
    }

    let channel_kind = req
        .channel_kind
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "owned".into());
    if !matches!(channel_kind.as_str(), "owned" | "sponsored" | "brand_collab") {
        return error_response(AppError::unprocessable(
            "invalid_channel_kind",
            "channel_kind must be owned, sponsored, or brand_collab",
        ));
    }

    let (normalized_handle, normalized_url) =
        normalize_social_handle_and_url(platform, handle_raw, &req.profile_url);

    let metrics = req.metrics_json.unwrap_or_else(|| json!({}));
    let id = new_uuid_v7();
    let row = match sqlx::query(
        "INSERT INTO creator_social_accounts \
         (id, creator_id, platform, handle, profile_url, channel_kind, followers_count, metrics_json, notes) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) \
         RETURNING id, creator_id, platform, handle, profile_url, channel_kind, followers_count, \
                   metrics_json, notes, created_at, updated_at",
    )
    .bind(id)
    .bind(creator_id)
    .bind(platform)
    .bind(&normalized_handle)
    .bind(&normalized_url)
    .bind(&channel_kind)
    .bind(req.followers_count.map(|v| v.max(0)))
    .bind(&metrics)
    .bind(req.notes.trim())
    .fetch_one(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    (StatusCode::CREATED, Json(social_account_row_to_json(&row))).into_response()
}

#[derive(Deserialize, Default)]
pub struct UpdateCreatorSocialAccountReq {
    #[serde(default)]
    pub platform: Option<String>,
    #[serde(default)]
    pub handle: Option<String>,
    #[serde(default)]
    pub profile_url: Option<String>,
    #[serde(default)]
    pub channel_kind: Option<String>,
    #[serde(default)]
    pub followers_count: Option<i32>,
    #[serde(default)]
    pub metrics_json: Option<Value>,
    #[serde(default)]
    pub notes: Option<String>,
}

pub async fn update_creator_social_account(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(account_id): Path<Uuid>,
    Json(req): Json<UpdateCreatorSocialAccountReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let existing = match sqlx::query(
        "SELECT id, platform, handle, profile_url, channel_kind, followers_count, metrics_json, notes \
         FROM creator_social_accounts WHERE id = $1 AND creator_id = $2",
    )
    .bind(account_id)
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("social account not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let prev_platform: String = existing.get("platform");
    let prev_handle: String = existing.get("handle");
    let prev_url: String = existing.get("profile_url");
    let prev_kind: String = existing.get("channel_kind");
    let prev_followers: Option<i32> = existing.get("followers_count");
    let prev_metrics: Value = existing.get("metrics_json");
    let prev_notes: String = existing.get("notes");

    let next_platform = req
        .platform
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or(prev_platform.clone());

    let next_handle_raw = req
        .handle
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or(prev_handle.clone());

    let next_channel_kind = if let Some(ref ck) = req.channel_kind {
        let clean = ck.trim().to_ascii_lowercase();
        if !matches!(clean.as_str(), "owned" | "sponsored" | "brand_collab") {
            return error_response(AppError::unprocessable(
                "invalid_channel_kind",
                "channel_kind must be owned, sponsored, or brand_collab",
            ));
        }
        clean
    } else {
        prev_kind
    };

    // Recompute canonical URL whenever handle/platform changes unless caller passed an explicit new URL
    let handle_or_platform_changed = !next_platform.eq_ignore_ascii_case(&prev_platform)
        || next_handle_raw != prev_handle;
    let url_seed = match req.profile_url.as_deref() {
        Some(u) => u.trim().to_string(),
        None if handle_or_platform_changed => String::new(),
        None => prev_url,
    };
    let (normalized_handle, normalized_url) =
        normalize_social_handle_and_url(&next_platform, &next_handle_raw, &url_seed);

    let next_followers = req.followers_count.map(|v| v.max(0)).or(prev_followers);
    let next_metrics = req.metrics_json.unwrap_or(prev_metrics);
    let next_notes = req
        .notes
        .as_deref()
        .map(|s| s.trim().to_string())
        .unwrap_or(prev_notes);

    let row = match sqlx::query(
        "UPDATE creator_social_accounts \
         SET platform = $1, handle = $2, profile_url = $3, channel_kind = $4, \
             followers_count = $5, metrics_json = $6, notes = $7, updated_at = now() \
         WHERE id = $8 AND creator_id = $9 \
         RETURNING id, creator_id, platform, handle, profile_url, channel_kind, followers_count, \
                   metrics_json, notes, created_at, updated_at",
    )
    .bind(&next_platform)
    .bind(&normalized_handle)
    .bind(&normalized_url)
    .bind(&next_channel_kind)
    .bind(next_followers)
    .bind(&next_metrics)
    .bind(&next_notes)
    .bind(account_id)
    .bind(creator_id)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    Json(social_account_row_to_json(&row)).into_response()
}

pub async fn delete_creator_social_account(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(account_id): Path<Uuid>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let pool = &st.services.db.primary;
    let res = sqlx::query("DELETE FROM creator_social_accounts WHERE id = $1 AND creator_id = $2")
        .bind(account_id)
        .bind(creator_id)
        .execute(pool)
        .await;

    match res {
        Ok(done) if done.rows_affected() > 0 => {
            Json(json!({ "id": account_id, "deleted": true })).into_response()
        }
        Ok(_) => {
            // Fallback: also allow removing a legacy private social profile row by its ID
            let legacy_res = sqlx::query(
                "DELETE FROM creator_social_profiles WHERE id = $1 AND creator_id = $2",
            )
            .bind(account_id)
            .bind(creator_id)
            .execute(pool)
            .await;
            match legacy_res {
                Ok(done) if done.rows_affected() > 0 => {
                    Json(json!({ "id": account_id, "deleted": true })).into_response()
                }
                Ok(_) => error_response(AppError::not_found("social account not found")),
                Err(e) => error_response(AppError::internal(e.to_string())),
            }
        }
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Debug, Clone, Default)]
pub(crate) struct ParsedSocialOg {
    pub og_title: Option<String>,
    pub og_description: Option<String>,
    pub extracted_followers: Option<i64>,
    pub extracted_posts: Option<i64>,
    pub is_login_wall: bool,
}

fn unescape_html_entities(raw: &str) -> String {
    raw.replace("&amp;", "&")
        .replace("&quot;", "\"")
        .replace("&#x27;", "'")
        .replace("&#39;", "'")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&middot;", "·")
        .replace("&bull;", "·")
        .replace("&#x2022;", "·")
}

fn extract_meta_attr(tag: &str, attr_name: &str) -> Option<String> {
    let lower = tag.to_ascii_lowercase();
    let needle = format!("{}=", attr_name.to_ascii_lowercase());
    let idx = lower.find(&needle)?;
    let rest = &tag[(idx + needle.len())..];
    let trimmed = rest.trim_start();
    let quote = trimmed.chars().next()?;
    if quote == '"' || quote == '\'' {
        let inner = &trimmed[1..];
        let end = inner.find(quote)?;
        Some(unescape_html_entities(&inner[..end]))
    } else {
        let end = trimmed
            .find(|c: char| c.is_whitespace() || c == '>' || c == '/')
            .unwrap_or(trimmed.len());
        Some(unescape_html_entities(&trimmed[..end]))
    }
}

fn extract_og_meta_value(html: &str, prop_names: &[&str]) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    let mut cursor = 0usize;
    while let Some(pos) = lower[cursor..].find("<meta") {
        let start = cursor + pos;
        let Some(end_rel) = html[start..].find('>') else {
            break;
        };
        let tag = &html[start..=(start + end_rel)];
        let prop = extract_meta_attr(tag, "property")
            .or_else(|| extract_meta_attr(tag, "name"))
            .unwrap_or_default()
            .to_ascii_lowercase();
        if prop_names.iter().any(|p| prop == *p) {
            if let Some(content) = extract_meta_attr(tag, "content") {
                let c = content.trim();
                if !c.is_empty() {
                    return Some(c.to_string());
                }
            }
        }
        cursor = start + end_rel + 1;
    }
    None
}

fn parse_shorthand_count(token: &str) -> Option<i64> {
    let clean = token.trim().replace(',', "");
    if clean.is_empty() {
        return None;
    }
    let last = clean.chars().last()?;
    let (num_part, mult) = match last.to_ascii_uppercase() {
        'K' => (&clean[..(clean.len() - 1)], 1_000.0),
        'M' => (&clean[..(clean.len() - 1)], 1_000_000.0),
        'B' => (&clean[..(clean.len() - 1)], 1_000_000_000.0),
        _ => (clean.as_str(), 1.0),
    };
    let val = num_part.parse::<f64>().ok()?;
    if val.is_finite() && val >= 0.0 {
        Some((val * mult).round() as i64)
    } else {
        None
    }
}

fn extract_count_before_keyword(text: &str, keywords: &[&str]) -> Option<i64> {
    let tokens: Vec<&str> = text
        .split(|c: char| c.is_whitespace() || matches!(c, ',' | ';' | '|' | '(' | ')' | '/'))
        .filter(|t| !t.is_empty())
        .collect();
    for i in 1..tokens.len() {
        let lower = tokens[i].trim_matches(|c: char| !c.is_ascii_alphanumeric()).to_ascii_lowercase();
        if keywords.iter().any(|k| lower == *k) {
            if let Some(n) = parse_shorthand_count(tokens[i - 1]) {
                return Some(n);
            }
        }
    }
    None
}

pub(crate) fn parse_social_opengraph_html(html: &str) -> ParsedSocialOg {
    let og_title = extract_og_meta_value(html, &["og:title"]);
    let og_description = extract_og_meta_value(html, &["og:description", "description"]);

    let combined = format!(
        "{} {}",
        og_title.as_deref().unwrap_or(""),
        og_description.as_deref().unwrap_or("")
    );
    let combined_lower = combined.to_ascii_lowercase();

    let extracted_followers = extract_count_before_keyword(
        &combined,
        &["followers", "follower", "subscribers", "subscriber"],
    );
    let extracted_posts = extract_count_before_keyword(&combined, &["posts", "post", "videos"]);

    let is_login_wall = extracted_followers.is_none()
        && extracted_posts.is_none()
        && (combined_lower.contains("create an account or log in to instagram")
            || combined_lower.contains("login · instagram")
            || combined_lower.trim() == "instagram"
            || combined_lower.trim().is_empty());

    ParsedSocialOg {
        og_title,
        og_description,
        extracted_followers,
        extracted_posts,
        is_login_wall,
    }
}

async fn fetch_public_social_opengraph(safe_url: &str) -> Option<ParsedSocialOg> {
    if !safe_url.starts_with("https://") {
        return None;
    }
    let cmd = tokio::process::Command::new("curl")
        .args([
            "--silent",
            "--location",
            "--max-time",
            "3",
            "--max-redirs",
            "3",
            "--max-filesize",
            "524288",
            "--proto",
            "=https",
            "-A",
            "Mozilla/5.0 (compatible; DynamisiaPublicPreview/1.0; +https://dynamisia.com)",
            safe_url,
        ])
        .output();

    let output = tokio::time::timeout(std::time::Duration::from_secs(3), cmd)
        .await
        .ok()?
        .ok()?;
    if !output.status.success() || output.stdout.is_empty() {
        return None;
    }
    let html = String::from_utf8_lossy(&output.stdout);
    Some(parse_social_opengraph_html(&html))
}

pub async fn enrich_creator_social_account(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(account_id): Path<Uuid>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let existing = match sqlx::query(
        "SELECT id, creator_id, platform, handle, profile_url, channel_kind, followers_count, \
         metrics_json, notes, created_at, updated_at \
         FROM creator_social_accounts WHERE id = $1 AND creator_id = $2",
    )
    .bind(account_id)
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("social account not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let platform: String = existing.get("platform");
    let handle: String = existing.get("handle");
    let stored_url: String = existing.get("profile_url");
    let current_followers: Option<i32> = existing.get("followers_count");
    let existing_metrics: Value = existing.get("metrics_json");

    let clean_handle = clean_social_handle(&handle);
    let safe_handle: String = clean_handle
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(*c, '.' | '_' | '-'))
        .collect();
    let (_, profile_url) = normalize_social_handle_and_url(&platform, &safe_handle, &stored_url);

    // Construct strictly allowlisted HTTPS lookup URL for safe public OpenGraph fetch
    let safe_lookup_url = canonical_profile_url_for_platform(
        &platform.trim().to_ascii_lowercase(),
        &safe_handle,
    );
    let og_result = if !safe_lookup_url.is_empty() {
        fetch_public_social_opengraph(&safe_lookup_url).await
    } else {
        None
    };

    let fetched_at = Utc::now().to_rfc3339();
    let (lookup_status, public_summary, extracted_followers, extracted_posts, note) =
        match og_result {
            Some(og) if !og.is_login_wall => {
                let summary = og
                    .og_description
                    .clone()
                    .or(og.og_title.clone())
                    .unwrap_or_else(|| {
                        format!(
                            "Public profile metadata verified for @{} on {}.",
                            safe_handle, platform
                        )
                    });
                (
                    "public_enriched".to_string(),
                    summary,
                    og.extracted_followers,
                    og.extracted_posts,
                    "Public OpenGraph metadata retrieved and saved to your channel metrics."
                        .to_string(),
                )
            }
            _ => (
                "private_or_limited".to_string(),
                format!(
                    "Profile @{} is linked at {}. Public follower counts are limited by {} privacy or rate controls.",
                    if safe_handle.is_empty() {
                        handle.trim()
                    } else {
                        safe_handle.as_str()
                    },
                    if profile_url.is_empty() {
                        "your connected handle"
                    } else {
                        profile_url.as_str()
                    },
                    platform
                ),
                None,
                None,
                "Direct profile link is ready. If your account is private or rate-limited, upload CSV performance data in Goals to track views and hook rate."
                    .to_string(),
            ),
        };

    let ai_guidance = vec![
        format!(
            "Pin 3 vertical UGC demos on @{} that show a clear 2-second visual hook in daylight.",
            if safe_handle.is_empty() { "your profile" } else { safe_handle.as_str() }
        ),
        "Keep direct profile links updated here while managing campaign conversations inside Dynamisia.".to_string(),
        "Upload recent post views, 3-second views, and engagement rows in Growth Center Goals to track KPI deltas over time.".to_string(),
    ];

    let snapshot = json!({
        "lookup_status": lookup_status,
        "profile_url": profile_url,
        "public_summary": public_summary,
        "extracted_followers": extracted_followers,
        "extracted_posts": extracted_posts,
        "ai_guidance": ai_guidance,
        "fetched_at": fetched_at,
        "note": note,
    });

    let mut next_metrics = existing_metrics
        .as_object()
        .cloned()
        .unwrap_or_default();
    next_metrics.insert("public_enrichment".into(), snapshot.clone());
    next_metrics.insert("lookup_status".into(), json!(lookup_status));
    next_metrics.insert("public_summary".into(), json!(public_summary));
    next_metrics.insert("extracted_followers".into(), json!(extracted_followers));
    next_metrics.insert("extracted_posts".into(), json!(extracted_posts));
    next_metrics.insert("ai_guidance".into(), json!(ai_guidance));
    next_metrics.insert("fetched_at".into(), json!(fetched_at));
    next_metrics.insert("note".into(), json!(note));
    let next_metrics_val = Value::Object(next_metrics);

    let next_followers = match (current_followers, extracted_followers) {
        (Some(cur), _) if cur > 0 => Some(cur),
        (_, Some(ext)) if ext > 0 => Some(ext.min(i32::MAX as i64) as i32),
        (cur, _) => cur,
    };

    let updated = match sqlx::query(
        "UPDATE creator_social_accounts \
         SET profile_url = CASE WHEN profile_url = '' THEN $1 ELSE profile_url END, \
             followers_count = COALESCE($2, followers_count), \
             metrics_json = $3, \
             updated_at = now() \
         WHERE id = $4 AND creator_id = $5 \
         RETURNING id, creator_id, platform, handle, profile_url, channel_kind, followers_count, \
                   metrics_json, notes, created_at, updated_at",
    )
    .bind(&profile_url)
    .bind(next_followers)
    .bind(&next_metrics_val)
    .bind(account_id)
    .bind(creator_id)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    Json(json!({
        "account": social_account_row_to_json(&updated),
        "lookup_status": lookup_status,
        "profile_url": profile_url,
        "public_summary": public_summary,
        "extracted_followers": extracted_followers,
        "extracted_posts": extracted_posts,
        "ai_guidance": ai_guidance,
        "fetched_at": fetched_at,
        "note": note,
    }))
    .into_response()
}

// ============================================================================
// 7. Community Group Visibility/Settings Update, Invite-Code Join & Reporting
// ============================================================================

#[derive(Deserialize, Default)]
pub struct UpdateCommunityGroupReq {
    #[serde(default)]
    pub is_public: Option<bool>,
    #[serde(default)]
    pub screening_question: Option<String>,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub niche_topic: Option<String>,
    #[serde(default)]
    pub category: Option<String>,
}

pub async fn update_community_group(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(group_id): Path<Uuid>,
    Json(req): Json<UpdateCommunityGroupReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let owner: Option<Uuid> = sqlx::query_scalar(
        "SELECT owner_creator_id FROM community_groups WHERE id = $1",
    )
    .bind(group_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);

    let Some(owner_id) = owner else {
        return error_response(AppError::not_found("community group not found"));
    };
    if owner_id != creator_id {
        return error_response(AppError::forbidden(
            "forbidden",
            "only the group owner can update group privacy or details",
        ));
    }

    let next_name = if let Some(ref raw_name) = req.name {
        let masked = mask_contacts(raw_name.trim(), None).masked_text;
        if masked.trim().is_empty() {
            return error_response(AppError::unprocessable(
                "invalid_name",
                "group name cannot be empty",
            ));
        }
        Some(masked)
    } else {
        None
    };
    let next_desc = req
        .description
        .as_deref()
        .map(|s| mask_contacts(s.trim(), None).masked_text);
    let next_screening = req
        .screening_question
        .as_deref()
        .map(|s| mask_contacts(s.trim(), None).masked_text);
    let next_niche = req
        .niche_topic
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    let next_category = req
        .category
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);

    let updated = match sqlx::query(
        "UPDATE community_groups \
         SET is_public = COALESCE($1, is_public), \
             screening_question = COALESCE($2, screening_question), \
             name = COALESCE($3, name), \
             description = COALESCE($4, description), \
             niche_topic = COALESCE($5, niche_topic), \
             category = COALESCE($6, category) \
         WHERE id = $7 AND owner_creator_id = $8 \
         RETURNING id, name, description, niche_topic, category, owner_creator_id, is_public, \
                   invite_code, screening_question, created_at, \
                   (SELECT COUNT(*) FROM community_group_members m WHERE m.group_id = community_groups.id AND m.status = 'accepted') AS member_count",
    )
    .bind(req.is_public)
    .bind(next_screening.as_deref())
    .bind(next_name.as_deref())
    .bind(next_desc.as_deref())
    .bind(next_niche.as_deref())
    .bind(next_category.as_deref())
    .bind(group_id)
    .bind(creator_id)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    Json(json!({
        "group_id": updated.get::<Uuid, _>("id"),
        "name": updated.get::<String, _>("name"),
        "description": updated.get::<String, _>("description"),
        "niche_topic": updated.get::<String, _>("niche_topic"),
        "category": updated.get::<String, _>("category"),
        "owner_creator_id": updated.get::<Uuid, _>("owner_creator_id"),
        "is_owner": true,
        "is_public": updated.get::<bool, _>("is_public"),
        "invite_code": updated.get::<String, _>("invite_code"),
        "screening_question": updated.get::<String, _>("screening_question"),
        "member_count": updated.get::<i64, _>("member_count"),
        "my_membership_status": "accepted",
        "created_at": updated.get::<DateTime<Utc>, _>("created_at"),
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct JoinGroupByInviteReq {
    pub invite_code: String,
}

pub async fn join_community_group_by_invite(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<JoinGroupByInviteReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let code = req.invite_code.trim();
    if code.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_invite_code",
            "invite_code is required",
        ));
    }

    let pool = &st.services.db.primary;
    let group_row = match sqlx::query(
        "SELECT id, name, is_public FROM community_groups WHERE UPPER(invite_code) = UPPER($1) AND invite_code <> '' LIMIT 1",
    )
    .bind(code)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("community group invite link not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let group_id: Uuid = group_row.get("id");
    let group_name: String = group_row.get("name");
    let is_public: bool = group_row.get("is_public");

    if let Err(e) = sqlx::query(
        "INSERT INTO community_group_members (group_id, creator_id, status) \
         VALUES ($1,$2,'accepted') \
         ON CONFLICT (group_id, creator_id) DO UPDATE SET status = 'accepted'",
    )
    .bind(group_id)
    .bind(creator_id)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "group_id": group_id,
        "name": group_name,
        "is_public": is_public,
        "status": "accepted",
        "joined_immediately": true,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct ReportCommunityItemReq {
    pub target_kind: String, // "post" | "comment"
    pub target_id: Uuid,
    pub reason: String,
    #[serde(default)]
    pub details: String,
}

pub async fn report_community_item(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<ReportCommunityItemReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let kind = req.target_kind.trim().to_ascii_lowercase();
    if !matches!(kind.as_str(), "post" | "comment") {
        return error_response(AppError::unprocessable(
            "invalid_target_kind",
            "target_kind must be post or comment",
        ));
    }
    let reason = mask_contacts(req.reason.trim(), None).masked_text;
    if reason.trim().is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_reason",
            "report reason is required",
        ));
    }
    let details = mask_contacts(req.details.trim(), None).masked_text;

    let pool = &st.services.db.primary;
    let author_creator_id: Option<Uuid> = if kind == "post" {
        sqlx::query_scalar("SELECT author_creator_id FROM community_posts WHERE id = $1")
            .bind(req.target_id)
            .fetch_optional(pool)
            .await
            .unwrap_or(None)
    } else {
        sqlx::query_scalar("SELECT author_creator_id FROM community_replies WHERE id = $1")
            .bind(req.target_id)
            .fetch_optional(pool)
            .await
            .unwrap_or(None)
    };
    let Some(author_cid) = author_creator_id else {
        return error_response(AppError::not_found("community item not found"));
    };
    if session.creator_id == Some(author_cid) {
        return error_response(AppError::forbidden(
            "self_report_forbidden",
            "You cannot report your own community post or comment",
        ));
    }

    let report_id = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO community_reports (id, target_kind, target_id, reporter_user_id, reason, details, status) \
         VALUES ($1,$2,$3,$4,$5,$6,'open')",
    )
    .bind(report_id)
    .bind(&kind)
    .bind(req.target_id)
    .bind(session.user_id)
    .bind(&reason)
    .bind(&details)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "report_id": report_id,
            "target_kind": kind,
            "target_id": req.target_id,
            "status": "open",
        })),
    )
        .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;
    use masking::validate_copy_hygiene;

    #[test]
    fn v4_multi_creator_brand_fee_formula() {
        assert_eq!(calculate_brand_fee_minor(0), 2000);
        assert_eq!(calculate_brand_fee_minor(1), 2000);
        assert_eq!(calculate_brand_fee_minor(2), 3500);
        assert_eq!(calculate_brand_fee_minor(3), 5000);
        assert_eq!(calculate_brand_fee_minor(5), 8000);
    }

    #[test]
    fn v4_multi_objective_normalization_preserves_order_and_deduplicates() {
        let (primary, list) = normalize_campaign_objectives(
            "Product Awareness",
            Some(vec![
                "Organic Social Growth".into(),
                " Product Awareness ".into(),
                "organic social growth".into(),
                "".into(),
            ]),
        );
        assert_eq!(primary, "Organic Social Growth");
        assert_eq!(list, vec!["Organic Social Growth", "Product Awareness"]);

        let (p2, l2) = normalize_campaign_objectives("Conversions", None);
        assert_eq!(p2, "Conversions");
        assert_eq!(l2, vec!["Conversions"]);
    }

    #[test]
    fn v4_synthesize_brief_sections_fixes_blank_campaigns_and_passes_copy_hygiene() {
        let objectives = vec!["Organic Social Growth".into(), "Product Awareness".into()];
        let rights = vec!["organic_social".into(), "paid_social".into()];
        let formats = vec!["9:16 vertical video".into()];
        let langs = vec!["en".into(), "pt".into()];
        let countries = vec!["PT".into()];
        let input = BriefSynthInput {
            title: "donut ice",
            objective: "Organic Social Growth",
            objectives: &objectives,
            target_niche: "Food & Beverage",
            creator_slots: 2,
            revisions_included: 1,
            usage_rights: &rights,
            usage_rights_term: "12m",
            formats: &formats,
            delivery_type: "edited",
            languages: &langs,
            countries: &countries,
        };

        assert!(is_empty_brief_sections(&None));
        assert!(is_empty_brief_sections(&Some(json!({}))));

        let empty_obj = json!({});
        let brief = synthesize_brief_sections(&input, Some(&empty_obj));
        assert!(!is_empty_brief_sections(&Some(brief.clone())));
        assert!(brief["summary"].as_str().unwrap().contains("donut ice"));
        assert_eq!(brief["objectives"].as_array().unwrap().len(), 2);
        assert!(!brief["opening_hooks"].as_array().unwrap().is_empty());
        assert!(!brief["dos_and_donts"].as_array().unwrap().is_empty());

        // Copy hygiene check across every synthesized string
        for val in brief.as_object().unwrap().values() {
            if let Some(s) = val.as_str() {
                assert!(validate_copy_hygiene(s, &[]).is_ok(), "hygiene failed for: {}", s);
            } else if let Some(arr) = val.as_array() {
                for item in arr {
                    if let Some(s) = item.as_str() {
                        assert!(validate_copy_hygiene(s, &[]).is_ok(), "hygiene failed for: {}", s);
                    }
                }
            }
        }

        // Provided non-empty keys override synthesized defaults while empty keys do not wipe them
        let provided = json!({
            "summary": "Custom donut ice tasting reel in morning light.",
            "audience": ""
        });
        let merged = synthesize_brief_sections(&input, Some(&provided));
        assert_eq!(
            merged["summary"].as_str().unwrap(),
            "Custom donut ice tasting reel in morning light."
        );
        assert!(merged["audience"].as_str().unwrap().contains("Food & Beverage"));
    }

    #[test]
    fn v4_brand_brain_accept_transitions_and_diary_privacy_detectors() {
        assert_eq!(next_dynabrain_accept_status("pending"), "accepted");
        assert_eq!(next_dynabrain_accept_status("in_review"), "accepted");
        assert_eq!(next_dynabrain_accept_status("accepted"), "ready_for_campaign");
        assert_eq!(
            next_dynabrain_accept_status("ready_for_campaign"),
            "ready_for_campaign"
        );

        assert!(references_diary_uri("diary://019357c0-0000-7000-8000-000000000001"));
        assert!(references_diary_uri("/api/v1/creator/diary/019357c0-0000-7000-8000-000000000001"));
        assert!(!references_diary_uri("deliverable_v1.mp4"));

        let uuids = extract_uuids_from_text("file 019357c0-0000-7000-8000-000000000001 attached");
        assert_eq!(uuids.len(), 1);
        assert!(parse_flexible_datetime("2026-12-20").is_some());
        assert!(parse_flexible_datetime("2026-12-20T14:30:00Z").is_some());
    }

    #[test]
    fn v5_instagram_and_social_url_normalization_and_opengraph_parser() {
        let (h1, u1) = normalize_social_handle_and_url("instagram", "@ines.ugc", "");
        assert_eq!(h1, "@ines.ugc");
        assert_eq!(u1, "https://www.instagram.com/ines.ugc/");

        let (h2, u2) = normalize_social_handle_and_url(
            "instagram",
            "https://www.instagram.com/laura.creates/?hl=en",
            "",
        );
        assert_eq!(h2, "laura.creates");
        assert_eq!(u2, "https://www.instagram.com/laura.creates/");

        let (_, u_tt) = normalize_social_handle_and_url("tiktok", "@creator_tt", "");
        assert_eq!(u_tt, "https://www.tiktok.com/@creator_tt");

        let (_, u_yt) = normalize_social_handle_and_url("youtube", "studio_yt", "");
        assert_eq!(u_yt, "https://www.youtube.com/@studio_yt");

        let (_, u_x) = normalize_social_handle_and_url("x", "@handle_x", "");
        assert_eq!(u_x, "https://x.com/handle_x");

        let (_, u_bsky) = normalize_social_handle_and_url("bluesky", "creator.bsky.social", "");
        assert_eq!(u_bsky, "https://bsky.app/profile/creator.bsky.social");

        let (_, u_pin) = normalize_social_handle_and_url("pinterest", "boards_ugc", "");
        assert_eq!(u_pin, "https://www.pinterest.com/boards_ugc/");

        let (_, u_li) = normalize_social_handle_and_url("linkedin", "ines-martins", "");
        assert_eq!(u_li, "https://www.linkedin.com/in/ines-martins/");

        let html = r#"<html><head>
            <meta property="og:title" content="Ines Martins (@ines.ugc) &middot; Instagram photos and videos" />
            <meta property="og:description" content="12.4K Followers, 340 Following, 128 Posts - See Instagram photos and videos from Ines Martins (@ines.ugc)" />
        </head></html>"#;
        let parsed = parse_social_opengraph_html(html);
        assert!(!parsed.is_login_wall);
        assert_eq!(parsed.extracted_followers, Some(12_400));
        assert_eq!(parsed.extracted_posts, Some(128));

        let wall_html = r#"<html><head><meta property="og:description" content="Create an account or log in to Instagram" /></head></html>"#;
        let wall = parse_social_opengraph_html(wall_html);
        assert!(wall.is_login_wall);
        assert_eq!(wall.extracted_followers, None);
    }

    #[test]
    fn v5_csv_performance_ingestion_parser_and_summary() {
        let csv = "date,platform,campaign_or_post,views,three_sec_views,likes,comments,shares,deliverables_completed,engagement_rate_pct\n\
                   2026-12-01,tiktok,Morning Skincare Hook,20000,9000,1200,80,120,1,7.0\n\
                   2026-12-03,instagram,\"Donut Ice Reel, Daylight\",10000,4500,500,50,50,2,\n";
        let rows = parse_performance_csv(csv).expect("csv should parse cleanly");
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].views, 20_000);
        assert_eq!(rows[0].three_sec_views, 9_000);
        assert_eq!(rows[0].deliverables_completed, 1);
        assert_eq!(rows[1].campaign_or_post.as_deref(), Some("Donut Ice Reel, Daylight"));
        assert_eq!(rows[1].engagement_rate_pct, Some(6.0));

        let vals: Vec<Value> = rows
            .iter()
            .map(|r| {
                json!({
                    "views": r.views,
                    "three_sec_views": r.three_sec_views,
                    "likes": r.likes,
                    "comments": r.comments,
                    "shares": r.shares,
                    "deliverables_completed": r.deliverables_completed,
                    "engagement_rate_pct": r.engagement_rate_pct.unwrap_or(0.0),
                })
            })
            .collect();
        let summary = compute_performance_summary(&vals);
        assert_eq!(summary["total_views"], json!(30_000));
        assert_eq!(summary["total_3s_views"], json!(13_500));
        assert_eq!(summary["avg_hook_rate_pct"], json!(45.0));
        assert_eq!(summary["avg_engagement_rate_pct"], json!(6.5));
        assert_eq!(summary["total_deliverables"], json!(3));
        assert_eq!(summary["rows_count"], json!(2));

        assert!(parse_performance_csv("date,views\n").is_err());
    }

    #[test]
    fn v5_diary_theme_validation_and_recent_delta() {
        let ok_theme = validate_and_normalize_diary_theme(&DiaryThemeInput {
            preset: Some("sage_botanical".into()),
            cover: Some("#e2f0e8".into()),
            page_style: Some("dotted".into()),
            accent: Some("#4f8a6b".into()),
        })
        .expect("valid theme should pass");
        assert_eq!(ok_theme["preset"], json!("sage_botanical"));
        assert_eq!(ok_theme["cover"], json!("#E2F0E8"));
        assert_eq!(ok_theme["page_style"], json!("dotted"));
        assert_eq!(ok_theme["accent"], json!("#4F8A6B"));

        assert!(validate_and_normalize_diary_theme(&DiaryThemeInput {
            preset: Some("invalid_preset".into()),
            ..Default::default()
        })
        .is_err());
        assert!(validate_and_normalize_diary_theme(&DiaryThemeInput {
            preset: Some("warm_linen".into()),
            page_style: Some("spiral".into()),
            ..Default::default()
        })
        .is_err());
        assert!(validate_and_normalize_diary_theme(&DiaryThemeInput {
            preset: Some("warm_linen".into()),
            cover: Some("javascript:alert(1)".into()),
            ..Default::default()
        })
        .is_err());

        let hist = json!([
            { "recorded_at": "2026-12-01T10:00:00Z", "value": 10, "delta": 10, "note": "Start" },
            { "recorded_at": "2026-12-05T10:00:00Z", "value": 24, "delta": 14, "note": "Campaign sprint" }
        ]);
        assert_eq!(compute_recent_delta(&hist), 14);
    }
}
