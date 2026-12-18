#![forbid(unsafe_code)]

use common::AppError;
use uuid::Uuid;

/// Workspace-prefixed GCS object key (`Section 8.1`).
pub fn workspace_file_key(workspace_id: Uuid, file_id: Uuid) -> String {
    format!("workspaces/{}/{}", workspace_id, file_id)
}

pub fn workspace_preview_key(workspace_id: Uuid, file_id: Uuid) -> String {
    format!("workspaces/{}/{}.preview.mp4", workspace_id, file_id)
}

pub fn quarantine_key(workspace_id: Uuid, file_id: Uuid) -> String {
    format!("workspaces/{}/quarantine/{}", workspace_id, file_id)
}

/// Magic-byte content sniffing rejecting SVG and HTML everywhere (`DEC-13`, `TEC-APP-5`).
pub fn validate_upload_magic_bytes(filename: &str, declared_mime: &str, head: &[u8]) -> Result<&'static str, AppError> {
    let lower_name = filename.to_ascii_lowercase();
    let lower_mime = declared_mime.to_ascii_lowercase();
    if lower_name.ends_with(".svg")
        || lower_name.ends_with(".html")
        || lower_name.ends_with(".htm")
        || lower_mime.contains("svg")
        || lower_mime.contains("html")
    {
        return Err(AppError::unprocessable(
            "forbidden_file_type",
            "SVG and HTML uploads are forbidden everywhere (DEC-13)",
        ));
    }

    let head_str = String::from_utf8_lossy(&head[..head.len().min(256)]).to_ascii_lowercase();
    if head_str.contains("<svg") || head_str.contains("<html") || head_str.contains("<!doctype html") || head_str.contains("<script") {
        return Err(AppError::unprocessable(
            "forbidden_file_type",
            "SVG or HTML markup detected in uploaded file bytes (DEC-13)",
        ));
    }

    if head.starts_with(&[0x89, b'P', b'N', b'G']) {
        Ok("image/png")
    } else if head.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Ok("image/jpeg")
    } else if head.starts_with(b"%PDF-") {
        Ok("application/pdf")
    } else if head.len() >= 12 && &head[4..8] == b"ftyp" {
        Ok("video/mp4")
    } else if head.starts_with(&[0x50, 0x4B, 0x03, 0x04]) {
        Ok("application/zip")
    } else if lower_name.ends_with(".csv") {
        Ok("text/csv")
    } else {
        Err(AppError::unprocessable("unsupported_file_type", "unrecognised file magic bytes"))
    }
}

/// Mandatory sandbox response headers on `GET /api/content/{uuid}` (`TEC-APP-5`).
pub fn content_security_headers(variant: &str, content_type: &str) -> Vec<(&'static str, &'static str)> {
    let disposition = if variant == "preview" && (content_type.starts_with("video/") || content_type.starts_with("image/")) {
        "inline"
    } else {
        "attachment"
    };
    vec![
        ("Content-Security-Policy", "sandbox; default-src 'none'"),
        ("X-Content-Type-Options", "nosniff"),
        ("Cross-Origin-Resource-Policy", "same-origin"),
        ("Referrer-Policy", "no-referrer"),
        ("Content-Disposition", disposition),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dec_13_rejects_svg_and_html_even_disguised_as_png() {
        assert_eq!(validate_upload_magic_bytes("logo.svg", "image/svg+xml", b"<svg></svg>").unwrap_err().code(), "forbidden_file_type");
        assert_eq!(validate_upload_magic_bytes("fake.png", "image/png", b"  <svg xmlns='x'><script>alert(1)</script></svg>").unwrap_err().code(), "forbidden_file_type");
        assert_eq!(validate_upload_magic_bytes("evil.png", "image/png", b"<!DOCTYPE html><html>").unwrap_err().code(), "forbidden_file_type");
        assert_eq!(validate_upload_magic_bytes("ok.png", "image/png", &[0x89, b'P', b'N', b'G', 0, 0]).unwrap(), "image/png");
        assert_eq!(validate_upload_magic_bytes("clip.mp4", "video/mp4", b"\x00\x00\x00\x18ftypisom\x00\x00").unwrap(), "video/mp4");
    }
}
