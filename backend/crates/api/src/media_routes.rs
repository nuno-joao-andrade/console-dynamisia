use axum::{
    body::{Body, Bytes},
    extract::{Path, Query, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use common::{new_uuid_v7, AppError};
use once_cell::sync::Lazy;
use serde::Deserialize;
use serde_json::json;
use sqlx::Row;
use std::time::{Duration, Instant};
use tokio::sync::RwLock;
use uuid::Uuid;

use crate::{ensure_not_impersonating, error_response, resolve_customer_session, ApiState};

/// Combined cloud storage limit per user account: 400 MB (419,430,400 bytes).
pub const MAX_ACCOUNT_STORAGE_BYTES: i64 = 400 * 1024 * 1024;

/// Maximum single-file upload size accepted by the API (100 MB).
pub const MAX_SINGLE_UPLOAD_BYTES: usize = 100 * 1024 * 1024;

struct CachedGcsToken {
    token: String,
    expires_at: Instant,
}

static GCS_TOKEN_CACHE: Lazy<RwLock<Option<CachedGcsToken>>> = Lazy::new(|| RwLock::new(None));

static MEDIA_HTTP_CLIENT: Lazy<reqwest::Client> = Lazy::new(|| {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(180))
        .build()
        .expect("failed to build media HTTP client")
});

/// Fetch a short-lived OAuth2 access token from the Cloud Run / GCE metadata server.
/// Returns `None` outside GCP (triggering local `/tmp/dyna-media` fallback for local dev).
pub async fn gcs_access_token() -> Option<String> {
    {
        let guard = GCS_TOKEN_CACHE.read().await;
        if let Some(cached) = guard.as_ref() {
            if cached.expires_at > Instant::now() + Duration::from_secs(60) {
                return Some(cached.token.clone());
            }
        }
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(3))
        .build()
        .ok()?;
    let resp = client
        .get("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token")
        .header("Metadata-Flavor", "Google")
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let body: serde_json::Value = resp.json().await.ok()?;
    let token = body.get("access_token")?.as_str()?.to_string();
    let expires_in = body.get("expires_in").and_then(|v| v.as_u64()).unwrap_or(1800);
    let expires_at = Instant::now() + Duration::from_secs(expires_in);
    {
        let mut guard = GCS_TOKEN_CACHE.write().await;
        *guard = Some(CachedGcsToken {
            token: token.clone(),
            expires_at,
        });
    }
    Some(token)
}

pub fn encode_gcs_path(path: &str) -> String {
    let mut out = String::with_capacity(path.len() + 16);
    for b in path.as_bytes() {
        match *b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(*b as char);
            }
            _ => {
                out.push_str(&format!("%{:02X}", b));
            }
        }
    }
    out
}

fn media_bucket_name() -> String {
    std::env::var("GCS_BUCKET_PUBLIC_MEDIA")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "local-dyna-media".to_string())
}

pub async fn get_user_storage_usage(db: &sqlx::PgPool, user_id: Uuid) -> (i64, i64) {
    let used: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(size_bytes), 0)::BIGINT FROM user_storage_objects WHERE user_id = $1",
    )
    .bind(user_id)
    .fetch_one(db)
    .await
    .unwrap_or(0);
    (used, MAX_ACCOUNT_STORAGE_BYTES)
}

async fn upload_object_bytes(
    bucket: &str,
    object_path: &str,
    content_type: &str,
    bytes: Bytes,
) -> Result<(), AppError> {
    if bucket != "local-dyna-media" {
        if let Some(token) = gcs_access_token().await {
            let url = format!(
                "https://storage.googleapis.com/upload/storage/v1/b/{}/o?uploadType=media&name={}",
                encode_gcs_path(bucket),
                encode_gcs_path(object_path)
            );
            let resp = MEDIA_HTTP_CLIENT
                .post(&url)
                .bearer_auth(token)
                .header(header::CONTENT_TYPE, content_type)
                .body(bytes)
                .send()
                .await
                .map_err(|e| AppError::internal(format!("GCS upload transport error: {e}")))?;
            if !resp.status().is_success() {
                let status = resp.status();
                let err_body = resp.text().await.unwrap_or_default();
                tracing::error!(%status, bucket, object_path, err_body, "GCS media upload failed");
                return Err(AppError::internal(format!("Cloud storage upload failed ({status})")));
            }
            return Ok(());
        }
    }

    // Local filesystem fallback (dev/CI without GCP metadata server)
    let full_path = std::path::PathBuf::from("/tmp/dyna-media").join(object_path);
    if let Some(parent) = full_path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|e| AppError::internal(format!("local media mkdir failed: {e}")))?;
    }
    tokio::fs::write(&full_path, &bytes)
        .await
        .map_err(|e| AppError::internal(format!("local media write failed: {e}")))?;
    Ok(())
}

pub async fn delete_object_bytes(bucket: &str, object_path: &str) {
    if bucket != "local-dyna-media" {
        if let Some(token) = gcs_access_token().await {
            let url = format!(
                "https://storage.googleapis.com/storage/v1/b/{}/o/{}",
                encode_gcs_path(bucket),
                encode_gcs_path(object_path)
            );
            match MEDIA_HTTP_CLIENT.delete(&url).bearer_auth(token).send().await {
                Ok(resp) if resp.status().is_success() || resp.status() == StatusCode::NOT_FOUND => {}
                Ok(resp) => {
                    tracing::warn!(status = %resp.status(), bucket, object_path, "GCS delete failed");
                }
                Err(e) => {
                    tracing::warn!(error = %e, bucket, object_path, "GCS delete transport error");
                }
            }
            return;
        }
    }
    let full_path = std::path::PathBuf::from("/tmp/dyna-media").join(object_path);
    let _ = tokio::fs::remove_file(full_path).await;
}

/// If `media_url` points to `/api/v1/media/<uuid>`, delete the owned storage object and reclaim quota.
pub async fn delete_media_by_url_for_user(db: &sqlx::PgPool, user_id: Uuid, media_url: &str) {
    let trimmed = media_url.trim();
    let Some(rest) = trimmed.strip_prefix("/api/v1/media/") else {
        return;
    };
    let id_part = rest.split(['?', '#', '/']).next().unwrap_or("");
    let Ok(media_id) = Uuid::parse_str(id_part) else {
        return;
    };
    if let Ok(Some(row)) = sqlx::query(
        "DELETE FROM user_storage_objects WHERE id = $1 AND user_id = $2 RETURNING bucket, object_path",
    )
    .bind(media_id)
    .bind(user_id)
    .fetch_optional(db)
    .await
    {
        let bucket: String = row.get("bucket");
        let object_path: String = row.get("object_path");
        delete_object_bytes(&bucket, &object_path).await;
    }
}

#[derive(Debug, Deserialize)]
pub struct MediaUploadQuery {
    #[serde(default)]
    pub filename: Option<String>,
    #[serde(default)]
    pub entity_kind: Option<String>,
}

fn sanitize_filename(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_' | ' '))
        .take(120)
        .collect();
    let trimmed = cleaned.trim().replace(' ', "_");
    if trimmed.is_empty() {
        "upload.bin".to_string()
    } else {
        trimmed
    }
}

fn detect_and_validate_mime(content_type_header: &str, filename: &str) -> Result<(String, &'static str), AppError> {
    let lower_name = filename.to_ascii_lowercase();
    if lower_name.ends_with(".svg") || lower_name.ends_with(".html") || lower_name.ends_with(".htm") {
        return Err(AppError::unprocessable(
            "forbidden_file_type",
            "SVG and HTML files are forbidden for security reasons",
        ));
    }

    let base_mime = content_type_header
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();

    let resolved = match base_mime.as_str() {
        "video/mp4" => ("video/mp4", "mp4"),
        "video/quicktime" => ("video/quicktime", "mov"),
        "video/webm" => ("video/webm", "webm"),
        "video/x-m4v" => ("video/mp4", "m4v"),
        "image/jpeg" | "image/jpg" => ("image/jpeg", "jpg"),
        "image/png" => ("image/png", "png"),
        "image/webp" => ("image/webp", "webp"),
        "image/gif" => ("image/gif", "gif"),
        "application/pdf" => ("application/pdf", "pdf"),
        "" | "application/octet-stream" => {
            if lower_name.ends_with(".mp4") || lower_name.ends_with(".m4v") {
                ("video/mp4", "mp4")
            } else if lower_name.ends_with(".mov") {
                ("video/quicktime", "mov")
            } else if lower_name.ends_with(".webm") {
                ("video/webm", "webm")
            } else if lower_name.ends_with(".jpg") || lower_name.ends_with(".jpeg") {
                ("image/jpeg", "jpg")
            } else if lower_name.ends_with(".png") {
                ("image/png", "png")
            } else if lower_name.ends_with(".webp") {
                ("image/webp", "webp")
            } else if lower_name.ends_with(".gif") {
                ("image/gif", "gif")
            } else if lower_name.ends_with(".pdf") {
                ("application/pdf", "pdf")
            } else {
                return Err(AppError::unprocessable(
                    "unsupported_media_type",
                    "Unsupported file format. Please upload MP4, MOV, WebM video, JPG/PNG/WebP image, or PDF.",
                ));
            }
        }
        _ => {
            return Err(AppError::unprocessable(
                "unsupported_media_type",
                "Unsupported file format. Please upload MP4, MOV, WebM video, JPG/PNG/WebP image, or PDF.",
            ));
        }
    };

    Ok((resolved.0.to_string(), resolved.1))
}

/// `POST /api/v1/media/upload`
/// Uploads binary media to private GCS behind the backend and enforces the 400 MB combined per-account quota.
pub async fn upload_media(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Query(q): Query<MediaUploadQuery>,
    body: Bytes,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let user_id = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s.user_id,
        Err(e) => return error_response(e),
    };

    if body.is_empty() {
        return error_response(AppError::unprocessable(
            "empty_upload",
            "Uploaded file is empty. Please choose a valid video or image file.",
        ));
    }
    if body.len() > MAX_SINGLE_UPLOAD_BYTES {
        return (
            StatusCode::PAYLOAD_TOO_LARGE,
            Json(json!({
                "error": {
                    "code": "file_too_large",
                    "message": "Single file exceeds the 100 MB upload limit."
                },
                "max_single_file_bytes": MAX_SINGLE_UPLOAD_BYTES
            })),
        )
            .into_response();
    }

    let raw_filename = q
        .filename
        .or_else(|| {
            headers
                .get("x-file-name")
                .and_then(|v| v.to_str().ok())
                .map(|s| s.to_string())
        })
        .unwrap_or_else(|| "media.mp4".to_string());
    let filename = sanitize_filename(&raw_filename);

    let ct_header = headers
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    let (content_type, ext) = match detect_and_validate_mime(ct_header, &filename) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let raw_kind = q
        .entity_kind
        .or_else(|| {
            headers
                .get("x-entity-kind")
                .and_then(|v| v.to_str().ok())
                .map(|s| s.to_string())
        })
        .unwrap_or_else(|| "portfolio".to_string());
    let entity_kind = match raw_kind.trim().to_ascii_lowercase().as_str() {
        "portfolio" | "practice_clip" | "deliverable" | "challenge" | "diary" | "avatar" | "document" => {
            raw_kind.trim().to_ascii_lowercase()
        }
        _ => "general".to_string(),
    };

    let size_bytes = body.len() as i64;
    let pool = &st.services.db.primary;
    let (used_bytes, limit_bytes) = get_user_storage_usage(pool, user_id).await;
    if used_bytes + size_bytes > limit_bytes {
        let remaining = (limit_bytes - used_bytes).max(0);
        return (
            StatusCode::PAYLOAD_TOO_LARGE,
            Json(json!({
                "error": {
                    "code": "storage_quota_exceeded",
                    "message": format!(
                        "Account storage limit of 400 MB exceeded ({:.1} MB used, {:.1} MB remaining). Delete older media to free up space.",
                        used_bytes as f64 / (1024.0 * 1024.0),
                        remaining as f64 / (1024.0 * 1024.0)
                    )
                },
                "storage_used_bytes": used_bytes,
                "storage_limit_bytes": limit_bytes,
                "file_size_bytes": size_bytes
            })),
        )
            .into_response();
    }

    let media_id = new_uuid_v7();
    let bucket = media_bucket_name();
    let object_path = format!("users/{user_id}/{entity_kind}/{media_id}.{ext}");

    if let Err(e) = upload_object_bytes(&bucket, &object_path, &content_type, body).await {
        return error_response(e);
    }

    if let Err(e) = sqlx::query(
        "INSERT INTO user_storage_objects \
         (id, user_id, bucket, object_path, filename, content_type, size_bytes, entity_kind) \
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
    )
    .bind(media_id)
    .bind(user_id)
    .bind(&bucket)
    .bind(&object_path)
    .bind(&filename)
    .bind(&content_type)
    .bind(size_bytes)
    .bind(&entity_kind)
    .execute(pool)
    .await
    {
        delete_object_bytes(&bucket, &object_path).await;
        return error_response(AppError::internal(e.to_string()));
    }

    let new_used = used_bytes + size_bytes;
    let url = format!("/api/v1/media/{media_id}");
    (
        StatusCode::CREATED,
        Json(json!({
            "id": media_id,
            "url": url,
            "filename": filename,
            "content_type": content_type,
            "size_bytes": size_bytes,
            "entity_kind": entity_kind,
            "storage_used_bytes": new_used,
            "storage_limit_bytes": limit_bytes
        })),
    )
        .into_response()
}

/// `GET /api/v1/media/quota`
pub async fn get_media_quota(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let user_id = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s.user_id,
        Err(e) => return error_response(e),
    };
    let (used, limit) = get_user_storage_usage(&st.services.db.primary, user_id).await;
    let remaining = (limit - used).max(0);
    let percent = ((used as f64 / limit as f64) * 100.0).min(100.0);
    Json(json!({
        "storage_used_bytes": used,
        "storage_limit_bytes": limit,
        "remaining_bytes": remaining,
        "percent_used": (percent * 10.0).round() / 10.0
    }))
    .into_response()
}

/// `DELETE /api/v1/media/:id`
pub async fn delete_media(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(media_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let user_id = match resolve_customer_session(&st, &headers, None).await {
        Ok(s) => s.user_id,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let row = sqlx::query(
        "DELETE FROM user_storage_objects WHERE id = $1 AND user_id = $2 RETURNING bucket, object_path",
    )
    .bind(media_id)
    .bind(user_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);

    let Some(row) = row else {
        return error_response(AppError::not_found("media object not found"));
    };
    let bucket: String = row.get("bucket");
    let object_path: String = row.get("object_path");
    delete_object_bytes(&bucket, &object_path).await;
    let (used, limit) = get_user_storage_usage(pool, user_id).await;
    Json(json!({
        "deleted": true,
        "id": media_id,
        "storage_used_bytes": used,
        "storage_limit_bytes": limit
    }))
    .into_response()
}

/// `GET /api/v1/media/:id`
/// Streams media directly from private GCS behind the backend with full HTTP 206 Partial Content / Range support.
pub async fn stream_media(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(media_id): Path<Uuid>,
) -> Response {
    let row = sqlx::query(
        "SELECT bucket, object_path, content_type, size_bytes FROM user_storage_objects WHERE id = $1",
    )
    .bind(media_id)
    .fetch_optional(&st.services.db.primary)
    .await
    .unwrap_or(None);

    let Some(row) = row else {
        return error_response(AppError::not_found("media object not found"));
    };
    let bucket: String = row.get("bucket");
    let object_path: String = row.get("object_path");
    let content_type: String = row.get("content_type");
    let total_size: i64 = row.get("size_bytes");

    let range_hdr = headers
        .get(header::RANGE)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim().to_string())
        .filter(|s| s.starts_with("bytes="));

    if bucket != "local-dyna-media" {
        if let Some(token) = gcs_access_token().await {
            let url = format!(
                "https://storage.googleapis.com/storage/v1/b/{}/o/{}?alt=media",
                encode_gcs_path(&bucket),
                encode_gcs_path(&object_path)
            );
            let mut req = MEDIA_HTTP_CLIENT.get(&url).bearer_auth(token);
            if let Some(ref rng) = range_hdr {
                req = req.header(header::RANGE, rng.as_str());
            }
            match req.send().await {
                Ok(resp) => {
                    let status = resp.status();
                    if status == StatusCode::NOT_FOUND {
                        return error_response(AppError::not_found("media object not found in storage"));
                    }
                    if !status.is_success() && status != StatusCode::PARTIAL_CONTENT && status != StatusCode::RANGE_NOT_SATISFIABLE {
                        tracing::error!(%status, bucket, object_path, "GCS media stream failed");
                        return error_response(AppError::internal("failed to stream media"));
                    }
                    let mut out_headers = HeaderMap::new();
                    if let Ok(ct) = HeaderValue::from_str(&content_type) {
                        out_headers.insert(header::CONTENT_TYPE, ct);
                    }
                    out_headers.insert(header::ACCEPT_RANGES, HeaderValue::from_static("bytes"));
                    out_headers.insert(
                        header::CACHE_CONTROL,
                        HeaderValue::from_static("private, max-age=3600"),
                    );
                    out_headers.insert(
                        header::ACCESS_CONTROL_EXPOSE_HEADERS,
                        HeaderValue::from_static("Content-Range, Accept-Ranges, Content-Length"),
                    );
                    if let Some(cr) = resp.headers().get(header::CONTENT_RANGE) {
                        out_headers.insert(header::CONTENT_RANGE, cr.clone());
                    }
                    if let Some(cl) = resp.headers().get(header::CONTENT_LENGTH) {
                        out_headers.insert(header::CONTENT_LENGTH, cl.clone());
                    }
                    let body = Body::from_stream(resp.bytes_stream());
                    return (status, out_headers, body).into_response();
                }
                Err(e) => {
                    tracing::error!(error = %e, bucket, object_path, "GCS media stream transport error");
                    return error_response(AppError::internal("media stream transport error"));
                }
            }
        }
    }

    // Local filesystem fallback with HTTP 206 Range support
    let full_path = std::path::PathBuf::from("/tmp/dyna-media").join(&object_path);
    let data = match tokio::fs::read(&full_path).await {
        Ok(b) => b,
        Err(_) => return error_response(AppError::not_found("media object not found")),
    };
    let file_len = data.len() as u64;
    let mut out_headers = HeaderMap::new();
    if let Ok(ct) = HeaderValue::from_str(&content_type) {
        out_headers.insert(header::CONTENT_TYPE, ct);
    }
    out_headers.insert(header::ACCEPT_RANGES, HeaderValue::from_static("bytes"));
    out_headers.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("private, max-age=3600"),
    );

    if let Some(rng) = range_hdr {
        if let Some((start, end)) = parse_byte_range(&rng, file_len) {
            let slice = data[start as usize..=end as usize].to_vec();
            let slice_len = slice.len();
            if let Ok(cr) = HeaderValue::from_str(&format!("bytes {start}-{end}/{file_len}")) {
                out_headers.insert(header::CONTENT_RANGE, cr);
            }
            if let Ok(cl) = HeaderValue::from_str(&slice_len.to_string()) {
                out_headers.insert(header::CONTENT_LENGTH, cl);
            }
            return (StatusCode::PARTIAL_CONTENT, out_headers, slice).into_response();
        }
        return (StatusCode::RANGE_NOT_SATISFIABLE, out_headers, Body::empty()).into_response();
    }

    let len_val = if file_len > 0 { file_len } else { total_size.max(0) as u64 };
    if let Ok(cl) = HeaderValue::from_str(&len_val.to_string()) {
        out_headers.insert(header::CONTENT_LENGTH, cl);
    }
    (StatusCode::OK, out_headers, data).into_response()
}

fn parse_byte_range(header_val: &str, total: u64) -> Option<(u64, u64)> {
    if total == 0 {
        return None;
    }
    let spec = header_val.strip_prefix("bytes=")?.split(',').next()?.trim();
    let (start_s, end_s) = spec.split_once('-')?;
    if start_s.is_empty() {
        let suffix: u64 = end_s.parse().ok()?;
        if suffix == 0 {
            return None;
        }
        let start = total.saturating_sub(suffix);
        return Some((start, total - 1));
    }
    let start: u64 = start_s.parse().ok()?;
    if start >= total {
        return None;
    }
    let end = if end_s.is_empty() {
        total - 1
    } else {
        end_s.parse::<u64>().ok()?.min(total - 1)
    };
    if end < start {
        return None;
    }
    Some((start, end))
}
