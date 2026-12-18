use crate::{AdminApiState, error_response, extract_staff_context};
use admin_auth::StaffContext;
use axum::{
    Json,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Duration, Utc};
use common::{AppError, decrypt_field, new_uuid_v7};
use db::{AuditEventInput, append_audit_event};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::{PgPool, Row};
use std::collections::{BTreeSet, HashMap, HashSet};
use uuid::Uuid;

pub(crate) const ALL_V3_STAFF_ROLES: &[&str] = &[
    "super_admin",
    "founder",
    "operations",
    "finance",
    "support",
    "trust_safety",
    "moderation",
    "account_manager",
    "stars_admin",
];

pub(crate) const COMMUNITY_MODERATION_ROLES: &[&str] = &[
    "super_admin",
    "founder",
    "operations",
    "moderation",
    "trust_safety",
    "support",
];

pub(crate) fn normalize_group_member_decision(raw: &str) -> Option<&'static str> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "accept" | "accepted" | "approve" | "approved" => Some("accepted"),
        "decline" | "declined" | "reject" | "rejected" => Some("declined"),
        _ => None,
    }
}

pub(crate) fn map_community_report_action(raw: &str) -> Option<(&'static str, &'static str, bool)> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "dismiss" | "dismissed" => Some(("dismiss", "dismissed", false)),
        "mark_reviewed" | "reviewed" => Some(("mark_reviewed", "reviewed", false)),
        "remove_content" | "actioned" => Some(("remove_content", "actioned", true)),
        _ => None,
    }
}

pub(crate) fn normalize_v3_role(raw: &str) -> Option<&'static str> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "super_admin" | "sa" => Some("super_admin"),
        "founder" => Some("founder"),
        "operations" | "ops" => Some("operations"),
        "finance" | "fin" => Some("finance"),
        "support" | "sup" => Some("support"),
        "trust_safety" | "ts" => Some("trust_safety"),
        "moderation" | "mod" => Some("moderation"),
        "account_manager" | "am" => Some("account_manager"),
        "stars_admin" => Some("stars_admin"),
        _ => None,
    }
}

pub(crate) async fn effective_v3_roles(st: &AdminApiState, ctx: &StaffContext) -> Vec<String> {
    let mut roles: BTreeSet<String> = st
        .v3_session_roles
        .read()
        .get(&ctx.session_id)
        .cloned()
        .unwrap_or_else(|| ctx.role_names().into_iter().collect());

    let granted_db_roles: Vec<String> = sqlx::query_scalar(
        "SELECT role FROM staff_role_assignments \
         WHERE user_id = $1 AND revoked_at IS NULL AND granted_by IS NOT NULL",
    )
    .bind(ctx.user_id)
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();

    for r in granted_db_roles {
        if let Some(norm) = normalize_v3_role(&r) {
            roles.insert(norm.to_string());
        }
    }

    roles.into_iter().collect()
}

async fn require_v3_staff_session(
    st: &AdminApiState,
    headers: &HeaderMap,
    allowed_roles: &[&str],
    is_mutation: bool,
    fallback_audit_reason: Option<&str>,
) -> Result<(StaffContext, Vec<String>, String), AppError> {
    let (ctx, csrf_ok, header_reason) = extract_staff_context(st, headers)?;
    ctx.validate_session_freshness(Utc::now())?;

    let roles = effective_v3_roles(st, &ctx).await;
    if !allowed_roles.is_empty() && !allowed_roles.iter().any(|r| roles.iter().any(|cr| cr == r)) {
        return Err(AppError::forbidden(
            "forbidden",
            format!(
                "caller staff role does not have permission for this Back Office v3 endpoint (requires one of: {})",
                allowed_roles.join(", ")
            ),
        ));
    }

    let reason = header_reason
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .or_else(|| fallback_audit_reason.map(str::trim).filter(|s| !s.is_empty()))
        .unwrap_or("")
        .to_string();

    if is_mutation {
        if !csrf_ok {
            return Err(AppError::forbidden(
                "csrf_validation_failed",
                "valid X-CSRF-Token required on mutations",
            ));
        }
        let len = reason.chars().count();
        if !(8..=1000).contains(&len) {
            return Err(AppError::unprocessable(
                "audit_reason_required",
                "X-Audit-Reason or audit_reason (8-1000 chars) required on every staff mutation (BKO-005)",
            ));
        }
    }

    Ok((ctx, roles, reason))
}

fn has_any_role(roles: &[String], allowed: &[&str]) -> bool {
    allowed.iter().any(|r| roles.iter().any(|cr| cr == r))
}

fn ws_in_scope(ctx: &StaffContext, roles: &[String], workspace_id: Option<Uuid>) -> bool {
    let is_am_only = roles.iter().any(|r| r == "account_manager")
        && !has_any_role(
            roles,
            &[
                "super_admin",
                "founder",
                "operations",
                "finance",
                "support",
                "trust_safety",
                "moderation",
            ],
        );
    if !is_am_only {
        return true;
    }
    match workspace_id {
        Some(wid) => ctx.am_workspace_ids.contains(&wid),
        None => true,
    }
}

fn db_shipping_status_to_v3(db_status: &str) -> &'static str {
    match db_status {
        "quote_needed" => "awaiting_dhl_quote",
        "quote_ready" | "ready_to_ship" => "pending",
        "shipped" => "shipped",
        "delivered" => "delivered",
        "incident" => "issue",
        "cancelled" => "cancelled",
        _ => "pending",
    }
}

fn v3_shipping_status_to_db(raw: &str, has_quote: bool) -> Option<&'static str> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "awaiting_dhl_quote" | "quote_needed" => Some("quote_needed"),
        "pending" => Some(if has_quote { "ready_to_ship" } else { "quote_ready" }),
        "quote_ready" => Some("quote_ready"),
        "ready_to_ship" => Some("ready_to_ship"),
        "shipped" => Some("shipped"),
        "delivered" => Some("delivered"),
        "issue" | "incident" => Some("incident"),
        "cancelled" => Some("cancelled"),
        _ => None,
    }
}

fn decode_private_address_field(kek: &[u8; 32], raw: &[u8]) -> String {
    if raw.is_empty() {
        return String::new();
    }
    if let Ok(plain) = decrypt_field(kek, raw, b"creator_private_addresses") {
        if let Ok(s) = String::from_utf8(plain) {
            return s.trim().to_string();
        }
    }
    if let Ok(s) = String::from_utf8(raw.to_vec()) {
        if !s.chars().any(|c| c.is_control() && c != '\n' && c != '\t') {
            return s.trim().to_string();
        }
    }
    String::new()
}

async fn load_decrypted_creator_address(
    pool: &PgPool,
    kek: &[u8; 32],
    creator_id: Uuid,
) -> (Option<String>, Value) {
    let row = sqlx::query(
        "SELECT recipient_name_encrypted, street_line1_encrypted, street_line2_encrypted, \
         city_encrypted, postal_code_encrypted, country, phone_encrypted \
         FROM creator_private_addresses WHERE creator_id = $1",
    )
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    .ok()
    .flatten();

    let Some(a) = row else {
        return (None, Value::Null);
    };

    let recipient = decode_private_address_field(kek, &a.get::<Vec<u8>, _>("recipient_name_encrypted"));
    let street1 = decode_private_address_field(kek, &a.get::<Vec<u8>, _>("street_line1_encrypted"));
    let street2 = a
        .get::<Option<Vec<u8>>, _>("street_line2_encrypted")
        .map(|b| decode_private_address_field(kek, &b))
        .unwrap_or_default();
    let city = decode_private_address_field(kek, &a.get::<Vec<u8>, _>("city_encrypted"));
    let postal = decode_private_address_field(kek, &a.get::<Vec<u8>, _>("postal_code_encrypted"));
    let country = a.get::<String, _>("country").trim().to_string();
    let phone = decode_private_address_field(kek, &a.get::<Vec<u8>, _>("phone_encrypted"));

    let mut parts: Vec<String> = Vec::new();
    if !recipient.is_empty() {
        parts.push(recipient.clone());
    }
    if !street1.is_empty() {
        if !street2.is_empty() {
            parts.push(format!("{}, {}", street1, street2));
        } else {
            parts.push(street1.clone());
        }
    }
    let loc = format!("{} {} {}", postal, city, country)
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    if !loc.is_empty() {
        parts.push(loc);
    }
    if !phone.is_empty() {
        parts.push(format!("Tel {}", phone));
    }
    let formatted = if parts.is_empty() {
        None
    } else {
        Some(parts.join(" · "))
    };

    let detail = json!({
        "recipient_name": recipient,
        "street_line1": street1,
        "street_line2": street2,
        "city": city,
        "postal_code": postal,
        "country": country,
        "phone": phone,
    });

    (formatted, detail)
}

// ============================================================================
// 1. GET /admin/api/v3/ops
// ============================================================================

pub(crate) async fn get_v3_ops(State(st): State<AdminApiState>, headers: HeaderMap) -> Response {
    let (ctx, roles, _) = match require_v3_staff_session(&st, &headers, ALL_V3_STAFF_ROLES, false, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let p = &st.services.db.primary;
    let kek = &st.services.config.field_kek_bytes;
    let can_see_private_addresses = has_any_role(
        &roles,
        &["super_admin", "founder", "operations", "support", "trust_safety"],
    );

    // 1. Contact redaction flags
    let redaction_rows = sqlx::query(
        "SELECT f.id, f.thread_id, f.sender_id, su.email AS sender_email, su.display_name AS sender_name, \
         f.receiver_id, ru.email AS receiver_email, ru.display_name AS receiver_name, \
         f.campaign_id, c.title AS campaign_title, \
         f.workspace_id, w.name AS workspace_name, \
         f.full_message_text, f.flagged_text, f.detected_kinds, \
         f.reviewed_by, rev.display_name AS reviewed_by_name, f.reviewed_at, f.created_at \
         FROM contact_redaction_flags f \
         JOIN users su ON su.id = f.sender_id \
         LEFT JOIN users ru ON ru.id = f.receiver_id \
         LEFT JOIN campaigns c ON c.id = f.campaign_id \
         LEFT JOIN workspaces w ON w.id = f.workspace_id \
         LEFT JOIN users rev ON rev.id = f.reviewed_by \
         ORDER BY f.created_at DESC LIMIT 100",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let redaction_flags: Vec<Value> = redaction_rows
        .into_iter()
        .filter(|r| ws_in_scope(&ctx, &roles, r.get("workspace_id")))
        .map(|r| {
            let reviewed_at: Option<DateTime<Utc>> = r.get("reviewed_at");
            json!({
                "id": r.get::<Uuid, _>("id"),
                "thread_id": r.get::<Option<Uuid>, _>("thread_id"),
                "sender_id": r.get::<Uuid, _>("sender_id"),
                "sender_email": r.get::<String, _>("sender_email"),
                "sender_name": r.get::<String, _>("sender_name"),
                "receiver_id": r.get::<Option<Uuid>, _>("receiver_id"),
                "receiver_email": r.get::<Option<String>, _>("receiver_email"),
                "receiver_name": r.get::<Option<String>, _>("receiver_name"),
                "campaign_id": r.get::<Option<Uuid>, _>("campaign_id"),
                "campaign_title": r.get::<Option<String>, _>("campaign_title"),
                "workspace_id": r.get::<Option<Uuid>, _>("workspace_id"),
                "workspace_name": r.get::<Option<String>, _>("workspace_name"),
                "full_message_text": r.get::<String, _>("full_message_text"),
                "flagged_text": r.get::<String, _>("flagged_text"),
                "detected_kinds": r.get::<Vec<String>, _>("detected_kinds"),
                "reviewed": reviewed_at.is_some(),
                "reviewed_by": r.get::<Option<Uuid>, _>("reviewed_by"),
                "reviewed_by_name": r.get::<Option<String>, _>("reviewed_by_name"),
                "reviewed_at": reviewed_at,
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // 2. Community posts containing links
    let link_rows = sqlx::query(
        "SELECT cp.id, cp.author_creator_id, cr.user_id AS author_user_id, cr.short_name AS author_name, \
         u.email AS author_email, cp.title, cp.body_masked, cp.category, cp.post_kind, cp.niche_topic, \
         cp.contains_link, cp.link_moderation_status, cp.link_reviewed_by, \
         rev.display_name AS link_reviewed_by_name, cp.link_reviewed_at, cp.created_at \
         FROM community_posts cp \
         JOIN creator_profiles cr ON cr.id = cp.author_creator_id \
         JOIN users u ON u.id = cr.user_id \
         LEFT JOIN users rev ON rev.id = cp.link_reviewed_by \
         WHERE cp.contains_link = true \
         ORDER BY CASE WHEN cp.link_moderation_status = 'pending' THEN 0 ELSE 1 END, cp.created_at DESC \
         LIMIT 100",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let pending_community_links: Vec<Value> = link_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "author_creator_id": r.get::<Uuid, _>("author_creator_id"),
                "author_user_id": r.get::<Uuid, _>("author_user_id"),
                "author_name": r.get::<String, _>("author_name"),
                "author_email": r.get::<String, _>("author_email"),
                "title": r.get::<String, _>("title"),
                "body": r.get::<String, _>("body_masked"),
                "category": r.get::<String, _>("category"),
                "post_kind": r.get::<String, _>("post_kind"),
                "niche_topic": r.get::<String, _>("niche_topic"),
                "contains_link": r.get::<bool, _>("contains_link"),
                "link_moderation_status": r.get::<String, _>("link_moderation_status"),
                "link_reviewed_by": r.get::<Option<Uuid>, _>("link_reviewed_by"),
                "link_reviewed_by_name": r.get::<Option<String>, _>("link_reviewed_by_name"),
                "link_reviewed_at": r.get::<Option<DateTime<Utc>>, _>("link_reviewed_at"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // 3. Shipping queue: shipping_tasks + campaigns where requires_shipping = true
    let task_rows = sqlx::query(
        "SELECT s.id AS task_id, s.workspace_id, w.name AS workspace_name, s.job_id, \
         c.id AS campaign_id, c.title AS campaign_title, \
         c.product_reference_url, c.shipping_pickup_address, c.shipping_package_weight_grams, \
         c.shipping_package_dimensions, c.shipping_dhl_quote_minor, \
         s.status, COALESCE(s.carrier, 'DHL') AS carrier, \
         COALESCE(s.tracking_number, '') AS tracking_number, \
         COALESCE(s.tracking_url, '') AS tracking_url, \
         s.dhl_quote_minor, s.quoted_cost_minor, s.currency, \
         s.issue_reason, s.issue_flagged_at, s.brand_issue_notified, \
         s.brand_issue_approved_by, appr.display_name AS brand_issue_approved_by_name, \
         s.brand_issue_approved_at, s.shipped_at, s.delivered_at, s.created_at, \
         j.creator_shipping_opted_in, j.creator_shipping_address_confirmed_at, \
         cp.id AS creator_id, cp.user_id AS creator_user_id, cp.short_name AS creator_name, \
         cp.country AS creator_country, cp.vetted_for_shipping, \
         (SELECT COUNT(*) FROM jobs jj WHERE jj.creator_id = cp.id AND jj.status IN ('approved','paid')) AS completed_jobs, \
         (SELECT COUNT(*) FROM jobs jj WHERE jj.creator_id = cp.id) AS total_jobs, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = s.job_id AND m.kind = 'm2' AND m.status IN ('funded','released')) AS m2_funded \
         FROM shipping_tasks s \
         JOIN jobs j ON j.id = s.job_id \
         JOIN campaigns c ON c.id = j.campaign_id \
         JOIN workspaces w ON w.id = s.workspace_id \
         JOIN creator_profiles cp ON cp.id = j.creator_id \
         LEFT JOIN users appr ON appr.id = s.brand_issue_approved_by \
         ORDER BY s.created_at DESC LIMIT 100",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let mut shipping_queue: Vec<Value> = Vec::new();
    let mut covered_campaign_ids: HashSet<Uuid> = HashSet::new();

    for r in task_rows {
        let wid: Uuid = r.get("workspace_id");
        if !ws_in_scope(&ctx, &roles, Some(wid)) {
            continue;
        }
        let cid: Uuid = r.get("campaign_id");
        covered_campaign_ids.insert(cid);
        let creator_id: Uuid = r.get("creator_id");
        let db_status: String = r.get("status");
        let task_dhl: i64 = r.get("dhl_quote_minor");
        let quoted_cost: Option<i64> = r.get("quoted_cost_minor");
        let camp_dhl: i64 = r.get("shipping_dhl_quote_minor");
        let effective_dhl_quote = if task_dhl > 0 {
            task_dhl
        } else if let Some(q) = quoted_cost.filter(|v| *v > 0) {
            q
        } else {
            camp_dhl
        };

        let (creator_shipping_address, creator_shipping_address_detail) = if can_see_private_addresses {
            load_decrypted_creator_address(p, kek, creator_id).await
        } else {
            (Some("Restricted to Ops / Support / Admin".to_string()), Value::Null)
        };

        shipping_queue.push(json!({
            "task_id": r.get::<Uuid, _>("task_id"),
            "has_shipping_task": true,
            "workspace_id": wid,
            "workspace_name": r.get::<String, _>("workspace_name"),
            "campaign_id": cid,
            "campaign_title": r.get::<String, _>("campaign_title"),
            "job_id": r.get::<Uuid, _>("job_id"),
            "product_reference_url": r.get::<String, _>("product_reference_url"),
            "shipping_pickup_address": r.get::<String, _>("shipping_pickup_address"),
            "shipping_package_weight_grams": r.get::<Option<i32>, _>("shipping_package_weight_grams"),
            "shipping_package_dimensions": r.get::<String, _>("shipping_package_dimensions"),
            "dhl_quote_minor": effective_dhl_quote,
            "currency": r.get::<String, _>("currency").trim().to_string(),
            "creator_id": creator_id,
            "creator_user_id": r.get::<Uuid, _>("creator_user_id"),
            "creator_name": r.get::<String, _>("creator_name"),
            "creator_country": r.get::<String, _>("creator_country").trim().to_string(),
            "creator_shipping_address": creator_shipping_address,
            "creator_shipping_address_detail": creator_shipping_address_detail,
            "creator_shipping_opted_in": r.get::<bool, _>("creator_shipping_opted_in"),
            "creator_shipping_address_confirmed_at": r.get::<Option<DateTime<Utc>>, _>("creator_shipping_address_confirmed_at"),
            "vetted_for_shipping": r.get::<bool, _>("vetted_for_shipping"),
            "creator_completed_jobs": r.get::<i64, _>("completed_jobs"),
            "creator_total_jobs": r.get::<i64, _>("total_jobs"),
            "status": db_shipping_status_to_v3(&db_status),
            "db_status": db_status,
            "carrier": r.get::<String, _>("carrier"),
            "tracking_number": r.get::<String, _>("tracking_number"),
            "tracking_url": r.get::<String, _>("tracking_url"),
            "issue_reason": r.get::<String, _>("issue_reason"),
            "issue_flagged_at": r.get::<Option<DateTime<Utc>>, _>("issue_flagged_at"),
            "brand_issue_notified": r.get::<bool, _>("brand_issue_notified"),
            "brand_issue_approved_by": r.get::<Option<Uuid>, _>("brand_issue_approved_by"),
            "brand_issue_approved_by_name": r.get::<Option<String>, _>("brand_issue_approved_by_name"),
            "brand_issue_approved_at": r.get::<Option<DateTime<Utc>>, _>("brand_issue_approved_at"),
            "m2_funded": r.get::<bool, _>("m2_funded"),
            "shipped_at": r.get::<Option<DateTime<Utc>>, _>("shipped_at"),
            "delivered_at": r.get::<Option<DateTime<Utc>>, _>("delivered_at"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        }));
    }

    // Include Stage-1 / pre-task campaigns with requires_shipping = true
    let ship_campaigns = sqlx::query(
        "SELECT c.id AS campaign_id, c.workspace_id, w.name AS workspace_name, c.title AS campaign_title, \
         c.product_reference_url, c.shipping_pickup_address, c.shipping_package_weight_grams, \
         c.shipping_package_dimensions, c.shipping_dhl_quote_minor, c.currency, c.created_at, \
         j.id AS job_id, j.creator_shipping_opted_in, j.creator_shipping_address_confirmed_at, \
         cp.id AS creator_id, cp.user_id AS creator_user_id, cp.short_name AS creator_name, \
         cp.country AS creator_country, cp.vetted_for_shipping, \
         COALESCE((SELECT COUNT(*) FROM jobs jj WHERE jj.creator_id = cp.id AND jj.status IN ('approved','paid')), 0) AS completed_jobs, \
         COALESCE((SELECT COUNT(*) FROM jobs jj WHERE jj.creator_id = cp.id), 0) AS total_jobs \
         FROM campaigns c \
         JOIN workspaces w ON w.id = c.workspace_id \
         LEFT JOIN LATERAL ( \
           SELECT id, creator_id, creator_shipping_opted_in, creator_shipping_address_confirmed_at \
           FROM jobs WHERE campaign_id = c.id ORDER BY created_at DESC LIMIT 1 \
         ) j ON true \
         LEFT JOIN creator_profiles cp ON cp.id = j.creator_id \
         WHERE c.requires_shipping = true \
         ORDER BY c.created_at DESC LIMIT 60",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    for r in ship_campaigns {
        let cid: Uuid = r.get("campaign_id");
        if covered_campaign_ids.contains(&cid) {
            continue;
        }
        let wid: Uuid = r.get("workspace_id");
        if !ws_in_scope(&ctx, &roles, Some(wid)) {
            continue;
        }
        let creator_id: Option<Uuid> = r.get("creator_id");
        let (creator_shipping_address, creator_shipping_address_detail) = match creator_id {
            Some(crid) if can_see_private_addresses => load_decrypted_creator_address(p, kek, crid).await,
            Some(_) => (Some("Restricted to Ops / Support / Admin".to_string()), Value::Null),
            None => (None, Value::Null),
        };
        let dhl_quote: i64 = r.get("shipping_dhl_quote_minor");
        let status_v3 = if dhl_quote > 0 { "pending" } else { "awaiting_dhl_quote" };

        shipping_queue.push(json!({
            "task_id": cid,
            "has_shipping_task": false,
            "workspace_id": wid,
            "workspace_name": r.get::<String, _>("workspace_name"),
            "campaign_id": cid,
            "campaign_title": r.get::<String, _>("campaign_title"),
            "job_id": r.get::<Option<Uuid>, _>("job_id"),
            "product_reference_url": r.get::<String, _>("product_reference_url"),
            "shipping_pickup_address": r.get::<String, _>("shipping_pickup_address"),
            "shipping_package_weight_grams": r.get::<Option<i32>, _>("shipping_package_weight_grams"),
            "shipping_package_dimensions": r.get::<String, _>("shipping_package_dimensions"),
            "dhl_quote_minor": dhl_quote,
            "currency": r.get::<String, _>("currency").trim().to_string(),
            "creator_id": creator_id,
            "creator_user_id": r.get::<Option<Uuid>, _>("creator_user_id"),
            "creator_name": r.get::<Option<String>, _>("creator_name"),
            "creator_country": r.get::<Option<String>, _>("creator_country").map(|s| s.trim().to_string()),
            "creator_shipping_address": creator_shipping_address,
            "creator_shipping_address_detail": creator_shipping_address_detail,
            "creator_shipping_opted_in": r.get::<Option<bool>, _>("creator_shipping_opted_in").unwrap_or(false),
            "creator_shipping_address_confirmed_at": r.get::<Option<DateTime<Utc>>, _>("creator_shipping_address_confirmed_at"),
            "vetted_for_shipping": r.get::<Option<bool>, _>("vetted_for_shipping").unwrap_or(true),
            "creator_completed_jobs": r.get::<i64, _>("completed_jobs"),
            "creator_total_jobs": r.get::<i64, _>("total_jobs"),
            "status": status_v3,
            "db_status": if dhl_quote > 0 { "quote_ready" } else { "quote_needed" },
            "carrier": "DHL",
            "tracking_number": "",
            "tracking_url": "",
            "issue_reason": "",
            "issue_flagged_at": Value::Null,
            "brand_issue_notified": false,
            "brand_issue_approved_by": Value::Null,
            "brand_issue_approved_by_name": Value::Null,
            "brand_issue_approved_at": Value::Null,
            "m2_funded": false,
            "shipped_at": Value::Null,
            "delivered_at": Value::Null,
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        }));
    }

    // 4. Stars summary: creators + recent dyna_star_awards + creator_challenges
    let award_rows = sqlx::query(
        "SELECT a.id, a.creator_id, cp.short_name AS creator_name, a.points, a.reason, \
         a.awarded_by, COALESCE(u.display_name, 'Dynamisia Staff') AS awarded_by_name, a.created_at \
         FROM dyna_star_awards a \
         JOIN creator_profiles cp ON cp.id = a.creator_id \
         LEFT JOIN users u ON u.id = a.awarded_by \
         ORDER BY a.created_at DESC LIMIT 120",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let mut awards_by_creator: HashMap<Uuid, Vec<Value>> = HashMap::new();
    let mut recent_awards: Vec<Value> = Vec::new();
    for r in award_rows {
        let crid: Uuid = r.get("creator_id");
        let item = json!({
            "id": r.get::<Uuid, _>("id"),
            "creator_id": crid,
            "creator_name": r.get::<String, _>("creator_name"),
            "points": r.get::<i32, _>("points"),
            "reason": r.get::<String, _>("reason"),
            "awarded_by": r.get::<Option<Uuid>, _>("awarded_by"),
            "awarded_by_name": r.get::<String, _>("awarded_by_name"),
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        });
        let entry = awards_by_creator.entry(crid).or_default();
        if entry.len() < 5 {
            entry.push(item.clone());
        }
        if recent_awards.len() < 40 {
            recent_awards.push(item);
        }
    }

    let creator_rows = sqlx::query(
        "SELECT cp.id AS creator_id, cp.user_id, cp.short_name, u.email, cp.skill_level, \
         cp.vetted_for_shipping, \
         (SELECT COUNT(*) FROM jobs j WHERE j.creator_id = cp.id AND j.status IN ('approved','paid')) AS completed_jobs, \
         COALESCE((SELECT SUM(t.stars_reward) FROM creator_academy_progress cap JOIN academy_tracks t ON t.id = cap.track_id WHERE cap.creator_id = cp.id AND cap.completed_lessons >= t.lessons_count), 0)::bigint AS academy_stars, \
         COALESCE((SELECT SUM(ch.stars_reward) FROM creator_challenge_entries ce JOIN creator_challenges ch ON ch.id = ce.challenge_id WHERE ce.creator_id = cp.id), 0)::bigint AS challenge_stars, \
         COALESCE((SELECT SUM(a.points) FROM dyna_star_awards a WHERE a.creator_id = cp.id), 0)::bigint AS awarded_stars \
         FROM creator_profiles cp \
         JOIN users u ON u.id = cp.user_id \
         ORDER BY cp.short_name ASC LIMIT 100",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let creators_stars: Vec<Value> = creator_rows
        .into_iter()
        .map(|r| {
            let crid: Uuid = r.get("creator_id");
            let academy_stars: i64 = r.get("academy_stars");
            let challenge_stars: i64 = r.get("challenge_stars");
            let awarded_stars: i64 = r.get("awarded_stars");
            let total_stars = academy_stars + challenge_stars + awarded_stars;
            json!({
                "creator_id": crid,
                "user_id": r.get::<Uuid, _>("user_id"),
                "short_name": r.get::<String, _>("short_name"),
                "email": r.get::<String, _>("email"),
                "skill_level": r.get::<String, _>("skill_level"),
                "vetted_for_shipping": r.get::<bool, _>("vetted_for_shipping"),
                "completed_jobs": r.get::<i64, _>("completed_jobs"),
                "academy_stars": academy_stars,
                "challenge_stars": challenge_stars,
                "awarded_stars": awarded_stars,
                "total_stars": total_stars,
                "recent_awards": awards_by_creator.remove(&crid).unwrap_or_default(),
            })
        })
        .collect();

    let challenge_rows = sqlx::query(
        "SELECT ch.id, ch.title, ch.brief_summary, ch.niche, ch.stars_reward, ch.ends_at, ch.status, ch.created_at, \
         (SELECT COUNT(*) FROM creator_challenge_entries e WHERE e.challenge_id = ch.id) AS entries_count \
         FROM creator_challenges ch \
         ORDER BY ch.created_at DESC LIMIT 60",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let challenges: Vec<Value> = challenge_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "title": r.get::<String, _>("title"),
                "brief_summary": r.get::<String, _>("brief_summary"),
                "niche": r.get::<String, _>("niche"),
                "stars_reward": r.get::<i32, _>("stars_reward"),
                "ends_at": r.get::<DateTime<Utc>, _>("ends_at"),
                "status": r.get::<String, _>("status"),
                "entries_count": r.get::<i64, _>("entries_count"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // 5. Alert routes (WhatsApp / SMS / Phone)
    let route_rows = sqlx::query(
        "SELECT r.id, r.channel, r.destination, r.enabled, r.updated_by, \
         u.display_name AS updated_by_name, r.updated_at \
         FROM platform_alert_routes r \
         LEFT JOIN users u ON u.id = r.updated_by \
         ORDER BY CASE r.channel WHEN 'whatsapp' THEN 1 WHEN 'sms' THEN 2 ELSE 3 END",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let alert_routes: Vec<Value> = route_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "channel": r.get::<String, _>("channel"),
                "destination": r.get::<String, _>("destination"),
                "enabled": r.get::<bool, _>("enabled"),
                "updated_by": r.get::<Option<Uuid>, _>("updated_by"),
                "updated_by_name": r.get::<Option<String>, _>("updated_by_name"),
                "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
            })
        })
        .collect();

    // 6. Active staff role assignments
    let staff_rows = sqlx::query(
        "SELECT sra.id, sra.user_id, u.email, u.display_name, sra.role, \
         sra.granted_by, g.display_name AS granted_by_name, sra.created_at \
         FROM staff_role_assignments sra \
         JOIN users u ON u.id = sra.user_id \
         LEFT JOIN users g ON g.id = sra.granted_by \
         WHERE sra.revoked_at IS NULL \
         ORDER BY u.email ASC, sra.role ASC LIMIT 200",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let staff_roles: Vec<Value> = staff_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "user_id": r.get::<Uuid, _>("user_id"),
                "email": r.get::<String, _>("email"),
                "display_name": r.get::<String, _>("display_name"),
                "role": r.get::<String, _>("role"),
                "granted_by": r.get::<Option<Uuid>, _>("granted_by"),
                "granted_by_name": r.get::<Option<String>, _>("granted_by_name"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // 7. Community groups (public & private) and community post/comment reports
    let can_view_community_mod = has_any_role(&roles, COMMUNITY_MODERATION_ROLES);
    let (community_groups, _) = if can_view_community_mod {
        load_all_community_groups(p).await
    } else {
        (Vec::new(), 0)
    };
    let (community_reports, _) = if can_view_community_mod {
        load_all_community_reports(p).await
    } else {
        (Vec::new(), 0)
    };

    Json(json!({
        "caller_roles": roles,
        "redaction_flags": redaction_flags,
        "pending_community_links": pending_community_links,
        "shipping_queue": shipping_queue,
        "stars_summary": {
            "creators": creators_stars,
            "recent_awards": recent_awards,
            "challenges": challenges,
        },
        "alert_routes": alert_routes,
        "staff_roles": staff_roles,
        "community_groups": community_groups,
        "community_reports": community_reports,
    }))
    .into_response()
}

// ============================================================================
// 2. POST /admin/api/v3/stars/award
// ============================================================================

#[derive(Deserialize)]
pub(crate) struct AwardStarsReq {
    pub creator_id: Uuid,
    pub points: i32,
    pub reason: String,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_award_stars(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<AwardStarsReq>,
) -> Response {
    let fallback_reason = req.audit_reason.clone().or_else(|| {
        let trimmed = req.reason.trim();
        if !trimmed.is_empty() {
            Some(format!("Award Dyna Stars: {}", trimmed))
        } else {
            None
        }
    });
    let (ctx, roles, audit_reason) = match require_v3_staff_session(
        &st,
        &headers,
        &["super_admin", "stars_admin", "founder"],
        true,
        fallback_reason.as_deref(),
    )
    .await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    if req.points == 0 || req.points.abs() > 10_000 {
        return error_response(AppError::unprocessable(
            "invalid_points",
            "points must be non-zero and within +/-10,000",
        ));
    }
    let reason_clean = req.reason.trim();
    if reason_clean.is_empty() {
        return error_response(AppError::unprocessable(
            "reason_required",
            "reason is required when delegating Dyna Stars",
        ));
    }

    let p = &st.services.db.primary;
    let creator_row = match sqlx::query(
        "SELECT id, user_id, short_name FROM creator_profiles WHERE id = $1",
    )
    .bind(req.creator_id)
    .fetch_optional(p)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("creator profile not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let creator_user_id: Uuid = creator_row.get("user_id");
    let creator_name: String = creator_row.get("short_name");
    let award_id = new_uuid_v7();

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO dyna_star_awards (id, creator_id, points, reason, awarded_by) \
         VALUES ($1, $2, $3, $4, $5)",
    )
    .bind(award_id)
    .bind(req.creator_id)
    .bind(req.points)
    .bind(reason_clean)
    .bind(ctx.user_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let notif_title = if req.points > 0 {
        format!("You earned {} Dyna Stars", req.points)
    } else {
        format!("Dyna Stars adjustment ({})", req.points)
    };
    let notif_body = format!(
        "Dynamisia awarded {} Dyna Stars to your Grow profile: {}",
        req.points, reason_clean
    );
    let _ = sqlx::query(
        "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
         VALUES ($1, $2, 'dyna_stars_awarded', $3, $4, '#/creator/grow')",
    )
    .bind(new_uuid_v7())
    .bind(creator_user_id)
    .bind(&notif_title)
    .bind(&notif_body)
    .execute(&mut *tx)
    .await;

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: roles,
            process_name: None,
            action: "stars.award".into(),
            target_type: "creator_profile".into(),
            target_id: req.creator_id.to_string(),
            reason_code: Some("dyna_stars_award".into()),
            audit_reason: Some(audit_reason),
            before_state: None,
            after_state: Some(json!({
                "award_id": award_id,
                "creator_id": req.creator_id,
                "creator_name": creator_name,
                "points": req.points,
                "reason": reason_clean,
            })),
        },
    )
    .await;

    let total_stars: i64 = sqlx::query_scalar(
        "SELECT \
         COALESCE((SELECT SUM(t.stars_reward) FROM creator_academy_progress cap JOIN academy_tracks t ON t.id = cap.track_id WHERE cap.creator_id = $1 AND cap.completed_lessons >= t.lessons_count), 0)::bigint + \
         COALESCE((SELECT SUM(ch.stars_reward) FROM creator_challenge_entries ce JOIN creator_challenges ch ON ch.id = ce.challenge_id WHERE ce.creator_id = $1), 0)::bigint + \
         COALESCE((SELECT SUM(a.points) FROM dyna_star_awards a WHERE a.creator_id = $1), 0)::bigint",
    )
    .bind(req.creator_id)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(i64::from(req.points));

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = st.sse_tx.send(
        json!({
            "event": "stars.awarded",
            "creator_id": req.creator_id,
            "points": req.points,
            "total_stars": total_stars
        })
        .to_string(),
    );

    (
        StatusCode::CREATED,
        Json(json!({
            "award_id": award_id,
            "creator_id": req.creator_id,
            "creator_name": creator_name,
            "points": req.points,
            "reason": reason_clean,
            "total_stars": total_stars,
        })),
    )
        .into_response()
}

// ============================================================================
// 3. POST /admin/api/v3/challenges
// ============================================================================

fn default_days_open() -> i64 {
    14
}

#[derive(Deserialize)]
pub(crate) struct CreateChallengeReq {
    pub title: String,
    pub brief_summary: String,
    pub niche: String,
    pub stars_reward: i32,
    #[serde(default = "default_days_open")]
    pub days_open: i64,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_create_challenge(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateChallengeReq>,
) -> Response {
    let fallback_reason = req
        .audit_reason
        .clone()
        .or_else(|| Some(format!("Create creator challenge: {}", req.title.trim())));
    let (ctx, roles, audit_reason) = match require_v3_staff_session(
        &st,
        &headers,
        &["super_admin", "stars_admin", "operations", "founder"],
        true,
        fallback_reason.as_deref(),
    )
    .await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let title = req.title.trim();
    let brief_summary = req.brief_summary.trim();
    let niche = req.niche.trim();
    if title.is_empty() || brief_summary.is_empty() || niche.is_empty() {
        return error_response(AppError::unprocessable(
            "missing_fields",
            "title, brief_summary, and niche are required",
        ));
    }
    if req.stars_reward < 0 || req.stars_reward > 5000 {
        return error_response(AppError::unprocessable(
            "invalid_stars_reward",
            "stars_reward must be between 0 and 5000",
        ));
    }
    if !(1..=365).contains(&req.days_open) {
        return error_response(AppError::unprocessable(
            "invalid_days_open",
            "days_open must be between 1 and 365 days",
        ));
    }

    let id = new_uuid_v7();
    let ends_at = Utc::now() + Duration::days(req.days_open);
    let p = &st.services.db.primary;

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO creator_challenges (id, title, brief_summary, niche, stars_reward, ends_at, status) \
         VALUES ($1, $2, $3, $4, $5, $6, 'open')",
    )
    .bind(id)
    .bind(title)
    .bind(brief_summary)
    .bind(niche)
    .bind(req.stars_reward)
    .bind(ends_at)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: roles,
            process_name: None,
            action: "challenge.create".into(),
            target_type: "creator_challenge".into(),
            target_id: id.to_string(),
            reason_code: Some("creator_challenge_create".into()),
            audit_reason: Some(audit_reason),
            before_state: None,
            after_state: Some(json!({
                "id": id,
                "title": title,
                "niche": niche,
                "stars_reward": req.stars_reward,
                "ends_at": ends_at,
                "status": "open",
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = st.sse_tx.send(
        json!({ "event": "challenge.created", "challenge_id": id, "title": title }).to_string(),
    );

    (
        StatusCode::CREATED,
        Json(json!({
            "id": id,
            "title": title,
            "brief_summary": brief_summary,
            "niche": niche,
            "stars_reward": req.stars_reward,
            "ends_at": ends_at,
            "status": "open",
        })),
    )
        .into_response()
}

// ============================================================================
// 4. POST /admin/api/v3/community/links/:post_id/decide
// ============================================================================

#[derive(Deserialize)]
pub(crate) struct DecideCommunityLinkReq {
    pub decision: String, // "approved" | "rejected"
    #[serde(default)]
    pub note: Option<String>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_decide_community_link(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(post_id): Path<Uuid>,
    Json(req): Json<DecideCommunityLinkReq>,
) -> Response {
    let decision = req.decision.trim().to_ascii_lowercase();
    let fallback_reason = req.audit_reason.clone().or_else(|| {
        Some(format!(
            "Community link moderation decision ({}) for post {}",
            decision, post_id
        ))
    });
    let (ctx, roles, audit_reason) = match require_v3_staff_session(
        &st,
        &headers,
        &["super_admin", "moderation", "trust_safety", "operations", "founder"],
        true,
        fallback_reason.as_deref(),
    )
    .await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    if !matches!(decision.as_str(), "approved" | "rejected") {
        return error_response(AppError::unprocessable(
            "invalid_decision",
            "decision must be 'approved' or 'rejected'",
        ));
    }

    let p = &st.services.db.primary;
    let post_row = match sqlx::query(
        "SELECT cp.id, cp.title, cp.link_moderation_status, cr.user_id AS author_user_id \
         FROM community_posts cp \
         JOIN creator_profiles cr ON cr.id = cp.author_creator_id \
         WHERE cp.id = $1",
    )
    .bind(post_id)
    .fetch_optional(p)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("community post not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let post_title: String = post_row.get("title");
    let prev_status: String = post_row.get("link_moderation_status");
    let author_user_id: Uuid = post_row.get("author_user_id");
    let note_clean = req.note.as_deref().map(str::trim).unwrap_or("");

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "UPDATE community_posts \
         SET link_moderation_status = $1, link_reviewed_by = $2, link_reviewed_at = now() \
         WHERE id = $3",
    )
    .bind(&decision)
    .bind(ctx.user_id)
    .bind(post_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let notif_title = if decision == "approved" {
        "Your community post link was approved".to_string()
    } else {
        "Your community post link was not approved".to_string()
    };
    let notif_body = if note_clean.is_empty() {
        format!(
            "Moderation marked your post \"{}\" as {}.",
            post_title, decision
        )
    } else {
        format!(
            "Moderation marked your post \"{}\" as {}. Note: {}",
            post_title, decision, note_clean
        )
    };
    let _ = sqlx::query(
        "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
         VALUES ($1, $2, 'community_link_moderation', $3, $4, '#/creator/community')",
    )
    .bind(new_uuid_v7())
    .bind(author_user_id)
    .bind(&notif_title)
    .bind(&notif_body)
    .execute(&mut *tx)
    .await;

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: roles,
            process_name: None,
            action: format!("community.link.{}", decision),
            target_type: "community_post".into(),
            target_id: post_id.to_string(),
            reason_code: Some("community_link_moderation".into()),
            audit_reason: Some(audit_reason),
            before_state: Some(json!({ "link_moderation_status": prev_status })),
            after_state: Some(json!({
                "link_moderation_status": decision,
                "note": note_clean,
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = st.sse_tx.send(
        json!({ "event": "community.link_decided", "post_id": post_id, "decision": decision })
            .to_string(),
    );

    Json(json!({
        "post_id": post_id,
        "decision": decision,
        "link_moderation_status": decision,
        "note": note_clean,
    }))
    .into_response()
}

// ============================================================================
// 5. POST /admin/api/v3/shipping/:task_id/manage
// ============================================================================

#[derive(Deserialize)]
pub(crate) struct ManageShippingReq {
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub dhl_quote_minor: Option<i64>,
    #[serde(default)]
    pub tracking_number: Option<String>,
    #[serde(default)]
    pub tracking_url: Option<String>,
    #[serde(default)]
    pub carrier: Option<String>,
    #[serde(default)]
    pub issue_reason: Option<String>,
    #[serde(default)]
    pub notify_creator_message: Option<String>,
    #[serde(default)]
    pub approve_notify_brand_issue: Option<bool>,
    #[serde(default)]
    pub vet_creator_for_shipping: Option<bool>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_manage_shipping(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(task_id): Path<Uuid>,
    Json(req): Json<ManageShippingReq>,
) -> Response {
    let fallback_reason = req
        .audit_reason
        .clone()
        .or_else(|| Some(format!("Back Office shipping management update for {}", task_id)));
    let (ctx, roles, audit_reason) = match require_v3_staff_session(
        &st,
        &headers,
        &["super_admin", "operations", "support", "founder"],
        true,
        fallback_reason.as_deref(),
    )
    .await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    if let Some(q) = req.dhl_quote_minor {
        if q < 0 {
            return error_response(AppError::unprocessable(
                "invalid_dhl_quote",
                "dhl_quote_minor must be non-negative",
            ));
        }
    }

    let p = &st.services.db.primary;
    let task_opt = match sqlx::query(
        "SELECT s.id AS task_id, s.workspace_id, s.job_id, s.status, \
         s.dhl_quote_minor, s.quoted_cost_minor, COALESCE(s.carrier, 'DHL') AS carrier, \
         COALESCE(s.tracking_number, '') AS tracking_number, \
         COALESCE(s.tracking_url, '') AS tracking_url, \
         s.issue_reason, s.issue_flagged_at, s.brand_issue_notified, \
         c.id AS campaign_id, c.title AS campaign_title, c.created_by AS campaign_created_by, \
         cp.id AS creator_id, cp.user_id AS creator_user_id, cp.vetted_for_shipping \
         FROM shipping_tasks s \
         JOIN jobs j ON j.id = s.job_id \
         JOIN campaigns c ON c.id = j.campaign_id \
         JOIN creator_profiles cp ON cp.id = j.creator_id \
         WHERE s.id = $1",
    )
    .bind(task_id)
    .fetch_optional(p)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    // Fallback: Stage-1 / pre-task campaign with requires_shipping = true referenced by campaign_id
    if task_opt.is_none() {
        let camp_opt = match sqlx::query(
            "SELECT c.id AS campaign_id, c.workspace_id, c.title AS campaign_title, \
             c.shipping_dhl_quote_minor, \
             j.creator_id, cp.user_id AS creator_user_id, cp.vetted_for_shipping \
             FROM campaigns c \
             LEFT JOIN LATERAL (SELECT creator_id FROM jobs WHERE campaign_id = c.id ORDER BY created_at DESC LIMIT 1) j ON true \
             LEFT JOIN creator_profiles cp ON cp.id = j.creator_id \
             WHERE c.id = $1 AND c.requires_shipping = true",
        )
        .bind(task_id)
        .fetch_optional(p)
        .await
        {
            Ok(r) => r,
            Err(e) => return error_response(AppError::internal(e.to_string())),
        };

        let Some(camp) = camp_opt else {
            return error_response(AppError::not_found("shipping task not found"));
        };

        let campaign_id: Uuid = camp.get("campaign_id");
        let campaign_title: String = camp.get("campaign_title");
        let prev_quote: i64 = camp.get("shipping_dhl_quote_minor");
        let creator_id: Option<Uuid> = camp.get("creator_id");
        let creator_user_id: Option<Uuid> = camp.get("creator_user_id");
        let mut vetted_val = camp.get::<Option<bool>, _>("vetted_for_shipping").unwrap_or(true);
        let next_quote = req.dhl_quote_minor.unwrap_or(prev_quote);

        let mut tx = match p.begin().await {
            Ok(t) => t,
            Err(e) => return error_response(AppError::internal(e.to_string())),
        };

        if let Some(q) = req.dhl_quote_minor {
            if let Err(e) = sqlx::query(
                "UPDATE campaigns \
                 SET shipping_dhl_quote_minor = $1, shipping_dhl_quoted_at = now(), \
                     shipping_dhl_quoted_by = $2, updated_at = now() \
                 WHERE id = $3",
            )
            .bind(q)
            .bind(ctx.user_id)
            .bind(campaign_id)
            .execute(&mut *tx)
            .await
            {
                return error_response(AppError::internal(e.to_string()));
            }
        }

        if let (Some(vet), Some(crid)) = (req.vet_creator_for_shipping, creator_id) {
            vetted_val = vet;
            let _ = sqlx::query(
                "UPDATE creator_profiles SET vetted_for_shipping = $1, updated_at = now() WHERE id = $2",
            )
            .bind(vet)
            .bind(crid)
            .execute(&mut *tx)
            .await;
        }

        let mut creator_notified = false;
        if let (Some(msg), Some(cuid)) = (
            req.notify_creator_message
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty()),
            creator_user_id,
        ) {
            let _ = sqlx::query(
                "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
                 VALUES ($1, $2, 'shipping_ops_message', $3, $4, '#/creator/campaigns')",
            )
            .bind(new_uuid_v7())
            .bind(cuid)
            .bind(format!("Shipping update · {}", campaign_title))
            .bind(msg)
            .execute(&mut *tx)
            .await;
            creator_notified = true;
        }

        let _ = append_audit_event(
            &mut tx,
            &AuditEventInput {
                actor_user_id: Some(ctx.user_id),
                actor_roles_snapshot: roles,
                process_name: None,
                action: "shipping.v3_campaign_manage".into(),
                target_type: "campaign".into(),
                target_id: campaign_id.to_string(),
                reason_code: Some("shipping_fulfilment".into()),
                audit_reason: Some(audit_reason),
                before_state: Some(json!({ "shipping_dhl_quote_minor": prev_quote })),
                after_state: Some(json!({
                    "shipping_dhl_quote_minor": next_quote,
                    "vetted_for_shipping": vetted_val,
                    "creator_notified": creator_notified,
                })),
            },
        )
        .await;

        if let Err(e) = tx.commit().await {
            return error_response(AppError::internal(e.to_string()));
        }

        return Json(json!({
            "task_id": campaign_id,
            "campaign_id": campaign_id,
            "has_shipping_task": false,
            "status": if next_quote > 0 { "pending" } else { "awaiting_dhl_quote" },
            "dhl_quote_minor": next_quote,
            "brand_issue_notified": false,
            "creator_notified": creator_notified,
            "brand_notified_count": 0,
            "vetted_for_shipping": vetted_val,
        }))
        .into_response();
    }

    let row = task_opt.unwrap();
    let workspace_id: Uuid = row.get("workspace_id");
    let campaign_id: Uuid = row.get("campaign_id");
    let campaign_title: String = row.get("campaign_title");
    let campaign_created_by: Uuid = row.get("campaign_created_by");
    let creator_id: Uuid = row.get("creator_id");
    let creator_user_id: Uuid = row.get("creator_user_id");
    let prev_db_status: String = row.get("status");
    let prev_dhl_quote: i64 = row.get("dhl_quote_minor");
    let prev_tracking_number: String = row.get("tracking_number");
    let prev_tracking_url: String = row.get("tracking_url");
    let prev_carrier: String = row.get("carrier");
    let prev_issue_reason: String = row.get("issue_reason");
    let prev_issue_flagged_at: Option<DateTime<Utc>> = row.get("issue_flagged_at");
    let prev_brand_issue_notified: bool = row.get("brand_issue_notified");
    let prev_vetted: bool = row.get("vetted_for_shipping");

    let next_dhl_quote = req.dhl_quote_minor.unwrap_or(prev_dhl_quote);
    let has_quote = next_dhl_quote > 0;

    let next_db_status: String = match req.status.as_deref() {
        Some(raw_st) => match v3_shipping_status_to_db(raw_st, has_quote) {
            Some(mapped) => mapped.to_string(),
            None => {
                return error_response(AppError::unprocessable(
                    "invalid_shipping_status",
                    "status must be pending, awaiting_dhl_quote, shipped, delivered, issue, or cancelled",
                ));
            }
        },
        None => {
            if req.dhl_quote_minor.is_some() && prev_db_status == "quote_needed" {
                "quote_ready".to_string()
            } else {
                prev_db_status.clone()
            }
        }
    };

    let next_tracking_number = req
        .tracking_number
        .as_deref()
        .map(str::trim)
        .map(str::to_string)
        .unwrap_or_else(|| prev_tracking_number.clone());
    let next_tracking_url = req
        .tracking_url
        .as_deref()
        .map(str::trim)
        .map(str::to_string)
        .unwrap_or_else(|| prev_tracking_url.clone());
    let next_carrier = req
        .carrier
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| prev_carrier.clone());
    let next_issue_reason = req
        .issue_reason
        .as_deref()
        .map(str::trim)
        .map(str::to_string)
        .unwrap_or_else(|| prev_issue_reason.clone());
    let next_vetted = req.vet_creator_for_shipping.unwrap_or(prev_vetted);

    let is_issue_state = next_db_status == "incident";
    let approve_brand_now = req.approve_notify_brand_issue == Some(true);
    let next_brand_issue_notified = if approve_brand_now {
        true
    } else if is_issue_state && prev_db_status != "incident" {
        // Brand notification is ALWAYS held/gated when flagging a new issue unless explicitly approved
        false
    } else {
        prev_brand_issue_notified
    };

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "UPDATE shipping_tasks SET \
         status = $1, \
         carrier = $2, \
         tracking_number = NULLIF($3, ''), \
         tracking_url = $4, \
         dhl_quote_minor = $5, \
         quoted_cost_minor = CASE WHEN $5 > 0 THEN $5 ELSE quoted_cost_minor END, \
         issue_reason = $6, \
         issue_flagged_at = CASE WHEN $1 = 'incident' THEN COALESCE(issue_flagged_at, now()) ELSE issue_flagged_at END, \
         brand_issue_notified = $7, \
         brand_issue_approved_by = CASE WHEN $8 THEN $9 ELSE brand_issue_approved_by END, \
         brand_issue_approved_at = CASE WHEN $8 THEN COALESCE(brand_issue_approved_at, now()) ELSE brand_issue_approved_at END, \
         shipped_at = CASE WHEN $1 = 'shipped' THEN COALESCE(shipped_at, now()) ELSE shipped_at END, \
         delivered_at = CASE WHEN $1 = 'delivered' THEN COALESCE(delivered_at, now()) ELSE delivered_at END, \
         updated_at = now() \
         WHERE id = $10",
    )
    .bind(&next_db_status)
    .bind(&next_carrier)
    .bind(&next_tracking_number)
    .bind(&next_tracking_url)
    .bind(next_dhl_quote)
    .bind(&next_issue_reason)
    .bind(next_brand_issue_notified)
    .bind(approve_brand_now)
    .bind(ctx.user_id)
    .bind(task_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    if let Some(q) = req.dhl_quote_minor {
        if let Err(e) = sqlx::query(
            "UPDATE campaigns \
             SET shipping_dhl_quote_minor = $1, shipping_dhl_quoted_at = now(), \
                 shipping_dhl_quoted_by = $2, updated_at = now() \
             WHERE id = $3",
        )
        .bind(q)
        .bind(ctx.user_id)
        .bind(campaign_id)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
    }

    if let Some(vet) = req.vet_creator_for_shipping {
        if let Err(e) = sqlx::query(
            "UPDATE creator_profiles SET vetted_for_shipping = $1, updated_at = now() WHERE id = $2",
        )
        .bind(vet)
        .bind(creator_id)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
    }

    // Creator notification if explicitly requested (or when shipping transitions to shipped with tracking)
    let mut creator_notified = false;
    if let Some(msg) = req
        .notify_creator_message
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        let _ = sqlx::query(
            "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
             VALUES ($1, $2, 'shipping_ops_message', $3, $4, '#/creator/campaigns')",
        )
        .bind(new_uuid_v7())
        .bind(creator_user_id)
        .bind(format!("Shipping update · {}", campaign_title))
        .bind(msg)
        .execute(&mut *tx)
        .await;
        creator_notified = true;
    } else if next_db_status == "shipped"
        && prev_db_status != "shipped"
        && (!next_tracking_number.is_empty() || !next_tracking_url.is_empty())
    {
        let track_summary = if !next_tracking_url.is_empty() {
            format!("{} tracking: {} ({})", next_carrier, next_tracking_number, next_tracking_url)
        } else {
            format!("{} tracking code: {}", next_carrier, next_tracking_number)
        };
        let _ = sqlx::query(
            "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
             VALUES ($1, $2, 'shipping_dispatched', $3, $4, '#/creator/campaigns')",
        )
        .bind(new_uuid_v7())
        .bind(creator_user_id)
        .bind(format!("Your product shipment is on the way · {}", campaign_title))
        .bind(&track_summary)
        .execute(&mut *tx)
        .await;
        creator_notified = true;
    }

    // ONLY notify Brand workspace when approve_notify_brand_issue == true!
    let mut brand_notified_count = 0usize;
    if approve_brand_now {
        let mut brand_user_ids: Vec<Uuid> = sqlx::query_scalar(
            "SELECT user_id FROM memberships WHERE workspace_id = $1 AND status = 'active'",
        )
        .bind(workspace_id)
        .fetch_all(&mut *tx)
        .await
        .unwrap_or_default();

        if brand_user_ids.is_empty() {
            brand_user_ids.push(campaign_created_by);
        }

        let summary_reason = if next_issue_reason.is_empty() {
            "Carrier delivery delay or fulfillment exception under investigation by Dynamisia Logistics."
        } else {
            next_issue_reason.as_str()
        };

        for buid in brand_user_ids {
            let _ = sqlx::query(
                "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
                 VALUES ($1, $2, 'shipping_issue_brand_approved', $3, $4, $5)",
            )
            .bind(new_uuid_v7())
            .bind(buid)
            .bind(format!("Shipping issue update · {}", campaign_title))
            .bind(format!(
                "Dynamisia Logistics approved a shipping issue notice for your campaign: {}",
                summary_reason
            ))
            .bind(format!("#/brand/campaigns/{}", campaign_id))
            .execute(&mut *tx)
            .await;
            brand_notified_count += 1;
        }
    }

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: roles,
            process_name: None,
            action: if approve_brand_now {
                "shipping.v3_approve_brand_issue_notice".into()
            } else {
                format!("shipping.v3_{}", db_shipping_status_to_v3(&next_db_status))
            },
            target_type: "shipping_task".into(),
            target_id: task_id.to_string(),
            reason_code: Some("shipping_fulfilment".into()),
            audit_reason: Some(audit_reason),
            before_state: Some(json!({
                "status": db_shipping_status_to_v3(&prev_db_status),
                "db_status": prev_db_status,
                "dhl_quote_minor": prev_dhl_quote,
                "brand_issue_notified": prev_brand_issue_notified,
                "issue_flagged_at": prev_issue_flagged_at,
                "vetted_for_shipping": prev_vetted,
            })),
            after_state: Some(json!({
                "status": db_shipping_status_to_v3(&next_db_status),
                "db_status": next_db_status,
                "dhl_quote_minor": next_dhl_quote,
                "carrier": next_carrier,
                "tracking_number": next_tracking_number,
                "tracking_url": next_tracking_url,
                "issue_reason": next_issue_reason,
                "brand_issue_notified": next_brand_issue_notified,
                "brand_notified_count": brand_notified_count,
                "creator_notified": creator_notified,
                "vetted_for_shipping": next_vetted,
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    let v3_status = db_shipping_status_to_v3(&next_db_status);
    let _ = st.sse_tx.send(
        json!({
            "event": "shipping.v3_updated",
            "task_id": task_id,
            "status": v3_status,
            "brand_issue_notified": next_brand_issue_notified,
        })
        .to_string(),
    );

    Json(json!({
        "task_id": task_id,
        "campaign_id": campaign_id,
        "has_shipping_task": true,
        "status": v3_status,
        "db_status": next_db_status,
        "carrier": next_carrier,
        "dhl_quote_minor": next_dhl_quote,
        "tracking_number": next_tracking_number,
        "tracking_url": next_tracking_url,
        "issue_reason": next_issue_reason,
        "brand_issue_notified": next_brand_issue_notified,
        "brand_notified_count": brand_notified_count,
        "creator_notified": creator_notified,
        "vetted_for_shipping": next_vetted,
    }))
    .into_response()
}

// ============================================================================
// 6. POST /admin/api/v3/redactions/:flag_id/review
// ============================================================================

#[derive(Deserialize, Default)]
pub(crate) struct ReviewRedactionReq {
    #[serde(default)]
    pub note: Option<String>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_review_redaction(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(flag_id): Path<Uuid>,
    body: Option<Json<ReviewRedactionReq>>,
) -> Response {
    let req = body.map(|Json(v)| v).unwrap_or_default();
    let fallback_reason = req
        .audit_reason
        .clone()
        .or_else(|| Some(format!("Reviewed contact redaction flag {}", flag_id)));
    let (ctx, roles, audit_reason) = match require_v3_staff_session(
        &st,
        &headers,
        &[
            "super_admin",
            "founder",
            "operations",
            "trust_safety",
            "moderation",
            "support",
        ],
        true,
        fallback_reason.as_deref(),
    )
    .await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let p = &st.services.db.primary;
    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let updated = match sqlx::query(
        "UPDATE contact_redaction_flags \
         SET reviewed_by = $1, reviewed_at = now() \
         WHERE id = $2 \
         RETURNING id, reviewed_at",
    )
    .bind(ctx.user_id)
    .bind(flag_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("contact redaction flag not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let reviewed_at: DateTime<Utc> = updated.get("reviewed_at");

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: roles,
            process_name: None,
            action: "redaction_flag.review".into(),
            target_type: "contact_redaction_flag".into(),
            target_id: flag_id.to_string(),
            reason_code: Some("safety_investigation".into()),
            audit_reason: Some(audit_reason),
            before_state: None,
            after_state: Some(json!({
                "reviewed": true,
                "reviewed_at": reviewed_at,
                "note": req.note.as_deref().unwrap_or(""),
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "flag_id": flag_id,
        "reviewed": true,
        "reviewed_by": ctx.user_id,
        "reviewed_at": reviewed_at,
    }))
    .into_response()
}

// ============================================================================
// 7. POST /admin/api/v3/alert-routes
// ============================================================================

#[derive(Deserialize)]
pub(crate) struct UpsertAlertRouteReq {
    pub channel: String, // "whatsapp" | "sms" | "phone"
    pub destination: String,
    pub enabled: bool,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_upsert_alert_route(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<UpsertAlertRouteReq>,
) -> Response {
    let channel = req.channel.trim().to_ascii_lowercase();
    let fallback_reason = req.audit_reason.clone().or_else(|| {
        Some(format!(
            "Updated Back Office error alert route for {}",
            channel
        ))
    });
    let (ctx, roles, audit_reason) = match require_v3_staff_session(
        &st,
        &headers,
        &["super_admin", "founder", "operations"],
        true,
        fallback_reason.as_deref(),
    )
    .await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    if !matches!(channel.as_str(), "whatsapp" | "sms" | "phone") {
        return error_response(AppError::unprocessable(
            "invalid_channel",
            "channel must be whatsapp, sms, or phone",
        ));
    }
    let destination = req.destination.trim();
    if req.enabled && destination.is_empty() {
        return error_response(AppError::unprocessable(
            "destination_required",
            "destination phone number or endpoint is required when enabling an alert route",
        ));
    }

    let p = &st.services.db.primary;
    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let row = match sqlx::query(
        "INSERT INTO platform_alert_routes (id, channel, destination, enabled, updated_by, updated_at) \
         VALUES ($1, $2, $3, $4, $5, now()) \
         ON CONFLICT (channel) DO UPDATE \
           SET destination = EXCLUDED.destination, \
               enabled = EXCLUDED.enabled, \
               updated_by = EXCLUDED.updated_by, \
               updated_at = now() \
         RETURNING id, updated_at",
    )
    .bind(new_uuid_v7())
    .bind(&channel)
    .bind(destination)
    .bind(req.enabled)
    .bind(ctx.user_id)
    .fetch_one(&mut *tx)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let route_id: Uuid = row.get("id");
    let updated_at: DateTime<Utc> = row.get("updated_at");

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: roles,
            process_name: None,
            action: "alert_route.upsert".into(),
            target_type: "platform_alert_route".into(),
            target_id: channel.clone(),
            reason_code: Some("ops_alert_routing".into()),
            audit_reason: Some(audit_reason),
            before_state: None,
            after_state: Some(json!({
                "channel": channel,
                "destination": destination,
                "enabled": req.enabled,
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "id": route_id,
        "channel": channel,
        "destination": destination,
        "enabled": req.enabled,
        "updated_at": updated_at,
    }))
    .into_response()
}

// ============================================================================
// 8. POST /admin/api/v3/staff-roles/assign
// ============================================================================

#[derive(Deserialize)]
pub(crate) struct AssignStaffRoleReq {
    pub email: String,
    pub role: String,
    #[serde(default)]
    pub display_name: Option<String>,
    #[serde(default)]
    pub revoke: bool,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_assign_staff_role(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Json(req): Json<AssignStaffRoleReq>,
) -> Response {
    let fallback_reason = req.audit_reason.clone().or_else(|| {
        Some(format!(
            "{} staff role {} for {}",
            if req.revoke { "Revoke" } else { "Assign" },
            req.role.trim(),
            req.email.trim()
        ))
    });
    let (ctx, roles, audit_reason) = match require_v3_staff_session(
        &st,
        &headers,
        &["super_admin", "founder"],
        true,
        fallback_reason.as_deref(),
    )
    .await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let Some(role_norm) = normalize_v3_role(&req.role) else {
        return error_response(AppError::unprocessable(
            "invalid_role",
            "role must be one of super_admin, founder, operations, finance, support, trust_safety, moderation, account_manager, stars_admin",
        ));
    };

    let email = req.email.trim().to_ascii_lowercase();
    if !email.contains('@') || email.len() < 5 {
        return error_response(AppError::unprocessable(
            "invalid_email",
            "valid staff email address is required",
        ));
    }

    let p = &st.services.db.primary;
    let existing = match sqlx::query(
        "SELECT id, display_name FROM users WHERE LOWER(email) = LOWER($1)",
    )
    .bind(&email)
    .fetch_optional(p)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let (target_user_id, display_name) = if let Some(u) = existing {
        let uid: Uuid = u.get("id");
        let existing_name: String = u.get("display_name");
        let next_name = req
            .display_name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&existing_name)
            .to_string();
        if !req.revoke {
            let _ = sqlx::query(
                "UPDATE users SET account_type = 'staff', display_name = $1, mfa_enrolled = true, updated_at = now() WHERE id = $2",
            )
            .bind(&next_name)
            .bind(uid)
            .execute(&mut *tx)
            .await;
        }
        (uid, next_name)
    } else {
        if req.revoke {
            return error_response(AppError::not_found("matching staff user not found"));
        }
        let uid = new_uuid_v7();
        let fallback_prefix = email.split('@').next().unwrap_or("staff");
        let dname = req
            .display_name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(fallback_prefix)
            .to_string();
        let first = dname.split_whitespace().next().unwrap_or("Staff");
        if let Err(e) = sqlx::query(
            "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified, mfa_enrolled) \
             VALUES ($1, $2, $3, 'staff', $4, $5, true, true)",
        )
        .bind(uid)
        .bind(format!("staff-{}", uid))
        .bind(&email)
        .bind(first)
        .bind(&dname)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
        (uid, dname)
    };

    if req.revoke {
        if let Err(e) = sqlx::query(
            "UPDATE staff_role_assignments SET revoked_at = now() \
             WHERE user_id = $1 AND role = $2 AND revoked_at IS NULL",
        )
        .bind(target_user_id)
        .bind(role_norm)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
    } else if let Err(e) = sqlx::query(
        "INSERT INTO staff_role_assignments (id, user_id, role, granted_by) \
         VALUES ($1, $2, $3, $4) \
         ON CONFLICT (user_id, role) WHERE revoked_at IS NULL \
         DO UPDATE SET granted_by = EXCLUDED.granted_by",
    )
    .bind(new_uuid_v7())
    .bind(target_user_id)
    .bind(role_norm)
    .bind(ctx.user_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: roles,
            process_name: None,
            action: if req.revoke {
                "staff_role.revoke".into()
            } else {
                "staff_role.assign".into()
            },
            target_type: "user".into(),
            target_id: target_user_id.to_string(),
            reason_code: Some("staff_rbac_change".into()),
            audit_reason: Some(audit_reason),
            before_state: None,
            after_state: Some(json!({
                "user_id": target_user_id,
                "email": email,
                "display_name": display_name,
                "role": role_norm,
                "revoked": req.revoke,
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "user_id": target_user_id,
        "email": email,
        "display_name": display_name,
        "role": role_norm,
        "assigned": !req.revoke,
        "revoked": req.revoke,
    }))
    .into_response()
}

// ============================================================================
// 9. Back Office Full Access: Public & Private Creator Groups + Member Review
// ============================================================================

async fn load_all_community_groups(p: &PgPool) -> (Vec<Value>, usize) {
    let pending_rows = sqlx::query(
        "SELECT m.group_id, m.creator_id, cp.short_name, u.email AS creator_email, \
         m.screening_answer, m.status, m.created_at \
         FROM community_group_members m \
         JOIN creator_profiles cp ON cp.id = m.creator_id \
         JOIN users u ON u.id = cp.user_id \
         WHERE m.status = 'pending' \
         ORDER BY m.created_at ASC",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let mut pending_by_group: HashMap<Uuid, Vec<Value>> = HashMap::new();
    let total_pending = pending_rows.len();
    for pr in pending_rows {
        let gid: Uuid = pr.get("group_id");
        pending_by_group.entry(gid).or_default().push(json!({
            "creator_id": pr.get::<Uuid, _>("creator_id"),
            "short_name": pr.get::<String, _>("short_name"),
            "email": pr.get::<String, _>("creator_email"),
            "screening_answer": pr.get::<String, _>("screening_answer"),
            "status": pr.get::<String, _>("status"),
            "created_at": pr.get::<DateTime<Utc>, _>("created_at"),
        }));
    }

    let group_rows = sqlx::query(
        "SELECT g.id, g.name, g.description, g.niche_topic, g.category, g.is_public, \
         g.invite_code, g.screening_question, g.owner_creator_id, \
         cp.short_name AS owner_short_name, u.email AS owner_email, g.created_at, \
         (SELECT COUNT(*) FROM community_group_members m \
          WHERE m.group_id = g.id AND m.status = 'accepted') AS accepted_member_count, \
         (SELECT COUNT(*) FROM community_group_members m \
          WHERE m.group_id = g.id AND m.status = 'pending') AS pending_request_count \
         FROM community_groups g \
         JOIN creator_profiles cp ON cp.id = g.owner_creator_id \
         JOIN users u ON u.id = cp.user_id \
         ORDER BY pending_request_count DESC, g.created_at DESC \
         LIMIT 200",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let items: Vec<Value> = group_rows
        .into_iter()
        .map(|r| {
            let gid: Uuid = r.get("id");
            let accepted_count: i64 = r.get("accepted_member_count");
            let pending_requests = pending_by_group.remove(&gid).unwrap_or_default();
            let pending_count = pending_requests.len();
            json!({
                "id": gid,
                "group_id": gid,
                "name": r.get::<String, _>("name"),
                "description": r.get::<String, _>("description"),
                "niche_topic": r.get::<String, _>("niche_topic"),
                "category": r.get::<String, _>("category"),
                "is_public": r.get::<bool, _>("is_public"),
                "invite_code": r.get::<String, _>("invite_code"),
                "screening_question": r.get::<String, _>("screening_question"),
                "owner_creator_id": r.get::<Uuid, _>("owner_creator_id"),
                "owner_short_name": r.get::<String, _>("owner_short_name"),
                "owner_email": r.get::<String, _>("owner_email"),
                "accepted_member_count": accepted_count,
                "member_count": accepted_count,
                "pending_request_count": pending_count,
                "pending_requests": pending_requests,
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    (items, total_pending)
}

pub(crate) async fn get_community_groups(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    if let Err(e) =
        require_v3_staff_session(&st, &headers, COMMUNITY_MODERATION_ROLES, false, None).await
    {
        return error_response(e);
    }

    let (items, total_pending_requests) =
        load_all_community_groups(&st.services.db.primary).await;

    Json(json!({
        "count": items.len(),
        "total_pending_requests": total_pending_requests,
        "items": items,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub(crate) struct ReviewCommunityGroupMemberReq {
    pub decision: String, // "accept" | "decline"
    #[serde(default)]
    pub note: Option<String>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_review_community_group_member(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path((group_id, creator_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<ReviewCommunityGroupMemberReq>,
) -> Response {
    let Some(next_status) = normalize_group_member_decision(&req.decision) else {
        return error_response(AppError::unprocessable(
            "invalid_decision",
            "decision must be 'accept' or 'decline'",
        ));
    };

    let fallback_reason = req.audit_reason.clone().or_else(|| {
        Some(format!(
            "Back Office community group membership decision ({}) for creator {} in group {}",
            next_status, creator_id, group_id
        ))
    });
    let (ctx, roles, audit_reason) = match require_v3_staff_session(
        &st,
        &headers,
        COMMUNITY_MODERATION_ROLES,
        true,
        fallback_reason.as_deref(),
    )
    .await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let p = &st.services.db.primary;
    let group_row = match sqlx::query(
        "SELECT id, name, is_public FROM community_groups WHERE id = $1",
    )
    .bind(group_id)
    .fetch_optional(p)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("community group not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let group_name: String = group_row.get("name");
    let group_is_public: bool = group_row.get("is_public");

    let member_row = match sqlx::query(
        "SELECT m.status, m.screening_answer, cp.user_id AS creator_user_id, cp.short_name AS creator_name \
         FROM community_group_members m \
         JOIN creator_profiles cp ON cp.id = m.creator_id \
         WHERE m.group_id = $1 AND m.creator_id = $2",
    )
    .bind(group_id)
    .bind(creator_id)
    .fetch_optional(p)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("group join request not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let prev_status: String = member_row.get("status");
    let screening_answer: String = member_row.get("screening_answer");
    let creator_user_id: Uuid = member_row.get("creator_user_id");
    let creator_name: String = member_row.get("creator_name");
    let note_clean = req.note.as_deref().map(str::trim).unwrap_or("");

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let reviewed_at: DateTime<Utc> = match sqlx::query_scalar(
        "UPDATE community_group_members \
         SET status = $1, reviewed_by = $2, reviewed_at = now() \
         WHERE group_id = $3 AND creator_id = $4 \
         RETURNING reviewed_at",
    )
    .bind(next_status)
    .bind(ctx.user_id)
    .bind(group_id)
    .bind(creator_id)
    .fetch_one(&mut *tx)
    .await
    {
        Ok(ts) => ts,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let notif_title = if next_status == "accepted" {
        format!("You were approved to join {}", group_name)
    } else {
        format!("Update on your request to join {}", group_name)
    };
    let notif_body = if next_status == "accepted" {
        if note_clean.is_empty() {
            format!(
                "Dynamisia staff approved your membership request for \"{}\".",
                group_name
            )
        } else {
            format!(
                "Dynamisia staff approved your membership request for \"{}\". Note: {}",
                group_name, note_clean
            )
        }
    } else if note_clean.is_empty() {
        format!(
            "Dynamisia staff declined your membership request for \"{}\".",
            group_name
        )
    } else {
        format!(
            "Dynamisia staff declined your membership request for \"{}\". Note: {}",
            group_name, note_clean
        )
    };

    let _ = sqlx::query(
        "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
         VALUES ($1, $2, 'community_group_membership_reviewed', $3, $4, '#/creator/community')",
    )
    .bind(new_uuid_v7())
    .bind(creator_user_id)
    .bind(&notif_title)
    .bind(&notif_body)
    .execute(&mut *tx)
    .await;

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: roles,
            process_name: None,
            action: format!("community_group.member.{}", next_status),
            target_type: "community_group_member".into(),
            target_id: format!("{}:{}", group_id, creator_id),
            reason_code: Some("community_group_moderation".into()),
            audit_reason: Some(audit_reason),
            before_state: Some(json!({
                "group_id": group_id,
                "creator_id": creator_id,
                "status": prev_status,
                "screening_answer": screening_answer,
            })),
            after_state: Some(json!({
                "group_id": group_id,
                "group_name": group_name,
                "is_public": group_is_public,
                "creator_id": creator_id,
                "creator_name": creator_name,
                "status": next_status,
                "note": note_clean,
                "reviewed_at": reviewed_at,
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = st.sse_tx.send(
        json!({
            "event": "community_group.member_reviewed",
            "group_id": group_id,
            "creator_id": creator_id,
            "status": next_status,
        })
        .to_string(),
    );

    Json(json!({
        "group_id": group_id,
        "group_name": group_name,
        "creator_id": creator_id,
        "creator_name": creator_name,
        "status": next_status,
        "reviewed_by": ctx.user_id,
        "reviewed_at": reviewed_at,
        "note": note_clean,
    }))
    .into_response()
}

// ============================================================================
// 10. Back Office Community Post & Comment Reporting Queue
// ============================================================================

async fn load_all_community_reports(p: &PgPool) -> (Vec<Value>, usize) {
    let rows = sqlx::query(
        "SELECT r.id, r.target_kind, r.target_id, r.reporter_user_id, \
         rep.email AS reporter_email, rep.display_name AS reporter_display_name, \
         r.reason, r.details, r.status, \
         r.reviewed_by, rev.display_name AS reviewed_by_name, r.reviewed_at, \
         r.created_at, \
         p.title AS post_title, p.body_masked AS post_body_masked, \
         p.link_moderation_status AS post_moderation_status, \
         p_author.short_name AS post_author_name, \
         cm.body_masked AS reply_body_masked, \
         cm.post_id AS reply_parent_post_id, \
         parent_p.title AS reply_parent_post_title, \
         cm_author.short_name AS reply_author_name \
         FROM community_reports r \
         JOIN users rep ON rep.id = r.reporter_user_id \
         LEFT JOIN users rev ON rev.id = r.reviewed_by \
         LEFT JOIN community_posts p ON r.target_kind = 'post' AND p.id = r.target_id \
         LEFT JOIN creator_profiles p_author ON p_author.id = p.author_creator_id \
         LEFT JOIN community_replies cm ON r.target_kind = 'comment' AND cm.id = r.target_id \
         LEFT JOIN community_posts parent_p ON parent_p.id = cm.post_id \
         LEFT JOIN creator_profiles cm_author ON cm_author.id = cm.author_creator_id \
         ORDER BY (r.status = 'open') DESC, r.created_at DESC \
         LIMIT 200",
    )
    .fetch_all(p)
    .await
    .unwrap_or_default();

    let mut open_count = 0usize;
    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            let status: String = r.get("status");
            if status == "open" {
                open_count += 1;
            }
            let target_kind: String = r.get("target_kind");
            let target_id: Uuid = r.get("target_id");

            let post_title: Option<String> = r.get("post_title");
            let post_body: Option<String> = r.get("post_body_masked");
            let post_author: Option<String> = r.get("post_author_name");
            let post_mod_status: Option<String> = r.get("post_moderation_status");

            let reply_body: Option<String> = r.get("reply_body_masked");
            let reply_parent_post_id: Option<Uuid> = r.get("reply_parent_post_id");
            let reply_parent_title: Option<String> = r.get("reply_parent_post_title");
            let reply_author: Option<String> = r.get("reply_author_name");

            let (target_title, target_snippet, target_author_name, parent_post_id, parent_post_title, target_exists) =
                if target_kind == "post" {
                    (
                        post_title.clone(),
                        post_body.unwrap_or_else(|| "[Post no longer exists]".to_string()),
                        post_author,
                        Some(target_id),
                        post_title.clone(),
                        post_title.is_some(),
                    )
                } else {
                    let exists = reply_body.is_some();
                    (
                        reply_parent_title.clone(),
                        reply_body.unwrap_or_else(|| "[Comment no longer exists]".to_string()),
                        reply_author,
                        reply_parent_post_id,
                        reply_parent_title,
                        exists,
                    )
                };

            json!({
                "id": r.get::<Uuid, _>("id"),
                "target_kind": target_kind,
                "target_id": target_id,
                "reporter_user_id": r.get::<Uuid, _>("reporter_user_id"),
                "reporter_email": r.get::<String, _>("reporter_email"),
                "reporter_display_name": r.get::<String, _>("reporter_display_name"),
                "reason": r.get::<String, _>("reason"),
                "details": r.get::<String, _>("details"),
                "status": status,
                "reviewed_by": r.get::<Option<Uuid>, _>("reviewed_by"),
                "reviewed_by_name": r.get::<Option<String>, _>("reviewed_by_name"),
                "reviewed_at": r.get::<Option<DateTime<Utc>>, _>("reviewed_at"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
                "target_title": target_title,
                "target_snippet": target_snippet,
                "target_author_name": target_author_name,
                "parent_post_id": parent_post_id,
                "parent_post_title": parent_post_title,
                "post_moderation_status": post_mod_status,
                "target_exists": target_exists,
            })
        })
        .collect();

    (items, open_count)
}

pub(crate) async fn get_community_reports(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
) -> Response {
    if let Err(e) =
        require_v3_staff_session(&st, &headers, COMMUNITY_MODERATION_ROLES, false, None).await
    {
        return error_response(e);
    }

    let (items, open_count) = load_all_community_reports(&st.services.db.primary).await;

    Json(json!({
        "count": items.len(),
        "open_count": open_count,
        "items": items,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub(crate) struct ReviewCommunityReportReq {
    pub action: String, // "dismiss" | "mark_reviewed" | "remove_content"
    #[serde(default)]
    pub note: Option<String>,
    #[serde(default)]
    pub audit_reason: Option<String>,
}

pub(crate) async fn post_review_community_report(
    State(st): State<AdminApiState>,
    headers: HeaderMap,
    Path(report_id): Path<Uuid>,
    Json(req): Json<ReviewCommunityReportReq>,
) -> Response {
    let Some((action_norm, next_status, should_remove_content)) =
        map_community_report_action(&req.action)
    else {
        return error_response(AppError::unprocessable(
            "invalid_action",
            "action must be 'dismiss', 'mark_reviewed', or 'remove_content'",
        ));
    };

    let fallback_reason = req.audit_reason.clone().or_else(|| {
        Some(format!(
            "Back Office community report review ({}) for report {}",
            action_norm, report_id
        ))
    });
    let (ctx, roles, audit_reason) = match require_v3_staff_session(
        &st,
        &headers,
        COMMUNITY_MODERATION_ROLES,
        true,
        fallback_reason.as_deref(),
    )
    .await
    {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let p = &st.services.db.primary;
    let report_row = match sqlx::query(
        "SELECT id, target_kind, target_id, reporter_user_id, reason, status \
         FROM community_reports WHERE id = $1",
    )
    .bind(report_id)
    .fetch_optional(p)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("community report not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let target_kind: String = report_row.get("target_kind");
    let target_id: Uuid = report_row.get("target_id");
    let report_reason: String = report_row.get("reason");
    let prev_status: String = report_row.get("status");
    let note_clean = req.note.as_deref().map(str::trim).unwrap_or("");

    let mut tx = match p.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let reviewed_at: DateTime<Utc> = match sqlx::query_scalar(
        "UPDATE community_reports \
         SET status = $1, reviewed_by = $2, reviewed_at = now() \
         WHERE id = $3 \
         RETURNING reviewed_at",
    )
    .bind(next_status)
    .bind(ctx.user_id)
    .bind(report_id)
    .fetch_one(&mut *tx)
    .await
    {
        Ok(ts) => ts,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let mut content_removed = false;
    if should_remove_content {
        if target_kind == "post" {
            let author_uid: Option<Uuid> = sqlx::query_scalar(
                "SELECT cr.user_id \
                 FROM community_posts cp \
                 JOIN creator_profiles cr ON cr.id = cp.author_creator_id \
                 WHERE cp.id = $1",
            )
            .bind(target_id)
            .fetch_optional(&mut *tx)
            .await
            .ok()
            .flatten();

            let done = sqlx::query(
                "UPDATE community_posts \
                 SET title = '[Removed by moderation]', \
                     body_masked = '[Removed by moderation]', \
                     link_moderation_status = 'rejected', \
                     link_reviewed_by = $1, \
                     link_reviewed_at = now() \
                 WHERE id = $2",
            )
            .bind(ctx.user_id)
            .bind(target_id)
            .execute(&mut *tx)
            .await;

            match done {
                Ok(res) => {
                    content_removed = res.rows_affected() > 0;
                }
                Err(e) => return error_response(AppError::internal(e.to_string())),
            }

            if content_removed {
                if let Some(uid) = author_uid {
                    let body = if note_clean.is_empty() {
                        format!(
                            "A community post was removed by Dynamisia moderation following a report ({}).",
                            report_reason
                        )
                    } else {
                        format!(
                            "A community post was removed by Dynamisia moderation following a report ({}). Note: {}",
                            report_reason, note_clean
                        )
                    };
                    let _ = sqlx::query(
                        "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
                         VALUES ($1, $2, 'community_content_removed', 'Community post removed by moderation', $3, '#/creator/community')",
                    )
                    .bind(new_uuid_v7())
                    .bind(uid)
                    .bind(&body)
                    .execute(&mut *tx)
                    .await;
                }
            }
        } else if target_kind == "comment" {
            let author_uid: Option<Uuid> = sqlx::query_scalar(
                "SELECT cr.user_id \
                 FROM community_replies cm \
                 JOIN creator_profiles cr ON cr.id = cm.author_creator_id \
                 WHERE cm.id = $1",
            )
            .bind(target_id)
            .fetch_optional(&mut *tx)
            .await
            .ok()
            .flatten();

            let done = sqlx::query(
                "UPDATE community_replies \
                 SET body_masked = '[Removed by moderation]' \
                 WHERE id = $1",
            )
            .bind(target_id)
            .execute(&mut *tx)
            .await;

            match done {
                Ok(res) => {
                    content_removed = res.rows_affected() > 0;
                }
                Err(e) => return error_response(AppError::internal(e.to_string())),
            }

            if content_removed {
                if let Some(uid) = author_uid {
                    let body = if note_clean.is_empty() {
                        format!(
                            "A community comment was removed by Dynamisia moderation following a report ({}).",
                            report_reason
                        )
                    } else {
                        format!(
                            "A community comment was removed by Dynamisia moderation following a report ({}). Note: {}",
                            report_reason, note_clean
                        )
                    };
                    let _ = sqlx::query(
                        "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
                         VALUES ($1, $2, 'community_content_removed', 'Community comment removed by moderation', $3, '#/creator/community')",
                    )
                    .bind(new_uuid_v7())
                    .bind(uid)
                    .bind(&body)
                    .execute(&mut *tx)
                    .await;
                }
            }
        }
    }

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: Some(ctx.user_id),
            actor_roles_snapshot: roles,
            process_name: None,
            action: format!("community_report.{}", action_norm),
            target_type: "community_report".into(),
            target_id: report_id.to_string(),
            reason_code: Some("community_moderation".into()),
            audit_reason: Some(audit_reason),
            before_state: Some(json!({
                "status": prev_status,
                "target_kind": target_kind,
                "target_id": target_id,
                "reason": report_reason,
            })),
            after_state: Some(json!({
                "status": next_status,
                "action": action_norm,
                "target_kind": target_kind,
                "target_id": target_id,
                "content_removed": content_removed,
                "note": note_clean,
                "reviewed_at": reviewed_at,
            })),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = st.sse_tx.send(
        json!({
            "event": "community_report.reviewed",
            "report_id": report_id,
            "target_kind": target_kind,
            "target_id": target_id,
            "action": action_norm,
            "status": next_status,
            "content_removed": content_removed,
        })
        .to_string(),
    );

    Json(json!({
        "report_id": report_id,
        "target_kind": target_kind,
        "target_id": target_id,
        "action": action_norm,
        "status": next_status,
        "content_removed": content_removed,
        "reviewed_by": ctx.user_id,
        "reviewed_at": reviewed_at,
        "note": note_clean,
    }))
    .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;
    use common::encrypt_field;

    #[test]
    fn v3_role_normalization_supports_all_nine_roles() {
        for role in ALL_V3_STAFF_ROLES {
            assert_eq!(normalize_v3_role(role), Some(*role));
        }
        assert_eq!(normalize_v3_role("SA"), Some("super_admin"));
        assert_eq!(normalize_v3_role("OPS"), Some("operations"));
        assert_eq!(normalize_v3_role("MOD"), Some("moderation"));
        assert_eq!(normalize_v3_role("STARS_ADMIN"), Some("stars_admin"));
        assert_eq!(normalize_v3_role("unknown_role"), None);
    }

    #[test]
    fn v3_shipping_status_roundtrip_respects_db_constraints() {
        assert_eq!(v3_shipping_status_to_db("awaiting_dhl_quote", false), Some("quote_needed"));
        assert_eq!(db_shipping_status_to_v3("quote_needed"), "awaiting_dhl_quote");

        assert_eq!(v3_shipping_status_to_db("pending", false), Some("quote_ready"));
        assert_eq!(v3_shipping_status_to_db("pending", true), Some("ready_to_ship"));
        assert_eq!(db_shipping_status_to_v3("quote_ready"), "pending");
        assert_eq!(db_shipping_status_to_v3("ready_to_ship"), "pending");

        assert_eq!(v3_shipping_status_to_db("shipped", true), Some("shipped"));
        assert_eq!(db_shipping_status_to_v3("shipped"), "shipped");

        assert_eq!(v3_shipping_status_to_db("delivered", true), Some("delivered"));
        assert_eq!(db_shipping_status_to_v3("delivered"), "delivered");

        assert_eq!(v3_shipping_status_to_db("issue", true), Some("incident"));
        assert_eq!(db_shipping_status_to_v3("incident"), "issue");

        assert_eq!(v3_shipping_status_to_db("bogus", false), None);
    }

    #[test]
    fn decode_private_address_handles_aes_gcm_and_utf8_plaintext() {
        let kek = [7u8; 32];
        let ct = encrypt_field(&kek, b"Rua das Flores 42", b"creator_private_addresses").unwrap();
        assert_eq!(decode_private_address_field(&kek, &ct), "Rua das Flores 42");
        assert_eq!(
            decode_private_address_field(&kek, b"Av. da Liberdade 100"),
            "Av. da Liberdade 100"
        );
    }

    #[test]
    fn community_group_decision_and_report_action_mapping_are_strict() {
        assert_eq!(normalize_group_member_decision("accept"), Some("accepted"));
        assert_eq!(normalize_group_member_decision("ACCEPTED"), Some("accepted"));
        assert_eq!(normalize_group_member_decision("decline"), Some("declined"));
        assert_eq!(normalize_group_member_decision("declined"), Some("declined"));
        assert_eq!(normalize_group_member_decision("maybe"), None);

        assert_eq!(
            map_community_report_action("dismiss"),
            Some(("dismiss", "dismissed", false))
        );
        assert_eq!(
            map_community_report_action("mark_reviewed"),
            Some(("mark_reviewed", "reviewed", false))
        );
        assert_eq!(
            map_community_report_action("remove_content"),
            Some(("remove_content", "actioned", true))
        );
        assert_eq!(map_community_report_action("unknown"), None);
    }
}
