#![forbid(unsafe_code)]

use common::AppError;
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

pub const MASK_TOKEN: &str = "Contact hidden";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MaskingResult {
    pub masked_text: String,
    pub detected_kinds: Vec<String>,
    pub flagged_fragments: Vec<String>,
    pub was_masked: bool,
}

const SOCIAL_DOMAINS: &[(&str, &str)] = &[
    ("wa.me", "whatsapp"),
    ("whatsapp.com", "whatsapp"),
    ("t.me", "telegram"),
    ("telegram.me", "telegram"),
    ("instagram.com", "social_link"),
    ("tiktok.com", "social_link"),
    ("linkedin.com", "social_link"),
    ("facebook.com", "social_link"),
    ("m.me", "social_link"),
    ("messenger.com", "social_link"),
    ("snapchat.com", "social_link"),
    ("twitter.com", "social_link"),
    ("x.com", "social_link"),
    ("youtube.com", "social_link"),
    ("youtu.be", "social_link"),
    ("calendly.com", "social_link"),
    ("discord.gg", "social_link"),
    ("discord.com", "social_link"),
];

const RUNON_CONTACT_PROVIDERS: &[&str] = &[
    "gmail",
    "hotmail",
    "icloud",
    "outlook",
    "protonmail",
    "yahoomail",
    "whatsapp",
];

fn strip_wrapping_emojis_and_punct(s: &str) -> &str {
    s.trim_matches(|c: char| {
        ",.;:!?()[]\"'<>~*|".contains(c)
            || (!c.is_ascii() && !c.is_alphanumeric())
            || matches!(c, '\u{200d}' | '\u{fe0f}' | '\u{20e3}')
    })
}

fn normalize_keycap_digits(input: &str) -> String {
    // Convert emoji keycap sequences like 9️⃣1️⃣2️⃣ into plain ASCII digits while preserving other text
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        if matches!(ch, '\u{fe0f}' | '\u{20e3}') {
            continue;
        }
        out.push(ch);
    }
    out
}

fn looks_like_runon_provider(clean: &str) -> bool {
    let lower = clean.to_ascii_lowercase();
    if lower.len() < 7 {
        return false;
    }
    for prov in RUNON_CONTACT_PROVIDERS {
        if let Some(pos) = lower.find(prov) {
            let prefix_len = pos;
            let suffix = &lower[(pos + prov.len())..];
            // Trigger if concatenated with a handle/name before it, or TLD/digits after it (e.g. "inesgmailcom", "foo_hotmail", "myicloudcom")
            if prefix_len >= 2
                || suffix.starts_with("com")
                || suffix.starts_with(".com")
                || suffix.starts_with("dotcom")
                || suffix.starts_with("net")
                || suffix.starts_with("pt")
                || suffix.starts_with("es")
                || suffix.starts_with("uk")
                || suffix.chars().filter(|c| c.is_ascii_digit()).count() >= 4
            {
                return true;
            }
        }
    }
    false
}

/// Contact masking engine (`MSK-001`..`MSK-004`, `BKO-E2E-05`, Blocker `B8`, `corrections_v3` Section 4).
pub fn mask_contacts(input: &str, allowed_brand_domain: Option<&str>) -> MaskingResult {
    let mut kinds: BTreeSet<String> = BTreeSet::new();
    let mut flagged: Vec<String> = Vec::new();
    let mut out_tokens: Vec<String> = Vec::new();

    // Pass 0: normalize emoji keycap digits (e.g. 9️⃣1️⃣2️⃣...)
    let normalized = normalize_keycap_digits(input);

    // Pass 1: mask spelled-out / obfuscated emails ("ines at gmail dot com", "ines [at] gmail [dot] com", "ines at gmail.com")
    let email_pre = mask_obfuscated_emails(&normalized, &mut kinds, &mut flagged);

    // Pass 2: mask multi-token numeric and spelled-out phone sequences (e.g. "+351 912 345 678", "nine one two ...")
    let phone_pre = mask_spelled_phone_numbers(&email_pre, &mut kinds, &mut flagged);
    let preprocessed = mask_phone_numbers(&phone_pre, &mut kinds, &mut flagged);

    for word in preprocessed.split_inclusive(char::is_whitespace) {
        let trimmed_end = word.trim_end_matches(char::is_whitespace);
        let trailing_ws = &word[trimmed_end.len()..];
        let clean = strip_wrapping_emojis_and_punct(trimmed_end);
        let lower = clean.to_ascii_lowercase();

        if clean == MASK_TOKEN || trimmed_end.contains(MASK_TOKEN) {
            out_tokens.push(word.to_string());
            continue;
        }

        // Brand own-domain allowlist in briefs (`MSK-004`).
        if let Some(brand_dom) = allowed_brand_domain {
            let b = brand_dom.to_ascii_lowercase();
            if (lower.starts_with("http://") || lower.starts_with("https://") || lower.starts_with("www."))
                && lower.contains(&b)
                && !lower.contains('@')
            {
                out_tokens.push(word.to_string());
                continue;
            }
        }

        // Email detection (including emoji-wrapped emails)
        if looks_like_email(clean) {
            kinds.insert("email".into());
            flagged.push(trimmed_end.to_string());
            out_tokens.push(format!("{}{}", MASK_TOKEN, trailing_ws));
            continue;
        }

        // Messaging & social links
        if let Some((_, kind)) = SOCIAL_DOMAINS.iter().find(|(dom, _)| lower.contains(dom)) {
            kinds.insert((*kind).into());
            flagged.push(trimmed_end.to_string());
            out_tokens.push(format!("{}{}", MASK_TOKEN, trailing_ws));
            continue;
        }

        // Concatenated / obfuscated run-on provider words (gmail, hotmail, icloud, whatsapp)
        if looks_like_runon_provider(clean) {
            kinds.insert(if lower.contains("whatsapp") { "whatsapp" } else { "email" }.into());
            flagged.push(trimmed_end.to_string());
            out_tokens.push(format!("{}{}", MASK_TOKEN, trailing_ws));
            continue;
        }

        // Social handles (@name, including emoji-wrapped @name)
        if clean.starts_with('@') && clean.len() >= 3 && clean[1..].chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '.') {
            kinds.insert("social_handle".into());
            flagged.push(trimmed_end.to_string());
            out_tokens.push(format!("{}{}", MASK_TOKEN, trailing_ws));
            continue;
        }

        out_tokens.push(word.to_string());
    }

    let masked_text = out_tokens.concat();
    let detected_kinds: Vec<String> = kinds.into_iter().collect();
    let was_masked = !detected_kinds.is_empty();
    MaskingResult {
        masked_text,
        detected_kinds,
        flagged_fragments: flagged,
        was_masked,
    }
}

fn is_at_marker(tok: &str) -> bool {
    let lower = tok.to_ascii_lowercase();
    let stripped = lower.trim_matches(|c: char| "[](){}<>\"',;".contains(c));
    matches!(stripped, "at" | "@" | "arroba")
}

fn is_dot_marker(tok: &str) -> bool {
    let lower = tok.to_ascii_lowercase();
    let stripped = lower.trim_matches(|c: char| "[](){}<>\"',;".contains(c));
    matches!(stripped, "dot" | "ponto" | "punto" | "point")
}

fn is_email_ident(tok: &str) -> bool {
    let clean = tok.trim_matches(|c: char| ",.;:!?()[]\"'<>".contains(c));
    !clean.is_empty()
        && clean.len() <= 64
        && clean.chars().all(|c| c.is_ascii_alphanumeric() || "._+-".contains(c))
        && clean.chars().any(|c| c.is_ascii_alphanumeric())
}

fn is_common_tld(tok: &str) -> bool {
    let clean = tok.trim_matches(|c: char| ",.;:!?()[]\"'<>".contains(c)).to_ascii_lowercase();
    matches!(
        clean.as_str(),
        "com" | "net" | "org" | "io" | "co" | "pt" | "es" | "fr" | "de" | "it" | "nl" | "pl"
            | "uk" | "eu" | "us" | "ca" | "me" | "app" | "dev" | "agency" | "studio" | "email"
            | "gmail" | "outlook" | "icloud" | "hotmail" | "yahoo" | "proton" | "protonmail"
    ) || (clean.len() >= 2 && clean.len() <= 6 && clean.chars().all(|c| c.is_ascii_alphabetic()))
}

fn mask_obfuscated_emails(input: &str, kinds: &mut BTreeSet<String>, flagged: &mut Vec<String>) -> String {
    let tokens: Vec<&str> = input.split_inclusive(char::is_whitespace).collect();
    if tokens.len() < 3 {
        return input.to_string();
    }
    let mut out = String::with_capacity(input.len());
    let mut i = 0usize;
    while i < tokens.len() {
        let cur_trimmed = tokens[i].trim_end_matches(char::is_whitespace);
        let cur_clean = strip_wrapping_emojis_and_punct(cur_trimmed);

        // Pattern A: `<local> <at> <domain> <dot> <tld>` (e.g. "ines at gmail dot com" or "ines [at] gmail [dot] com")
        if i + 4 < tokens.len() && is_email_ident(cur_clean) {
            let t1 = tokens[i + 1].trim_end_matches(char::is_whitespace);
            let t2 = tokens[i + 2].trim_end_matches(char::is_whitespace);
            let t3 = tokens[i + 3].trim_end_matches(char::is_whitespace);
            let t4 = tokens[i + 4].trim_end_matches(char::is_whitespace);
            if is_at_marker(t1) && is_email_ident(t2) && is_dot_marker(t3) && is_common_tld(t4) {
                let mut end = i + 4;
                // Optional second `.tld` like `dot co dot uk`
                if end + 2 < tokens.len()
                    && is_dot_marker(tokens[end + 1].trim_end_matches(char::is_whitespace))
                    && is_common_tld(tokens[end + 2].trim_end_matches(char::is_whitespace))
                {
                    end += 2;
                }
                let last_trimmed = tokens[end].trim_end_matches(char::is_whitespace);
                let trailing_ws = &tokens[end][last_trimmed.len()..];
                let trailing_punct: String = last_trimmed
                    .chars()
                    .rev()
                    .take_while(|c| ",.;:!?".contains(*c))
                    .collect::<String>()
                    .chars()
                    .rev()
                    .collect();
                kinds.insert("email".into());
                flagged.push(tokens[i..=end].concat().trim().to_string());
                out.push_str(MASK_TOKEN);
                out.push_str(&trailing_punct);
                out.push_str(trailing_ws);
                i = end + 1;
                continue;
            }
        }

        // Pattern B: `<local> <at> <domain.tld>` (e.g. "ines at gmail.com", "ines [at] loopwise.io")
        if i + 2 < tokens.len() && is_email_ident(cur_clean) {
            let t1 = tokens[i + 1].trim_end_matches(char::is_whitespace);
            let t2_trimmed = tokens[i + 2].trim_end_matches(char::is_whitespace);
            let t2_clean = strip_wrapping_emojis_and_punct(t2_trimmed);
            if is_at_marker(t1) && t2_clean.contains('.') && looks_like_email(&format!("a@{}", t2_clean)) {
                let trailing_ws = &tokens[i + 2][t2_trimmed.len()..];
                let trailing_punct: String = t2_trimmed
                    .chars()
                    .rev()
                    .take_while(|c| ",.;:!?".contains(*c))
                    .collect::<String>()
                    .chars()
                    .rev()
                    .collect();
                kinds.insert("email".into());
                flagged.push(tokens[i..=(i + 2)].concat().trim().to_string());
                out.push_str(MASK_TOKEN);
                out.push_str(&trailing_punct);
                out.push_str(trailing_ws);
                i += 3;
                continue;
            }
        }

        // Pattern C: `<local@domain> <dot> <tld>` (e.g. "ines@gmail dot com")
        if i + 2 < tokens.len() && cur_clean.contains('@') && !cur_clean.starts_with('@') && !cur_clean.ends_with('@') {
            let t1 = tokens[i + 1].trim_end_matches(char::is_whitespace);
            let t2_trimmed = tokens[i + 2].trim_end_matches(char::is_whitespace);
            if is_dot_marker(t1) && is_common_tld(t2_trimmed) {
                let trailing_ws = &tokens[i + 2][t2_trimmed.len()..];
                kinds.insert("email".into());
                flagged.push(tokens[i..=(i + 2)].concat().trim().to_string());
                out.push_str(MASK_TOKEN);
                out.push_str(trailing_ws);
                i += 3;
                continue;
            }
        }

        out.push_str(tokens[i]);
        i += 1;
    }
    out
}

fn is_spelled_digit(tok: &str) -> bool {
    let clean = strip_wrapping_emojis_and_punct(tok).to_ascii_lowercase();
    matches!(
        clean.as_str(),
        "zero" | "oh" | "one" | "two" | "three" | "four" | "five" | "six" | "seven" | "eight" | "nine"
            | "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9"
    )
}

fn mask_spelled_phone_numbers(input: &str, kinds: &mut BTreeSet<String>, flagged: &mut Vec<String>) -> String {
    let tokens: Vec<&str> = input.split_inclusive(char::is_whitespace).collect();
    if tokens.len() < 7 {
        return input.to_string();
    }
    let mut out = String::with_capacity(input.len());
    let mut i = 0usize;
    while i < tokens.len() {
        let mut j = i;
        while j < tokens.len() && is_spelled_digit(tokens[j].trim_end_matches(char::is_whitespace)) {
            j += 1;
        }
        if j - i >= 8 {
            let last_trimmed = tokens[j - 1].trim_end_matches(char::is_whitespace);
            let trailing_ws = &tokens[j - 1][last_trimmed.len()..];
            kinds.insert("phone".into());
            flagged.push(tokens[i..j].concat().trim().to_string());
            out.push_str(MASK_TOKEN);
            out.push_str(trailing_ws);
            i = j;
        } else {
            out.push_str(tokens[i]);
            i += 1;
        }
    }
    out
}

fn looks_like_email(s: &str) -> bool {
    let Some((local, domain)) = s.split_once('@') else {
        return false;
    };
    !local.is_empty()
        && domain.contains('.')
        && !domain.starts_with('.')
        && !domain.ends_with('.')
        && local.chars().all(|c| c.is_ascii_alphanumeric() || "._+-".contains(c))
        && domain.chars().all(|c| c.is_ascii_alphanumeric() || ".-".contains(c))
}

fn mask_phone_numbers(input: &str, kinds: &mut BTreeSet<String>, flagged: &mut Vec<String>) -> String {
    let chars: Vec<char> = input.chars().collect();
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        if c == '+' || c.is_ascii_digit() {
            let start = i;
            let mut digits = 0usize;
            let mut last_digit_idx = i;
            if c == '+' {
                i += 1;
            }
            while i < chars.len() {
                let ch = chars[i];
                if ch.is_ascii_digit() {
                    digits += 1;
                    last_digit_idx = i;
                    i += 1;
                } else if (ch == ' ' || ch == '-' || ch == '.' || ch == '(' || ch == ')' || (!ch.is_ascii() && !ch.is_alphanumeric())) && digits > 0 {
                    i += 1;
                } else {
                    break;
                }
            }
            if digits >= 9 {
                kinds.insert("phone".into());
                let frag: String = chars[start..=last_digit_idx].iter().collect();
                flagged.push(frag);
                out.push_str(MASK_TOKEN);
                // Re-emit any trailing separators after last_digit_idx
                for &ch in &chars[(last_digit_idx + 1)..i] {
                    out.push(ch);
                }
            } else {
                for &ch in &chars[start..i] {
                    out.push(ch);
                }
            }
        } else {
            out.push(c);
            i += 1;
        }
    }
    out
}

/// Deterministic post-generation copy sanitizer (`CPY-002`):
/// replaces forbidden em dash (`U+2014`) and en dash (`U+2013`) characters with `-`
/// before policy validation.
pub fn sanitize_copy_hygiene(text: &str) -> String {
    text.replace(" \u{2014} ", " - ")
        .replace(" \u{2013} ", " - ")
        .replace('\u{2014}', " - ")
        .replace('\u{2013}', "-")
}

/// Copy hygiene & placeholder validator (`CPY-002..004`, `BKO-273`, `BKO-E2E-30`).
pub fn validate_copy_hygiene(text: &str, required_placeholders: &[String]) -> Result<(), AppError> {
    if text.contains('\u{2014}') {
        return Err(AppError::unprocessable(
            "copy_validation_failed",
            "em dash (U+2014) is forbidden in Dynamisia copy (CPY-002)",
        ));
    }
    let lower = text.to_ascii_lowercase();
    for banned in ["escrow", "simple", "simply", "effortless", "held after approval"] {
        if contains_whole_phrase(&lower, banned) {
            return Err(AppError::unprocessable(
                "copy_validation_failed",
                format!("banned term '{}' found in copy (BR-02 / CPY-002..004)", banned),
            ));
        }
    }
    for ph in required_placeholders {
        let token = format!("{{{}}}", ph);
        if !text.contains(&token) {
            return Err(AppError::unprocessable(
                "copy_validation_failed",
                format!("missing required placeholder '{}' (CPY-023)", token),
            ));
        }
    }
    Ok(())
}

fn contains_whole_phrase(haystack: &str, needle: &str) -> bool {
    let mut start = 0;
    while let Some(pos) = haystack[start..].find(needle) {
        let abs = start + pos;
        let before_ok = abs == 0
            || !haystack[..abs].chars().next_back().unwrap().is_ascii_alphanumeric();
        let after_idx = abs + needle.len();
        let after_ok = after_idx == haystack.len()
            || !haystack[after_idx..].chars().next().unwrap().is_ascii_alphanumeric();
        if before_ok && after_ok {
            return true;
        }
        start = abs + 1;
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bko_e2e_05_masks_phone_email_whatsapp_and_handles() {
        let r = mask_contacts("Ping me on WhatsApp +351 912 345 678 or ana@example.com or @ana_ugc or https://wa.me/351912345678", None);
        assert!(r.was_masked);
        assert!(!r.masked_text.contains("912 345 678"));
        assert!(!r.masked_text.contains("ana@example.com"));
        assert!(!r.masked_text.contains("@ana_ugc"));
        assert!(!r.masked_text.contains("wa.me"));
        assert!(r.detected_kinds.contains(&"phone".to_string()));
        assert!(r.detected_kinds.contains(&"email".to_string()));
        assert!(r.detected_kinds.contains(&"social_handle".to_string()));
        assert!(r.detected_kinds.contains(&"whatsapp".to_string()));
    }

    #[test]
    fn msk_004_allows_brand_own_domain_in_brief() {
        let r = mask_contacts("Visit https://loopwise.io/product for details", Some("loopwise.io"));
        assert!(!r.was_masked);
        assert!(r.masked_text.contains("https://loopwise.io/product"));
    }

    #[test]
    fn b8_masks_spelled_out_and_obfuscated_emails_and_phones() {
        let r1 = mask_contacts("Reach me at ines at gmail dot com or ines [at] loopwise [dot] io please.", None);
        assert!(r1.was_masked);
        assert!(!r1.masked_text.contains("gmail"));
        assert!(!r1.masked_text.contains("loopwise"));
        assert!(r1.detected_kinds.contains(&"email".to_string()));

        let r2 = mask_contacts("Try sofia at outlook.com or call nine one two three four five six seven eight.", None);
        assert!(r2.was_masked);
        assert!(!r2.masked_text.contains("outlook.com"));
        assert!(!r2.masked_text.contains("nine one two"));
        assert!(r2.detected_kinds.contains(&"email".to_string()));
        assert!(r2.detected_kinds.contains(&"phone".to_string()));
    }

    #[test]
    fn v3_masks_emoji_wrapped_and_runon_provider_contacts_with_fragments() {
        let r = mask_contacts(
            "Hey! Reach me on 📱+351 912 345 678📱 or 📧inesgmailcom📧 or 💬@ines_ugc💬 anytime.",
            None,
        );
        assert!(r.was_masked);
        assert!(r.masked_text.contains("Hey! Reach me on"));
        assert!(r.masked_text.contains("anytime."));
        assert!(r.masked_text.contains("Contact hidden"));
        assert!(!r.masked_text.contains("912 345 678"));
        assert!(!r.masked_text.contains("inesgmailcom"));
        assert!(!r.masked_text.contains("@ines_ugc"));
        assert!(r.flagged_fragments.len() >= 3);

        let r2 = mask_contacts("Try 9️⃣1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣8️⃣ or mynamehotmailcom please", None);
        assert!(r2.was_masked);
        assert!(!r2.masked_text.contains("mynamehotmailcom"));
        assert!(r2.detected_kinds.contains(&"phone".to_string()));
        assert!(r2.detected_kinds.contains(&"email".to_string()));
    }

    #[test]
    fn bko_e2e_30_copy_hygiene_rejects_em_dash_escrow_simple_and_missing_placeholder() {
        assert!(validate_copy_hygiene("Protected milestone funding releases {amount} on approval.", &["amount".into()]).is_ok());
        assert_eq!(validate_copy_hygiene("Hello \u{2014} world", &[]).unwrap_err().code(), "copy_validation_failed");
        assert_eq!(validate_copy_hygiene("Funds held in escrow", &[]).unwrap_err().code(), "copy_validation_failed");
        assert_eq!(validate_copy_hygiene("A simple way to pay", &[]).unwrap_err().code(), "copy_validation_failed");
        assert_eq!(validate_copy_hygiene("Missing placeholder text", &["amount".into()]).unwrap_err().code(), "copy_validation_failed");
    }
}
