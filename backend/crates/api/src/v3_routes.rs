use crate::{
    ApiState, brand_agency_routes, creator_routes, ensure_not_impersonating, error_response,
    resolve_customer_session,
};
use axum::{
    Json,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use common::{AppError, new_uuid_v7};
use masking::{MaskingResult, mask_contacts};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sqlx::{PgPool, Row};
use uuid::Uuid;

// ============================================================================
// Pure Domain Helpers: Whole-Number Net Payout, Match %, Link Detection,
// EU VAT/VIES Format Validation, ISO 13616 MOD-97 IBAN Validation & Brand RBAC
// ============================================================================

/// Whole-number creator net payout: `Gross * 0.85` rounded to nearest whole currency unit.
pub(crate) fn net_whole_major_from_gross_minor(gross_minor: i64) -> i64 {
    ((gross_minor as f64 * 0.85) / 100.0).round() as i64
}

/// Convert any minor-unit net amount to the nearest whole currency unit.
pub(crate) fn whole_major_from_minor(minor: i64) -> i64 {
    (minor as f64 / 100.0).round() as i64
}

/// Workspace role permission checks (`corrections_v3` Brand Section 10 + `correction_v4` cross-role fixes).
pub(crate) fn can_manage_payment_methods(role: &str) -> bool {
    matches!(
        role,
        "owner" | "admin" | "brand_owner" | "agency_owner" | "agency_admin" | "finance" | "agency_finance"
    )
}

pub(crate) fn can_delete_brand_files(role: &str) -> bool {
    matches!(
        role,
        "owner" | "admin" | "brand_owner" | "agency_owner" | "agency_admin"
    )
}

pub(crate) fn can_upload_brand_files(role: &str) -> bool {
    matches!(
        role,
        "owner"
            | "admin"
            | "brand_owner"
            | "manager"
            | "campaign_manager"
            | "agency_owner"
            | "agency_admin"
            | "agency_manager"
    )
}

pub(crate) fn can_approve_payouts(role: &str) -> bool {
    matches!(role, "owner" | "brand_owner" | "agency_owner")
}

/// Extract client IP address for timestamped usage-agreement audit logs.
pub(crate) fn extract_client_ip(headers: &HeaderMap) -> String {
    if let Some(xff) = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()) {
        if let Some(first) = xff.split(',').next().map(str::trim).filter(|s| !s.is_empty()) {
            return first.chars().take(64).collect();
        }
    }
    if let Some(rip) = headers.get("x-real-ip").and_then(|v| v.to_str().ok()) {
        let trimmed = rip.trim();
        if !trimmed.is_empty() {
            return trimmed.chars().take(64).collect();
        }
    }
    "recorded".to_string()
}

/// Detect whether text contains an external URL or domain link requiring Back-Office review.
pub(crate) fn contains_external_link(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    if lower.contains("http://") || lower.contains("https://") || lower.contains("www.") {
        return true;
    }
    let tlds = [".com", ".io", ".pt", ".es", ".net", ".org", ".co", ".app", ".me"];
    for token in lower.split_whitespace() {
        let clean = token.trim_matches(|c: char| ",;:!?()[]\"'<>".contains(c));
        for tld in tlds {
            if let Some(idx) = clean.find(tld) {
                let before_ok = idx > 0
                    && clean[..idx]
                        .chars()
                        .next_back()
                        .map(|c| c.is_ascii_alphanumeric() || c == '-')
                        .unwrap_or(false);
                let after = &clean[(idx + tld.len())..];
                let after_ok = after.is_empty()
                    || after.starts_with('/')
                    || after.starts_with('?')
                    || after.starts_with('#')
                    || after.starts_with('.');
                if before_ok && after_ok {
                    return true;
                }
            }
        }
    }
    false
}

/// Compute real dynamic match percentage (`65..=98`) and human-readable match reasons.
#[allow(clippy::too_many_arguments)]
pub(crate) fn compute_match_pct(
    target_niche: &str,
    camp_langs: &[String],
    camp_countries: &[String],
    camp_formats: &[String],
    camp_caps: &[String],
    creator_niches: &[String],
    creator_langs: &[String],
    creator_country: &str,
    creator_formats: &[String],
    creator_caps: &[String],
    skill_level: &str,
    completed_campaigns: i64,
) -> (i32, Vec<String>) {
    let mut score = 65i32;
    let mut reasons: Vec<String> = Vec::new();

    if !target_niche.trim().is_empty()
        && creator_niches
            .iter()
            .any(|n| n.trim().eq_ignore_ascii_case(target_niche.trim()))
    {
        score += 14;
        reasons.push(format!("Matches {} niche", target_niche.trim()));
    }

    let lang_match = camp_langs.is_empty()
        || camp_langs.iter().any(|cl| {
            creator_langs
                .iter()
                .any(|ml| ml.trim().eq_ignore_ascii_case(cl.trim()))
        });
    if lang_match {
        score += 7;
        if !camp_langs.is_empty() {
            reasons.push(format!("Speaks {}", camp_langs.join(", ").to_ascii_uppercase()));
        }
    }

    let country_norm = creator_country.trim();
    let country_match = camp_countries.is_empty()
        || camp_countries
            .iter()
            .any(|cc| cc.trim().eq_ignore_ascii_case(country_norm));
    if country_match {
        score += 4;
        if !camp_countries.is_empty() {
            reasons.push(format!("Located in {}", camp_countries.join(", ")));
        }
    }

    let fmt_match = camp_formats.is_empty()
        || camp_formats.iter().any(|cf| {
            let cfl = cf.to_ascii_lowercase();
            creator_formats.iter().any(|mf| {
                let mfl = mf.to_ascii_lowercase();
                mfl.contains(&cfl) || cfl.contains(&mfl)
            })
        });
    if fmt_match {
        score += 4;
        if !camp_formats.is_empty() {
            reasons.push(format!("Produces {}", camp_formats[0]));
        }
    }

    if !camp_caps.is_empty() {
        let matched_caps: Vec<&String> = camp_caps
            .iter()
            .filter(|cc| {
                creator_caps
                    .iter()
                    .any(|mc| mc.trim().eq_ignore_ascii_case(cc.trim()))
            })
            .collect();
        if !matched_caps.is_empty() {
            score += (matched_caps.len() as i32).min(3);
            reasons.push(format!("Capability: {}", matched_caps[0]));
        }
    } else if !creator_caps.is_empty() {
        score += 2;
    }

    match skill_level.trim().to_ascii_lowercase().as_str() {
        "pro" => {
            score += 2;
            reasons.push("Pro creator tier".into());
        }
        "intermediate" => {
            score += 1;
        }
        _ => {}
    }

    if completed_campaigns > 0 {
        score += 1;
        reasons.push(format!("{} completed campaign{}", completed_campaigns, if completed_campaigns == 1 { "" } else { "s" }));
    }

    if reasons.is_empty() {
        reasons.push("Profile aligns with campaign goals".into());
    }

    (score.clamp(65, 98), reasons)
}

#[derive(Debug, Clone, Serialize)]
pub struct VatValidationResult {
    pub valid: bool,
    pub vat_number: String,
    pub country_code: String,
    pub status: String,
    pub tax_treatment: String,
    pub vat_rate_pct: i32,
}

fn all_digits(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())
}

fn all_same_char(s: &str) -> bool {
    let mut chars = s.chars();
    let Some(first) = chars.next() else {
        return true;
    };
    chars.all(|c| c == first)
}

/// Validate EU VAT format + VIES country pattern and calculate Portugal vs EU reverse-charge treatment.
pub fn validate_eu_vat(raw_vat: &str, country_hint: Option<&str>) -> VatValidationResult {
    let cleaned: String = raw_vat
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .map(|c| c.to_ascii_uppercase())
        .collect();

    let hint = country_hint
        .map(|c| {
            c.chars()
                .filter(|ch| ch.is_ascii_alphabetic())
                .map(|ch| ch.to_ascii_uppercase())
                .collect::<String>()
        })
        .filter(|c| c.len() == 2);

    let norm = if cleaned.len() >= 2
        && cleaned.as_bytes()[0].is_ascii_alphabetic()
        && cleaned.as_bytes()[1].is_ascii_alphabetic()
    {
        cleaned
    } else if let Some(ref h) = hint {
        format!("{}{}", h, cleaned)
    } else {
        cleaned
    };

    if norm.len() < 4
        || !norm.as_bytes()[0].is_ascii_alphabetic()
        || !norm.as_bytes()[1].is_ascii_alphabetic()
    {
        return VatValidationResult {
            valid: false,
            vat_number: norm,
            country_code: hint.unwrap_or_default(),
            status: "invalid".into(),
            tax_treatment: "Invalid VAT format — Standard VAT (23%) applies until verified".into(),
            vat_rate_pct: 23,
        };
    }

    let cc = norm[..2].to_string();
    let body = &norm[2..];

    let format_ok = !all_same_char(body)
        && match cc.as_str() {
            "AT" => body.len() == 9 && body.starts_with('U') && all_digits(&body[1..]),
            "BE" => body.len() == 10 && all_digits(body) && (body.starts_with('0') || body.starts_with('1')),
            "BG" => (body.len() == 9 || body.len() == 10) && all_digits(body),
            "CY" => body.len() == 9 && all_digits(&body[..8]) && body.as_bytes()[8].is_ascii_alphabetic(),
            "CZ" => (8..=10).contains(&body.len()) && all_digits(body),
            "DE" => body.len() == 9 && all_digits(body),
            "DK" => body.len() == 8 && all_digits(body),
            "EE" => body.len() == 9 && all_digits(body),
            "EL" | "GR" => body.len() == 9 && all_digits(body),
            "ES" => {
                body.len() == 9
                    && all_digits(&body[1..8])
                    && (body.as_bytes()[0].is_ascii_alphabetic()
                        || body.as_bytes()[8].is_ascii_alphabetic())
            }
            "FI" => body.len() == 8 && all_digits(body),
            "FR" => {
                body.len() == 11
                    && all_digits(&body[2..])
                    && body[..2]
                        .bytes()
                        .all(|b| b.is_ascii_alphanumeric() && b != b'O' && b != b'I')
            }
            "HR" => body.len() == 11 && all_digits(body),
            "HU" => body.len() == 8 && all_digits(body),
            "IE" => {
                (body.len() == 8 || body.len() == 9)
                    && body.bytes().filter(|b| b.is_ascii_digit()).count() >= 6
            }
            "IT" => body.len() == 11 && all_digits(body),
            "LT" => (body.len() == 9 || body.len() == 12) && all_digits(body),
            "LU" => body.len() == 8 && all_digits(body),
            "LV" => body.len() == 11 && all_digits(body),
            "MT" => body.len() == 8 && all_digits(body),
            "NL" => {
                body.len() == 12
                    && all_digits(&body[..9])
                    && body.as_bytes()[9] == b'B'
                    && all_digits(&body[10..])
            }
            "PL" => body.len() == 10 && all_digits(body),
            "PT" => body.len() == 9 && all_digits(body),
            "RO" => (2..=10).contains(&body.len()) && all_digits(body),
            "SE" => body.len() == 12 && all_digits(body),
            "SI" => body.len() == 8 && all_digits(body),
            "SK" => body.len() == 10 && all_digits(body),
            "XI" | "GB" => {
                ((body.len() == 9 || body.len() == 12) && all_digits(body))
                    || (body.len() == 5
                        && (body.starts_with("GD") || body.starts_with("HA"))
                        && all_digits(&body[2..]))
            }
            _ => false,
        };

    if !format_ok {
        return VatValidationResult {
            valid: false,
            vat_number: norm,
            country_code: cc.to_string(),
            status: "invalid".into(),
            tax_treatment: "VAT ID failed EU/VIES format check — Standard VAT (23%) applies".into(),
            vat_rate_pct: 23,
        };
    }

    if cc == "PT" {
        VatValidationResult {
            valid: true,
            vat_number: norm,
            country_code: "PT".into(),
            status: "valid_local_vat".into(),
            tax_treatment: "Local Portugal VAT (23%)".into(),
            vat_rate_pct: 23,
        }
    } else {
        VatValidationResult {
            valid: true,
            vat_number: norm,
            country_code: cc.to_string(),
            status: "valid_reverse_charge".into(),
            tax_treatment: if cc == "GB" {
                "Non-EU B2B Export Reverse Charge (0% VAT)".into()
            } else {
                "EU B2B Reverse Charge (0% VAT — Art. 196 Directive 2006/112/EC)".into()
            },
            vat_rate_pct: 0,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct IbanValidationResult {
    pub valid: bool,
    pub masked_iban: String,
    pub country_code: String,
}

fn expected_iban_len(cc: &str) -> Option<usize> {
    match cc {
        "AL" => Some(28),
        "AD" => Some(24),
        "AT" => Some(20),
        "BE" => Some(16),
        "BG" => Some(22),
        "CH" => Some(21),
        "CY" => Some(28),
        "CZ" => Some(24),
        "DE" => Some(22),
        "DK" => Some(18),
        "EE" => Some(20),
        "ES" => Some(24),
        "FI" => Some(18),
        "FR" => Some(27),
        "GB" => Some(22),
        "GR" => Some(27),
        "HR" => Some(21),
        "HU" => Some(28),
        "IE" => Some(22),
        "IS" => Some(26),
        "IT" => Some(27),
        "LI" => Some(21),
        "LT" => Some(20),
        "LU" => Some(20),
        "LV" => Some(21),
        "MC" => Some(27),
        "MT" => Some(31),
        "NL" => Some(18),
        "NO" => Some(15),
        "PL" => Some(28),
        "PT" => Some(25),
        "RO" => Some(24),
        "SE" => Some(24),
        "SI" => Some(19),
        "SK" => Some(24),
        _ => None,
    }
}

/// Real ISO 13616 MOD-97 IBAN checksum validator.
pub fn validate_iban_iso13616(raw_iban: &str) -> IbanValidationResult {
    let norm: String = raw_iban
        .chars()
        .filter(|c| !c.is_whitespace() && *c != '-')
        .map(|c| c.to_ascii_uppercase())
        .collect();

    let country_code = if norm.len() >= 2 && norm[..2].bytes().all(|b| b.is_ascii_uppercase()) {
        norm[..2].to_string()
    } else {
        String::new()
    };

    if norm.len() < 15 || norm.len() > 34 {
        return IbanValidationResult {
            valid: false,
            masked_iban: String::new(),
            country_code,
        };
    }

    if !norm[..2].bytes().all(|b| b.is_ascii_uppercase())
        || !norm[2..4].bytes().all(|b| b.is_ascii_digit())
        || !norm[4..].bytes().all(|b| b.is_ascii_uppercase() || b.is_ascii_digit())
    {
        return IbanValidationResult {
            valid: false,
            masked_iban: String::new(),
            country_code,
        };
    }

    if let Some(expected) = expected_iban_len(&country_code) {
        if norm.len() != expected {
            return IbanValidationResult {
                valid: false,
                masked_iban: String::new(),
                country_code,
            };
        }
    }

    // Move first 4 chars to end and compute MOD-97
    let mut rem: u32 = 0;
    for b in norm[4..].bytes().chain(norm[..4].bytes()) {
        if b.is_ascii_digit() {
            rem = (rem * 10 + u32::from(b - b'0')) % 97;
        } else {
            let val = u32::from(b - b'A') + 10; // 10..=35 (always 2 decimal digits)
            rem = (rem * 100 + val) % 97;
        }
    }

    if rem != 1 {
        return IbanValidationResult {
            valid: false,
            masked_iban: String::new(),
            country_code,
        };
    }

    let masked = format!("{} •••• •••• {}", &norm[..4], &norm[(norm.len() - 4)..]);
    IbanValidationResult {
        valid: true,
        masked_iban: masked,
        country_code,
    }
}

// ============================================================================
// 1. Contact Redaction Server Flagging (`contact_redaction_flags`)
// ============================================================================

#[allow(clippy::too_many_arguments)]
pub(crate) async fn log_redaction_if_masked(
    pool: &PgPool,
    thread_id: Option<Uuid>,
    sender_id: Uuid,
    receiver_id: Option<Uuid>,
    campaign_id: Option<Uuid>,
    workspace_id: Option<Uuid>,
    full_body: &str,
    mask_result: &MaskingResult,
) {
    if !mask_result.was_masked {
        return;
    }

    let flagged_text = if !mask_result.flagged_fragments.is_empty() {
        mask_result.flagged_fragments.join(" | ")
    } else {
        mask_result.detected_kinds.join(", ")
    };

    let _ = sqlx::query(
        "INSERT INTO contact_redaction_flags \
         (id, thread_id, sender_id, receiver_id, campaign_id, workspace_id, full_message_text, flagged_text, detected_kinds) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    )
    .bind(new_uuid_v7())
    .bind(thread_id)
    .bind(sender_id)
    .bind(receiver_id)
    .bind(campaign_id)
    .bind(workspace_id)
    .bind(full_body)
    .bind(&flagged_text)
    .bind(&mask_result.detected_kinds)
    .execute(pool)
    .await;

    // Alert staff / ops via notifications table
    let staff_ids: Vec<Uuid> = sqlx::query_scalar(
        "SELECT DISTINCT u.id \
         FROM users u \
         LEFT JOIN staff_role_assignments sra ON sra.user_id = u.id \
         WHERE u.account_type = 'staff' AND u.deleted_at IS NULL \
           AND (sra.role IS NULL OR sra.role IN ('super_admin','founder','operations','trust_safety','moderation')) \
         LIMIT 10",
    )
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let kinds_lbl = mask_result.detected_kinds.join(", ");
    let notif_body = format!("Flagged contact details ({}): {}", kinds_lbl, flagged_text);
    for staff_uid in staff_ids {
        let _ = sqlx::query(
            "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
             VALUES ($1,$2,'safety.contact_redacted','Contact redaction flagged for review',$3,'#/admin/safety')",
        )
        .bind(new_uuid_v7())
        .bind(staff_uid)
        .bind(&notif_body)
        .execute(pool)
        .await;
    }
}

/// 72-hour creator Stripe Connect onboarding window check (`corrections_v3` Section 10).
pub(crate) async fn check_creator_stripe_onboarding_gate(
    pool: &PgPool,
    creator_id: Uuid,
) -> Result<(), AppError> {
    let row = sqlx::query(
        "SELECT payouts_active, created_at, stripe_onboarding_deadline FROM creator_profiles WHERE id = $1",
    )
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    if let Some(r) = row {
        let payouts_active: bool = r.get("payouts_active");
        let created_at: DateTime<Utc> = r.get("created_at");
        let deadline: DateTime<Utc> = r
            .get::<Option<DateTime<Utc>>, _>("stripe_onboarding_deadline")
            .unwrap_or_else(|| created_at + Duration::hours(72));
        if !payouts_active && Utc::now() > deadline {
            return Err(AppError::forbidden(
                "stripe_onboarding_required",
                "Your 72-hour Stripe Connect setup window has expired. Please finish your Stripe Connect and IBAN payout setup before applying to or accepting campaigns.",
            ));
        }
    }
    Ok(())
}

// ============================================================================
// 2. Working Message Translation Endpoint (`POST /api/v1/messages/translate`)
// ============================================================================

#[derive(Deserialize, Default)]
pub struct TranslateMessageReq {
    #[serde(default)]
    pub text: String,
    #[serde(default)]
    pub target_lang: Option<String>,
    #[serde(default)]
    pub target_locale: Option<String>,
}

pub(crate) const MAX_TRANSLATION_CHARS: usize = 8_000;

fn normalize_lang_code(raw: &str) -> (&'static str, &'static str) {
    let lower = raw.trim().to_ascii_lowercase();
    let base = lower.split(['-', '_']).next().unwrap_or("en");
    match base {
        "pt" | "portuguese" | "português" | "portugues" => ("pt", "Portuguese"),
        "es" | "spanish" | "español" | "espanol" => ("es", "Spanish"),
        "fr" | "french" | "français" | "francais" => ("fr", "French"),
        "de" | "german" | "deutsch" => ("de", "German"),
        "it" | "italian" | "italiano" => ("it", "Italian"),
        _ => ("en", "English"),
    }
}

fn match_case_like(src: &str, dst: &str) -> String {
    let mut src_alpha = src.chars().filter(|c| c.is_alphabetic());
    let first = src_alpha.next();
    let all_upper = first.map(|c| c.is_uppercase()).unwrap_or(false)
        && src.chars().filter(|c| c.is_alphabetic()).count() > 1
        && src
            .chars()
            .filter(|c| c.is_alphabetic())
            .all(|c| c.is_uppercase());
    if all_upper {
        return dst.to_uppercase();
    }
    if first.map(|c| c.is_uppercase()).unwrap_or(false) {
        let mut chars = dst.chars();
        if let Some(f) = chars.next() {
            return format!("{}{}", f.to_uppercase(), chars.as_str());
        }
    }
    dst.to_string()
}

fn is_word_char(c: char) -> bool {
    c.is_alphanumeric() || c == '\''
}

fn replace_phrase_ci_word_boundary(input: &str, needle_lower: &str, replacement_lower: &str) -> (String, bool) {
    if needle_lower.is_empty() || input.is_empty() {
        return (input.to_string(), false);
    }
    let input_chars: Vec<char> = input.chars().collect();
    let needle_chars: Vec<char> = needle_lower.chars().collect();
    let n_len = needle_chars.len();
    if input_chars.len() < n_len {
        return (input.to_string(), false);
    }

    let mut out = String::with_capacity(input.len() + 16);
    let mut changed = false;
    let mut i = 0usize;
    while i < input_chars.len() {
        if i + n_len <= input_chars.len() {
            let before_ok = i == 0 || !is_word_char(input_chars[i - 1]);
            let after_ok = i + n_len == input_chars.len() || !is_word_char(input_chars[i + n_len]);
            if before_ok && after_ok {
                let mut matched = true;
                for j in 0..n_len {
                    let lc: String = input_chars[i + j].to_lowercase().collect();
                    let nc: String = needle_chars[j].to_lowercase().collect();
                    if lc != nc {
                        matched = false;
                        break;
                    }
                }
                if matched {
                    let src_slice: String = input_chars[i..i + n_len].iter().collect();
                    let cased = match_case_like(&src_slice, replacement_lower);
                    out.push_str(&cased);
                    changed = true;
                    i += n_len;
                    continue;
                }
            }
        }
        out.push(input_chars[i]);
        i += 1;
    }
    (out, changed)
}

pub(crate) fn translate_message_enhanced(clean_text: &str, lang_code: &str) -> (String, bool) {
    let sentinel = "__DYNA_CONTACT_HIDDEN__";
    let mut s = clean_text.replace("Contact hidden", sentinel);
    let mut any_changed = false;

    // Multi-word phrases first, then short greetings and common tokens (case-insensitive, word-boundary)
    let pairs: &[(&str, &str)] = match lang_code {
        "pt" => &[
            ("thank you very much", "muito obrigado"),
            ("welcome aboard", "bem-vindo a bordo"),
            ("good morning", "bom dia"),
            ("good afternoon", "boa tarde"),
            ("thank you very much", "muito obrigado"),
            ("thank you so much", "muito obrigado"),
            ("you're welcome", "de nada"),
            ("you are welcome", "de nada"),
            ("sounds good", "parece-me bem"),
            ("looking forward to", "ansioso por"),
            ("looking forward", "ansioso"),
            ("please check", "por favor verifica"),
            ("can you check", "podes verificar"),
            ("when can you", "quando podes"),
            ("i just uploaded", "acabei de carregar"),
            ("i uploaded", "carreguei"),
            ("i just sent", "acabei de enviar"),
            ("i sent", "enviei"),
            ("will do", "combinado"),
            ("on it", "a tratar disso"),
            ("here is", "aqui está"),
            ("welcome aboard", "bem-vindo a bordo"),
            ("good morning", "bom dia"),
            ("good afternoon", "boa tarde"),
            ("good evening", "boa noite"),
            ("good night", "boa noite"),
            ("how are you", "como estás"),
            ("nice to meet you", "prazer em conhecer-te"),
            ("see you soon", "até breve"),
            ("please let me know", "por favor avisa-me"),
            ("let me know", "avisa-me"),
            ("sounds great", "parece ótimo"),
            ("looks great", "está ótimo"),
            ("no problem", "sem problema"),
            ("of course", "claro"),
            ("thank you", "obrigado"),
            ("ready for review", "pronto para revisão"),
            ("i need help with payments", "preciso de ajuda com pagamentos"),
            ("i need help", "preciso de ajuda"),
            ("my name is", "o meu nome é"),
            ("usage rights", "direitos de utilização"),
            ("raw footage", "gravações em bruto"),
            ("natural light", "luz natural"),
            ("opening hook", "gancho inicial"),
            ("got it", "entendido"),
            ("can we", "podemos"),
            ("could you", "poderias"),
            ("awesome", "excelente"),
            ("amazing", "incrível"),
            ("wonderful", "maravilhoso"),
            ("hi", "olá"),
            ("hello", "olá"),
            ("hey", "olá"),
            ("hola", "olá"),
            ("bonjour", "olá"),
            ("hallo", "olá"),
            ("ciao", "olá"),
            ("yes", "sim"),
            ("no", "não"),
            ("ok", "ok"),
            ("okay", "ok"),
            ("thanks", "obrigado"),
            ("gracias", "obrigado"),
            ("merci", "obrigado"),
            ("danke", "obrigado"),
            ("grazie", "obrigado"),
            ("please", "por favor"),
            ("bye", "adeus"),
            ("goodbye", "adeus"),
            ("sorry", "desculpa"),
            ("welcome", "bem-vindo"),
            ("perfect", "perfeito"),
            ("great", "ótimo"),
            ("sure", "claro"),
            ("done", "concluído"),
            ("ready", "pronto"),
            ("today", "hoje"),
            ("tomorrow", "amanhã"),
            ("campaign", "campanha"),
            ("deliverables", "entregáveis"),
            ("deliverable", "entregável"),
            ("revision", "revisão"),
            ("deadline", "prazo"),
            ("shipping", "envio"),
            ("product", "produto"),
            ("subtitles", "legendas"),
            ("video", "vídeo"),
            ("edited", "editado"),
            ("approved", "aprovado"),
            ("payout", "pagamento"),
            ("payments", "pagamentos"),
            ("payment", "pagamento"),
            ("milestone", "etapa"),
            ("help", "ajuda"),
        ],
        "es" => &[
            ("thank you very much", "muchas gracias"),
            ("welcome aboard", "bienvenido a bordo"),
            ("good morning", "buenos días"),
            ("good afternoon", "buenas tardes"),
            ("good evening", "buenas noches"),
            ("good night", "buenas noches"),
            ("how are you", "cómo estás"),
            ("see you soon", "hasta pronto"),
            ("please let me know", "por favor avísame"),
            ("let me know", "avísame"),
            ("sounds great", "suena genial"),
            ("looks great", "se ve genial"),
            ("no problem", "sin problema"),
            ("of course", "por supuesto"),
            ("thank you", "gracias"),
            ("ready for review", "listo para revisión"),
            ("usage rights", "derechos de uso"),
            ("raw footage", "material en bruto"),
            ("natural light", "luz natural"),
            ("opening hook", "gancho inicial"),
            ("got it", "entendido"),
            ("hi", "hola"),
            ("hello", "hola"),
            ("hey", "hola"),
            ("olá", "hola"),
            ("ola", "hola"),
            ("bonjour", "hola"),
            ("yes", "sí"),
            ("no", "no"),
            ("ok", "vale"),
            ("okay", "vale"),
            ("thanks", "gracias"),
            ("obrigado", "gracias"),
            ("obrigada", "gracias"),
            ("merci", "gracias"),
            ("please", "por favor"),
            ("bye", "adiós"),
            ("goodbye", "adiós"),
            ("sorry", "lo siento"),
            ("perfect", "perfecto"),
            ("great", "genial"),
            ("today", "hoy"),
            ("tomorrow", "mañana"),
            ("campaign", "campaña"),
            ("deliverables", "entregables"),
            ("deliverable", "entregable"),
            ("revision", "revisión"),
            ("deadline", "fecha límite"),
            ("shipping", "envío"),
            ("product", "producto"),
            ("approved", "aprobado"),
            ("payout", "pago"),
            ("payments", "pagos"),
            ("payment", "pago"),
            ("help", "ayuda"),
        ],
        "fr" => &[
            ("thank you very much", "merci beaucoup"),
            ("welcome aboard", "bienvenue à bord"),
            ("good morning", "bonjour"),
            ("good afternoon", "bon après-midi"),
            ("good evening", "bonsoir"),
            ("good night", "bonne nuit"),
            ("how are you", "comment allez-vous"),
            ("see you soon", "à bientôt"),
            ("please let me know", "veuillez me tenir informé"),
            ("let me know", "tiens-moi au courant"),
            ("sounds great", "parfait"),
            ("no problem", "pas de problème"),
            ("of course", "bien sûr"),
            ("thank you", "merci"),
            ("ready for review", "prêt pour révision"),
            ("usage rights", "droits d'utilisation"),
            ("raw footage", "rushs bruts"),
            ("natural light", "lumière naturelle"),
            ("hi", "bonjour"),
            ("hello", "bonjour"),
            ("hey", "salut"),
            ("olá", "bonjour"),
            ("hola", "bonjour"),
            ("yes", "oui"),
            ("no", "non"),
            ("ok", "d'accord"),
            ("okay", "d'accord"),
            ("thanks", "merci"),
            ("obrigado", "merci"),
            ("gracias", "merci"),
            ("please", "s'il vous plaît"),
            ("bye", "au revoir"),
            ("goodbye", "au revoir"),
            ("sorry", "désolé"),
            ("perfect", "parfait"),
            ("great", "super"),
            ("today", "aujourd'hui"),
            ("tomorrow", "demain"),
            ("campaign", "campagne"),
            ("deliverables", "livrables"),
            ("deliverable", "livrable"),
            ("revision", "révision"),
            ("deadline", "échéance"),
            ("shipping", "expédition"),
            ("product", "produit"),
            ("video", "vidéo"),
            ("approved", "approuvé"),
            ("payout", "paiement"),
            ("payments", "paiements"),
            ("payment", "paiement"),
            ("help", "aide"),
        ],
        "de" => &[
            ("thank you very much", "vielen herzlichen dank"),
            ("welcome aboard", "willkommen an bord"),
            ("good morning", "guten morgen"),
            ("good afternoon", "guten tag"),
            ("good evening", "guten abend"),
            ("good night", "gute nacht"),
            ("how are you", "wie geht es dir"),
            ("see you soon", "bis bald"),
            ("please let me know", "bitte gib mir bescheid"),
            ("let me know", "gib mir bescheid"),
            ("no problem", "kein problem"),
            ("thank you", "vielen dank"),
            ("ready for review", "bereit zur prüfung"),
            ("usage rights", "nutzungsrechte"),
            ("raw footage", "rohmaterial"),
            ("hi", "hallo"),
            ("hello", "hallo"),
            ("hey", "hallo"),
            ("olá", "hallo"),
            ("hola", "hallo"),
            ("bonjour", "hallo"),
            ("yes", "ja"),
            ("no", "nein"),
            ("ok", "ok"),
            ("okay", "ok"),
            ("thanks", "danke"),
            ("obrigado", "danke"),
            ("gracias", "danke"),
            ("merci", "danke"),
            ("please", "bitte"),
            ("bye", "tschüss"),
            ("goodbye", "auf wiedersehen"),
            ("sorry", "entschuldigung"),
            ("perfect", "perfekt"),
            ("great", "großartig"),
            ("today", "heute"),
            ("tomorrow", "morgen"),
            ("campaign", "kampagne"),
            ("deliverables", "ergebnisse"),
            ("revision", "überarbeitung"),
            ("deadline", "frist"),
            ("shipping", "versand"),
            ("product", "produkt"),
            ("approved", "genehmigt"),
            ("payout", "auszahlung"),
            ("payments", "zahlungen"),
            ("payment", "zahlung"),
            ("help", "hilfe"),
        ],
        "it" => &[
            ("thank you very much", "grazie mille"),
            ("welcome aboard", "benvenuto a bordo"),
            ("good morning", "buongiorno"),
            ("good afternoon", "buon pomeriggio"),
            ("good evening", "buonasera"),
            ("good night", "buonanotte"),
            ("how are you", "come stai"),
            ("see you soon", "a presto"),
            ("please let me know", "per favore fammi sapere"),
            ("let me know", "fammi sapere"),
            ("no problem", "nessun problema"),
            ("thank you", "grazie"),
            ("ready for review", "pronto per la revisione"),
            ("usage rights", "diritti di utilizzo"),
            ("hi", "ciao"),
            ("hello", "ciao"),
            ("hey", "ciao"),
            ("olá", "ciao"),
            ("hola", "ciao"),
            ("bonjour", "ciao"),
            ("yes", "sì"),
            ("no", "no"),
            ("ok", "ok"),
            ("okay", "ok"),
            ("thanks", "grazie"),
            ("obrigado", "grazie"),
            ("gracias", "grazie"),
            ("merci", "grazie"),
            ("please", "per favore"),
            ("bye", "arrivederci"),
            ("goodbye", "arrivederci"),
            ("sorry", "scusa"),
            ("perfect", "perfetto"),
            ("great", "fantastico"),
            ("today", "oggi"),
            ("tomorrow", "domani"),
            ("campaign", "campagna"),
            ("deliverables", "contenuti consegnabili"),
            ("revision", "revisione"),
            ("deadline", "scadenza"),
            ("shipping", "spedizione"),
            ("product", "prodotto"),
            ("approved", "approvato"),
            ("payout", "pagamento"),
            ("payments", "pagamenti"),
            ("payment", "pagamento"),
            ("help", "aiuto"),
        ],
        "en" => &[
            ("muito obrigado", "thank you very much"),
            ("muito obrigada", "thank you very much"),
            ("muchas gracias", "thank you very much"),
            ("merci beaucoup", "thank you very much"),
            ("vielen dank", "thank you"),
            ("grazie mille", "thank you very much"),
            ("bom dia", "good morning"),
            ("boa tarde", "good afternoon"),
            ("boa noite", "good evening"),
            ("buenos días", "good morning"),
            ("buenos dias", "good morning"),
            ("buenas tardes", "good afternoon"),
            ("guten morgen", "good morning"),
            ("por favor", "please"),
            ("s'il vous plaît", "please"),
            ("per favore", "please"),
            ("sem problema", "no problem"),
            ("sin problema", "no problem"),
            ("pas de problème", "no problem"),
            ("direitos de utilização", "usage rights"),
            ("derechos de uso", "usage rights"),
            ("droits d'utilisation", "usage rights"),
            ("nutzungsrechte", "usage rights"),
            ("diritti di utilizzo", "usage rights"),
            ("olá", "hello"),
            ("ola", "hello"),
            ("oi", "hi"),
            ("hola", "hello"),
            ("bonjour", "hello"),
            ("salut", "hi"),
            ("hallo", "hello"),
            ("ciao", "hello"),
            ("obrigado", "thank you"),
            ("obrigada", "thank you"),
            ("gracias", "thank you"),
            ("merci", "thank you"),
            ("danke", "thank you"),
            ("grazie", "thank you"),
            ("sim", "yes"),
            ("sí", "yes"),
            ("oui", "yes"),
            ("ja", "yes"),
            ("sì", "yes"),
            ("não", "no"),
            ("nao", "no"),
            ("non", "no"),
            ("nein", "no"),
            ("adeus", "goodbye"),
            ("tchau", "bye"),
            ("adiós", "goodbye"),
            ("au revoir", "goodbye"),
            ("tschüss", "bye"),
            ("arrivederci", "goodbye"),
            ("desculpa", "sorry"),
            ("perfeito", "perfect"),
            ("perfecto", "perfect"),
            ("parfait", "perfect"),
            ("perfekt", "perfect"),
            ("perfetto", "perfect"),
            ("ótimo", "great"),
            ("otimo", "great"),
            ("campanha", "campaign"),
            ("campaña", "campaign"),
            ("campagne", "campaign"),
            ("kampagne", "campaign"),
            ("campagna", "campaign"),
            ("entregáveis", "deliverables"),
            ("entregables", "deliverables"),
            ("livrables", "deliverables"),
            ("revisão", "revision"),
            ("revisión", "revision"),
            ("révision", "revision"),
            ("prazo", "deadline"),
            ("envio", "shipping"),
            ("produto", "product"),
            ("aprovado", "approved"),
            ("amanhã", "tomorrow"),
            ("mañana", "tomorrow"),
            ("demain", "tomorrow"),
            ("morgen", "tomorrow"),
            ("domani", "tomorrow"),
            ("hoje", "today"),
            ("hoy", "today"),
            ("aujourd'hui", "today"),
            ("heute", "today"),
            ("oggi", "today"),
            ("pagamentos", "payments"),
            ("pagamento", "payment"),
            ("ajuda", "help"),
        ],
        _ => &[],
    };

    for (src, dst) in pairs {
        let (next, changed) = replace_phrase_ci_word_boundary(&s, src, dst);
        if changed {
            s = next;
            any_changed = true;
        }
    }

    (s.replace(sentinel, "Contact hidden"), any_changed)
}

pub(crate) fn translate_payload_response(
    text: &str,
    target_lang: Option<&str>,
    target_locale: Option<&str>,
) -> Response {
    let target = target_lang
        .or(target_locale)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("en");

    if text.chars().count() > MAX_TRANSLATION_CHARS {
        return error_response(AppError::bad_request(
            "text_too_long",
            format!(
                "Text to translate cannot exceed {} characters",
                MAX_TRANSLATION_CHARS
            ),
        ));
    }

    let (lang_code, lang_label) = normalize_lang_code(target);

    if text.trim().is_empty() {
        return Json(json!({
            "translated_text": "",
            "original_text": "",
            "original_preserved": "",
            "target_lang": lang_code,
            "target_lang_label": lang_label,
            "target_locale": target,
            "masked_before_translation": false,
            "translated_by": "Dyna AI",
            "empty_input": true,
        }))
        .into_response();
    }

    let masked = mask_contacts(text, None);
    let clean = masked.masked_text.trim();
    let (enhanced, changed) = translate_message_enhanced(clean, lang_code);
    let translated_text = if changed {
        enhanced
    } else {
        // Fallback to core ai::translate_text for any additional phrases
        ai::translate_text(text, lang_code).translated_text
    };

    Json(json!({
        "translated_text": translated_text,
        "original_text": masked.masked_text.clone(),
        "original_preserved": masked.masked_text,
        "target_lang": lang_code,
        "target_lang_label": lang_label,
        "target_locale": target,
        "masked_before_translation": masked.was_masked,
        "translated_by": "Dyna AI",
    }))
    .into_response()
}

pub async fn translate_message(Json(req): Json<TranslateMessageReq>) -> Response {
    translate_payload_response(
        &req.text,
        req.target_lang.as_deref(),
        req.target_locale.as_deref(),
    )
}

// ============================================================================
// 3. Umbrella Multi-Workspace Creation, Payment Methods, EU VAT/VIES & IBAN
// ============================================================================

#[derive(Deserialize)]
pub struct CreateWorkspaceReq {
    pub name: String,
    #[serde(default)]
    pub currency: Option<String>,
    #[serde(default)]
    pub industry: Option<String>,
    #[serde(default)]
    pub website_url: Option<String>,
    #[serde(default)]
    pub country: Option<String>,
}

pub async fn create_workspace(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateWorkspaceReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if view.account_type != "brand_user" {
        return error_response(AppError::forbidden(
            "forbidden",
            "brand or agency account required to create a workspace",
        ));
    }

    let name = req.name.trim();
    if name.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_name",
            "workspace name is required",
        ));
    }

    let curr_raw = req
        .currency
        .as_deref()
        .map(|s| s.trim().to_ascii_uppercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "EUR".into());
    if !matches!(curr_raw.as_str(), "EUR" | "USD" | "GBP") {
        return error_response(AppError::unprocessable(
            "unsupported_currency",
            "currency must be EUR, USD, or GBP",
        ));
    }
    let industry = req
        .industry
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Ecommerce")
        .to_string();
    let country = req
        .country
        .as_deref()
        .map(|s| s.trim().to_ascii_uppercase())
        .filter(|s| s.len() == 2)
        .unwrap_or_else(|| "PT".into());
    let website = req
        .website_url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);

    let wid = new_uuid_v7();
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO workspaces (id, name, industry, country, default_currency, onboarding_completed_at) \
         VALUES ($1,$2,$3,$4,$5,now())",
    )
    .bind(wid)
    .bind(name)
    .bind(&industry)
    .bind(&country)
    .bind(&curr_raw)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    if let Err(e) = sqlx::query(
        "INSERT INTO memberships (id, workspace_id, user_id, role, status) VALUES ($1,$2,$3,'owner','active')",
    )
    .bind(new_uuid_v7())
    .bind(wid)
    .bind(view.user_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    if let Err(e) = sqlx::query(
        "INSERT INTO brand_profiles (workspace_id, website, currency, completion_steps, updated_at) \
         VALUES ($1,$2,$3,1,now())",
    )
    .bind(wid)
    .bind(&website)
    .bind(&curr_raw)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = sqlx::query(
        "INSERT INTO brand_monthly_budgets (workspace_id, legal_entity_name, updated_at) \
         VALUES ($1,$2,now()) ON CONFLICT (workspace_id) DO NOTHING",
    )
    .bind(wid)
    .bind(name)
    .execute(&mut *tx)
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "workspace_id": wid,
            "workspace_name": name,
            "currency": curr_raw,
            "industry": industry,
            "website_url": website.unwrap_or_default(),
            "role": "owner",
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
pub struct AddPaymentMethodReq {
    pub kind: String,
    #[serde(default)]
    pub brand: String,
    #[serde(default)]
    pub last4: String,
    #[serde(default)]
    pub exp: String,
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub is_default: bool,
}

pub async fn add_payment_method(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<AddPaymentMethodReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, role) = match brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if !can_manage_payment_methods(&role) {
        return error_response(AppError::forbidden(
            "rbac_forbidden",
            "only workspace Owners and Admins can manage Stripe payment methods",
        ));
    }

    let kind = req.kind.trim().to_ascii_lowercase();
    if !matches!(
        kind.as_str(),
        "card" | "bank_account" | "apple_pay" | "paypal" | "sepa_debit"
    ) {
        return error_response(AppError::unprocessable(
            "invalid_payment_method_kind",
            "kind must be card, bank_account, apple_pay, paypal, or sepa_debit",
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
    let make_default = req.is_default || list.is_empty();
    if make_default {
        for item in &mut list {
            if let Some(obj) = item.as_object_mut() {
                obj.insert("is_default".into(), Value::Bool(false));
            }
        }
    }

    let pm_id = format!("pm-{}", new_uuid_v7());
    let brand_lbl = if req.brand.trim().is_empty() {
        match kind.as_str() {
            "bank_account" => "Bank Account".into(),
            "apple_pay" => "Apple Pay".into(),
            "paypal" => "PayPal".into(),
            "sepa_debit" => "SEPA Direct Debit".into(),
            _ => "Card".into(),
        }
    } else {
        req.brand.trim().to_string()
    };
    let last4: String = req.last4.chars().filter(|c| c.is_ascii_alphanumeric()).take(4).collect();
    let label = if req.label.trim().is_empty() {
        if last4.is_empty() {
            brand_lbl.clone()
        } else {
            format!("{} •••• {}", brand_lbl, last4)
        }
    } else {
        req.label.trim().to_string()
    };

    let new_pm = json!({
        "id": pm_id,
        "kind": kind,
        "brand": brand_lbl,
        "last4": last4,
        "exp": req.exp.trim(),
        "label": label,
        "is_default": make_default,
    });
    list.push(new_pm.clone());
    let list_json = Value::Array(list);
    let default_pm_type = if matches!(kind.as_str(), "bank_account" | "sepa_debit") {
        "bank_account"
    } else {
        "card"
    };

    if make_default {
        if let Err(e) = sqlx::query(
            "INSERT INTO brand_profiles (workspace_id, saved_payment_methods, default_payment_method_type, updated_at) \
             VALUES ($1,$2,$3,now()) \
             ON CONFLICT (workspace_id) DO UPDATE SET \
               saved_payment_methods = EXCLUDED.saved_payment_methods, \
               default_payment_method_type = EXCLUDED.default_payment_method_type, \
               updated_at = now()",
        )
        .bind(workspace_id)
        .bind(&list_json)
        .bind(default_pm_type)
        .execute(pool)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
    } else if let Err(e) = sqlx::query(
        "INSERT INTO brand_profiles (workspace_id, saved_payment_methods, updated_at) \
         VALUES ($1,$2,now()) \
         ON CONFLICT (workspace_id) DO UPDATE SET saved_payment_methods = EXCLUDED.saved_payment_methods, updated_at = now()",
    )
    .bind(workspace_id)
    .bind(&list_json)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "payment_method": new_pm,
            "saved_payment_methods": list_json,
            "default_payment_method_type": default_pm_type,
        })),
    )
        .into_response()
}

pub async fn delete_payment_method(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, pm_id)): Path<(Uuid, String)>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, role) = match brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if !can_manage_payment_methods(&role) {
        return error_response(AppError::forbidden(
            "rbac_forbidden",
            "only workspace Owners and Admins can remove Stripe payment methods",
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
    let before_len = list.len();
    let mut removed_default = false;
    list.retain(|item| {
        let is_target = item.get("id").and_then(|v| v.as_str()) == Some(pm_id.as_str());
        if is_target && item.get("is_default").and_then(|v| v.as_bool()).unwrap_or(false) {
            removed_default = true;
        }
        !is_target
    });

    if list.len() == before_len {
        return error_response(AppError::not_found("payment method not found"));
    }

    if removed_default {
        if let Some(first) = list.first_mut().and_then(|v| v.as_object_mut()) {
            first.insert("is_default".into(), Value::Bool(true));
        }
    }

    let list_json = Value::Array(list);
    if let Err(e) = sqlx::query(
        "UPDATE brand_profiles SET saved_payment_methods = $1, updated_at = now() WHERE workspace_id = $2",
    )
    .bind(&list_json)
    .bind(workspace_id)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "deleted_id": pm_id,
        "saved_payment_methods": list_json,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct ValidateVatReq {
    pub vat_number: String,
    #[serde(default)]
    pub country: Option<String>,
}

pub async fn validate_workspace_vat(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<ValidateVatReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }

    let res = validate_eu_vat(&req.vat_number, req.country.as_deref());
    let pool = &st.services.db.primary;
    let now = Utc::now();

    let _ = sqlx::query(
        "INSERT INTO brand_monthly_budgets (workspace_id, vat_number, updated_at) \
         VALUES ($1,$2,now()) \
         ON CONFLICT (workspace_id) DO UPDATE SET vat_number = EXCLUDED.vat_number, updated_at = now()",
    )
    .bind(workspace_id)
    .bind(&res.vat_number)
    .execute(pool)
    .await;

    let _ = sqlx::query(
        "INSERT INTO brand_profiles (workspace_id, vat_validation_status, vat_validated_at, updated_at) \
         VALUES ($1,$2,$3,now()) \
         ON CONFLICT (workspace_id) DO UPDATE SET \
           vat_validation_status = EXCLUDED.vat_validation_status, \
           vat_validated_at = EXCLUDED.vat_validated_at, \
           updated_at = now()",
    )
    .bind(workspace_id)
    .bind(&res.status)
    .bind(now)
    .execute(pool)
    .await;

    Json(json!({
        "valid": res.valid,
        "vat_number": res.vat_number,
        "country_code": res.country_code,
        "status": res.status,
        "tax_treatment": res.tax_treatment,
        "vat_rate_pct": res.vat_rate_pct,
        "validated_at": now,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct ValidateIbanReq {
    pub iban: String,
    #[serde(default)]
    pub workspace_id: Option<Uuid>,
}

pub async fn validate_iban(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<ValidateIbanReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let result = validate_iban_iso13616(&req.iban);
    let mut saved = false;
    let pool = &st.services.db.primary;

    if result.valid {
        if let Some(creator_id) = session.creator_id {
            if sqlx::query(
                "UPDATE creator_profiles SET iban_masked = $1, updated_at = now() WHERE id = $2",
            )
            .bind(&result.masked_iban)
            .bind(creator_id)
            .execute(pool)
            .await
            .is_ok()
            {
                saved = true;
            }
        } else if session.account_type == "brand_user" {
            if let Some(wid) = req.workspace_id.or(session.workspace_id) {
                if let Ok(role) =
                    brand_agency_routes::verify_workspace_access(pool, wid, session.user_id).await
                {
                    if can_manage_payment_methods(&role)
                        && sqlx::query(
                            "INSERT INTO brand_profiles (workspace_id, iban_masked, updated_at) \
                             VALUES ($1,$2,now()) \
                             ON CONFLICT (workspace_id) DO UPDATE SET iban_masked = EXCLUDED.iban_masked, updated_at = now()",
                        )
                        .bind(wid)
                        .bind(&result.masked_iban)
                        .execute(pool)
                        .await
                        .is_ok()
                    {
                        saved = true;
                    }
                }
            }
        }
    }

    Json(json!({
        "valid": result.valid,
        "masked_iban": result.masked_iban,
        "country_code": result.country_code,
        "saved": saved,
    }))
    .into_response()
}

// ============================================================================
// 4. Two-Stage Shipping Pickup + Usage Agreement Audit Log + Creator Shipping Consent
// ============================================================================

#[derive(Deserialize)]
pub struct ShippingPickupReq {
    pub pickup_address: String,
    pub package_weight_grams: i32,
    pub package_dimensions: String,
}

pub async fn submit_shipping_pickup(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, campaign_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<ShippingPickupReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Err(e) = brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }

    let addr = req.pickup_address.trim();
    let dims = req.package_dimensions.trim();
    if addr.is_empty() || dims.is_empty() || req.package_weight_grams <= 0 {
        return error_response(AppError::unprocessable(
            "invalid_shipping_pickup",
            "pickup_address, positive package_weight_grams, and package_dimensions are required",
        ));
    }

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let camp_curr: Option<String> = sqlx::query_scalar(
        "UPDATE campaigns \
         SET shipping_pickup_address = $1, \
             shipping_package_weight_grams = $2, \
             shipping_package_dimensions = $3, \
             updated_at = now() \
         WHERE id = $4 AND workspace_id = $5 \
         RETURNING currency",
    )
    .bind(addr)
    .bind(req.package_weight_grams)
    .bind(dims)
    .bind(campaign_id)
    .bind(workspace_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| AppError::internal(e.to_string()))
    .ok()
    .flatten();

    let Some(currency) = camp_curr else {
        return error_response(AppError::not_found("campaign not found"));
    };
    let curr_clean = currency.trim().to_string();

    // Find booked job for this campaign and create/update shipping_tasks (`status = 'quote_needed'`)
    let job_id: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM jobs WHERE campaign_id = $1 AND workspace_id = $2 \
         AND status NOT IN ('cancelled','declined','expired') ORDER BY created_at DESC LIMIT 1",
    )
    .bind(campaign_id)
    .bind(workspace_id)
    .fetch_optional(&mut *tx)
    .await
    .unwrap_or(None);

    let mut shipping_task_id: Option<Uuid> = None;
    if let Some(jid) = job_id {
        let existing_task: Option<Uuid> = sqlx::query_scalar(
            "SELECT id FROM shipping_tasks WHERE job_id = $1 ORDER BY created_at DESC LIMIT 1",
        )
        .bind(jid)
        .fetch_optional(&mut *tx)
        .await
        .unwrap_or(None);

        if let Some(tid) = existing_task {
            let _ = sqlx::query(
                "UPDATE shipping_tasks SET status = 'quote_needed', updated_at = now() WHERE id = $1",
            )
            .bind(tid)
            .execute(&mut *tx)
            .await;
            shipping_task_id = Some(tid);
        } else {
            let tid = new_uuid_v7();
            if let Err(e) = sqlx::query(
                "INSERT INTO shipping_tasks (id, workspace_id, job_id, status, currency) \
                 VALUES ($1,$2,$3,'quote_needed',$4)",
            )
            .bind(tid)
            .bind(workspace_id)
            .bind(jid)
            .bind(&curr_clean)
            .execute(&mut *tx)
            .await
            {
                return error_response(AppError::internal(e.to_string()));
            }
            shipping_task_id = Some(tid);
        }
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "campaign_id": campaign_id,
        "job_id": job_id,
        "shipping_task_id": shipping_task_id,
        "status": "quote_needed",
        "stage": "awaiting_dhl_quote",
        "pickup_address": addr,
        "package_weight_grams": req.package_weight_grams,
        "package_dimensions": dims,
    }))
    .into_response()
}

pub async fn accept_brand_usage_agreement(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, campaign_id)): Path<(Uuid, Uuid)>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, _) =
        match brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };
    let ip = extract_client_ip(&headers);
    let pool = &st.services.db.primary;

    let row = match sqlx::query(
        "UPDATE campaigns \
         SET usage_agreement_brand_accepted_at = now(), \
             usage_agreement_brand_user_id = $1, \
             usage_agreement_brand_ip = $2, \
             contract_language = 'en', \
             updated_at = now() \
         WHERE id = $3 AND workspace_id = $4 \
         RETURNING usage_agreement_brand_accepted_at",
    )
    .bind(view.user_id)
    .bind(&ip)
    .bind(campaign_id)
    .bind(workspace_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("campaign not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    // Dual-signature contract tracking on associated jobs (correction_v9 §2.6):
    // Only mark executed/finalized when BOTH brand_signed_at AND creator_signed_at are present.
    let _ = sqlx::query(
        "UPDATE jobs \
         SET brand_signed_at = COALESCE(brand_signed_at, now()), \
             contract_language = 'en', \
             contract_status = CASE WHEN creator_signed_at IS NOT NULL THEN 'executed' ELSE 'brand_signed' END, \
             updated_at = now() \
         WHERE campaign_id = $1 AND workspace_id = $2",
    )
    .bind(campaign_id)
    .bind(workspace_id)
    .execute(pool)
    .await;

    let accepted_at: DateTime<Utc> = row.get("usage_agreement_brand_accepted_at");
    Json(json!({
        "campaign_id": campaign_id,
        "accepted": true,
        "accepted_at": accepted_at,
        "brand_signed_at": accepted_at,
        "contract_language": "en",
        "user_id": view.user_id,
        "ip": ip,
    }))
    .into_response()
}

pub async fn accept_creator_usage_agreement(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(job_id): Path<Uuid>,
) -> Response {
    let (session, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let ip = extract_client_ip(&headers);
    let pool = &st.services.db.primary;

    let row = match sqlx::query(
        "UPDATE jobs \
         SET usage_agreement_creator_accepted_at = now(), \
             usage_agreement_creator_user_id = $1, \
             usage_agreement_creator_ip = $2, \
             creator_signed_at = COALESCE(creator_signed_at, now()), \
             contract_language = 'en', \
             contract_status = CASE WHEN brand_signed_at IS NOT NULL THEN 'executed' ELSE 'creator_signed' END, \
             updated_at = now() \
         WHERE id = $3 AND creator_id = $4 \
         RETURNING usage_agreement_creator_accepted_at, brand_signed_at, creator_signed_at, contract_status, contract_language",
    )
    .bind(session.user_id)
    .bind(&ip)
    .bind(job_id)
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("job not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let accepted_at: DateTime<Utc> = row.get("usage_agreement_creator_accepted_at");
    let brand_signed_at: Option<DateTime<Utc>> = row.get("brand_signed_at");
    let creator_signed_at: Option<DateTime<Utc>> = row.get("creator_signed_at");
    let contract_status: String = row.get("contract_status");
    let contract_language: String = row.get("contract_language");
    let executed = brand_signed_at.is_some() && creator_signed_at.is_some();
    Json(json!({
        "job_id": job_id,
        "accepted": true,
        "accepted_at": accepted_at,
        "brand_signed_at": brand_signed_at,
        "creator_signed_at": creator_signed_at,
        "contract_status": contract_status,
        "contract_language": contract_language,
        "executed": executed,
        "user_id": session.user_id,
        "ip": ip,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct CreatorShippingConsentReq {
    pub opted_in: bool,
    #[serde(default)]
    pub recipient_name: String,
    #[serde(default)]
    pub street_line1: String,
    #[serde(default)]
    pub street_line2: Option<String>,
    #[serde(default)]
    pub city: String,
    #[serde(default)]
    pub postal_code: String,
    #[serde(default)]
    pub country: String,
    #[serde(default)]
    pub phone: Option<String>,
}

pub async fn submit_creator_shipping_consent(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(job_id): Path<Uuid>,
    Json(req): Json<CreatorShippingConsentReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let owns: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM jobs WHERE id = $1 AND creator_id = $2)",
    )
    .bind(job_id)
    .bind(creator_id)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(false);
    if !owns {
        return error_response(AppError::not_found("job not found"));
    }

    if req.opted_in {
        if req.recipient_name.trim().is_empty()
            || req.street_line1.trim().is_empty()
            || req.city.trim().is_empty()
            || req.postal_code.trim().is_empty()
        {
            return error_response(AppError::unprocessable(
                "incomplete_shipping_address",
                "recipient_name, street_line1, city, and postal_code are required when opting into shipping",
            ));
        }

        let cc = if req.country.trim().len() == 2 {
            req.country.trim().to_ascii_uppercase()
        } else {
            "PT".into()
        };
        let phone_bytes = req
            .phone
            .as_deref()
            .map(|s| s.trim().as_bytes().to_vec())
            .unwrap_or_default();

        if let Err(e) = sqlx::query(
            "INSERT INTO creator_private_addresses \
             (id, creator_id, recipient_name_encrypted, street_line1_encrypted, street_line2_encrypted, \
              city_encrypted, postal_code_encrypted, country, phone_encrypted, updated_at) \
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now()) \
             ON CONFLICT (creator_id) DO UPDATE SET \
               recipient_name_encrypted = EXCLUDED.recipient_name_encrypted, \
               street_line1_encrypted = EXCLUDED.street_line1_encrypted, \
               street_line2_encrypted = COALESCE(EXCLUDED.street_line2_encrypted, creator_private_addresses.street_line2_encrypted), \
               city_encrypted = EXCLUDED.city_encrypted, \
               postal_code_encrypted = EXCLUDED.postal_code_encrypted, \
               country = EXCLUDED.country, \
               phone_encrypted = CASE WHEN length(EXCLUDED.phone_encrypted) > 0 THEN EXCLUDED.phone_encrypted ELSE creator_private_addresses.phone_encrypted END, \
               updated_at = now()",
        )
        .bind(new_uuid_v7())
        .bind(creator_id)
        .bind(req.recipient_name.trim().as_bytes())
        .bind(req.street_line1.trim().as_bytes())
        .bind(req.street_line2.as_deref().map(|s| s.trim().as_bytes()))
        .bind(req.city.trim().as_bytes())
        .bind(req.postal_code.trim().as_bytes())
        .bind(&cc)
        .bind(&phone_bytes)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }

        let _ = sqlx::query(
            "UPDATE jobs \
             SET creator_shipping_opted_in = true, \
                 creator_shipping_address_confirmed_at = now(), \
                 updated_at = now() \
             WHERE id = $1 AND creator_id = $2",
        )
        .bind(job_id)
        .bind(creator_id)
        .execute(&mut *tx)
        .await;
    } else {
        let _ = sqlx::query(
            "UPDATE jobs SET creator_shipping_opted_in = false, updated_at = now() \
             WHERE id = $1 AND creator_id = $2",
        )
        .bind(job_id)
        .bind(creator_id)
        .execute(&mut *tx)
        .await;
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    Json(json!({
        "job_id": job_id,
        "opted_in": req.opted_in,
        "confirmed_at": if req.opted_in { Some(Utc::now()) } else { None },
    }))
    .into_response()
}

// ============================================================================
// 5. DynaBrain Context Vault & Creator Shared Documents
// ============================================================================

#[derive(Deserialize)]
pub struct CreateDynaBrainItemReq {
    #[serde(default)]
    pub item_kind: Option<String>,
    pub title: String,
    #[serde(default)]
    pub content_or_url: String,
    #[serde(default)]
    pub file_name: String,
    #[serde(default)]
    pub mime_type: String,
    #[serde(default)]
    pub size_bytes: i64,
    #[serde(default)]
    pub category_niche: Option<String>,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub metrics_summary: Option<String>,
    #[serde(default)]
    pub notes_next_steps: Option<String>,
}

fn validate_dynabrain_item(req: &CreateDynaBrainItemReq) -> Result<(String, String), AppError> {
    let title = req.title.trim();
    if title.is_empty() {
        return Err(AppError::unprocessable("invalid_title", "title is required"));
    }
    let kind = req
        .item_kind
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "document".into());
    if !matches!(
        kind.as_str(),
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
        return Err(AppError::unprocessable(
            "invalid_item_kind",
            "item_kind must be document, link, note, guideline, contact, image, idea, campaign_concept, or metric",
        ));
    }
    let status = req
        .status
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "pending".into());
    if !matches!(
        status.as_str(),
        "pending" | "in_review" | "accepted" | "ready_for_campaign" | "archived"
    ) {
        return Err(AppError::unprocessable(
            "invalid_status",
            "status must be pending, in_review, accepted, ready_for_campaign, or archived",
        ));
    }
    let fname_lower = req.file_name.to_ascii_lowercase();
    if fname_lower.ends_with(".svg")
        || fname_lower.ends_with(".html")
        || fname_lower.ends_with(".htm")
    {
        return Err(AppError::unprocessable(
            "forbidden_file_type",
            "SVG and HTML files are forbidden (DEC-13)",
        ));
    }
    Ok((kind, status))
}

pub(crate) fn dynabrain_row_to_json(r: &sqlx::postgres::PgRow) -> Value {
    json!({
        "id": r.get::<Uuid, _>("id"),
        "owner_type": r.get::<String, _>("owner_type"),
        "item_kind": r.get::<String, _>("item_kind"),
        "title": r.get::<String, _>("title"),
        "content_or_url": r.get::<String, _>("content_or_url"),
        "file_name": r.get::<String, _>("file_name"),
        "mime_type": r.get::<String, _>("mime_type"),
        "size_bytes": r.get::<i64, _>("size_bytes"),
        "uploaded_by": r.get::<Option<Uuid>, _>("uploaded_by"),
        "category_niche": r.get::<String, _>("category_niche"),
        "status": r.get::<String, _>("status"),
        "metrics_summary": r.get::<String, _>("metrics_summary"),
        "notes_next_steps": r.get::<String, _>("notes_next_steps"),
        "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
    })
}

pub async fn list_workspace_dynabrain(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
) -> Response {
    if let Err(e) = brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
        return error_response(e);
    }
    let rows = match sqlx::query(
        "SELECT id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, \
         uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at \
         FROM dynabrain_items WHERE workspace_id = $1 AND owner_type = 'brand' \
         ORDER BY updated_at DESC, created_at DESC LIMIT 100",
    )
    .bind(workspace_id)
    .fetch_all(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let items: Vec<Value> = rows.iter().map(dynabrain_row_to_json).collect();
    Json(json!({ "workspace_id": workspace_id, "items": items })).into_response()
}

pub async fn create_workspace_dynabrain(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<CreateDynaBrainItemReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, role) =
        match brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };
    if !can_upload_brand_files(&role) {
        return error_response(AppError::forbidden(
            "rbac_forbidden",
            "your workspace role does not permit uploading brand files",
        ));
    }
    let (kind, status) = match validate_dynabrain_item(&req) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let category_niche = req
        .category_niche
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("General");
    let metrics_summary = req.metrics_summary.as_deref().map(str::trim).unwrap_or("");
    let notes_next_steps = req.notes_next_steps.as_deref().map(str::trim).unwrap_or("");

    let id = new_uuid_v7();
    let row = match sqlx::query(
        "INSERT INTO dynabrain_items \
         (id, workspace_id, creator_id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, uploaded_by, category_niche, status, metrics_summary, notes_next_steps) \
         VALUES ($1,$2,NULL,'brand',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) \
         RETURNING id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at",
    )
    .bind(id)
    .bind(workspace_id)
    .bind(&kind)
    .bind(req.title.trim())
    .bind(req.content_or_url.trim())
    .bind(req.file_name.trim())
    .bind(req.mime_type.trim())
    .bind(req.size_bytes.max(0))
    .bind(view.user_id)
    .bind(category_niche)
    .bind(&status)
    .bind(metrics_summary)
    .bind(notes_next_steps)
    .fetch_one(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    (StatusCode::CREATED, Json(dynabrain_row_to_json(&row))).into_response()
}

pub async fn delete_workspace_dynabrain(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, item_id)): Path<(Uuid, Uuid)>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, role) =
        match brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };
    if !can_delete_brand_files(&role) {
        return error_response(AppError::forbidden(
            "rbac_forbidden",
            "only workspace Owners and Admins can delete brand files",
        ));
    }

    let res = sqlx::query(
        "DELETE FROM dynabrain_items WHERE id = $1 AND workspace_id = $2 AND owner_type = 'brand'",
    )
    .bind(item_id)
    .bind(workspace_id)
    .execute(&st.services.db.primary)
    .await;

    match res {
        Ok(done) if done.rows_affected() > 0 => {
            Json(json!({ "id": item_id, "deleted": true })).into_response()
        }
        Ok(_) => error_response(AppError::not_found("dynabrain item not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

pub async fn list_creator_documents(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session_readonly(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let rows = match sqlx::query(
        "SELECT id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, \
         uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at \
         FROM dynabrain_items WHERE creator_id = $1 AND owner_type = 'creator' \
         ORDER BY updated_at DESC, created_at DESC LIMIT 100",
    )
    .bind(creator_id)
    .fetch_all(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let items: Vec<Value> = rows.iter().map(dynabrain_row_to_json).collect();
    Json(json!({ "items": items })).into_response()
}

pub async fn create_creator_document(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateDynaBrainItemReq>,
) -> Response {
    let (session, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let (kind, status) = match validate_dynabrain_item(&req) {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let category_niche = req
        .category_niche
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("General");
    let metrics_summary = req.metrics_summary.as_deref().map(str::trim).unwrap_or("");
    let notes_next_steps = req.notes_next_steps.as_deref().map(str::trim).unwrap_or("");

    let id = new_uuid_v7();
    let row = match sqlx::query(
        "INSERT INTO dynabrain_items \
         (id, workspace_id, creator_id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, uploaded_by, category_niche, status, metrics_summary, notes_next_steps) \
         VALUES ($1,NULL,$2,'creator',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) \
         RETURNING id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at",
    )
    .bind(id)
    .bind(creator_id)
    .bind(&kind)
    .bind(req.title.trim())
    .bind(req.content_or_url.trim())
    .bind(req.file_name.trim())
    .bind(req.mime_type.trim())
    .bind(req.size_bytes.max(0))
    .bind(session.user_id)
    .bind(category_niche)
    .bind(&status)
    .bind(metrics_summary)
    .bind(notes_next_steps)
    .fetch_one(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    (StatusCode::CREATED, Json(dynabrain_row_to_json(&row))).into_response()
}

pub async fn delete_creator_document(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(item_id): Path<Uuid>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let res = sqlx::query(
        "DELETE FROM dynabrain_items WHERE id = $1 AND creator_id = $2 AND owner_type = 'creator'",
    )
    .bind(item_id)
    .bind(creator_id)
    .execute(&st.services.db.primary)
    .await;

    match res {
        Ok(done) if done.rows_affected() > 0 => {
            Json(json!({ "id": item_id, "deleted": true })).into_response()
        }
        Ok(_) => error_response(AppError::not_found("document not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

// ============================================================================
// 6. Calendar Custom Notes & Prep Time (Both Brands & Creators)
// ============================================================================

#[derive(Deserialize, Default)]
pub struct CalendarNotesQuery {
    pub workspace_id: Option<Uuid>,
}

fn calendar_note_row_to_json(r: &sqlx::postgres::PgRow) -> Value {
    json!({
        "id": r.get::<Uuid, _>("id"),
        "entry_date": r.get::<NaiveDate, _>("entry_date"),
        "title": r.get::<String, _>("title"),
        "body": r.get::<String, _>("body"),
        "category": r.get::<String, _>("category"),
        "prep_minutes": r.get::<i32, _>("prep_minutes"),
        "workspace_id": r.get::<Option<Uuid>, _>("workspace_id"),
        "creator_id": r.get::<Option<Uuid>, _>("creator_id"),
        "created_at": r.get::<DateTime<Utc>, _>("created_at"),
    })
}

pub async fn list_calendar_notes(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Query(query): Query<CalendarNotesQuery>,
) -> Response {
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let rows = if let Some(cid) = session.creator_id {
        sqlx::query(
            "SELECT id, entry_date, title, body, category, prep_minutes, workspace_id, creator_id, created_at \
             FROM calendar_notes WHERE user_id = $1 OR creator_id = $2 ORDER BY entry_date ASC, created_at DESC LIMIT 200",
        )
        .bind(session.user_id)
        .bind(cid)
        .fetch_all(pool)
        .await
    } else if let Ok((wid, _)) =
        brand_agency_routes::resolve_accessible_workspace(pool, &session, query.workspace_id).await
    {
        sqlx::query(
            "SELECT id, entry_date, title, body, category, prep_minutes, workspace_id, creator_id, created_at \
             FROM calendar_notes WHERE workspace_id = $1 OR (user_id = $2 AND workspace_id IS NULL) \
             ORDER BY entry_date ASC, created_at DESC LIMIT 200",
        )
        .bind(wid)
        .bind(session.user_id)
        .fetch_all(pool)
        .await
    } else {
        sqlx::query(
            "SELECT id, entry_date, title, body, category, prep_minutes, workspace_id, creator_id, created_at \
             FROM calendar_notes WHERE user_id = $1 ORDER BY entry_date ASC, created_at DESC LIMIT 200",
        )
        .bind(session.user_id)
        .fetch_all(pool)
        .await
    };

    match rows {
        Ok(rs) => {
            let items: Vec<Value> = rs.iter().map(calendar_note_row_to_json).collect();
            Json(json!({ "items": items })).into_response()
        }
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Deserialize)]
pub struct CreateCalendarNoteReq {
    pub entry_date: NaiveDate,
    pub title: String,
    #[serde(default)]
    pub body: String,
    #[serde(default)]
    pub category: Option<String>,
    #[serde(default)]
    pub prep_minutes: Option<i32>,
    #[serde(default)]
    pub workspace_id: Option<Uuid>,
}

pub async fn create_calendar_note(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateCalendarNoteReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let title = req.title.trim();
    if title.is_empty() {
        return error_response(AppError::unprocessable("invalid_title", "note title is required"));
    }

    let pool = &st.services.db.primary;
    let target_ws = if session.account_type == "brand_user" {
        let wid = req.workspace_id.or(session.workspace_id);
        if let Some(w) = wid {
            if let Err(e) = brand_agency_routes::verify_workspace_access(pool, w, session.user_id).await {
                return error_response(e);
            }
        }
        wid
    } else {
        None
    };

    let category = req
        .category
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("note");
    let prep_minutes = req.prep_minutes.unwrap_or(30).clamp(0, 1440);
    let id = new_uuid_v7();

    let row = match sqlx::query(
        "INSERT INTO calendar_notes (id, user_id, workspace_id, creator_id, entry_date, title, body, category, prep_minutes) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) \
         RETURNING id, entry_date, title, body, category, prep_minutes, workspace_id, creator_id, created_at",
    )
    .bind(id)
    .bind(session.user_id)
    .bind(target_ws)
    .bind(session.creator_id)
    .bind(req.entry_date)
    .bind(title)
    .bind(req.body.trim())
    .bind(category)
    .bind(prep_minutes)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    (StatusCode::CREATED, Json(calendar_note_row_to_json(&row))).into_response()
}

pub async fn delete_calendar_note(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(note_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let row = match sqlx::query(
        "SELECT user_id, workspace_id, creator_id FROM calendar_notes WHERE id = $1",
    )
    .bind(note_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("calendar note not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let owner_uid: Uuid = row.get("user_id");
    let note_ws: Option<Uuid> = row.get("workspace_id");
    let note_cid: Option<Uuid> = row.get("creator_id");

    let allowed = owner_uid == session.user_id
        || (note_cid.is_some() && note_cid == session.creator_id)
        || match note_ws {
            Some(wid) => brand_agency_routes::verify_workspace_access(pool, wid, session.user_id)
                .await
                .is_ok(),
            None => false,
        };
    if !allowed {
        return error_response(AppError::forbidden(
            "forbidden",
            "you do not have permission to delete this calendar note",
        ));
    }

    let _ = sqlx::query("DELETE FROM calendar_notes WHERE id = $1")
        .bind(note_id)
        .execute(pool)
        .await;

    Json(json!({ "id": note_id, "deleted": true })).into_response()
}

// ============================================================================
// 7. Community Polls Voting & Public Creator Groups
// ============================================================================

#[derive(Deserialize)]
pub struct VotePollReq {
    pub option_index: i32,
}

pub async fn vote_community_poll(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(post_id): Path<Uuid>,
    Json(req): Json<VotePollReq>,
) -> Response {
    let (session, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let post_row = sqlx::query(
        "SELECT author_creator_id, poll_options FROM community_posts WHERE id = $1",
    )
    .bind(post_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);

    let Some(post_row) = post_row else {
        return error_response(AppError::not_found("community post not found"));
    };
    let author_creator_id: Uuid = post_row.get("author_creator_id");
    if author_creator_id == creator_id {
        return error_response(AppError::forbidden(
            "self_vote_forbidden",
            "You cannot vote on your own community post",
        ));
    }
    let opts_json: Value = post_row.get("poll_options");
    let opt_count = opts_json.as_array().map(|a| a.len()).unwrap_or(0);
    if opt_count == 0 || req.option_index < 0 || (req.option_index as usize) >= opt_count {
        return error_response(AppError::unprocessable(
            "invalid_poll_option",
            "option_index is out of bounds for this poll",
        ));
    }

    if let Err(e) = sqlx::query(
        "INSERT INTO community_poll_votes (post_id, voter_user_id, option_index) \
         VALUES ($1,$2,$3) \
         ON CONFLICT (post_id, voter_user_id) DO UPDATE SET option_index = EXCLUDED.option_index, created_at = now()",
    )
    .bind(post_id)
    .bind(session.user_id)
    .bind(req.option_index)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let tally_rows = sqlx::query(
        "SELECT option_index, COUNT(*)::bigint AS cnt FROM community_poll_votes WHERE post_id = $1 GROUP BY option_index",
    )
    .bind(post_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut tallies = vec![0i64; opt_count];
    let mut total_votes = 0i64;
    for tr in tally_rows {
        let idx: i32 = tr.get("option_index");
        let cnt: i64 = tr.get("cnt");
        if idx >= 0 && (idx as usize) < opt_count {
            tallies[idx as usize] = cnt;
            total_votes += cnt;
        }
    }

    Json(json!({
        "post_id": post_id,
        "my_vote": req.option_index,
        "tallies": tallies,
        "total_votes": total_votes,
    }))
    .into_response()
}

pub(crate) async fn load_community_groups_for_creator(pool: &PgPool, creator_id: Uuid) -> Vec<Value> {
    // Deduplicate private/public groups by id (correction_v9 §2.7)
    let rows = sqlx::query(
        "SELECT * FROM ( \
           SELECT DISTINCT ON (g.id) g.id, g.name, g.description, g.niche_topic, g.owner_creator_id, g.is_public, \
            g.invite_code, g.screening_question, g.category, g.created_at, \
            cp.short_name AS owner_name, \
            (SELECT COUNT(DISTINCT m.creator_id) FROM community_group_members m WHERE m.group_id = g.id AND m.status = 'accepted') AS member_count, \
            (SELECT m.status FROM community_group_members m WHERE m.group_id = g.id AND m.creator_id = $1 LIMIT 1) AS my_status \
           FROM community_groups g \
           JOIN creator_profiles cp ON cp.id = g.owner_creator_id \
           WHERE g.is_public = true \
              OR g.owner_creator_id = $1 \
              OR EXISTS(SELECT 1 FROM community_group_members m WHERE m.group_id = g.id AND m.creator_id = $1) \
           ORDER BY g.id, g.created_at DESC \
         ) dedup \
         ORDER BY dedup.created_at DESC LIMIT 100",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut out: Vec<Value> = Vec::new();
    for r in rows {
        let gid: Uuid = r.get("id");
        let owner_cid: Uuid = r.get("owner_creator_id");
        let is_owner = owner_cid == creator_id;
        let is_public: bool = r.get("is_public");
        let my_status: Option<String> = r.get("my_status");
        let raw_invite: String = r.get("invite_code");
        let visible_invite = if is_owner || is_public || my_status.as_deref() == Some("accepted") {
            raw_invite
        } else {
            String::new()
        };

        let pending_requests: Vec<Value> = if is_owner {
            let p_rows = sqlx::query(
                "SELECT m.creator_id, cp.short_name, m.screening_answer, m.created_at \
                 FROM community_group_members m \
                 JOIN creator_profiles cp ON cp.id = m.creator_id \
                 WHERE m.group_id = $1 AND m.status = 'pending' ORDER BY m.created_at ASC",
            )
            .bind(gid)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            p_rows
                .into_iter()
                .map(|pr| {
                    json!({
                        "creator_id": pr.get::<Uuid, _>("creator_id"),
                        "short_name": pr.get::<String, _>("short_name"),
                        "screening_answer": pr.get::<String, _>("screening_answer"),
                        "created_at": pr.get::<DateTime<Utc>, _>("created_at"),
                    })
                })
                .collect()
        } else {
            Vec::new()
        };

        out.push(json!({
            "group_id": gid,
            "name": r.get::<String, _>("name"),
            "description": r.get::<String, _>("description"),
            "niche_topic": r.get::<String, _>("niche_topic"),
            "category": r.get::<String, _>("category"),
            "owner_creator_id": owner_cid,
            "owner_name": creator_routes::format_public_author_name(&r.get::<String, _>("owner_name")),
            "is_owner": is_owner,
            "is_public": is_public,
            "invite_code": visible_invite,
            "screening_question": r.get::<String, _>("screening_question"),
            "member_count": r.get::<i64, _>("member_count"),
            "my_membership_status": my_status,
            "pending_requests": pending_requests,
            "created_at": r.get::<DateTime<Utc>, _>("created_at"),
        }));
    }
    out
}

pub async fn list_community_groups(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session_readonly(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let items = load_community_groups_for_creator(&st.services.db.primary, creator_id).await;
    Json(json!({ "items": items })).into_response()
}

#[derive(Deserialize)]
pub struct CreateCommunityGroupReq {
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub niche_topic: Option<String>,
    #[serde(default)]
    pub is_public: Option<bool>,
    #[serde(default)]
    pub screening_question: Option<String>,
    #[serde(default)]
    pub category: Option<String>,
}

pub async fn create_community_group(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateCommunityGroupReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let name = mask_contacts(req.name.trim(), None).masked_text;
    if name.trim().is_empty() {
        return error_response(AppError::unprocessable("invalid_name", "group name is required"));
    }
    let desc = mask_contacts(req.description.trim(), None).masked_text;
    let niche = req
        .niche_topic
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("General");
    let category = req
        .category
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("general");
    let screening_question = req
        .screening_question
        .as_deref()
        .map(|s| mask_contacts(s.trim(), None).masked_text)
        .unwrap_or_default();
    let is_public = req.is_public.unwrap_or(true);

    let gid = new_uuid_v7();
    let hex = gid.simple().to_string();
    let invite_code = format!("GRP-{}", hex[(hex.len() - 8)..].to_ascii_uppercase());

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO community_groups (id, name, description, niche_topic, owner_creator_id, is_public, invite_code, screening_question, category) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    )
    .bind(gid)
    .bind(&name)
    .bind(&desc)
    .bind(niche)
    .bind(creator_id)
    .bind(is_public)
    .bind(&invite_code)
    .bind(&screening_question)
    .bind(category)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    if let Err(e) = sqlx::query(
        "INSERT INTO community_group_members (group_id, creator_id, status) VALUES ($1,$2,'accepted')",
    )
    .bind(gid)
    .bind(creator_id)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "group_id": gid,
            "name": name,
            "description": desc,
            "niche_topic": niche,
            "category": category,
            "is_public": is_public,
            "invite_code": invite_code,
            "screening_question": screening_question,
            "is_owner": true,
            "member_count": 1,
            "my_membership_status": "accepted",
        })),
    )
        .into_response()
}

#[derive(Deserialize, Default)]
pub struct JoinCommunityGroupReq {
    #[serde(default)]
    pub screening_answer: Option<String>,
    #[serde(default)]
    pub invite_code: Option<String>,
}

pub async fn join_community_group(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(group_id): Path<Uuid>,
    payload: Option<Json<JoinCommunityGroupReq>>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let req = payload.map(|Json(p)| p).unwrap_or_default();
    let pool = &st.services.db.primary;

    let group_row = match sqlx::query(
        "SELECT is_public, invite_code FROM community_groups WHERE id = $1",
    )
    .bind(group_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("community group not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let is_public: bool = group_row.get("is_public");
    let group_invite: String = group_row.get("invite_code");
    let invite_matches = !group_invite.trim().is_empty()
        && req
            .invite_code
            .as_deref()
            .map(|c| c.trim().eq_ignore_ascii_case(group_invite.trim()))
            .unwrap_or(false);

    let target_status = if is_public || invite_matches {
        "accepted"
    } else {
        "pending"
    };
    let screening_answer = req
        .screening_answer
        .as_deref()
        .map(|s| mask_contacts(s.trim(), None).masked_text)
        .unwrap_or_default();

    let status: String = match sqlx::query_scalar(
        "INSERT INTO community_group_members (group_id, creator_id, status, screening_answer) \
         VALUES ($1,$2,$3,$4) \
         ON CONFLICT (group_id, creator_id) DO UPDATE \
         SET status = CASE WHEN community_group_members.status = 'accepted' THEN 'accepted' ELSE EXCLUDED.status END, \
             screening_answer = CASE WHEN EXCLUDED.screening_answer <> '' THEN EXCLUDED.screening_answer ELSE community_group_members.screening_answer END \
         RETURNING status",
    )
    .bind(group_id)
    .bind(creator_id)
    .bind(target_status)
    .bind(&screening_answer)
    .fetch_one(pool)
    .await
    {
        Ok(s) => s,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    Json(json!({
        "group_id": group_id,
        "status": status,
        "joined_immediately": status == "accepted",
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct GroupMemberDecisionReq {
    pub decision: String, // "accepted" | "declined"
}

pub async fn decide_community_group_member(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((group_id, target_creator_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<GroupMemberDecisionReq>,
) -> Response {
    let (session, caller_creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let decision = req.decision.trim().to_ascii_lowercase();
    if !matches!(decision.as_str(), "accepted" | "declined") {
        return error_response(AppError::unprocessable(
            "invalid_decision",
            "decision must be accepted or declined",
        ));
    }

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
    if owner_id != caller_creator_id {
        return error_response(AppError::forbidden(
            "forbidden",
            "only the group owner can approve or decline join requests",
        ));
    }

    let res = sqlx::query(
        "UPDATE community_group_members \
         SET status = $1, reviewed_by = $2, reviewed_at = now() \
         WHERE group_id = $3 AND creator_id = $4",
    )
    .bind(&decision)
    .bind(session.user_id)
    .bind(group_id)
    .bind(target_creator_id)
    .execute(pool)
    .await;

    match res {
        Ok(done) if done.rows_affected() > 0 => Json(json!({
            "group_id": group_id,
            "creator_id": target_creator_id,
            "status": decision,
        }))
        .into_response(),
        Ok(_) => error_response(AppError::not_found("join request not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

// ============================================================================
// 8. Creator Goal Checklists, Brand Reviews of Creators & GDPR Export Request
// ============================================================================

#[derive(Deserialize, Serialize)]
pub struct GoalChecklistItem {
    pub text: String,
    #[serde(default)]
    pub done: bool,
}

#[derive(Deserialize)]
pub struct UpdateGoalChecklistReq {
    pub checklist: Vec<GoalChecklistItem>,
}

pub async fn update_creator_goal_checklist(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(goal_id): Path<Uuid>,
    Json(req): Json<UpdateGoalChecklistReq>,
) -> Response {
    let (_, creator_id) = match creator_routes::require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let clean_items: Vec<GoalChecklistItem> = req
        .checklist
        .into_iter()
        .filter(|i| !i.text.trim().is_empty())
        .map(|i| GoalChecklistItem {
            text: i.text.trim().to_string(),
            done: i.done,
        })
        .collect();
    let checklist_json = serde_json::to_value(&clean_items).unwrap_or_else(|_| json!([]));

    let updated = sqlx::query_scalar::<_, Uuid>(
        "UPDATE creator_goals SET checklist = $1 WHERE id = $2 AND creator_id = $3 RETURNING id",
    )
    .bind(&checklist_json)
    .bind(goal_id)
    .bind(creator_id)
    .fetch_optional(&st.services.db.primary)
    .await;

    match updated {
        Ok(Some(_)) => Json(json!({
            "goal_id": goal_id,
            "checklist": checklist_json,
        }))
        .into_response(),
        Ok(None) => error_response(AppError::not_found("creator goal not found")),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Deserialize)]
pub struct ReviewCreatorReq {
    pub rating: i16,
    pub comment: String,
}

pub async fn review_creator_on_job(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, job_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<ReviewCreatorReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (view, _) =
        match brand_agency_routes::require_workspace_session(&st, &headers, workspace_id).await {
            Ok(v) => v,
            Err(e) => return error_response(e),
        };
    if !(1..=5).contains(&req.rating) {
        return error_response(AppError::unprocessable(
            "invalid_rating",
            "rating must be between 1 and 5 stars",
        ));
    }
    let masked = mask_contacts(req.comment.trim(), None);
    if masked.masked_text.is_empty() {
        return error_response(AppError::unprocessable(
            "empty_comment",
            "review comment is required",
        ));
    }

    let pool = &st.services.db.primary;
    let job_row = match sqlx::query(
        "SELECT campaign_id, creator_id, status FROM jobs WHERE id = $1 AND workspace_id = $2",
    )
    .bind(job_id)
    .bind(workspace_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("job not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let status: String = job_row.get("status");
    if matches!(status.as_str(), "cancelled" | "declined" | "expired") {
        return error_response(AppError::conflict(
            "job_not_reviewable",
            "cannot review a cancelled or declined job",
        ));
    }

    let campaign_id: Uuid = job_row.get("campaign_id");
    let creator_id: Uuid = job_row.get("creator_id");
    let review_id = new_uuid_v7();

    if let Err(e) = sqlx::query(
        "INSERT INTO creator_brand_reviews (id, job_id, campaign_id, workspace_id, creator_id, rating, comment, created_by) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
    )
    .bind(review_id)
    .bind(job_id)
    .bind(campaign_id)
    .bind(workspace_id)
    .bind(creator_id)
    .bind(req.rating)
    .bind(&masked.masked_text)
    .bind(view.user_id)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "review_id": review_id,
            "job_id": job_id,
            "campaign_id": campaign_id,
            "creator_id": creator_id,
            "rating": req.rating,
            "comment": masked.masked_text,
        })),
    )
        .into_response()
}

#[derive(Deserialize, Default)]
pub struct GdprExportRequestReq {
    #[serde(default)]
    pub notes: String,
}

pub async fn request_gdpr_export(
    State(st): State<ApiState>,
    headers: HeaderMap,
    payload: Option<Json<GdprExportRequestReq>>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let notes = payload
        .map(|Json(p)| p.notes.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Customer self-service GDPR Article 15 data export request".into());

    let req_id = new_uuid_v7();
    let due_at = Utc::now() + Duration::days(30);
    if let Err(e) = sqlx::query(
        "INSERT INTO data_subject_requests (id, user_id, request_type, status, due_at, notes) \
         VALUES ($1,$2,'export','received',$3,$4)",
    )
    .bind(req_id)
    .bind(session.user_id)
    .bind(due_at)
    .bind(&notes)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "request_id": req_id,
            "request_type": "export",
            "status": "received",
            "due_at": due_at,
            "message": "Your GDPR data export request has been logged. Our privacy team will prepare your export archive within 30 days.",
        })),
    )
        .into_response()
}

/// Shared loader for brand reviews of a given creator (used in Creator bootstrap & Brand directory).
pub(crate) async fn load_creator_brand_reviews(pool: &PgPool, creator_id: Uuid) -> (Vec<Value>, Option<f64>, usize) {
    let rows = sqlx::query(
        "SELECT r.id, r.job_id, r.campaign_id, COALESCE(c.title, 'Campaign') AS campaign_title, \
         w.name AS workspace_name, r.rating, r.comment, r.created_at \
         FROM creator_brand_reviews r \
         JOIN workspaces w ON w.id = r.workspace_id \
         LEFT JOIN campaigns c ON c.id = r.campaign_id \
         WHERE r.creator_id = $1 ORDER BY r.created_at DESC LIMIT 20",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let count = rows.len();
    let mut sum = 0i64;
    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            let rating: i16 = r.get("rating");
            sum += i64::from(rating);
            json!({
                "id": r.get::<Uuid, _>("id"),
                "job_id": r.get::<Option<Uuid>, _>("job_id"),
                "campaign_id": r.get::<Option<Uuid>, _>("campaign_id"),
                "campaign_title": r.get::<String, _>("campaign_title"),
                "workspace_name": r.get::<String, _>("workspace_name"),
                "rating": rating,
                "comment": r.get::<String, _>("comment"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();
    let avg = if count > 0 {
        Some(((sum as f64 / count as f64) * 10.0).round() / 10.0)
    } else {
        None
    };
    (items, avg, count)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn iban_iso13616_mod97_validator() {
        // Real valid IBANs (PT, DE, GB, ES)
        let pt = validate_iban_iso13616("PT50 0002 0123 1234 5678 9015 4");
        assert!(pt.valid);
        assert_eq!(pt.country_code, "PT");
        assert_eq!(pt.masked_iban, "PT50 •••• •••• 0154");

        let de = validate_iban_iso13616("DE89370400440532013000");
        assert!(de.valid);
        assert_eq!(de.country_code, "DE");

        let gb = validate_iban_iso13616("GB82 WEST 1234 5698 7654 32");
        assert!(gb.valid);
        assert_eq!(gb.country_code, "GB");

        // Invalid checksum & invalid length
        assert!(!validate_iban_iso13616("PT50 0002 0123 1234 5678 9015 5").valid);
        assert!(!validate_iban_iso13616("DE8937040044053201300").valid);
        assert!(!validate_iban_iso13616("INVALID").valid);
    }

    #[test]
    fn eu_vat_validation_local_vs_reverse_charge() {
        let pt = validate_eu_vat("PT514889201", Some("PT"));
        assert!(pt.valid);
        assert_eq!(pt.status, "valid_local_vat");
        assert_eq!(pt.vat_rate_pct, 23);

        let de = validate_eu_vat("DE123456789", None);
        assert!(de.valid);
        assert_eq!(de.status, "valid_reverse_charge");
        assert_eq!(de.vat_rate_pct, 0);

        let nl = validate_eu_vat("NL123456789B01", None);
        assert!(nl.valid);
        assert_eq!(nl.status, "valid_reverse_charge");

        let bad = validate_eu_vat("PT000000000", Some("PT"));
        assert!(!bad.valid);
        assert_eq!(bad.status, "invalid");

        let short = validate_eu_vat("XX123", None);
        assert!(!short.valid);
    }

    #[test]
    fn whole_number_net_payout_and_match_pct_and_links_and_rbac() {
        assert_eq!(net_whole_major_from_gross_minor(10_000), 85);
        assert_eq!(net_whole_major_from_gross_minor(36_000), 306);
        assert_eq!(net_whole_major_from_gross_minor(30_000), 255);
        assert_eq!(net_whole_major_from_gross_minor(27_000), 230); // 229.5 -> 230

        let (pct, reasons) = compute_match_pct(
            "SaaS",
            &["en".into()],
            &["PT".into()],
            &["9:16 vertical video".into()],
            &["Voiceover".into()],
            &["SaaS".into(), "Fintech".into()],
            &["en".into(), "pt".into()],
            "PT",
            &["9:16 vertical video".into()],
            &["Voiceover".into()],
            "pro",
            3,
        );
        assert!((65..=98).contains(&pct));
        assert!(pct >= 90);
        assert!(!reasons.is_empty());

        assert!(contains_external_link("Check https://example.com/brief"));
        assert!(contains_external_link("Visit www.mysite.pt for samples"));
        assert!(contains_external_link("See portfolio.io/work"));
        assert!(!contains_external_link("Filming natural daylight hooks e.g. morning desk shot."));

        assert!(can_manage_payment_methods("owner"));
        assert!(can_manage_payment_methods("admin"));
        assert!(!can_manage_payment_methods("campaign_manager"));
        assert!(!can_manage_payment_methods("manager"));
        assert!(!can_manage_payment_methods("content_reviewer"));
        assert!(!can_manage_payment_methods("viewer"));

        assert!(can_approve_payouts("owner"));
        assert!(!can_approve_payouts("admin"));
        assert!(!can_approve_payouts("campaign_manager"));

        assert!(can_upload_brand_files("campaign_manager"));
        assert!(can_upload_brand_files("manager"));
        assert!(!can_delete_brand_files("campaign_manager"));
        assert!(!can_delete_brand_files("manager"));
        assert!(can_delete_brand_files("owner"));
        assert!(can_delete_brand_files("admin"));
    }
}
