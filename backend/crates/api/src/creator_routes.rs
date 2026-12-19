use crate::{
    ApiState, CustomerSessionView, ensure_not_impersonating, error_response,
    resolve_customer_session,
};
use axum::{
    Json,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use common::{AppError, new_uuid_v7};
use domain::{UsageRightsMode, calculate_job_pricing};
use masking::mask_contacts;
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::{PgPool, Row};
use uuid::Uuid;

/// Serialize public community author names as `First L.` (never full `last_name`, correction_v9 §2.7).
pub(crate) fn format_public_author_name(raw: &str) -> String {
    let parts: Vec<&str> = raw.split_whitespace().collect();
    match parts.as_slice() {
        [] => "Creator".to_string(),
        [first] => (*first).to_string(),
        [first, rest @ ..] => {
            let last = rest.last().copied().unwrap_or("");
            if let Some(ch) = last.chars().next() {
                format!("{} {}.", first, ch.to_uppercase())
            } else {
                (*first).to_string()
            }
        }
    }
}

fn is_valid_iso_alpha2(code: &str) -> bool {
    let b = code.as_bytes();
    b.len() == 2 && b[0].is_ascii_alphabetic() && b[1].is_ascii_alphabetic()
}

fn is_valid_e164_phone(phone: &str) -> bool {
    let trimmed = phone.trim();
    if !trimmed.starts_with('+') {
        return false;
    }
    let digits = &trimmed[1..];
    (7..=15).contains(&digits.len()) && digits.bytes().all(|b| b.is_ascii_digit())
}

fn is_valid_creator_handle(handle: &str) -> bool {
    let h = handle.trim().trim_start_matches('@');
    !h.is_empty()
        && h.len() <= 64
        && h.bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-'))
}

fn is_valid_tiktok_url(raw_url: &str) -> bool {
    let trimmed = raw_url.trim();
    let after_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"));
    let Some(rest) = after_scheme else {
        return false;
    };
    let host_port = rest.split(['/', '?', '#']).next().unwrap_or("");
    let host = host_port.split(':').next().unwrap_or("").to_ascii_lowercase();
    host == "tiktok.com" || host.ends_with(".tiktok.com")
}

const ALL_RIGHT_KINDS: &[&str] = &[
    "organic_social",
    "paid_social",
    "website",
    "email",
    "raw_footage",
    "exclusivity",
];

pub(crate) async fn require_creator_session_readonly(
    st: &ApiState,
    headers: &HeaderMap,
) -> Result<(CustomerSessionView, Uuid), AppError> {
    let view = resolve_customer_session(st, headers, None).await?;
    let Some(creator_id) = view.creator_id else {
        return Err(AppError::forbidden("forbidden", "creator account required"));
    };
    Ok((view, creator_id))
}

pub(crate) async fn require_creator_session(
    st: &ApiState,
    headers: &HeaderMap,
) -> Result<(CustomerSessionView, Uuid), AppError> {
    ensure_not_impersonating(headers)?;
    require_creator_session_readonly(st, headers).await
}

/// Seed global Academy tracks, Challenges, peer Creator Shop listings, and rich Creator demo records
/// for `ines@example.com` idempotently so all 6 Creator sections (`CRT-01..CRT-33`) are populated.
pub async fn ensure_creator_demo_seed(pool: &PgPool) -> Result<(), AppError> {
    if std::env::var("ENV")
        .map(|v| v.eq_ignore_ascii_case("prod") || v.eq_ignore_ascii_case("production"))
        .unwrap_or(false)
    {
        return Ok(());
    }
    // 1. Global Academy tracks (CRT-11..12)
    let track_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM academy_tracks")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if track_count == 0 {
        let tracks = [
            (
                "ugc-hooks-mastery",
                "3-Second Hooks That Hold Attention",
                "Structure natural opening frames, pattern interrupts, and clear product reveals without over-scripting.",
                4,
                40,
                1,
            ),
            (
                "natural-lighting-audio",
                "Window Light & Clean Voiceover Setup",
                "Achieve crisp skin tones and room-echo-free voiceovers using phone microphones and daylight.",
                3,
                30,
                2,
            ),
            (
                "usage-rights-pricing",
                "Pricing Paid Social & Raw Footage Rights",
                "Set fair 3, 6, 12-month and perpetual usage-rights rates where you keep 100% of the rights fee.",
                3,
                35,
                3,
            ),
            (
                "b2b-saas-walkthroughs",
                "Filming High-Clarity SaaS & App Demos",
                "Combine screen capture callouts with authentic founder or user reaction shots.",
                5,
                50,
                4,
            ),
        ];
        for (slug, title, summary, lessons, stars, order) in tracks {
            sqlx::query(
                "INSERT INTO academy_tracks (id, slug, title, summary, lessons_count, stars_reward, sort_order) \
                 VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (slug) DO NOTHING",
            )
            .bind(new_uuid_v7())
            .bind(slug)
            .bind(title)
            .bind(summary)
            .bind(lessons)
            .bind(stars)
            .bind(order)
            .execute(pool)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;
        }
    }

    // 2. Global Creator Challenges (CRT-13..14, D-67: +10 Dyna Stars each matching test.dynamisia.com)
    let challenge_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_challenges")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if challenge_count == 0 {
        sqlx::query(
            "INSERT INTO creator_challenges (id, title, brief_summary, niche, stars_reward, ends_at, status) \
             VALUES ($1,'3-second hook rewrite','Film 3 opening hook variations under 4 seconds for a SaaS or everyday product using natural daylight.','SaaS',10,now() + interval '6 days','open'), \
                    ($2,'Clean window-light texture shot','Capture a close-up product demonstration and honest reaction in natural morning light.','Skincare',10,now() + interval '14 days','open'), \
                    ($3,'Screen-demo pacing clinic','Record a crisp 20-second app walkthrough with clear spoken pacing and zero notification clutter.','Productivity',10,now() + interval '21 days','open')",
        )
        .bind(new_uuid_v7())
        .bind(new_uuid_v7())
        .bind(new_uuid_v7())
        .execute(pool)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;
    }

    // 3. Peer creator (`sofia@example.com`) for Community & Creator Shop listings
    let sofia_cid: Uuid = match sqlx::query_scalar(
        "SELECT cp.id FROM creator_profiles cp JOIN users u ON u.id = cp.user_id WHERE LOWER(u.email) = 'sofia@example.com'",
    )
    .fetch_optional(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?
    {
        Some(id) => id,
        None => {
            let uid = new_uuid_v7();
            let cid = new_uuid_v7();
            sqlx::query(
                "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified) \
                 VALUES ($1,$2,'sofia@example.com','creator','Sofia','Sofia R.',true)",
            )
            .bind(uid)
            .bind(format!("local-{}", uid))
            .execute(pool)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;
            sqlx::query(
                "INSERT INTO creator_profiles (id, user_id, short_name, legal_first_name, legal_surname, handle, city, bio, country, languages, niches, formats, capabilities, skill_level, verification_status, payouts_active, age_18_confirmed_at, onboarding_completed_at) \
                 VALUES ($1,$2,'Sofia R.','Sofia','Ribeiro','sofiar','Lisbon','Lisbon UGC producer focused on skincare, wellness, and mobile app storytelling.','PT',ARRAY['en','pt'],ARRAY['Skincare','SaaS'],ARRAY['9:16 vertical video','Product demo'],ARRAY['Voiceover','Natural lighting'],'pro','approved',true,now(),now())",
            )
            .bind(cid)
            .bind(uid)
            .execute(pool)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;
            cid
        }
    };

    // 4. Enrich Ines (`ines@example.com`) creator profile, usage-rights rates, portfolio, jobs, messages, studio & shop
    let Some(ines_row) = sqlx::query(
        "SELECT cp.id AS creator_id, cp.user_id, cp.bio FROM creator_profiles cp JOIN users u ON u.id = cp.user_id WHERE LOWER(u.email) = 'ines@example.com'",
    )
    .fetch_optional(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?
    else {
        return Ok(());
    };

    let ines_cid: Uuid = ines_row.get("creator_id");
    let ines_uid: Uuid = ines_row.get("user_id");
    let ines_bio: String = ines_row.get("bio");

    if ines_bio.trim().is_empty() {
        sqlx::query(
            "UPDATE creator_profiles \
             SET bio = 'B2B SaaS, fintech, and productivity UGC creator filming crisp 9:16 demos in English and Portuguese.', \
                 short_name = 'Inês M.', \
                 legal_first_name = 'Inês', \
                 legal_surname = 'Martins', \
                 handle = 'inesm', \
                 city = 'Lisbon', \
                 region = 'Lisbon', \
                 languages = ARRAY['en','pt'], \
                 niches = ARRAY['SaaS','Fintech','Productivity'], \
                 formats = ARRAY['9:16 vertical video','Talking-head video','Screen demo'], \
                 capabilities = ARRAY['Screen recording','Voiceover','Natural lighting'], \
                 equipment = ARRAY['iPhone 15 Pro','Clip-on lavalier mic','Softbox daylight'], \
                 starting_fee_minor = 28000, \
                 turnaround_days = 4, \
                 skill_level = 'pro', \
                 payouts_active = true, \
                 age_18_confirmed_at = COALESCE(age_18_confirmed_at, now()), \
                 onboarding_completed_at = COALESCE(onboarding_completed_at, now()) \
             WHERE id = $1",
        )
        .bind(ines_cid)
        .execute(pool)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;
    } else {
        let _ = sqlx::query(
            "UPDATE creator_profiles \
             SET short_name = CASE WHEN short_name = 'Ines M.' THEN 'Inês M.' ELSE short_name END, \
                 legal_first_name = CASE WHEN legal_first_name IN ('', 'Ines') THEN 'Inês' ELSE legal_first_name END, \
                 legal_surname = COALESCE(NULLIF(legal_surname,''), 'Martins'), \
                 handle = COALESCE(NULLIF(handle,''), 'inesm'), \
                 city = COALESCE(NULLIF(city,''), 'Lisbon'), \
                 age_18_confirmed_at = COALESCE(age_18_confirmed_at, now()), \
                 onboarding_completed_at = COALESCE(onboarding_completed_at, now()) \
             WHERE id = $1",
        )
        .bind(ines_cid)
        .execute(pool)
        .await;
    }

    let social_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_social_profiles WHERE creator_id = $1")
        .bind(ines_cid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if social_cnt == 0 {
        let _ = sqlx::query(
            "INSERT INTO creator_social_profiles (id, creator_id, platform, handle_encrypted, url_encrypted) \
             VALUES ($1,$2,'tiktok',$3,$4)",
        )
        .bind(new_uuid_v7())
        .bind(ines_cid)
        .bind(b"@inesm.ugc".as_slice())
        .bind(b"https://tiktok.com/@inesm.ugc".as_slice())
        .execute(pool)
        .await;
    }

    let addr_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_private_addresses WHERE creator_id = $1")
        .bind(ines_cid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if addr_cnt == 0 {
        let _ = sqlx::query(
            "INSERT INTO creator_private_addresses \
             (id, creator_id, recipient_name_encrypted, street_line1_encrypted, city_encrypted, postal_code_encrypted, country, phone_encrypted) \
             VALUES ($1,$2,$3,$4,$5,$6,'PT',$7)",
        )
        .bind(new_uuid_v7())
        .bind(ines_cid)
        .bind(b"Ines Martins".as_slice())
        .bind(b"Rua da Prata 82".as_slice())
        .bind(b"Lisbon".as_slice())
        .bind(b"1100-420".as_slice())
        .bind(b"+351910000123".as_slice())
        .execute(pool)
        .await;
    }

    let rate_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_usage_rights_rates WHERE creator_id = $1")
        .bind(ines_cid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if rate_count == 0 {
        let default_rates: &[(&str, bool, &str, i64)] = &[
            ("organic_social", true, "perpetual", common::ORGANIC_SOCIAL_DEFAULT_CENTS),
            ("paid_social", true, "12m", 10_000),
            ("website", true, "12m", 6_000),
            ("email", true, "12m", 4_500),
            ("raw_footage", true, "perpetual", 12_000),
            ("exclusivity", false, "6m", 20_000),
        ];
        for (rk, offered, max_term, amt) in default_rates {
            sqlx::query(
                "INSERT INTO creator_usage_rights_rates (id, creator_id, right_kind, offered, max_term, term, amount_minor, currency) \
                 VALUES ($1,$2,$3,$4,$5,'12m',$6,'EUR') ON CONFLICT DO NOTHING",
            )
            .bind(new_uuid_v7())
            .bind(ines_cid)
            .bind(*rk)
            .bind(*offered)
            .bind(*max_term)
            .bind(*amt)
            .execute(pool)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;
        }
    }

    let port_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_portfolio_items WHERE creator_id = $1")
        .bind(ines_cid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if port_count == 0 {
        let items = [
            ("SaaS Analytics 3-Hook Split Test", "SaaS", "9:16_video", 28),
            ("Mobile Expense Card Unboxing & Tap Demo", "Fintech", "9:16_video", 34),
            ("Founder Desk Workflow Walkthrough", "Productivity", "16:9_video", 45),
        ];
        for (title, niche, fmt, dur) in items {
            sqlx::query(
                "INSERT INTO creator_portfolio_items (id, creator_id, title, niche, format, duration_seconds, visibility) \
                 VALUES ($1,$2,$3,$4,$5,$6,'public_profile')",
            )
            .bind(new_uuid_v7())
            .bind(ines_cid)
            .bind(title)
            .bind(niche)
            .bind(fmt)
            .bind(dur)
            .execute(pool)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;
        }
    }

    // Seed Academy progress, Creator Goals, Studio project, Community posts & Creator Shop
    let prog_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_academy_progress WHERE creator_id = $1")
        .bind(ines_cid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if prog_count == 0 {
        if let Some(t1) = sqlx::query_scalar::<_, Uuid>("SELECT id FROM academy_tracks WHERE slug = 'ugc-hooks-mastery'")
            .fetch_optional(pool)
            .await
            .unwrap_or(None)
        {
            sqlx::query(
                "INSERT INTO creator_academy_progress (creator_id, track_id, completed_lessons, completed_at) VALUES ($1,$2,4,now())",
            )
            .bind(ines_cid)
            .bind(t1)
            .execute(pool)
            .await
            .ok();
        }
        if let Some(t2) = sqlx::query_scalar::<_, Uuid>("SELECT id FROM academy_tracks WHERE slug = 'usage-rights-pricing'")
            .fetch_optional(pool)
            .await
            .unwrap_or(None)
        {
            sqlx::query(
                "INSERT INTO creator_academy_progress (creator_id, track_id, completed_lessons) VALUES ($1,$2,2)",
            )
            .bind(ines_cid)
            .bind(t2)
            .execute(pool)
            .await
            .ok();
        }
    }

    let goal_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM creator_goals WHERE creator_id = $1")
        .bind(ines_cid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if goal_count == 0 {
        sqlx::query(
            "INSERT INTO creator_goals (id, creator_id, title, metric_label, current_value, target_value, deadline, status) \
             VALUES ($1,$2,'Deliver 4 SaaS briefs on time this quarter','On-time jobs',2,4,(CURRENT_DATE + 30),'active'), \
                    ($3,$2,'Complete all 4 Creator Academy tracks','Tracks completed',1,4,(CURRENT_DATE + 45),'active')",
        )
        .bind(new_uuid_v7())
        .bind(ines_cid)
        .bind(new_uuid_v7())
        .execute(pool)
        .await
        .ok();
    }

    let studio_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM studio_projects WHERE creator_id = $1")
        .bind(ines_cid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if studio_count == 0 {
        sqlx::query(
            "INSERT INTO studio_projects (id, creator_id, title, hook_script, pacing_notes, dyna_feedback, status) \
             VALUES ($1,$2,'Loopwise Q4 Onboarding Hook v1','Stop losing trial users on step two: watch how we cut setup to 40 seconds.','0-3s close-up reaction -> 3-18s screen callout -> 18-26s outcome CTA',$3,'draft')",
        )
        .bind(new_uuid_v7())
        .bind(ines_cid)
        .bind(json!([
            "Dyna suggestion: Show the live dashboard timer in the first 1.5 seconds before speaking.",
            "Dyna suggestion: Keep captions inside the central 4:5 safe zone so TikTok and Reels UI overlays never clip text."
        ]))
        .execute(pool)
        .await
        .ok();
    }

    let post_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM community_posts")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if post_count == 0 {
        let p1 = new_uuid_v7();
        sqlx::query(
            "INSERT INTO community_posts (id, author_creator_id, category, title, body_masked) \
             VALUES ($1,$2,'hooks_and_scripts','What b-roll angle converts best for B2B SaaS intros?','Testing over-the-shoulder laptop framing vs split-screen talking head this week. Curious which framing gets smoother first-round brand approvals.'), \
                    ($3,$4,'lighting_and_audio','Clip-on lavalier placement for knitwear without rustle','Taping the mic capsule inside a moleskin pad right under the collar eliminated fabric noise on my last two shoots.')",
        )
        .bind(p1)
        .bind(ines_cid)
        .bind(new_uuid_v7())
        .bind(sofia_cid)
        .execute(pool)
        .await
        .ok();

        sqlx::query(
            "INSERT INTO community_replies (id, post_id, author_creator_id, body_masked) \
             VALUES ($1,$2,$3,'Over-the-shoulder for the first 2 seconds followed by a tight talking-head cut has been my most approved structure.')",
        )
        .bind(new_uuid_v7())
        .bind(p1)
        .bind(sofia_cid)
        .execute(pool)
        .await
        .ok();
    }

    let shop_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM shop_products")
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if shop_count == 0 {
        let ines_prod = new_uuid_v7();
        sqlx::query(
            "INSERT INTO shop_products (id, seller_creator_id, title, category, description_masked, price_minor, currency, commission_bps, status) \
             VALUES ($1,$2,'SaaS & Fintech 30-Hook Script Pack','script_templates','30 battle-tested 9:16 hook openings, retention bridges, and clean CTAs for software briefs.',1900,'EUR',1500,'published'), \
                    ($3,$4,'Natural Daylight Smartphone LUTs (5 Pack)','presets_and_luts','Balanced warm skin-tone color profiles tailored for window-lit UGC videos.',2400,'EUR',1500,'published'), \
                    ($5,$4,'Shot-List & B-Roll Pacing Checklist','toolkits','Printable and mobile shot planner for 15s, 30s, and 60s deliverables.',1200,'EUR',1500,'published')",
        )
        .bind(ines_prod)
        .bind(ines_cid)
        .bind(new_uuid_v7())
        .bind(sofia_cid)
        .bind(new_uuid_v7())
        .execute(pool)
        .await
        .ok();

        // D-61 / D-67: Do not seed fake €16.15 Shop purchase previews when Shop selling is parked.
    }

    // Seed one Shop purchase BY Ines on Sofia's product so #/c/shop/purchases has an active 14d refundable item
    let ines_buy_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM shop_purchases WHERE buyer_creator_id = $1")
        .bind(ines_cid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if ines_buy_cnt == 0 {
        if let Some(sofia_prod) = sqlx::query_scalar::<_, Uuid>(
            "SELECT id FROM shop_products WHERE seller_creator_id = $1 ORDER BY created_at ASC LIMIT 1",
        )
        .fetch_optional(pool)
        .await
        .unwrap_or(None)
        {
            sqlx::query(
                "INSERT INTO shop_purchases (id, product_id, buyer_creator_id, seller_creator_id, amount_minor, commission_minor, seller_net_minor, currency, status, hold_until) \
                 VALUES ($1,$2,$3,$4,2400,360,2040,'EUR','held_14d',now() + interval '12 days')",
            )
            .bind(new_uuid_v7())
            .bind(sofia_prod)
            .bind(ines_cid)
            .bind(sofia_cid)
            .execute(pool)
            .await
            .ok();
        }
    }

    let notif_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM notifications WHERE user_id = $1")
        .bind(ines_uid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
    if notif_cnt == 0 {
        sqlx::query(
            "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
             VALUES ($1,$2,'invitation.sent','New invitation matched by Dynamisia from Loopwise','Loopwise invited you to Q1 Mobile Dashboard Reel with 2/3 funding ready on confirmation.','#/c/applications'), \
                    ($3,$2,'result.shared','Loopwise shared content performance','Your approved 9:16 SaaS walkthrough reached 42,000 organic views on TikTok.','#/c/stats')",
        )
        .bind(new_uuid_v7())
        .bind(ines_uid)
        .bind(new_uuid_v7())
        .execute(pool)
        .await
        .ok();
    }

    // Seed an active invitation, a second in_production job, and unlocked job + staff_relay threads for Loopwise
    let wid = Uuid::parse_str("019357c0-0000-7000-8000-000000000001").unwrap();
    if let Some(marta_uid) = sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE LOWER(email) = 'marta@loopwise.io'")
        .fetch_optional(pool)
        .await
        .unwrap_or(None)
    {
        // Set delivery_deadline & review_due_at on existing submitted_for_review job if null, plus a submission row
        if let Some(j_row) = sqlx::query(
            "SELECT id, campaign_id FROM jobs WHERE creator_id = $1 AND workspace_id = $2 ORDER BY created_at ASC LIMIT 1",
        )
        .bind(ines_cid)
        .bind(wid)
        .fetch_optional(pool)
        .await
        .unwrap_or(None)
        {
            let jid: Uuid = j_row.get("id");
            sqlx::query(
                "UPDATE jobs SET delivery_deadline = COALESCE(delivery_deadline, now() + interval '2 days'), \
                 review_due_at = COALESCE(review_due_at, now() + interval '48 hours') WHERE id = $1",
            )
            .bind(jid)
            .execute(pool)
            .await
            .ok();

            let sub_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM submissions WHERE job_id = $1")
                .bind(jid)
                .fetch_one(pool)
                .await
                .unwrap_or(0);
            if sub_cnt == 0 {
                sqlx::query(
                    "INSERT INTO submissions (id, workspace_id, job_id, version_no, notes) \
                     VALUES ($1,$2,$3,1,'Delivered 9:16 walkthrough v1 with burned-in captions and clean voiceover track.')",
                )
                .bind(new_uuid_v7())
                .bind(wid)
                .bind(jid)
                .execute(pool)
                .await
                .ok();
            }

            let thr_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM threads WHERE job_id = $1")
                .bind(jid)
                .fetch_one(pool)
                .await
                .unwrap_or(0);
            if thr_cnt == 0 {
                let tid = new_uuid_v7();
                sqlx::query(
                    "INSERT INTO threads (id, workspace_id, kind, job_id, is_locked) VALUES ($1,$2,'job',$3,false)",
                )
                .bind(tid)
                .bind(wid)
                .bind(jid)
                .execute(pool)
                .await
                .ok();
                sqlx::query(
                    "INSERT INTO messages (id, workspace_id, thread_id, sender_id, body_masked) \
                     VALUES ($1,$2,$3,$4,'Hi Ines, excited to see the dashboard reveal hook! Keep the tone conversational.'), \
                            ($5,$2,$3,$6,'Thanks Marta! Uploaded v1 with the 3-second dashboard reveal and clean audio.')",
                )
                .bind(new_uuid_v7())
                .bind(wid)
                .bind(tid)
                .bind(marta_uid)
                .bind(new_uuid_v7())
                .bind(ines_uid)
                .execute(pool)
                .await
                .ok();
            }
        }

        // Seed a brand invitation on open campaign if none exists
        let inv_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM campaign_invitations WHERE creator_id = $1")
            .bind(ines_cid)
            .fetch_one(pool)
            .await
            .unwrap_or(0);
        if inv_cnt == 0 {
            let inv_camp_id = new_uuid_v7();
            sqlx::query(
                "INSERT INTO campaigns (id, workspace_id, title, objective, target_niche, budget_per_creator_minor, currency, creator_slots, brand_fee_minor, commission_bps, status, published_at, delivery_deadline, created_by) \
                 VALUES ($1,$2,'Q1 Mobile Dashboard Reel','conversions','Fintech',36000,'EUR',2,2000,1500,'open_for_applications',now(),now() + interval '12 days',$3)",
            )
            .bind(inv_camp_id)
            .bind(wid)
            .bind(marta_uid)
            .execute(pool)
            .await
            .ok();

            sqlx::query(
                "INSERT INTO campaign_invitations (id, workspace_id, campaign_id, creator_id, by_staff, reason_for_brand, status, expires_at) \
                 VALUES ($1,$2,$3,$4,true,'Matched by Dynamisia for SaaS and Fintech vertical walkthroughs','sent',now() + interval '5 days')",
            )
            .bind(new_uuid_v7())
            .bind(wid)
            .bind(inv_camp_id)
            .bind(ines_cid)
            .execute(pool)
            .await
            .ok();
        }

        // Seed an Ask Dynamisia staff_relay thread on Ines's application if none exists
        if let Some(app_id) = sqlx::query_scalar::<_, Uuid>(
            "SELECT id FROM applications WHERE creator_id = $1 LIMIT 1",
        )
        .fetch_optional(pool)
        .await
        .unwrap_or(None)
        {
            let relay_cnt: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM threads WHERE application_id = $1 AND kind = 'staff_relay'",
            )
            .bind(app_id)
            .fetch_one(pool)
            .await
            .unwrap_or(0);
            if relay_cnt == 0 {
                let rtid = new_uuid_v7();
                sqlx::query(
                    "INSERT INTO threads (id, workspace_id, kind, application_id, is_locked) VALUES ($1,$2,'staff_relay',$3,false)",
                )
                .bind(rtid)
                .bind(wid)
                .bind(app_id)
                .execute(pool)
                .await
                .ok();
                sqlx::query(
                    "INSERT INTO messages (id, workspace_id, thread_id, sender_id, body_masked) \
                     VALUES ($1,$2,$3,$4,'Ask Dynamisia relay: Should hooks be filmed in English or Portuguese for this campaign?')",
                )
                .bind(new_uuid_v7())
                .bind(wid)
                .bind(rtid)
                .bind(ines_uid)
                .execute(pool)
                .await
                .ok();
            }
        }
    }

    Ok(())
}

pub async fn get_creator_workspace(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let (session, creator_id) = match require_creator_session_readonly(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    let prof = match sqlx::query(
        "SELECT short_name, legal_first_name, legal_surname, handle, bio, country, city, region, \
         travel_radius_km, work_scope, languages, dialects, niches, formats, capabilities, equipment, \
         starting_fee_minor, fee_currency, turnaround_days, skill_level, availability, \
         max_concurrent_jobs, portfolio_use_policy, usage_rights_mode, verification_status, payouts_active, \
         age_18_confirmed_at, demographic_opt_in, age_range, gender_identity, photo_url, onboarding_completed_at, \
         created_at, iban_masked, stripe_onboarding_deadline, revisions_policy_count, vetted_for_shipping, \
         diary_theme, payout_schedule, practice_clip_completed, practice_clip_skipped, practice_clip_url \
         FROM creator_profiles WHERE id = $1",
    )
    .bind(creator_id)
    .fetch_one(pool)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    // Usage-rights rates across all 6 canonical right_kinds and all 4 term tiers (D-09)
    let rate_rows = sqlx::query(
        "SELECT right_kind, offered, max_term, term, amount_minor, currency \
         FROM creator_usage_rights_rates WHERE creator_id = $1 ORDER BY right_kind ASC, term ASC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    struct RateAgg {
        offered: bool,
        max_term: String,
        currency: String,
        tiers: std::collections::BTreeMap<String, i64>,
    }
    let mut rate_aggs: std::collections::BTreeMap<String, RateAgg> = std::collections::BTreeMap::new();
    for r in rate_rows {
        let rk: String = r.get("right_kind");
        let term: String = r.get("term");
        let amt: i64 = r.get::<Option<i64>, _>("amount_minor").unwrap_or(0);
        let entry = rate_aggs.entry(rk).or_insert_with(|| RateAgg {
            offered: r.get("offered"),
            max_term: r.get("max_term"),
            currency: r.get::<String, _>("currency").trim().to_string(),
            tiers: std::collections::BTreeMap::new(),
        });
        if r.get::<bool, _>("offered") {
            entry.offered = true;
        }
        entry.tiers.insert(term, amt);
    }

    let round500 = |v: f64| -> i64 { ((v / 500.0).round() as i64).max(0) * 500 };

    let usage_rights_rates: Vec<Value> = ALL_RIGHT_KINDS
        .iter()
        .map(|&rk| {
            if let Some(agg) = rate_aggs.remove(rk) {
                let base12 = *agg
                    .tiers
                    .get("12m")
                    .or_else(|| agg.tiers.values().next())
                    .unwrap_or(&0);
                let t3 = *agg.tiers.get("3m").unwrap_or(&round500(base12 as f64 * 0.6));
                let t6 = *agg.tiers.get("6m").unwrap_or(&round500(base12 as f64 * 0.8));
                let tp = *agg.tiers.get("perpetual").unwrap_or(&round500(base12 as f64 * 1.5));
                json!({
                    "right_kind": rk,
                    "offered": agg.offered,
                    "max_term": agg.max_term,
                    "term": "12m",
                    "amount_minor": base12,
                    "tiers": { "3m": t3, "6m": t6, "12m": base12, "perpetual": tp },
                    "currency": agg.currency,
                })
            } else {
                let default_amt = if rk == "organic_social" {
                    common::ORGANIC_SOCIAL_DEFAULT_CENTS
                } else {
                    0
                };
                json!({
                    "right_kind": rk,
                    "offered": rk == "organic_social",
                    "max_term": "12m",
                    "term": "12m",
                    "amount_minor": default_amt,
                    "tiers": {
                        "3m": default_amt,
                        "6m": default_amt,
                        "12m": default_amt,
                        "perpetual": default_amt
                    },
                    "currency": "EUR",
                })
            }
        })
        .collect();

    // Creator's own private social links and shipping address (never sent to brands/agencies, R4)
    let social_rows = sqlx::query(
        "SELECT id, platform, handle_encrypted, url_encrypted, follower_count, verified_by_staff \
         FROM creator_social_profiles WHERE creator_id = $1 ORDER BY created_at ASC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let social_links: Vec<Value> = social_rows
        .into_iter()
        .map(|s| {
            let platform: String = s.get("platform");
            let handle_bytes: Vec<u8> = s.get("handle_encrypted");
            let url_bytes: Vec<u8> = s.get("url_encrypted");
            let raw_handle = String::from_utf8_lossy(&handle_bytes).to_string();
            let raw_url = String::from_utf8_lossy(&url_bytes).to_string();
            let (norm_handle, norm_url) = crate::v4_routes::normalize_social_handle_and_url(
                &platform,
                &raw_handle,
                &raw_url,
            );
            json!({
                "id": s.get::<Uuid, _>("id"),
                "platform": platform,
                "handle": norm_handle,
                "url": norm_url,
                "follower_count": s.get::<Option<i32>, _>("follower_count"),
                "verified_by_staff": s.get::<bool, _>("verified_by_staff"),
            })
        })
        .collect();

    let addr_row = sqlx::query(
        "SELECT recipient_name_encrypted, street_line1_encrypted, street_line2_encrypted, \
         city_encrypted, postal_code_encrypted, country, phone_encrypted \
         FROM creator_private_addresses WHERE creator_id = $1",
    )
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);
    let has_shipping_address = addr_row.is_some();
    let shipping_address = addr_row
        .map(|a| {
            let rec: Vec<u8> = a.get("recipient_name_encrypted");
            let st1: Vec<u8> = a.get("street_line1_encrypted");
            let st2: Option<Vec<u8>> = a.get("street_line2_encrypted");
            let cty: Vec<u8> = a.get("city_encrypted");
            let pst: Vec<u8> = a.get("postal_code_encrypted");
            let phn: Vec<u8> = a.get("phone_encrypted");
            json!({
                "recipient_name": String::from_utf8_lossy(&rec).to_string(),
                "street_line1": String::from_utf8_lossy(&st1).to_string(),
                "street_line2": st2.map(|b| String::from_utf8_lossy(&b).to_string()).unwrap_or_default(),
                "city": String::from_utf8_lossy(&cty).to_string(),
                "postal_code": String::from_utf8_lossy(&pst).to_string(),
                "country": a.get::<String, _>("country").trim(),
                "phone": String::from_utf8_lossy(&phn).to_string(),
            })
        })
        .unwrap_or(Value::Null);

    // Portfolio items (CRT-26 + correction_v9 §2.5 video metadata)
    let portfolio_rows = sqlx::query(
        "SELECT id, title, niche, format, duration_seconds, visibility, media_url, width, height, aspect_ratio, bitrate_kbps, created_at \
         FROM creator_portfolio_items WHERE creator_id = $1 ORDER BY created_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let portfolio: Vec<Value> = portfolio_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "title": r.get::<String, _>("title"),
                "niche": r.get::<String, _>("niche"),
                "format": r.get::<String, _>("format"),
                "duration_seconds": r.get::<i32, _>("duration_seconds"),
                "visibility": r.get::<String, _>("visibility"),
                "media_url": r.get::<Option<String>, _>("media_url").unwrap_or_default(),
                "width": r.get::<Option<i32>, _>("width"),
                "height": r.get::<Option<i32>, _>("height"),
                "aspect_ratio": r.get::<Option<String>, _>("aspect_ratio"),
                "bitrate_kbps": r.get::<Option<i32>, _>("bitrate_kbps"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Applications (CRT-07)
    let app_rows = sqlx::query(
        "SELECT a.id, a.campaign_id, c.title AS campaign_title, w.name AS workspace_name, \
         c.target_niche, a.proposal_text, a.status, a.created_at \
         FROM applications a \
         JOIN campaigns c ON c.id = a.campaign_id \
         JOIN workspaces w ON w.id = a.workspace_id \
         WHERE a.creator_id = $1 ORDER BY a.created_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let applications: Vec<Value> = app_rows
        .into_iter()
        .map(|r| {
            let status: String = r.get("status");
            let created: DateTime<Utc> = r.get("created_at");
            let expires_at = created + Duration::days(7);
            let can_withdraw = matches!(
                status.as_str(),
                "pending_staff_review" | "staff_approved" | "shortlisted"
            );
            json!({
                "application_id": r.get::<Uuid, _>("id"),
                "campaign_id": r.get::<Uuid, _>("campaign_id"),
                "campaign_title": r.get::<String, _>("campaign_title"),
                "workspace_name": r.get::<String, _>("workspace_name"),
                "target_niche": r.get::<String, _>("target_niche"),
                "proposal_text": r.get::<String, _>("proposal_text"),
                "status": status,
                "can_withdraw": can_withdraw,
                "expires_at": expires_at,
                "created_at": created,
            })
        })
        .collect();

    // Invitations (CRT-07)
    let inv_rows = sqlx::query(
        "SELECT i.id, i.campaign_id, c.title AS campaign_title, w.name AS workspace_name, \
         c.target_niche, c.budget_per_creator_minor, c.currency, i.reason_for_brand, i.status, i.expires_at \
         FROM campaign_invitations i \
         JOIN campaigns c ON c.id = i.campaign_id \
         JOIN workspaces w ON w.id = i.workspace_id \
         WHERE i.creator_id = $1 ORDER BY i.created_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut calendar: Vec<Value> = Vec::new();
    let invitations: Vec<Value> = inv_rows
        .into_iter()
        .map(|r| {
            let inv_id: Uuid = r.get("id");
            let title: String = r.get("campaign_title");
            let status: String = r.get("status");
            let exp: Option<DateTime<Utc>> = r.get("expires_at");
            if let ("sent", Some(dt)) = (status.as_str(), exp) {
                calendar.push(json!({
                    "id": format!("inv-{}", inv_id),
                    "kind": "invitation_expiry",
                    "title": title,
                    "due_date": dt.date_naive(),
                    "status": status,
                }));
            }
            let b: i64 = r.get("budget_per_creator_minor");
            let net = b - (b * 1500 + 5000) / 10000;
            json!({
                "invitation_id": inv_id,
                "campaign_id": r.get::<Uuid, _>("campaign_id"),
                "campaign_title": title,
                "workspace_name": r.get::<String, _>("workspace_name"),
                "target_niche": r.get::<String, _>("target_niche"),
                "creator_receives_minor": net,
                "creator_net_rounded_major": crate::v3_routes::net_whole_major_from_gross_minor(b),
                "currency": r.get::<String, _>("currency").trim(),
                "fit_note": r.get::<Option<String>, _>("reason_for_brand").unwrap_or_else(|| "Matched by Dynamisia".into()),
                "status": status,
                "expires_at": exp,
            })
        })
        .collect();

    // Jobs ("My campaigns", CRT-04..06)
    let job_rows = sqlx::query(
        "SELECT j.id, j.campaign_id, c.title AS campaign_title, c.objective, c.objectives, c.target_niche, \
         c.requires_shipping, c.brand_fee_minor, c.creator_slots, c.usage_rights, c.usage_rights_term, \
         c.languages, c.countries, c.formats, c.delivery_type, \
         w.name AS workspace_name, j.budget_minor, j.usage_rights_fee_minor, j.usage_rights_mode, \
         j.commission_bps, j.currency, j.status, j.revisions_used, j.revisions_included, \
         j.delivery_deadline, j.review_due_at, \
         j.creator_shipping_opted_in, j.creator_shipping_address_confirmed_at, \
         j.usage_agreement_creator_accepted_at, j.preview_clip_duration_sec, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm1' AND m.status IN ('funded','released')) AS m1_funded, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm2' AND m.status IN ('funded','released')) AS m2_funded, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm3' AND m.status IN ('funded','released')) AS m3_funded, \
         st.id AS shipping_task_id, st.status AS shipping_status, st.carrier AS shipping_carrier, \
         st.tracking_number AS shipping_tracking, st.tracking_url AS shipping_tracking_url, \
         bv.sections AS brief_sections \
         FROM jobs j \
         JOIN campaigns c ON c.id = j.campaign_id \
         JOIN workspaces w ON w.id = j.workspace_id \
         LEFT JOIN LATERAL (SELECT id, status, carrier, tracking_number, tracking_url FROM shipping_tasks s WHERE s.job_id = j.id ORDER BY s.created_at DESC LIMIT 1) st ON true \
         LEFT JOIN LATERAL (SELECT sections FROM brief_versions b WHERE b.campaign_id = j.campaign_id ORDER BY b.version_no DESC LIMIT 1) bv ON true \
         WHERE j.creator_id = $1 ORDER BY j.created_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut pending_milestones_minor = 0i64;
    let mut secured_minor = 0i64;
    let mut pending_approval_minor = 0i64;
    let mut jobs: Vec<Value> = Vec::new();
    for r in job_rows {
        let jid: Uuid = r.get("id");
        let b: i64 = r.get("budget_minor");
        let rf: i64 = r.get("usage_rights_fee_minor");
        let mode_s: String = r.get("usage_rights_mode");
        let bps: i32 = r.get("commission_bps");
        let status: String = r.get("status");
        let title: String = r.get("campaign_title");
        let mode = if mode_s == "included" {
            UsageRightsMode::Included
        } else {
            UsageRightsMode::AddOn
        };
        let pricing = calculate_job_pricing(b, rf, mode, 2000, 0, 0, bps).ok();
        let net = pricing.map(|p| p.creator_net_minor).unwrap_or(b);
        let prod_minor = pricing.map(|p| p.production_minor).unwrap_or(b);
        let comm_minor = pricing.map(|p| p.commission_minor).unwrap_or(0);
        let m1_funded = r.get::<bool, _>("m1_funded");
        let m2_funded = r.get::<bool, _>("m2_funded");
        let m3_funded = r.get::<bool, _>("m3_funded");
        let m1_minor = b / 3;
        let m2_minor = b / 3;
        let m3_minor = b - m1_minor - m2_minor;
        let funded_minor = (if m1_funded { m1_minor } else { 0 })
            + (if m2_funded { m2_minor } else { 0 })
            + (if m3_funded { m3_minor } else { 0 });

        if matches!(
            status.as_str(),
            "awaiting_confirmation" | "awaiting_funding" | "in_production" | "revision_requested"
        ) {
            secured_minor += if funded_minor > 0 { funded_minor } else { net };
            pending_milestones_minor += net;
        } else if status == "submitted_for_review" {
            pending_approval_minor += net;
            pending_milestones_minor += net;
        }

        if let Some(dd) = r.get::<Option<DateTime<Utc>>, _>("delivery_deadline") {
            calendar.push(json!({
                "id": format!("job-del-{}", jid),
                "kind": "delivery_deadline",
                "title": title.clone(),
                "due_date": dd.date_naive(),
                "status": status.clone(),
            }));
        }
        if let Some(rd) = r.get::<Option<DateTime<Utc>>, _>("review_due_at") {
            calendar.push(json!({
                "id": format!("job-rev-{}", jid),
                "kind": "brand_review_window_72h",
                "title": title.clone(),
                "due_date": rd.date_naive(),
                "status": status.clone(),
            }));
        }

        let sub_rows = sqlx::query(
            "SELECT id, version_no, notes, decision, created_at FROM submissions WHERE job_id = $1 ORDER BY version_no DESC",
        )
        .bind(jid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        let subs: Vec<Value> = sub_rows
            .into_iter()
            .map(|s| {
                json!({
                    "id": s.get::<Uuid, _>("id"),
                    "version_no": s.get::<i32, _>("version_no"),
                    "notes": s.get::<String, _>("notes"),
                    "decision": s.get::<Option<String>, _>("decision"),
                    "created_at": s.get::<DateTime<Utc>, _>("created_at"),
                })
            })
            .collect();

        let obj: String = r.get("objective");
        let objs_raw: Vec<String> = r.get("objectives");
        let (_, objectives) =
            crate::v4_routes::normalize_campaign_objectives(&obj, Some(objs_raw));
        let target_niche: String = r.get("target_niche");
        let camp_slots: i32 = r.get("creator_slots");
        let stored_fee: i64 = r.get("brand_fee_minor");
        let brand_fee_minor =
            stored_fee.max(crate::v4_routes::calculate_brand_fee_minor(camp_slots));
        let revs_included: i32 = r.get("revisions_included");
        let usage_rights: Vec<String> = r.get("usage_rights");
        let usage_rights_term: String = r.get("usage_rights_term");
        let languages: Vec<String> = r.get("languages");
        let countries: Vec<String> = r.get("countries");
        let formats: Vec<String> = r.get("formats");
        let delivery_type: String = r.get("delivery_type");
        let raw_brief: Option<Value> = r.get("brief_sections");
        let synth_input = crate::v4_routes::BriefSynthInput {
            title: &title,
            objective: &obj,
            objectives: &objectives,
            target_niche: &target_niche,
            creator_slots: camp_slots,
            revisions_included: revs_included,
            usage_rights: &usage_rights,
            usage_rights_term: &usage_rights_term,
            formats: &formats,
            delivery_type: &delivery_type,
            languages: &languages,
            countries: &countries,
        };
        let brief_sections = if crate::v4_routes::is_empty_brief_sections(&raw_brief) {
            crate::v4_routes::synthesize_brief_sections(&synth_input, None)
        } else {
            crate::v4_routes::synthesize_brief_sections(&synth_input, raw_brief.as_ref())
        };

        jobs.push(json!({
            "job_id": jid,
            "campaign_id": r.get::<Uuid, _>("campaign_id"),
            "campaign_title": title,
            "workspace_name": r.get::<String, _>("workspace_name"),
            "objective": obj,
            "objectives": objectives,
            "target_niche": target_niche,
            "brand_fee_minor": brand_fee_minor,
            "requires_shipping": r.get::<bool, _>("requires_shipping"),
            "budget_minor": b,
            "production_minor": prod_minor,
            "commission_minor": comm_minor,
            "commission_bps": bps,
            "usage_rights_fee_minor": rf,
            "usage_rights_mode": mode_s,
            "creator_net_minor": net,
            "creator_net_rounded_major": crate::v3_routes::net_whole_major_from_gross_minor(b),
            "total_net_rounded_major": crate::v3_routes::whole_major_from_minor(net),
            "funded_minor": funded_minor,
            "currency": r.get::<String, _>("currency").trim(),
            "status": status,
            "m1_funded": m1_funded,
            "m2_funded": m2_funded,
            "m3_funded": m3_funded,
            "revisions_used": r.get::<i32, _>("revisions_used"),
            "revisions_included": revs_included,
            "delivery_deadline": r.get::<Option<DateTime<Utc>>, _>("delivery_deadline"),
            "review_due_at": r.get::<Option<DateTime<Utc>>, _>("review_due_at"),
            "shipping_task_id": r.get::<Option<Uuid>, _>("shipping_task_id"),
            "shipping_status": r.get::<Option<String>, _>("shipping_status"),
            "shipping_carrier": r.get::<Option<String>, _>("shipping_carrier"),
            "shipping_tracking": r.get::<Option<String>, _>("shipping_tracking"),
            "shipping_tracking_url": r.get::<Option<String>, _>("shipping_tracking_url"),
            "creator_shipping_opted_in": r.get::<bool, _>("creator_shipping_opted_in"),
            "creator_shipping_address_confirmed_at": r.get::<Option<DateTime<Utc>>, _>("creator_shipping_address_confirmed_at"),
            "usage_agreement_creator_accepted_at": r.get::<Option<DateTime<Utc>>, _>("usage_agreement_creator_accepted_at"),
            "preview_clip_duration_sec": r.get::<i32, _>("preview_clip_duration_sec"),
            "brief_sections": brief_sections,
            "submissions": subs,
        }));
    }

    // Threads & Messages (CRT-08, MSG-001, MSG-009, C8)
    let thread_rows = sqlx::query(
        "SELECT t.id, t.kind, t.is_locked, t.job_id, COALESCE(j.campaign_id, a.campaign_id) AS campaign_id, \
         w.name AS workspace_name, COALESCE(cj.title, ca.title, w.name) AS subject_title, \
         COALESCE(j.status, a.status, 'active') AS context_status, t.created_at \
         FROM threads t \
         JOIN workspaces w ON w.id = t.workspace_id \
         LEFT JOIN jobs j ON j.id = t.job_id \
         LEFT JOIN campaigns cj ON cj.id = j.campaign_id \
         LEFT JOIN applications a ON a.id = t.application_id \
         LEFT JOIN campaigns ca ON ca.id = a.campaign_id \
         WHERE j.creator_id = $1 OR a.creator_id = $1 \
         ORDER BY t.created_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut threads: Vec<Value> = Vec::new();
    for tr in thread_rows {
        let tid: Uuid = tr.get("id");
        let msg_rows = sqlx::query(
            "SELECT m.id, m.sender_id, u.display_name AS sender_name, u.account_type AS sender_account_type, \
             m.body_masked, m.created_at \
             FROM messages m JOIN users u ON u.id = m.sender_id \
             WHERE m.thread_id = $1 AND m.is_internal_note = false AND m.hidden_by_staff = false \
             ORDER BY m.created_at ASC",
        )
        .bind(tid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        let msgs: Vec<Value> = msg_rows
            .into_iter()
            .map(|m| {
                let sid: Uuid = m.get("sender_id");
                let sat: String = m.get("sender_account_type");
                let sender_role = match sat.as_str() {
                    "creator" => "creator",
                    "staff" => "staff",
                    _ => "brand",
                };
                json!({
                    "id": m.get::<Uuid, _>("id"),
                    "sender_name": m.get::<String, _>("sender_name"),
                    "sender_role": sender_role,
                    "is_me": sid == session.user_id,
                    "body": m.get::<String, _>("body_masked"),
                    "created_at": m.get::<DateTime<Utc>, _>("created_at"),
                })
            })
            .collect();

        threads.push(json!({
            "thread_id": tid,
            "kind": tr.get::<String, _>("kind"),
            "is_locked": tr.get::<bool, _>("is_locked"),
            "job_id": tr.get::<Option<Uuid>, _>("job_id"),
            "campaign_id": tr.get::<Option<Uuid>, _>("campaign_id"),
            "context_status": tr.get::<String, _>("context_status"),
            "workspace_name": tr.get::<String, _>("workspace_name"),
            "subject_title": tr.get::<String, _>("subject_title"),
            "messages": msgs,
        }));
    }

    // Academy & Dyna Stars (CRT-11..12, BR-10)
    let acad_rows = sqlx::query(
        "SELECT t.id, t.slug, t.title, t.summary, t.lessons_count, t.stars_reward, \
         COALESCE(p.completed_lessons, 0) AS completed_lessons, p.completed_at \
         FROM academy_tracks t \
         LEFT JOIN creator_academy_progress p ON p.track_id = t.id AND p.creator_id = $1 \
         ORDER BY t.sort_order ASC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut dyna_stars = 0i32;
    let academy: Vec<Value> = acad_rows
        .into_iter()
        .map(|r| {
            let lessons: i32 = r.get("lessons_count");
            let done: i32 = r.get("completed_lessons");
            let reward: i32 = r.get("stars_reward");
            if done >= lessons {
                dyna_stars += reward;
            }
            json!({
                "track_id": r.get::<Uuid, _>("id"),
                "slug": r.get::<String, _>("slug"),
                "title": r.get::<String, _>("title"),
                "summary": r.get::<String, _>("summary"),
                "lessons_count": lessons,
                "completed_lessons": done,
                "stars_reward": reward,
                "completed": done >= lessons,
            })
        })
        .collect();

    // Challenges (CRT-13..14)
    let chal_rows = sqlx::query(
        "SELECT c.id, c.title, c.brief_summary, c.niche, c.stars_reward, c.ends_at, c.status, \
         e.submission_note \
         FROM creator_challenges c \
         LEFT JOIN creator_challenge_entries e ON e.challenge_id = c.id AND e.creator_id = $1 \
         ORDER BY c.ends_at ASC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let challenges: Vec<Value> = chal_rows
        .into_iter()
        .map(|r| {
            let cid: Uuid = r.get("id");
            let title: String = r.get("title");
            let ends_at: DateTime<Utc> = r.get("ends_at");
            let reward: i32 = r.get("stars_reward");
            let note: Option<String> = r.get("submission_note");
            if note.is_some() {
                dyna_stars += reward;
            }
            calendar.push(json!({
                "id": format!("chal-{}", cid),
                "kind": "challenge_close",
                "title": title.clone(),
                "due_date": ends_at.date_naive(),
                "status": if note.is_some() { "entered" } else { "open" },
            }));
            json!({
                "challenge_id": cid,
                "title": title,
                "brief_summary": r.get::<String, _>("brief_summary"),
                "niche": r.get::<String, _>("niche"),
                "stars_reward": reward,
                "ends_at": ends_at,
                "entered": note.is_some(),
                "submission_note": note,
            })
        })
        .collect();

    // Goals (CRT-15, corrections_v3 checklist, v4 progress history & v5 notes/unit/category)
    let goal_rows = sqlx::query(
        "SELECT id, title, metric_label, current_value, target_value, deadline, status, checklist, \
         history, notes, metric_unit, kpi_category \
         FROM creator_goals WHERE creator_id = $1 ORDER BY deadline ASC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let goals: Vec<Value> = goal_rows
        .into_iter()
        .map(|r| {
            let gid: Uuid = r.get("id");
            let title: String = r.get("title");
            let dl: NaiveDate = r.get("deadline");
            let status: String = r.get("status");
            let history: Value = r.get("history");
            let recent_delta = crate::v4_routes::compute_recent_delta(&history);
            calendar.push(json!({
                "id": format!("goal-{}", gid),
                "kind": "creator_goal",
                "title": title.clone(),
                "due_date": dl,
                "status": status.clone(),
            }));
            let cur_val: i32 = r.get("current_value");
            let target_val: i32 = r.get("target_value");
            let progress_pct = if target_val > 0 {
                (((cur_val as f64 / target_val as f64) * 100.0).round() as i32).clamp(0, 100)
            } else {
                0
            };
            json!({
                "goal_id": gid,
                "title": title,
                "metric_label": r.get::<String, _>("metric_label"),
                "current_value": cur_val,
                "target_value": target_val,
                "progress_pct": progress_pct,
                "deadline": dl,
                "status": status,
                "notes": r.get::<String, _>("notes"),
                "metric_unit": r.get::<String, _>("metric_unit"),
                "kpi_category": r.get::<String, _>("kpi_category"),
                "checklist": r.get::<Value, _>("checklist"),
                "history": history,
                "recent_delta": recent_delta,
            })
        })
        .collect();

    // Studio projects (CRT-16)
    let studio_rows = sqlx::query(
        "SELECT id, title, hook_script, pacing_notes, dyna_feedback, status, updated_at \
         FROM studio_projects WHERE creator_id = $1 ORDER BY updated_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let studio_projects: Vec<Value> = studio_rows
        .into_iter()
        .map(|r| {
            json!({
                "project_id": r.get::<Uuid, _>("id"),
                "title": r.get::<String, _>("title"),
                "hook_script": r.get::<String, _>("hook_script"),
                "pacing_notes": r.get::<String, _>("pacing_notes"),
                "dyna_feedback": r.get::<Value, _>("dyna_feedback"),
                "status": r.get::<String, _>("status"),
                "updated_at": r.get::<DateTime<Utc>, _>("updated_at"),
            })
        })
        .collect();

    // Community Forum (CRT-17..19, corrections_v3 polls, hashtags, link moderation & groups)
    let post_rows = sqlx::query(
        "SELECT p.id, p.author_creator_id, p.category, p.title, p.body_masked, cp.short_name AS author_name, \
         p.post_kind, p.niche_topic, p.hashtags, p.poll_options, p.contains_link, p.link_moderation_status, p.created_at \
         FROM community_posts p \
         JOIN creator_profiles cp ON cp.id = p.author_creator_id \
         WHERE COALESCE(p.is_test, false) = false \
           AND (p.link_moderation_status = 'approved' OR p.author_creator_id = $1) \
         ORDER BY p.created_at DESC LIMIT 40",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut community_posts: Vec<Value> = Vec::new();
    for p in post_rows {
        let pid: Uuid = p.get("id");
        let rep_rows = sqlx::query(
            "SELECT r.id, r.body_masked, cp.short_name AS author_name, r.created_at \
             FROM community_replies r JOIN creator_profiles cp ON cp.id = r.author_creator_id \
             WHERE r.post_id = $1 ORDER BY r.created_at ASC",
        )
        .bind(pid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        let replies: Vec<Value> = rep_rows
            .into_iter()
            .map(|rr| {
                let raw_author: String = rr.get("author_name");
                json!({
                    "id": rr.get::<Uuid, _>("id"),
                    "author_name": format_public_author_name(&raw_author),
                    "body": rr.get::<String, _>("body_masked"),
                    "created_at": rr.get::<DateTime<Utc>, _>("created_at"),
                })
            })
            .collect();

        let poll_options: Value = p.get("poll_options");
        let opt_len = poll_options.as_array().map(|a| a.len()).unwrap_or(0);
        let mut poll_tallies = vec![0i64; opt_len];
        let mut total_votes = 0i64;
        let mut my_vote: Option<i32> = None;

        if opt_len > 0 {
            let v_rows = sqlx::query(
                "SELECT option_index, COUNT(*)::bigint AS cnt FROM community_poll_votes WHERE post_id = $1 GROUP BY option_index",
            )
            .bind(pid)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            for vr in v_rows {
                let idx: i32 = vr.get("option_index");
                let cnt: i64 = vr.get("cnt");
                if idx >= 0 && (idx as usize) < opt_len {
                    poll_tallies[idx as usize] = cnt;
                    total_votes += cnt;
                }
            }
            my_vote = sqlx::query_scalar(
                "SELECT option_index FROM community_poll_votes WHERE post_id = $1 AND voter_user_id = $2",
            )
            .bind(pid)
            .bind(session.user_id)
            .fetch_optional(pool)
            .await
            .unwrap_or(None);
        }

        let raw_post_author: String = p.get("author_name");
        community_posts.push(json!({
            "post_id": pid,
            "author_creator_id": p.get::<Uuid, _>("author_creator_id"),
            "category": p.get::<String, _>("category"),
            "post_kind": p.get::<String, _>("post_kind"),
            "niche_topic": p.get::<String, _>("niche_topic"),
            "hashtags": p.get::<Vec<String>, _>("hashtags"),
            "poll_options": poll_options,
            "poll_tallies": poll_tallies,
            "total_votes": total_votes,
            "my_vote": my_vote,
            "contains_link": p.get::<bool, _>("contains_link"),
            "link_moderation_status": p.get::<String, _>("link_moderation_status"),
            "title": p.get::<String, _>("title"),
            "body": p.get::<String, _>("body_masked"),
            "author_name": format_public_author_name(&raw_post_author),
            "created_at": p.get::<DateTime<Utc>, _>("created_at"),
            "replies": replies,
        }));
    }

    let community_groups = crate::v3_routes::load_community_groups_for_creator(pool, creator_id).await;

    // Creator Shop & Wallet (CRT-20..24, BR-09, PAY-050)
    let prod_rows = sqlx::query(
        "SELECT p.id, p.seller_creator_id, cp.short_name AS seller_name, p.title, p.category, \
         p.description_masked, p.price_minor, p.currency, p.commission_bps, \
         EXISTS(SELECT 1 FROM shop_purchases sp WHERE sp.product_id = p.id AND sp.buyer_creator_id = $1) AS purchased \
         FROM shop_products p \
         JOIN creator_profiles cp ON cp.id = p.seller_creator_id \
         WHERE p.status = 'published' ORDER BY p.created_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let shop_products: Vec<Value> = prod_rows
        .into_iter()
        .map(|r| {
            let seller_id: Uuid = r.get("seller_creator_id");
            json!({
                "product_id": r.get::<Uuid, _>("id"),
                "seller_name": r.get::<String, _>("seller_name"),
                "is_mine": seller_id == creator_id,
                "purchased": r.get::<bool, _>("purchased"),
                "title": r.get::<String, _>("title"),
                "category": r.get::<String, _>("category"),
                "description": r.get::<String, _>("description_masked"),
                "price_minor": r.get::<i64, _>("price_minor"),
                "currency": r.get::<String, _>("currency").trim(),
                "commission_bps": r.get::<i32, _>("commission_bps"),
            })
        })
        .collect();

    let rel_rows = sqlx::query(
        "SELECT r.id, c.title AS campaign_title, r.gross_production_minor, r.usage_rights_minor, \
         r.commission_minor, r.creator_net_minor, r.currency, r.status, r.created_at \
         FROM releases r \
         JOIN jobs j ON j.id = r.job_id \
         JOIN campaigns c ON c.id = j.campaign_id \
         WHERE j.creator_id = $1 ORDER BY r.created_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut available_minor = 0i64;
    let mut earned_total_minor = 0i64;
    let mut usage_rights_released_minor = 0i64;
    let campaign_releases: Vec<Value> = rel_rows
        .into_iter()
        .map(|r| {
            let net: i64 = r.get("creator_net_minor");
            let ur: i64 = r.get("usage_rights_minor");
            let st_s: String = r.get("status");
            if st_s == "released" || st_s == "paid" {
                available_minor += net;
                earned_total_minor += net;
                usage_rights_released_minor += ur;
            }
            json!({
                "release_id": r.get::<Uuid, _>("id"),
                "campaign_title": r.get::<String, _>("campaign_title"),
                "gross_production_minor": r.get::<i64, _>("gross_production_minor"),
                "usage_rights_minor": ur,
                "commission_minor": r.get::<i64, _>("commission_minor"),
                "creator_net_minor": net,
                "creator_net_rounded_major": crate::v3_routes::whole_major_from_minor(net),
                "currency": r.get::<String, _>("currency").trim(),
                "status": st_s,
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Pay out now requests (D-19 / Q-08)
    let pnr_rows = sqlx::query(
        "SELECT id, amount_minor, currency, status, fee_absorbed_by, requested_at, settled_at \
         FROM payout_now_requests WHERE creator_id = $1 ORDER BY requested_at DESC LIMIT 20",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let mut payout_now_deducted = 0i64;
    let payout_now_requests: Vec<Value> = pnr_rows
        .into_iter()
        .map(|p| {
            let amt: i64 = p.get("amount_minor");
            let st_s: String = p.get("status");
            if st_s != "failed" {
                payout_now_deducted += amt;
            }
            json!({
                "id": p.get::<Uuid, _>("id"),
                "amount_minor": amt,
                "currency": p.get::<String, _>("currency").trim(),
                "status": st_s,
                "fee_absorbed_by": p.get::<String, _>("fee_absorbed_by"),
                "requested_at": p.get::<DateTime<Utc>, _>("requested_at"),
                "settled_at": p.get::<Option<DateTime<Utc>>, _>("settled_at"),
            })
        })
        .collect();
    available_minor = (available_minor - payout_now_deducted).max(0);

    let sale_rows = sqlx::query(
        "SELECT sp.id, p.title AS product_title, sp.amount_minor, sp.commission_minor, \
         sp.seller_net_minor, sp.currency, sp.status, sp.hold_until, sp.created_at \
         FROM shop_purchases sp \
         JOIN shop_products p ON p.id = sp.product_id \
         WHERE sp.seller_creator_id = $1 ORDER BY sp.created_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut shop_held_minor = 0i64;
    let shop_sales: Vec<Value> = sale_rows
        .into_iter()
        .map(|r| {
            let net: i64 = r.get("seller_net_minor");
            let st_s: String = r.get("status");
            if st_s == "released" {
                available_minor += net;
                earned_total_minor += net;
            } else if st_s == "held_14d" {
                shop_held_minor += net;
            }
            json!({
                "sale_id": r.get::<Uuid, _>("id"),
                "product_title": r.get::<String, _>("product_title"),
                "amount_minor": r.get::<i64, _>("amount_minor"),
                "commission_minor": r.get::<i64, _>("commission_minor"),
                "seller_net_minor": net,
                "currency": r.get::<String, _>("currency").trim(),
                "status": st_s,
                "hold_until": r.get::<DateTime<Utc>, _>("hold_until"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Creator transparency over staff reveals (BKO-026, FD-21: omit staff names!)
    let rev_rows = sqlx::query(
        "SELECT id, field_group, reason_code, created_at \
         FROM sensitive_reveals \
         WHERE target_user_id = $1 AND suppress_creator_notice = false \
         ORDER BY created_at DESC LIMIT 20",
    )
    .bind(session.user_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let privacy_access_log: Vec<Value> = rev_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "field_group": r.get::<String, _>("field_group"),
                "reason_code": r.get::<String, _>("reason_code"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Support tickets (CRT-30, BR-13, corrections_v3 page_location)
    let tick_rows = sqlx::query(
        "SELECT id, subject, page_location, status, priority, first_reply_due_at, created_at \
         FROM support_tickets WHERE requester_id = $1 ORDER BY created_at DESC LIMIT 20",
    )
    .bind(session.user_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let support_tickets: Vec<Value> = tick_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "subject": r.get::<String, _>("subject"),
                "page_location": r.get::<String, _>("page_location"),
                "status": r.get::<String, _>("status"),
                "priority": r.get::<String, _>("priority"),
                "first_reply_due_at": r.get::<DateTime<Utc>, _>("first_reply_due_at"),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Creator custom calendar notes & prep time
    let cnote_rows = sqlx::query(
        "SELECT id, entry_date, title, body, category, prep_minutes, created_at \
         FROM calendar_notes WHERE user_id = $1 OR creator_id = $2 ORDER BY entry_date ASC, created_at DESC LIMIT 200",
    )
    .bind(session.user_id)
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let mut calendar_notes: Vec<Value> = Vec::new();
    for nr in cnote_rows {
        let nid: Uuid = nr.get("id");
        let ed: NaiveDate = nr.get("entry_date");
        let title: String = nr.get("title");
        let body: String = nr.get("body");
        let cat: String = nr.get("category");
        let prep: i32 = nr.get("prep_minutes");
        calendar.push(json!({
            "id": format!("note-{}", nid),
            "note_id": nid,
            "kind": "custom_note",
            "title": title,
            "body": body,
            "category": cat,
            "prep_minutes": prep,
            "due_date": ed,
            "status": "scheduled",
        }));
        calendar_notes.push(json!({
            "id": nid,
            "entry_date": ed,
            "title": nr.get::<String, _>("title"),
            "body": nr.get::<String, _>("body"),
            "category": nr.get::<String, _>("category"),
            "prep_minutes": prep,
            "created_at": nr.get::<DateTime<Utc>, _>("created_at"),
        }));
    }

    // Creator Diary ("The Creator Brain" - strictly private) + Calendar Alert Sync
    let diary_rows = sqlx::query(
        "SELECT id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
         file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, alert_completed, \
         is_private, created_at, updated_at \
         FROM creator_diary_items WHERE creator_id = $1 \
         ORDER BY position_order ASC, created_at DESC LIMIT 300",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let mut diary_items: Vec<Value> = Vec::with_capacity(diary_rows.len());
    for dr in &diary_rows {
        if let Some(alert_dt) = dr.get::<Option<DateTime<Utc>>, _>("calendar_alert_at") {
            let did: Uuid = dr.get("id");
            let cat: String = dr.get("calendar_category");
            let kind = if cat.trim().is_empty() {
                "diary_alert".to_string()
            } else {
                cat.clone()
            };
            let completed: bool = dr.get("alert_completed");
            calendar.push(json!({
                "id": format!("diary-{}", did),
                "diary_item_id": did,
                "kind": kind,
                "category": cat,
                "title": dr.get::<String, _>("title"),
                "body": dr.get::<String, _>("body"),
                "due_date": alert_dt.date_naive(),
                "alert_at": alert_dt,
                "alert_completed": completed,
                "status": if completed { "completed" } else { "scheduled" },
                "source": "creator_diary",
            }));
        }
        diary_items.push(crate::v4_routes::diary_row_to_json(dr));
    }

    // Creator performance uploads & computed KPI summary (`correction_v5`)
    let (performance_uploads, performance_summary) =
        crate::v4_routes::load_creator_performance_data(pool, creator_id).await;

    // Live public/managed Creator Opportunities (`correction_v5`)
    let opportunities = crate::load_creator_opportunities_list(pool, Some(creator_id))
        .await
        .unwrap_or_default();

    let diary_theme_raw: Value = prof.get("diary_theme");
    let diary_theme = if diary_theme_raw.is_object() {
        diary_theme_raw
    } else {
        crate::v4_routes::default_diary_theme()
    };

    // Creator structured multi-platform social accounts (strictly creator-visible)
    let social_acct_rows = sqlx::query(
        "SELECT id, creator_id, platform, handle, profile_url, channel_kind, followers_count, \
         metrics_json, notes, created_at, updated_at \
         FROM creator_social_accounts WHERE creator_id = $1 ORDER BY created_at DESC LIMIT 100",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let social_accounts: Vec<Value> = social_acct_rows
        .iter()
        .map(crate::v4_routes::social_account_row_to_json)
        .collect();

    // Creator shared context documents (dynabrain_items owner_type='creator')
    let doc_rows = sqlx::query(
        "SELECT id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, \
         uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at \
         FROM dynabrain_items WHERE creator_id = $1 AND owner_type = 'creator' \
         ORDER BY updated_at DESC, created_at DESC LIMIT 100",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let shared_documents: Vec<Value> = doc_rows
        .iter()
        .map(crate::v3_routes::dynabrain_row_to_json)
        .collect();

    // Brand reviews of creator
    let (brand_reviews, avg_rating, reviews_count) =
        crate::v3_routes::load_creator_brand_reviews(pool, creator_id).await;

    calendar.sort_by(|a, b| {
        let da = a.get("due_date").and_then(|v| v.as_str()).unwrap_or("");
        let db_s = b.get("due_date").and_then(|v| v.as_str()).unwrap_or("");
        da.cmp(db_s)
    });

    // Saved opportunities (CRT-32)
    let saved_opportunity_ids: Vec<Uuid> = sqlx::query_scalar(
        "SELECT campaign_id FROM saved_opportunities WHERE creator_id = $1 ORDER BY created_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    // Purchases bought by this creator (CRT-31)
    let my_purch_rows = sqlx::query(
        "SELECT sp.id, sp.product_id, p.title AS product_title, cp.short_name AS seller_name, \
         sp.amount_minor, sp.currency, sp.status, sp.hold_until, sp.created_at \
         FROM shop_purchases sp \
         JOIN shop_products p ON p.id = sp.product_id \
         JOIN creator_profiles cp ON cp.id = sp.seller_creator_id \
         WHERE sp.buyer_creator_id = $1 ORDER BY sp.created_at DESC",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let shop_my_purchases: Vec<Value> = my_purch_rows
        .into_iter()
        .map(|r| {
            let status: String = r.get("status");
            let hold_until: DateTime<Utc> = r.get("hold_until");
            json!({
                "purchase_id": r.get::<Uuid, _>("id"),
                "product_id": r.get::<Uuid, _>("product_id"),
                "product_title": r.get::<String, _>("product_title"),
                "seller_name": r.get::<String, _>("seller_name"),
                "amount_minor": r.get::<i64, _>("amount_minor"),
                "currency": r.get::<String, _>("currency").trim(),
                "status": status,
                "hold_until": hold_until,
                "refundable": status == "held_14d" && hold_until > Utc::now(),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // 48h practice onboarding submission (CRT-27)
    let onboarding_submission = sqlx::query(
        "SELECT topic, video_filename, media_url, notes, rubric_score, status, submitted_at, reviewed_at \
         FROM creator_onboarding_submissions WHERE creator_id = $1",
    )
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None)
    .map(|r| {
        json!({
            "topic": r.get::<String, _>("topic"),
            "video_filename": r.get::<String, _>("video_filename"),
            "media_url": r.get::<Option<String>, _>("media_url").unwrap_or_default(),
            "notes": r.get::<String, _>("notes"),
            "rubric_score": r.get::<Option<i32>, _>("rubric_score"),
            "status": r.get::<String, _>("status"),
            "submitted_at": r.get::<DateTime<Utc>, _>("submitted_at"),
            "reviewed_at": r.get::<Option<DateTime<Utc>>, _>("reviewed_at"),
        })
    })
    .unwrap_or(Value::Null);

    // Creator notifications
    let notif_rows = sqlx::query(
        "SELECT id, code, title, body, deep_link, read_at, created_at \
         FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30",
    )
    .bind(session.user_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let notifications: Vec<Value> = notif_rows
        .into_iter()
        .map(|n| {
            json!({
                "id": n.get::<Uuid, _>("id"),
                "code": n.get::<String, _>("code"),
                "title": n.get::<String, _>("title"),
                "body": n.get::<String, _>("body"),
                "deep_link": n.get::<Option<String>, _>("deep_link"),
                "read": n.get::<Option<DateTime<Utc>>, _>("read_at").is_some(),
                "created_at": n.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Team insights ("From the Dynamisia team", D-65)
    let ti_rows = sqlx::query(
        "SELECT id, kind, topic, title, body, acknowledged_at, created_at \
         FROM team_insights WHERE target_kind = 'creator' AND creator_id = $1 \
         ORDER BY created_at DESC LIMIT 20",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    let team_insights: Vec<Value> = ti_rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "kind": r.get::<String, _>("kind"),
                "topic": r.get::<String, _>("topic"),
                "title": r.get::<String, _>("title"),
                "body": r.get::<String, _>("body"),
                "acknowledged": r.get::<Option<DateTime<Utc>>, _>("acknowledged_at").is_some(),
                "created_at": r.get::<DateTime<Utc>, _>("created_at"),
            })
        })
        .collect();

    // Feature flags map (D-61, D-45)
    let ff_rows = sqlx::query("SELECT key, enabled FROM feature_flags")
        .fetch_all(pool)
        .await
        .unwrap_or_default();
    let mut feature_flags = serde_json::Map::new();
    for ff in ff_rows {
        feature_flags.insert(
            ff.get::<String, _>("key"),
            Value::Bool(ff.get::<bool, _>("enabled")),
        );
    }
    let cfg_flags = &st.services.config.feature_flags;
    feature_flags.insert("feature_social_login".into(), Value::Bool(cfg_flags.social_login));
    feature_flags.insert("social_login".into(), Value::Bool(cfg_flags.social_login));
    feature_flags.insert("feature_moodboard".into(), Value::Bool(cfg_flags.moodboard));
    feature_flags.insert("moodboard".into(), Value::Bool(cfg_flags.moodboard));
    feature_flags.insert("feature_gcal_sync".into(), Value::Bool(cfg_flags.gcal_sync));
    feature_flags.insert("gcal_sync".into(), Value::Bool(cfg_flags.gcal_sync));
    feature_flags.insert("feature_notion_sync".into(), Value::Bool(cfg_flags.notion_sync));
    feature_flags.insert("notion_sync".into(), Value::Bool(cfg_flags.notion_sync));
    feature_flags.insert("feature_gmail_followup".into(), Value::Bool(cfg_flags.gmail_followup));
    feature_flags.insert("gmail_followup".into(), Value::Bool(cfg_flags.gmail_followup));

    // 17-item profile completion checklist (CRP-001, D-10, C2)
    let short_name: String = prof.get("short_name");
    let legal_first: String = prof.get("legal_first_name");
    let legal_sur: String = prof.get("legal_surname");
    let handle_s: String = prof.get("handle");
    let bio_s: String = prof.get("bio");
    let country_s: String = prof.get::<String, _>("country").trim().to_string();
    let city_s: String = prof.get("city");
    let langs_v: Vec<String> = prof.get("languages");
    let niches_v: Vec<String> = prof.get("niches");
    let formats_v: Vec<String> = prof.get("formats");
    let caps_v: Vec<String> = prof.get("capabilities");
    let equip_v: Vec<String> = prof.get("equipment");
    let starting_fee: i64 = prof.get("starting_fee_minor");
    let turnaround: i32 = prof.get("turnaround_days");
    let payouts_active: bool = prof.get("payouts_active");
    let age_confirmed = prof.get::<Option<DateTime<Utc>>, _>("age_18_confirmed_at").is_some();
    let photo_url: String = prof.get("photo_url");
    let practice_clip_completed: bool = prof.get("practice_clip_completed");
    let practice_clip_skipped: bool = prof.get("practice_clip_skipped");
    let practice_clip_url: String = prof.get("practice_clip_url");
    let onboarding_assignment_status = onboarding_submission
        .get("status")
        .and_then(|v| v.as_str())
        .unwrap_or(if practice_clip_completed {
            "submitted"
        } else if practice_clip_skipped {
            "skipped"
        } else {
            "not_started"
        })
        .to_string();
    let has_usage_rates = usage_rights_rates.iter().any(|r| {
        r.get("offered").and_then(|v| v.as_bool()).unwrap_or(false)
    });
    let practice_step_done = practice_clip_completed
        || practice_clip_skipped
        || onboarding_assignment_status != "not_started"
        || !portfolio.is_empty()
        || !photo_url.trim().is_empty()
        || prof.get::<String, _>("verification_status") == "approved";

    let completion_checks: &[(&str, bool)] = &[
        ("display_name", !short_name.trim().is_empty()),
        ("legal_name", !legal_first.trim().is_empty() && !legal_sur.trim().is_empty()),
        ("handle", !handle_s.trim().is_empty()),
        ("bio", bio_s.trim().len() >= 15),
        ("location", !country_s.is_empty() && !city_s.trim().is_empty()),
        ("languages", !langs_v.is_empty()),
        ("niches", !niches_v.is_empty()),
        ("formats", !formats_v.is_empty()),
        ("capabilities", !caps_v.is_empty()),
        ("equipment", !equip_v.is_empty()),
        ("starting_fee", starting_fee > 0 && turnaround > 0),
        ("usage_rights", has_usage_rates),
        ("portfolio", !portfolio.is_empty()),
        ("social_links", !social_links.is_empty()),
        ("shipping_address", has_shipping_address),
        ("payouts", payouts_active),
        ("age_18_and_practice", age_confirmed && practice_step_done),
    ];
    let (storage_used_bytes, storage_limit_bytes) =
        crate::media_routes::get_user_storage_usage(pool, session.user_id).await;
    let comp_done = completion_checks.iter().filter(|(_, ok)| *ok).count();
    let comp_pct = ((comp_done as f64 / 17.0) * 100.0).round() as i32;
    let comp_items: Vec<Value> = completion_checks
        .iter()
        .map(|(key, ok)| json!({ "key": key, "done": ok }))
        .collect();
    let profile_completion = json!({
        "completed": comp_done,
        "total": 17,
        "percent": comp_pct,
        "items": comp_items,
    });

    // D-67 + correction_v9 §2.7: Build truthful Dyna Stars total + recent activity log.
    // Founding creators coming through onboarding receive +50 stars for the 48-hour assessment
    // idempotently. Community stars are ONLY awarded for approved posts (never while pending).
    let mut star_log: Vec<Value> = Vec::new();
    let mut total_dyna_stars = 0i32;
    total_dyna_stars += 50;
    star_log.push(json!({
        "why": "Founding creator 48-hour onboarding assessment",
        "pts": 50,
        "kind": "onboarding_48h"
    }));
    if comp_pct >= 80 {
        total_dyna_stars += 20;
        star_log.push(json!({ "why": "Completed creator profile", "pts": 20, "kind": "profile" }));
    }
    let paid_jobs_cnt = jobs
        .iter()
        .filter(|j| matches!(j.get("status").and_then(|v| v.as_str()), Some("paid_out" | "completed" | "approved")))
        .count() as i32;
    if paid_jobs_cnt > 0 {
        let pts = paid_jobs_cnt * 25;
        total_dyna_stars += pts;
        star_log.push(json!({ "why": "On-time campaign delivery", "pts": pts, "kind": "delivery" }));
    }
    let my_approved_posts_cnt = community_posts
        .iter()
        .filter(|p| {
            p.get("author_creator_id").and_then(|v| v.as_str()) == Some(creator_id.to_string().as_str())
                && p.get("link_moderation_status").and_then(|v| v.as_str()).unwrap_or("approved") == "approved"
        })
        .count() as i32;
    if my_approved_posts_cnt > 0 {
        let pts = my_approved_posts_cnt * 15;
        total_dyna_stars += pts;
        star_log.push(json!({ "why": "Approved community contribution", "pts": pts, "kind": "community" }));
    }
    if dyna_stars > 0 {
        total_dyna_stars += dyna_stars;
        star_log.push(json!({ "why": "Challenges & learning milestones", "pts": dyna_stars, "kind": "challenge" }));
    }

    // Back-office Dyna Star awards (`dyna_star_awards`)
    let award_rows = sqlx::query(
        "SELECT id, points, reason, created_at FROM dyna_star_awards WHERE creator_id = $1 ORDER BY created_at DESC LIMIT 50",
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
    .unwrap_or_default();
    for aw in award_rows {
        let pts: i32 = aw.get("points");
        total_dyna_stars += pts;
        star_log.push(json!({
            "id": aw.get::<Uuid, _>("id"),
            "why": aw.get::<String, _>("reason"),
            "pts": pts,
            "kind": "admin_award",
            "created_at": aw.get::<DateTime<Utc>, _>("created_at"),
        }));
    }
    let dyna_stars = total_dyna_stars.max(0);

    // 72-hour Stripe Connect onboarding window (`corrections_v3` Section 10)
    let prof_created_at: DateTime<Utc> = prof.get("created_at");
    let stripe_onboarding_deadline: DateTime<Utc> = prof
        .get::<Option<DateTime<Utc>>, _>("stripe_onboarding_deadline")
        .unwrap_or_else(|| prof_created_at + Duration::hours(72));
    let stripe_onboarding_expired = !payouts_active && Utc::now() > stripe_onboarding_deadline;
    let stripe_onboarding_hours_remaining = if payouts_active {
        0
    } else {
        (stripe_onboarding_deadline - Utc::now()).num_hours().max(0)
    };

    let payout_schedule: String = prof
        .try_get::<String, _>("payout_schedule")
        .unwrap_or_else(|_| "immediate".to_string());

    Json(json!({
        "profile": {
            "creator_id": creator_id,
            "payout_schedule": payout_schedule,
            "short_name": short_name,
            "legal_first_name": legal_first,
            "legal_surname": legal_sur,
            "handle": handle_s,
            "bio": bio_s,
            "country": country_s,
            "city": city_s,
            "region": prof.get::<String, _>("region"),
            "travel_radius_km": prof.get::<i32, _>("travel_radius_km"),
            "work_scope": prof.get::<String, _>("work_scope"),
            "languages": langs_v,
            "dialects": prof.get::<Vec<String>, _>("dialects"),
            "niches": niches_v,
            "formats": formats_v,
            "capabilities": caps_v,
            "equipment": equip_v,
            "starting_fee_minor": starting_fee,
            "fee_currency": prof.get::<String, _>("fee_currency").trim(),
            "turnaround_days": turnaround,
            "skill_level": prof.get::<String, _>("skill_level"),
            "availability": prof.get::<String, _>("availability"),
            "max_concurrent_jobs": prof.get::<i32, _>("max_concurrent_jobs"),
            "portfolio_use_policy": prof.get::<String, _>("portfolio_use_policy"),
            "usage_rights_mode": prof.get::<String, _>("usage_rights_mode"),
            "verification_status": prof.get::<String, _>("verification_status"),
            "payouts_active": payouts_active,
            "iban_masked": prof.get::<String, _>("iban_masked"),
            "revisions_policy_count": prof.get::<i32, _>("revisions_policy_count"),
            "vetted_for_shipping": prof.get::<bool, _>("vetted_for_shipping"),
            "stripe_onboarding_deadline": stripe_onboarding_deadline,
            "stripe_onboarding_expired": stripe_onboarding_expired,
            "stripe_onboarding_hours_remaining": stripe_onboarding_hours_remaining,
            "avg_rating": avg_rating,
            "reviews_count": reviews_count,
            "demographic_opt_in": prof.get::<bool, _>("demographic_opt_in"),
            "age_range": prof.get::<String, _>("age_range"),
            "gender_identity": prof.get::<String, _>("gender_identity"),
            "photo_url": photo_url,
            "onboarding_completed": prof.get::<Option<DateTime<Utc>>, _>("onboarding_completed_at").is_some(),
            "onboarding_assignment_status": onboarding_assignment_status,
            "practice_clip_completed": practice_clip_completed,
            "practice_clip_skipped": practice_clip_skipped,
            "practice_clip_url": practice_clip_url,
            "has_shipping_address": has_shipping_address,
            "shipping_address": shipping_address,
            "social_links": social_links,
            "dyna_stars": dyna_stars,
        },
        "storage_quota": {
            "used_bytes": storage_used_bytes,
            "limit_bytes": storage_limit_bytes,
        },
        "profile_completion": profile_completion,
        "usage_rights_rates": usage_rights_rates,
        "portfolio": portfolio,
        "saved_opportunity_ids": saved_opportunity_ids,
        "applications": applications,
        "invitations": invitations,
        "jobs": jobs,
        "calendar": calendar,
        "calendar_notes": calendar_notes,
        "diary_items": diary_items,
        "diary_theme": diary_theme,
        "performance_uploads": performance_uploads,
        "performance_summary": performance_summary,
        "opportunities": opportunities,
        "social_accounts": social_accounts,
        "shared_documents": shared_documents,
        "brand_reviews": brand_reviews,
        "threads": threads,
        "academy": academy,
        "challenges": challenges,
        "goals": goals,
        "studio_projects": studio_projects,
        "community_posts": community_posts,
        "community_groups": community_groups,
        "shop_products": shop_products,
        "shop_my_purchases": shop_my_purchases,
        "onboarding_submission": onboarding_submission,
        "notifications": notifications,
        "team_insights": team_insights,
        "feature_flags": feature_flags,
        "wallet": {
            "payout_schedule": payout_schedule,
            "available_minor": available_minor,
            "available_whole_major": crate::v3_routes::whole_major_from_minor(available_minor),
            "earned_whole_major": crate::v3_routes::whole_major_from_minor(earned_total_minor),
            "expected_whole_major": crate::v3_routes::whole_major_from_minor(pending_milestones_minor),
            "secured_minor": secured_minor,
            "pending_approval_minor": pending_approval_minor,
            "pending_milestones_minor": pending_milestones_minor,
            "usage_rights_released_minor": usage_rights_released_minor,
            "shop_held_minor": shop_held_minor,
            "currency": "EUR",
            "payouts_active": payouts_active,
            "stripe_onboarding_expired": stripe_onboarding_expired,
            "campaign_releases": campaign_releases,
            "shop_sales": shop_sales,
            "payout_now_requests": payout_now_requests,
            "star_log": star_log,
        },
        "privacy_access_log": privacy_access_log,
        "support_tickets": support_tickets,
    }))
    .into_response()
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct InvitationRespondReq {
    pub decision: String, // "accept" | "decline"
}

pub async fn respond_creator_invitation(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(invitation_id): Path<Uuid>,
    Json(req): Json<InvitationRespondReq>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if !matches!(req.decision.as_str(), "accept" | "decline") {
        return error_response(AppError::unprocessable("invalid_decision", "decision must be accept or decline"));
    }
    if req.decision == "accept" {
        if let Err(e) = crate::v3_routes::check_creator_stripe_onboarding_gate(&st.services.db.primary, creator_id).await {
            return error_response(e);
        }
    }

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let inv = match sqlx::query(
        "SELECT i.workspace_id, i.campaign_id, i.status, c.budget_per_creator_minor, c.currency, c.commission_bps \
         FROM campaign_invitations i JOIN campaigns c ON c.id = i.campaign_id \
         WHERE i.id = $1 AND i.creator_id = $2 FOR UPDATE",
    )
    .bind(invitation_id)
    .bind(creator_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("invitation not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let cur_status: String = inv.get("status");
    if cur_status != "sent" {
        return error_response(AppError::conflict("invalid_transition", "invitation has already been answered"));
    }

    let next_status = if req.decision == "accept" { "accepted" } else { "declined" };
    sqlx::query("UPDATE campaign_invitations SET status = $1, updated_at = now() WHERE id = $2")
        .bind(next_status)
        .bind(invitation_id)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))
        .ok();

    let mut created_job_id: Option<Uuid> = None;
    if req.decision == "accept" {
        let wid: Uuid = inv.get("workspace_id");
        let cid: Uuid = inv.get("campaign_id");
        let budget: i64 = inv.get("budget_per_creator_minor");
        let curr: String = inv.get::<String, _>("currency").trim().to_string();
        let bps: i32 = inv.get("commission_bps");

        let next_idx: i32 = sqlx::query_scalar(
            "SELECT COALESCE(MAX(slot_index), 0) + 1 FROM campaign_slots WHERE campaign_id = $1",
        )
        .bind(cid)
        .fetch_one(&mut *tx)
        .await
        .unwrap_or(1);

        let slot_id = new_uuid_v7();
        let job_id = new_uuid_v7();
        sqlx::query(
            "INSERT INTO campaign_slots (id, workspace_id, campaign_id, slot_index, status) VALUES ($1,$2,$3,$4,'filled')",
        )
        .bind(slot_id)
        .bind(wid)
        .bind(cid)
        .bind(next_idx)
        .execute(&mut *tx)
        .await
        .ok();

        sqlx::query(
            "INSERT INTO jobs (id, workspace_id, campaign_id, slot_id, creator_id, budget_minor, commission_bps, currency, status, confirmed_at, production_started_at, delivery_deadline) \
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'in_production',now(),now(),now() + interval '7 days')",
        )
        .bind(job_id)
        .bind(wid)
        .bind(cid)
        .bind(slot_id)
        .bind(creator_id)
        .bind(budget)
        .bind(bps)
        .bind(&curr)
        .execute(&mut *tx)
        .await
        .ok();

        sqlx::query(
            "INSERT INTO milestones (id, workspace_id, campaign_id, job_id, kind, amount_minor, currency, status, funded_at) \
             VALUES ($1,$2,$3,$4,'m1',$5,$6,'funded',now()), ($7,$2,$3,$4,'m2',$5,$6,'funded',now())",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(cid)
        .bind(job_id)
        .bind(budget / 3)
        .bind(&curr)
        .bind(new_uuid_v7())
        .execute(&mut *tx)
        .await
        .ok();

        // Unlock a new job message thread on confirmation (MSG-001)
        sqlx::query(
            "INSERT INTO threads (id, workspace_id, kind, job_id, is_locked) VALUES ($1,$2,'job',$3,false)",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(job_id)
        .execute(&mut *tx)
        .await
        .ok();

        created_job_id = Some(job_id);
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }
    Json(json!({
        "invitation_id": invitation_id,
        "status": next_status,
        "job_id": created_job_id,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct SubmitDeliverableReq {
    pub notes: String,
    #[serde(default)]
    pub filename: Option<String>,
    #[serde(default)]
    pub file_url: Option<String>,
    #[serde(default)]
    pub attachment_url: Option<String>,
    #[serde(default)]
    pub diary_item_id: Option<Uuid>,
}

pub async fn submit_creator_deliverable(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(job_id): Path<Uuid>,
    Json(req): Json<SubmitDeliverableReq>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };

    // Strict Creator Diary Privacy Enforcement (`correction_v4` Section 1):
    // Private Creator Diary items cannot be directly attached or promoted into campaign submissions.
    if req.diary_item_id.is_some()
        || crate::v4_routes::references_diary_uri(&req.notes)
        || req
            .filename
            .as_deref()
            .map(crate::v4_routes::references_diary_uri)
            .unwrap_or(false)
        || req
            .file_url
            .as_deref()
            .map(crate::v4_routes::references_diary_uri)
            .unwrap_or(false)
        || req
            .attachment_url
            .as_deref()
            .map(crate::v4_routes::references_diary_uri)
            .unwrap_or(false)
    {
        return error_response(AppError::bad_request(
            "diary_item_private",
            "Private Creator Diary items cannot be directly attached or promoted into campaign submissions. Share UGC-safe notes in the message thread without personal social handles.",
        ));
    }

    let mut candidate_uuids = crate::v4_routes::extract_uuids_from_text(&req.notes);
    for opt in [&req.filename, &req.file_url, &req.attachment_url] {
        if let Some(text) = opt.as_deref() {
            for u in crate::v4_routes::extract_uuids_from_text(text) {
                if !candidate_uuids.contains(&u) {
                    candidate_uuids.push(u);
                }
            }
        }
    }
    if !candidate_uuids.is_empty() {
        let references_diary: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM creator_diary_items WHERE id = ANY($1))",
        )
        .bind(&candidate_uuids)
        .fetch_one(&st.services.db.primary)
        .await
        .unwrap_or(false);
        if references_diary {
            return error_response(AppError::bad_request(
                "diary_item_private",
                "Private Creator Diary items cannot be directly attached or promoted into campaign submissions. Share UGC-safe notes in the message thread without personal social handles.",
            ));
        }
    }

    if let Some(fname) = req.filename.as_deref() {
        let lower = fname.to_ascii_lowercase();
        if lower.ends_with(".svg") || lower.ends_with(".html") || lower.ends_with(".htm") {
            return error_response(AppError::unprocessable(
                "forbidden_file_type",
                "SVG and HTML files are forbidden across all surfaces (DEC-13)",
            ));
        }
    }

    let masked = mask_contacts(req.notes.trim(), None);
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let job = match sqlx::query(
        "SELECT workspace_id, status FROM jobs WHERE id = $1 AND creator_id = $2 FOR UPDATE",
    )
    .bind(job_id)
    .bind(creator_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("job not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let status: String = job.get("status");
    if !matches!(status.as_str(), "in_production" | "revision_requested" | "submitted_for_review") {
        return error_response(AppError::conflict(
            "invalid_transition",
            "deliverables can only be submitted on active production jobs",
        ));
    }

    let wid: Uuid = job.get("workspace_id");
    let next_ver: i32 = sqlx::query_scalar(
        "SELECT COALESCE(MAX(version_no), 0) + 1 FROM submissions WHERE job_id = $1",
    )
    .bind(job_id)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(1);

    let sub_id = new_uuid_v7();
    let note_body = if masked.masked_text.is_empty() {
        format!("Deliverable submission v{}", next_ver)
    } else {
        masked.masked_text
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO submissions (id, workspace_id, job_id, version_no, notes) VALUES ($1,$2,$3,$4,$5)",
    )
    .bind(sub_id)
    .bind(wid)
    .bind(job_id)
    .bind(next_ver)
    .bind(&note_body)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    // Fixed 72-hour brand review window (REV-009); requests 3/3 funding before brand approval (BR-06)
    let review_due = Utc::now() + Duration::hours(72);
    sqlx::query(
        "UPDATE jobs SET status = 'submitted_for_review', first_submitted_at = COALESCE(first_submitted_at, now()), \
         review_due_at = $1, updated_at = now() WHERE id = $2",
    )
    .bind(review_due)
    .bind(job_id)
    .execute(&mut *tx)
    .await
    .ok();

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "submission_id": sub_id,
            "version_no": next_ver,
            "status": "submitted_for_review",
            "review_due_at": review_due,
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SendMessageReq {
    pub body: String,
}

pub async fn send_creator_message(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(thread_id): Path<Uuid>,
    Json(req): Json<SendMessageReq>,
) -> Response {
    let (session, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let trimmed = req.body.trim();
    if trimmed.is_empty() {
        return error_response(AppError::unprocessable("empty_message", "message cannot be empty"));
    }

    let thr = match sqlx::query(
        "SELECT t.workspace_id, t.is_locked, \
         COALESCE(j.campaign_id, a.campaign_id) AS campaign_id, \
         COALESCE(cj.created_by, ca.created_by, \
           (SELECT m.user_id FROM memberships m WHERE m.workspace_id = t.workspace_id AND m.role = 'owner' AND m.status = 'active' ORDER BY m.created_at ASC LIMIT 1)) AS receiver_id \
         FROM threads t \
         LEFT JOIN jobs j ON j.id = t.job_id \
         LEFT JOIN campaigns cj ON cj.id = j.campaign_id \
         LEFT JOIN applications a ON a.id = t.application_id \
         LEFT JOIN campaigns ca ON ca.id = a.campaign_id \
         WHERE t.id = $1 AND (j.creator_id = $2 OR a.creator_id = $2 OR t.creator_id = $2)",
    )
    .bind(thread_id)
    .bind(creator_id)
    .fetch_optional(&st.services.db.primary)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("thread not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if thr.get::<bool, _>("is_locked") {
        return error_response(AppError::conflict(
            "thread_locked",
            "job thread unlocks once the job is confirmed; use Ask Dynamisia before confirmation",
        ));
    }

    let wid: Uuid = thr.get("workspace_id");
    let campaign_id: Option<Uuid> = thr.get("campaign_id");
    let receiver_id: Option<Uuid> = thr.get("receiver_id");
    let masked = mask_contacts(trimmed, None);
    if masked.was_masked {
        let _ = sqlx::query(
            "INSERT INTO masking_events (id, workspace_id, sender_id, thread_id, surface, detected_kinds, original_text_encrypted) \
             VALUES ($1,$2,$3,$4,'creator_message',$5,$6)",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(session.user_id)
        .bind(thread_id)
        .bind(&masked.detected_kinds)
        .bind(trimmed.as_bytes())
        .execute(&st.services.db.primary)
        .await;

        crate::v3_routes::log_redaction_if_masked(
            &st.services.db.primary,
            Some(thread_id),
            session.user_id,
            receiver_id,
            campaign_id,
            Some(wid),
            trimmed,
            &masked,
        )
        .await;
    }

    let msg_id = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO messages (id, workspace_id, thread_id, sender_id, body_masked) VALUES ($1,$2,$3,$4,$5)",
    )
    .bind(msg_id)
    .bind(wid)
    .bind(thread_id)
    .bind(session.user_id)
    .bind(&masked.masked_text)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    // Emit persisted notification to thread recipient on creator message (correction_v9 §2.8)
    if let Some(recv_uid) = receiver_id {
        if recv_uid != session.user_id {
            let _ = sqlx::query(
                "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
                 VALUES ($1, $2, 'new_message', 'New message from creator', $3, '/brand/messages')",
            )
            .bind(new_uuid_v7())
            .bind(recv_uid)
            .bind(masked.masked_text.chars().take(140).collect::<String>())
            .execute(&st.services.db.primary)
            .await;
        }
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "message_id": msg_id,
            "body_masked": masked.masked_text,
            "was_masked": masked.was_masked,
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct AskDynamisiaRelayReq {
    pub campaign_id: Uuid,
    pub question: String,
}

pub async fn open_ask_dynamisia_relay(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<AskDynamisiaRelayReq>,
) -> Response {
    let (session, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let q = req.question.trim();
    if q.is_empty() {
        return error_response(AppError::unprocessable("empty_message", "question cannot be empty"));
    }

    let pool = &st.services.db.primary;
    let Some(wid) = sqlx::query_scalar::<_, Uuid>("SELECT workspace_id FROM campaigns WHERE id = $1")
        .bind(req.campaign_id)
        .fetch_optional(pool)
        .await
        .unwrap_or(None)
    else {
        return error_response(AppError::not_found("campaign not found"));
    };

    // Decouple brief inquiries from applications (correction_v9 §2.4):
    // NEVER create an `applications` row or mark a brief accepted when a creator asks a question.
    let existing_app_id: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM applications WHERE campaign_id = $1 AND creator_id = $2",
    )
    .bind(req.campaign_id)
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);

    let tid: Uuid = match sqlx::query_scalar(
        "SELECT id FROM threads \
         WHERE kind IN ('staff_relay', 'inquiry') \
           AND ((campaign_id = $1 AND creator_id = $2) OR ($3::uuid IS NOT NULL AND application_id = $3)) \
         ORDER BY created_at DESC LIMIT 1",
    )
    .bind(req.campaign_id)
    .bind(creator_id)
    .bind(existing_app_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None)
    {
        Some(id) => id,
        None => {
            let new_tid = new_uuid_v7();
            sqlx::query(
                "INSERT INTO threads (id, workspace_id, kind, application_id, campaign_id, creator_id, is_locked) \
                 VALUES ($1,$2,'inquiry',$3,$4,$5,false)",
            )
            .bind(new_tid)
            .bind(wid)
            .bind(existing_app_id)
            .bind(req.campaign_id)
            .bind(creator_id)
            .execute(pool)
            .await
            .ok();
            new_tid
        }
    };

    let masked = mask_contacts(q, None);
    if masked.was_masked {
        crate::v3_routes::log_redaction_if_masked(
            pool,
            Some(tid),
            session.user_id,
            None,
            Some(req.campaign_id),
            Some(wid),
            q,
            &masked,
        )
        .await;
    }
    let msg_id = new_uuid_v7();
    sqlx::query(
        "INSERT INTO messages (id, workspace_id, thread_id, sender_id, body_masked) VALUES ($1,$2,$3,$4,$5)",
    )
    .bind(msg_id)
    .bind(wid)
    .bind(tid)
    .bind(session.user_id)
    .bind(&masked.masked_text)
    .execute(pool)
    .await
    .ok();

    (
        StatusCode::CREATED,
        Json(json!({
            "thread_id": tid,
            "message_id": msg_id,
            "body_masked": masked.masked_text,
        })),
    )
        .into_response()
}

pub async fn advance_academy_track(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(track_id): Path<Uuid>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let Some(lessons_count) = sqlx::query_scalar::<_, i32>(
        "SELECT lessons_count FROM academy_tracks WHERE id = $1",
    )
    .bind(track_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None)
    else {
        return error_response(AppError::not_found("academy track not found"));
    };

    let current: i32 = sqlx::query_scalar(
        "SELECT completed_lessons FROM creator_academy_progress WHERE creator_id = $1 AND track_id = $2",
    )
    .bind(creator_id)
    .bind(track_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None)
    .unwrap_or(0);

    let next = (current + 1).min(lessons_count);
    sqlx::query(
        "INSERT INTO creator_academy_progress (creator_id, track_id, completed_lessons, completed_at, updated_at) \
         VALUES ($1,$2,$3,CASE WHEN $3 >= $4 THEN now() ELSE NULL END,now()) \
         ON CONFLICT (creator_id, track_id) DO UPDATE \
         SET completed_lessons = EXCLUDED.completed_lessons, \
             completed_at = COALESCE(creator_academy_progress.completed_at, EXCLUDED.completed_at), \
             updated_at = now()",
    )
    .bind(creator_id)
    .bind(track_id)
    .bind(next)
    .bind(lessons_count)
    .execute(pool)
    .await
    .ok();

    Json(json!({
        "track_id": track_id,
        "completed_lessons": next,
        "lessons_count": lessons_count,
        "completed": next >= lessons_count,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct ChallengeEntryReq {
    pub submission_note: String,
    #[serde(default, alias = "video_url")]
    pub media_url: Option<String>,
}

pub async fn submit_challenge_entry(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(challenge_id): Path<Uuid>,
    Json(req): Json<ChallengeEntryReq>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let challenge_row = sqlx::query(
        "SELECT status, ends_at FROM creator_challenges WHERE id = $1",
    )
    .bind(challenge_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);
    let Some(challenge_row) = challenge_row else {
        return error_response(AppError::not_found("challenge not found"));
    };
    let ch_status: String = challenge_row.get("status");
    let ends_at: DateTime<Utc> = challenge_row.get("ends_at");
    if ch_status != "open" || ends_at <= Utc::now() {
        return error_response(AppError::unprocessable(
            "challenge_expired",
            "This challenge has expired and is no longer accepting submissions",
        ));
    }
    let media_url = req
        .media_url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let Some(media_url) = media_url else {
        return error_response(AppError::unprocessable(
            "media_url_required",
            "A video or media URL is required to submit a challenge entry",
        ));
    };
    let masked = mask_contacts(req.submission_note.trim(), None);
    if masked.masked_text.is_empty() {
        return error_response(AppError::unprocessable("empty_note", "submission note is required"));
    }
    let id = new_uuid_v7();
    sqlx::query(
        "INSERT INTO creator_challenge_entries (id, challenge_id, creator_id, submission_note, media_url) \
         VALUES ($1,$2,$3,$4,$5) \
         ON CONFLICT (challenge_id, creator_id) DO UPDATE SET submission_note = EXCLUDED.submission_note, media_url = EXCLUDED.media_url",
    )
    .bind(id)
    .bind(challenge_id)
    .bind(creator_id)
    .bind(&masked.masked_text)
    .bind(media_url)
    .execute(pool)
    .await
    .ok();

    (
        StatusCode::CREATED,
        Json(json!({ "challenge_id": challenge_id, "entered": true, "media_url": media_url })),
    )
        .into_response()
}

#[derive(Deserialize)]
pub struct CreateGoalReq {
    pub title: String,
    pub metric_label: String,
    pub target_value: i32,
    pub deadline: NaiveDate,
    #[serde(default)]
    pub notes: Option<String>,
    #[serde(default)]
    pub metric_unit: Option<String>,
    #[serde(default)]
    pub kpi_category: Option<String>,
    #[serde(default, alias = "current_value")]
    pub initial_value: Option<i32>,
}

pub async fn create_creator_goal(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateGoalReq>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if req.title.trim().is_empty() || req.target_value <= 0 {
        return error_response(AppError::unprocessable(
            "invalid_goal",
            "title and positive target are required",
        ));
    }
    let notes = req.notes.as_deref().map(str::trim).unwrap_or("");
    let metric_unit = req.metric_unit.as_deref().map(str::trim).unwrap_or("");
    let kpi_category = req
        .kpi_category
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "growth".to_string());
    let init_val = req.initial_value.unwrap_or(0).max(0);
    let initial_status = if init_val >= req.target_value {
        "completed"
    } else {
        "active"
    };
    let initial_history = if req.initial_value.is_some() {
        json!([{
            "recorded_at": Utc::now().to_rfc3339(),
            "value": init_val,
            "delta": init_val,
            "note": "Initial KPI baseline",
        }])
    } else {
        json!([])
    };

    let id = new_uuid_v7();
    let row = match sqlx::query(
        "INSERT INTO creator_goals \
         (id, creator_id, title, metric_label, current_value, target_value, deadline, status, \
          notes, metric_unit, kpi_category, history) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) \
         RETURNING id, title, metric_label, current_value, target_value, deadline, status, \
                   notes, metric_unit, kpi_category, checklist, history",
    )
    .bind(id)
    .bind(creator_id)
    .bind(req.title.trim())
    .bind(req.metric_label.trim())
    .bind(init_val)
    .bind(req.target_value)
    .bind(req.deadline)
    .bind(initial_status)
    .bind(notes)
    .bind(metric_unit)
    .bind(&kpi_category)
    .bind(&initial_history)
    .fetch_one(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let history: Value = row.get("history");
    let recent_delta = crate::v4_routes::compute_recent_delta(&history);
    (
        StatusCode::CREATED,
        Json(json!({
            "goal_id": row.get::<Uuid, _>("id"),
            "title": row.get::<String, _>("title"),
            "metric_label": row.get::<String, _>("metric_label"),
            "current_value": row.get::<i32, _>("current_value"),
            "target_value": row.get::<i32, _>("target_value"),
            "deadline": row.get::<NaiveDate, _>("deadline"),
            "status": row.get::<String, _>("status"),
            "notes": row.get::<String, _>("notes"),
            "metric_unit": row.get::<String, _>("metric_unit"),
            "kpi_category": row.get::<String, _>("kpi_category"),
            "checklist": row.get::<Value, _>("checklist"),
            "history": history,
            "recent_delta": recent_delta,
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SaveStudioProjectReq {
    pub project_id: Option<Uuid>,
    pub title: String,
    pub hook_script: String,
    pub pacing_notes: String,
}

pub async fn save_studio_project(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<SaveStudioProjectReq>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let title = req.title.trim();
    if title.is_empty() {
        return error_response(AppError::unprocessable("invalid_title", "project title is required"));
    }
    let words = req.hook_script.split_whitespace().count();
    let feedback = json!([
        format!("Dyna pacing check: Your hook has {} words (~{} seconds spoken). Aim for under 12 words before the first visual cut.", words, (words / 3).max(1)),
        "Dyna framing check: Anchor captions in the center 4:5 safe zone and show the product in use within the first 2 seconds.",
        "Dyna rights check: Avoid unlicensed background music so paid-social usage rights stay clean."
    ]);

    let pid = req.project_id.unwrap_or_else(new_uuid_v7);
    if req.project_id.is_some() {
        sqlx::query(
            "UPDATE studio_projects SET title = $1, hook_script = $2, pacing_notes = $3, dyna_feedback = $4, updated_at = now() \
             WHERE id = $5 AND creator_id = $6",
        )
        .bind(title)
        .bind(req.hook_script.trim())
        .bind(req.pacing_notes.trim())
        .bind(&feedback)
        .bind(pid)
        .bind(creator_id)
        .execute(&st.services.db.primary)
        .await
        .ok();
    } else {
        sqlx::query(
            "INSERT INTO studio_projects (id, creator_id, title, hook_script, pacing_notes, dyna_feedback, status) \
             VALUES ($1,$2,$3,$4,$5,$6,'draft')",
        )
        .bind(pid)
        .bind(creator_id)
        .bind(title)
        .bind(req.hook_script.trim())
        .bind(req.pacing_notes.trim())
        .bind(&feedback)
        .execute(&st.services.db.primary)
        .await
        .ok();
    }

    Json(json!({
        "project_id": pid,
        "dyna_feedback": feedback,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct AskDynaCreatorReq {
    pub prompt: String,
    #[serde(default)]
    pub subject: Option<String>,
    #[serde(default)]
    pub page_location: Option<String>,
}

pub async fn ask_dyna_creator(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<AskDynaCreatorReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (session, _) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let prompt_clean = req.prompt.trim();
    if prompt_clean.is_empty() {
        return error_response(AppError::unprocessable(
            "empty_prompt",
            "Please enter your question or message for Support.",
        ));
    }

    let ticket_id = new_uuid_v7();
    let due = Utc::now() + Duration::hours(24);
    let subject = req
        .subject
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| {
            let snippet: String = prompt_clean.chars().take(72).collect();
            format!("Ask Dina Support: {}", snippet)
        });
    let page_loc = req
        .page_location
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("ask_dina");

    if let Err(e) = sqlx::query(
        "INSERT INTO support_tickets (id, requester_id, subject, page_location, status, priority, first_reply_due_at) \
         VALUES ($1,$2,$3,$4,'open','normal',$5)",
    )
    .bind(ticket_id)
    .bind(session.user_id)
    .bind(&subject)
    .bind(page_loc)
    .bind(due)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let masked = mask_contacts(prompt_clean, None);
    let _ = sqlx::query(
        "INSERT INTO ticket_replies (id, ticket_id, author_id, is_internal_note, body) \
         VALUES ($1,$2,$3,false,$4)",
    )
    .bind(new_uuid_v7())
    .bind(ticket_id)
    .bind(session.user_id)
    .bind(&masked.masked_text)
    .execute(&st.services.db.primary)
    .await;

    let confirmation = "Thank you for reaching out! Your request has been logged in Support Requests. Our team will respond within 24 hours. (Dina AI live assistant is coming soon.)";
    (
        StatusCode::CREATED,
        Json(json!({
            "ticket_id": ticket_id,
            "sla_hours": 24,
            "first_reply_due_at": due,
            "ai_status": "coming_soon",
            "labelled_ai": false,
            "confirmation_message": confirmation,
            "answer": confirmation,
        })),
    )
        .into_response()
}

fn default_community_category() -> String {
    "general".to_string()
}

#[derive(Deserialize)]
pub struct CreateCommunityPostReq {
    #[serde(default = "default_community_category")]
    pub category: String,
    pub title: String,
    pub body: String,
    #[serde(default)]
    pub post_kind: Option<String>,
    #[serde(default)]
    pub niche_topic: Option<String>,
    #[serde(default)]
    pub hashtags: Vec<String>,
    #[serde(default)]
    pub poll_options: Vec<String>,
}

pub async fn create_community_post(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateCommunityPostReq>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let normalized_category = match req.category.trim().to_ascii_lowercase().as_str() {
        "hooks_and_scripts" | "hooks" | "scripts" => "hooks_and_scripts",
        "lighting_and_audio" | "lighting" | "audio" => "lighting_and_audio",
        "working_with_brands" | "general_briefs" | "briefs" => "working_with_brands",
        "general" | "" => "general",
        _ => {
            return error_response(AppError::unprocessable(
                "invalid_category",
                "unsupported forum category",
            ));
        }
    };
    let post_kind = req
        .post_kind
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "discussion".into());
    if !matches!(post_kind.as_str(), "discussion" | "poll" | "question" | "idea") {
        return error_response(AppError::unprocessable(
            "invalid_post_kind",
            "post_kind must be discussion, poll, question, or idea",
        ));
    }

    let poll_options: Vec<String> = req
        .poll_options
        .iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .take(6)
        .collect();
    if post_kind == "poll" && poll_options.len() < 2 {
        return error_response(AppError::unprocessable(
            "poll_options_required",
            "polls require at least 2 options",
        ));
    }

    let mut hashtags: Vec<String> = Vec::new();
    for raw_tag in &req.hashtags {
        let cleaned: String = raw_tag
            .trim()
            .trim_start_matches('#')
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
            .collect::<String>()
            .to_ascii_lowercase();
        if !cleaned.is_empty() && !hashtags.contains(&cleaned) && hashtags.len() < 10 {
            hashtags.push(cleaned);
        }
    }

    let niche_topic = req
        .niche_topic
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("General");

    // Detect links BEFORE masking so Back Office review gates external links
    let contains_link = crate::v3_routes::contains_external_link(req.title.trim())
        || crate::v3_routes::contains_external_link(req.body.trim());
    let link_moderation_status = if contains_link {
        "pending_review"
    } else {
        "approved"
    };

    let title_m = mask_contacts(req.title.trim(), None);
    let body_m = mask_contacts(req.body.trim(), None);
    if title_m.was_masked || body_m.was_masked {
        return error_response(AppError::unprocessable(
            "external_contact_forbidden",
            "Please remove external email addresses, phone numbers, or contact handles before posting in the community",
        ));
    }
    if title_m.masked_text.is_empty() || body_m.masked_text.is_empty() {
        return error_response(AppError::unprocessable("empty_post", "title and body are required"));
    }

    let poll_json = serde_json::to_value(&poll_options).unwrap_or_else(|_| json!([]));
    let id = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO community_posts \
         (id, author_creator_id, category, title, body_masked, post_kind, niche_topic, hashtags, poll_options, contains_link, link_moderation_status) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
    )
    .bind(id)
    .bind(creator_id)
    .bind(normalized_category)
    .bind(&title_m.masked_text)
    .bind(&body_m.masked_text)
    .bind(&post_kind)
    .bind(niche_topic)
    .bind(&hashtags)
    .bind(&poll_json)
    .bind(contains_link)
    .bind(link_moderation_status)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "post_id": id,
            "post_kind": post_kind,
            "niche_topic": niche_topic,
            "hashtags": hashtags,
            "poll_options": poll_options,
            "contains_link": contains_link,
            "link_moderation_status": link_moderation_status,
            "pending_link_review": contains_link,
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CreateCommunityReplyReq {
    pub body: String,
}

pub async fn create_community_reply(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(post_id): Path<Uuid>,
    Json(req): Json<CreateCommunityReplyReq>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let body_m = mask_contacts(req.body.trim(), None);
    if body_m.was_masked {
        return error_response(AppError::unprocessable(
            "external_contact_forbidden",
            "Please remove external email addresses, phone numbers, or contact handles before replying in the community",
        ));
    }
    if body_m.masked_text.is_empty() {
        return error_response(AppError::unprocessable("empty_reply", "reply cannot be empty"));
    }
    let pool = &st.services.db.primary;
    let id = new_uuid_v7();
    sqlx::query(
        "INSERT INTO community_replies (id, post_id, author_creator_id, body_masked) VALUES ($1,$2,$3,$4)",
    )
    .bind(id)
    .bind(post_id)
    .bind(creator_id)
    .bind(&body_m.masked_text)
    .execute(pool)
    .await
    .ok();

    // Emit persisted notification to post author when someone replies (correction_v9 §2.8)
    if let Ok(Some(author_row)) = sqlx::query(
        "SELECT p.author_creator_id, cp.user_id AS author_user_id, p.title \
         FROM community_posts p JOIN creator_profiles cp ON cp.id = p.author_creator_id \
         WHERE p.id = $1",
    )
    .bind(post_id)
    .fetch_optional(pool)
    .await
    {
        let author_cid: Uuid = author_row.get("author_creator_id");
        let author_uid: Uuid = author_row.get("author_user_id");
        let post_title: String = author_row.get("title");
        if author_cid != creator_id {
            let _ = sqlx::query(
                "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
                 VALUES ($1, $2, 'community_reply', 'New reply on your community post', $3, '/creator/community')",
            )
            .bind(new_uuid_v7())
            .bind(author_uid)
            .bind(format!("Someone replied to \"{}\"", post_title))
            .execute(pool)
            .await;
        }
    }

    (StatusCode::CREATED, Json(json!({ "reply_id": id }))).into_response()
}

#[derive(Deserialize)]
pub struct UpdateCommunityPostReq {
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub body: Option<String>,
}

/// Author-scoped edit of a community post (`PATCH /api/v1/creator/community/posts/:post_id`, correction_v9 §2.7).
pub async fn update_community_post(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(post_id): Path<Uuid>,
    Json(req): Json<UpdateCommunityPostReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let next_title = req.title.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let next_body = req.body.as_deref().map(str::trim).filter(|s| !s.is_empty());
    if next_title.is_none() && next_body.is_none() {
        return error_response(AppError::unprocessable("empty_update", "Provide title or body to update"));
    }
    if let Some(t) = next_title {
        if mask_contacts(t, None).was_masked {
            return error_response(AppError::unprocessable(
                "external_contact_forbidden",
                "Please remove external email addresses, phone numbers, or contact handles before posting in the community",
            ));
        }
    }
    if let Some(b) = next_body {
        if mask_contacts(b, None).was_masked {
            return error_response(AppError::unprocessable(
                "external_contact_forbidden",
                "Please remove external email addresses, phone numbers, or contact handles before posting in the community",
            ));
        }
    }
    let pool = &st.services.db.primary;
    let res = sqlx::query(
        "UPDATE community_posts \
         SET title = COALESCE($1, title), body_masked = COALESCE($2, body_masked) \
         WHERE id = $3 AND author_creator_id = $4 \
         RETURNING id, title, body_masked",
    )
    .bind(next_title)
    .bind(next_body)
    .bind(post_id)
    .bind(creator_id)
    .fetch_optional(pool)
    .await;
    match res {
        Ok(Some(r)) => Json(json!({
            "post_id": r.get::<Uuid, _>("id"),
            "title": r.get::<String, _>("title"),
            "body": r.get::<String, _>("body_masked"),
        }))
        .into_response(),
        Ok(None) => error_response(AppError::forbidden(
            "not_post_author",
            "Community post not found or you are not the author",
        )),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

/// Author-scoped delete of a community post (`DELETE /api/v1/creator/community/posts/:post_id`, correction_v9 §2.7).
pub async fn delete_community_post(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(post_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let res = sqlx::query(
        "DELETE FROM community_posts WHERE id = $1 AND author_creator_id = $2",
    )
    .bind(post_id)
    .bind(creator_id)
    .execute(&st.services.db.primary)
    .await;
    match res {
        Ok(done) if done.rows_affected() > 0 => {
            Json(json!({ "deleted": true, "post_id": post_id })).into_response()
        }
        Ok(_) => error_response(AppError::forbidden(
            "not_post_author",
            "Community post not found or you are not the author",
        )),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

/// Author-scoped delete of a community reply (`DELETE /api/v1/creator/community/posts/:post_id/replies/:reply_id`, correction_v9 §2.7).
pub async fn delete_community_reply(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((post_id, reply_id)): Path<(Uuid, Uuid)>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let res = sqlx::query(
        "DELETE FROM community_replies WHERE id = $1 AND post_id = $2 AND author_creator_id = $3",
    )
    .bind(reply_id)
    .bind(post_id)
    .bind(creator_id)
    .execute(&st.services.db.primary)
    .await;
    match res {
        Ok(done) if done.rows_affected() > 0 => {
            Json(json!({ "deleted": true, "reply_id": reply_id })).into_response()
        }
        Ok(_) => error_response(AppError::forbidden(
            "not_reply_author",
            "Community reply not found or you are not the author",
        )),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CreateShopProductReq {
    pub title: String,
    pub category: String,
    pub description: String,
    pub price_minor: i64,
    pub currency: String,
}

pub async fn create_shop_product(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateShopProductReq>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if !matches!(
        req.category.as_str(),
        "presets_and_luts" | "script_templates" | "production_guides" | "toolkits"
    ) {
        return error_response(AppError::unprocessable("invalid_category", "invalid Shop category"));
    }
    if req.price_minor < 500 || req.title.trim().is_empty() {
        return error_response(AppError::unprocessable("invalid_product", "title and price >= 5.00 required"));
    }
    let desc_m = mask_contacts(req.description.trim(), None);
    let id = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO shop_products (id, seller_creator_id, title, category, description_masked, price_minor, currency, commission_bps, status) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,1500,'published')",
    )
    .bind(id)
    .bind(creator_id)
    .bind(req.title.trim())
    .bind(&req.category)
    .bind(&desc_m.masked_text)
    .bind(req.price_minor)
    .bind(req.currency.trim())
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (StatusCode::CREATED, Json(json!({ "product_id": id }))).into_response()
}

pub async fn buy_shop_product(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(product_id): Path<Uuid>,
) -> Response {
    let (_, buyer_creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let Some(prod) = sqlx::query(
        "SELECT seller_creator_id, price_minor, currency, commission_bps FROM shop_products WHERE id = $1 AND status = 'published'",
    )
    .bind(product_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None)
    else {
        return error_response(AppError::not_found("product not found"));
    };

    let seller_id: Uuid = prod.get("seller_creator_id");
    if seller_id == buyer_creator_id {
        return error_response(AppError::unprocessable("self_purchase", "cannot buy your own Shop product"));
    }
    let price: i64 = prod.get("price_minor");
    let bps: i32 = prod.get("commission_bps");
    let curr: String = prod.get::<String, _>("currency").trim().to_string();
    let comm = (price * i64::from(bps) + 5_000) / 10_000;
    let net = price - comm;
    let pid = new_uuid_v7();

    if let Err(e) = sqlx::query(
        "INSERT INTO shop_purchases (id, product_id, buyer_creator_id, seller_creator_id, amount_minor, commission_minor, seller_net_minor, currency, status, hold_until) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'held_14d',now() + interval '14 days')",
    )
    .bind(pid)
    .bind(product_id)
    .bind(buyer_creator_id)
    .bind(seller_id)
    .bind(price)
    .bind(comm)
    .bind(net)
    .bind(&curr)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (StatusCode::CREATED, Json(json!({ "purchase_id": pid, "status": "held_14d" }))).into_response()
}

#[derive(Deserialize)]
pub struct UsageRightRateInput {
    pub right_kind: String,
    pub offered: bool,
    pub max_term: String,
    pub amount_minor: i64,
    #[serde(default)]
    pub tiers: Option<std::collections::BTreeMap<String, i64>>,
}

#[derive(Deserialize)]
pub struct CreatorSocialInput {
    pub platform: String,
    #[serde(default)]
    pub handle: String,
    #[serde(default)]
    pub url: String,
}

#[derive(Deserialize)]
pub struct CreatorAddressInput {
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
    pub phone: String,
}

#[derive(Deserialize)]
pub struct UpdateCreatorProfileReq {
    pub short_name: String,
    pub bio: String,
    pub availability: String,
    pub niches: Vec<String>,
    pub languages: Vec<String>,
    pub usage_rights_mode: String,
    pub rates: Vec<UsageRightRateInput>,
    #[serde(default)]
    pub legal_first_name: Option<String>,
    #[serde(default)]
    pub legal_surname: Option<String>,
    #[serde(default)]
    pub handle: Option<String>,
    #[serde(default)]
    pub country: Option<String>,
    #[serde(default)]
    pub city: Option<String>,
    #[serde(default)]
    pub region: Option<String>,
    #[serde(default)]
    pub travel_radius_km: Option<i32>,
    #[serde(default)]
    pub work_scope: Option<String>,
    #[serde(default)]
    pub formats: Option<Vec<String>>,
    #[serde(default)]
    pub capabilities: Option<Vec<String>>,
    #[serde(default)]
    pub equipment: Option<Vec<String>>,
    #[serde(default)]
    pub starting_fee_minor: Option<i64>,
    #[serde(default)]
    pub turnaround_days: Option<i32>,
    #[serde(default)]
    pub revisions_policy_count: Option<i32>,
    #[serde(default)]
    pub max_concurrent_jobs: Option<i32>,
    #[serde(default)]
    pub portfolio_use_policy: Option<String>,
    #[serde(default)]
    pub demographic_opt_in: Option<bool>,
    #[serde(default)]
    pub age_range: Option<String>,
    #[serde(default)]
    pub gender_identity: Option<String>,
    #[serde(default)]
    pub social_links: Option<Vec<CreatorSocialInput>>,
    #[serde(default)]
    pub social_url: Option<String>,
    #[serde(default)]
    pub social_platform: Option<String>,
    #[serde(default)]
    pub clear_private_social: Option<bool>,
    #[serde(default)]
    pub shipping_address: Option<CreatorAddressInput>,
}

pub async fn update_creator_profile(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<UpdateCreatorProfileReq>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    if !matches!(req.availability.as_str(), "available" | "busy" | "paused") {
        return error_response(AppError::unprocessable("invalid_availability", "invalid availability"));
    }
    if !matches!(req.usage_rights_mode.as_str(), "add_on" | "included") {
        return error_response(AppError::unprocessable("invalid_rights_mode", "usage_rights_mode must be add_on or included"));
    }
    // Profile validation (correction_v9 §2.7): ISO-3166-1 alpha-2 country, E.164 phone, handle regex, TikTok hostname
    if let Some(ref raw_country) = req.country.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        if !is_valid_iso_alpha2(raw_country) {
            return error_response(AppError::unprocessable(
                "invalid_country_code",
                "country must be a valid 2-letter ISO-3166-1 alpha-2 code (e.g. PT, IT, US)",
            ));
        }
    }
    if let Some(ref raw_handle) = req.handle.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        if !is_valid_creator_handle(raw_handle) {
            return error_response(AppError::unprocessable(
                "invalid_handle",
                "handle may only contain letters, digits, dots, underscores, and hyphens (^[a-zA-Z0-9._-]+$)",
            ));
        }
    }
    if let Some(ref addr) = req.shipping_address {
        let phone_trimmed = addr.phone.trim();
        if !phone_trimmed.is_empty() && !is_valid_e164_phone(phone_trimmed) {
            return error_response(AppError::unprocessable(
                "invalid_phone_e164",
                "phone must be in E.164 international format (e.g. +351912345678)",
            ));
        }
    }
    if let (Some(plat), Some(surl)) = (
        req.social_platform.as_deref().map(str::trim),
        req.social_url.as_deref().map(str::trim).filter(|s| !s.is_empty()),
    ) {
        if plat.eq_ignore_ascii_case("tiktok") && !is_valid_tiktok_url(surl) {
            return error_response(AppError::unprocessable(
                "invalid_tiktok_url",
                "TikTok profile URL must use the tiktok.com hostname",
            ));
        }
    }
    let bio_m = mask_contacts(req.bio.trim(), None);

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let country_opt = req
        .country
        .as_deref()
        .map(str::trim)
        .filter(|c| c.len() == 2)
        .map(|c| c.to_ascii_uppercase());
    let policy_opt = req
        .portfolio_use_policy
        .as_deref()
        .filter(|p| matches!(*p, "allowed" | "ask_first" | "no_portfolio"));

    sqlx::query(
        "UPDATE creator_profiles \
         SET short_name = $1, bio = $2, availability = $3, niches = $4, languages = $5, usage_rights_mode = $6, \
             legal_first_name = COALESCE($7, legal_first_name), \
             legal_surname = COALESCE($8, legal_surname), \
             handle = COALESCE($9, handle), \
             country = COALESCE($10, country), \
             city = COALESCE($11, city), \
             region = COALESCE($12, region), \
             travel_radius_km = COALESCE($13, travel_radius_km), \
             work_scope = COALESCE($14, work_scope), \
             formats = COALESCE($15, formats), \
             capabilities = COALESCE($16, capabilities), \
             equipment = COALESCE($17, equipment), \
             starting_fee_minor = COALESCE($18, starting_fee_minor), \
             turnaround_days = COALESCE($19, turnaround_days), \
             max_concurrent_jobs = COALESCE($20, max_concurrent_jobs), \
             portfolio_use_policy = COALESCE($21, portfolio_use_policy), \
             demographic_opt_in = COALESCE($22, demographic_opt_in), \
             age_range = COALESCE($23, age_range), \
             gender_identity = COALESCE($24, gender_identity), \
             revisions_policy_count = COALESCE($25, revisions_policy_count), \
             updated_at = now() \
         WHERE id = $26",
    )
    .bind(req.short_name.trim())
    .bind(&bio_m.masked_text)
    .bind(&req.availability)
    .bind(&req.niches)
    .bind(&req.languages)
    .bind(&req.usage_rights_mode)
    .bind(req.legal_first_name.as_deref().map(str::trim))
    .bind(req.legal_surname.as_deref().map(str::trim))
    .bind(req.handle.as_deref().map(str::trim))
    .bind(country_opt.as_deref())
    .bind(req.city.as_deref().map(str::trim))
    .bind(req.region.as_deref().map(str::trim))
    .bind(req.travel_radius_km.map(|v| v.clamp(0, 500)))
    .bind(req.work_scope.as_deref().map(str::trim))
    .bind(req.formats.as_deref())
    .bind(req.capabilities.as_deref())
    .bind(req.equipment.as_deref())
    .bind(req.starting_fee_minor.map(|v| v.max(5_000)))
    .bind(req.turnaround_days.map(|v| v.clamp(1, 30)))
    .bind(req.max_concurrent_jobs.map(|v| v.clamp(1, 20)))
    .bind(policy_opt)
    .bind(req.demographic_opt_in)
    .bind(req.age_range.as_deref().map(str::trim))
    .bind(req.gender_identity.as_deref().map(str::trim))
    .bind(req.revisions_policy_count.map(|v| v.clamp(0, 10)))
    .bind(creator_id)
    .execute(&mut *tx)
    .await
    .ok();

    let round500 = |v: f64| -> i64 { ((v / 500.0).round() as i64).max(0) * 500 };

    for r in &req.rates {
        if !ALL_RIGHT_KINDS.contains(&r.right_kind.as_str()) {
            continue;
        }
        if !matches!(r.max_term.as_str(), "3m" | "6m" | "12m" | "perpetual") {
            continue;
        }
        if r.amount_minor < common::ORGANIC_SOCIAL_MIN_CENTS {
            return error_response(AppError::bad_request(
                "invalid_rights_price",
                "Usage rights pricing cannot be negative (< 0)",
            ));
        }
        if let Some(ref tiers) = r.tiers {
            if tiers.values().any(|&v| v < common::ORGANIC_SOCIAL_MIN_CENTS) {
                return error_response(AppError::bad_request(
                    "invalid_rights_price",
                    "Usage rights tier pricing cannot be negative (< 0)",
                ));
            }
        }
        let base12 = r.amount_minor;
        let t3 = r
            .tiers
            .as_ref()
            .and_then(|m| m.get("3m").copied())
            .unwrap_or_else(|| round500(base12 as f64 * 0.6));
        let t6 = r
            .tiers
            .as_ref()
            .and_then(|m| m.get("6m").copied())
            .unwrap_or_else(|| round500(base12 as f64 * 0.8));
        let tp = r
            .tiers
            .as_ref()
            .and_then(|m| m.get("perpetual").copied())
            .unwrap_or_else(|| round500(base12 as f64 * 1.5));

        for (term, amt) in [("3m", t3), ("6m", t6), ("12m", base12), ("perpetual", tp)] {
            sqlx::query(
                "INSERT INTO creator_usage_rights_rates (id, creator_id, right_kind, offered, max_term, term, amount_minor, currency, updated_at) \
                 VALUES ($1,$2,$3,$4,$5,$6,$7,'EUR',now()) \
                 ON CONFLICT (creator_id, right_kind, term) DO UPDATE \
                 SET offered = EXCLUDED.offered, max_term = EXCLUDED.max_term, amount_minor = EXCLUDED.amount_minor, updated_at = now()",
            )
            .bind(new_uuid_v7())
            .bind(creator_id)
            .bind(&r.right_kind)
            .bind(r.offered)
            .bind(&r.max_term)
            .bind(term)
            .bind(amt.max(0))
            .execute(&mut *tx)
            .await
            .ok();
        }
    }

    if req.clear_private_social == Some(true) {
        if let Some(ref plat) = req.social_platform.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            let _ = sqlx::query(
                "DELETE FROM creator_social_profiles WHERE creator_id = $1 AND LOWER(platform) = LOWER($2)",
            )
            .bind(creator_id)
            .bind(*plat)
            .execute(&mut *tx)
            .await;
        } else {
            let _ = sqlx::query("DELETE FROM creator_social_profiles WHERE creator_id = $1")
                .bind(creator_id)
                .execute(&mut *tx)
                .await;
        }
    } else if let Some(ref raw_url) = req.social_url {
        let trimmed_url = raw_url.trim();
        let target_plat = req
            .social_platform
            .as_deref()
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty());
        if trimmed_url.is_empty() {
            if let Some(ref plat) = target_plat {
                let _ = sqlx::query(
                    "DELETE FROM creator_social_profiles WHERE creator_id = $1 AND LOWER(platform) = LOWER($2)",
                )
                .bind(creator_id)
                .bind(plat)
                .execute(&mut *tx)
                .await;
            } else {
                let _ = sqlx::query("DELETE FROM creator_social_profiles WHERE creator_id = $1")
                    .bind(creator_id)
                    .execute(&mut *tx)
                    .await;
            }
        } else {
            let inferred_plat = target_plat.unwrap_or_else(|| {
                let lower = trimmed_url.to_ascii_lowercase();
                if lower.contains("tiktok") {
                    "tiktok".into()
                } else if lower.contains("youtube") {
                    "youtube".into()
                } else {
                    "instagram".into()
                }
            });
            let (norm_handle, norm_url) = crate::v4_routes::normalize_social_handle_and_url(
                &inferred_plat,
                trimmed_url,
                if trimmed_url.contains("://") || trimmed_url.contains('.') {
                    trimmed_url
                } else {
                    ""
                },
            );
            let _ = sqlx::query(
                "DELETE FROM creator_social_profiles WHERE creator_id = $1 AND LOWER(platform) = LOWER($2)",
            )
            .bind(creator_id)
            .bind(&inferred_plat)
            .execute(&mut *tx)
            .await;
            let _ = sqlx::query(
                "INSERT INTO creator_social_profiles (id, creator_id, platform, handle_encrypted, url_encrypted) \
                 VALUES ($1,$2,$3,$4,$5)",
            )
            .bind(new_uuid_v7())
            .bind(creator_id)
            .bind(&inferred_plat)
            .bind(norm_handle.as_bytes())
            .bind(norm_url.as_bytes())
            .execute(&mut *tx)
            .await;
        }
    }

    if let Some(ref socials) = req.social_links {
        let _ = sqlx::query("DELETE FROM creator_social_profiles WHERE creator_id = $1")
            .bind(creator_id)
            .execute(&mut *tx)
            .await;
        for s in socials {
            if s.handle.trim().is_empty() && s.url.trim().is_empty() {
                continue;
            }
            let plat = s.platform.trim().to_ascii_lowercase();
            let valid_plat = if matches!(
                plat.as_str(),
                "tiktok"
                    | "instagram"
                    | "youtube"
                    | "facebook"
                    | "linkedin"
                    | "x"
                    | "bluesky"
                    | "pinterest"
                    | "snapchat"
                    | "custom"
            ) {
                plat
            } else {
                "other".into()
            };
            let (norm_handle, norm_url) = crate::v4_routes::normalize_social_handle_and_url(
                &valid_plat,
                &s.handle,
                &s.url,
            );
            let _ = sqlx::query(
                "INSERT INTO creator_social_profiles (id, creator_id, platform, handle_encrypted, url_encrypted) \
                 VALUES ($1,$2,$3,$4,$5)",
            )
            .bind(new_uuid_v7())
            .bind(creator_id)
            .bind(&valid_plat)
            .bind(norm_handle.as_bytes())
            .bind(norm_url.as_bytes())
            .execute(&mut *tx)
            .await;
        }
    }

    if let Some(ref addr) = req.shipping_address {
        if !addr.street_line1.trim().is_empty() {
            let ac = if addr.country.trim().len() == 2 {
                addr.country.trim().to_ascii_uppercase()
            } else {
                "PT".into()
            };
            let _ = sqlx::query(
                "INSERT INTO creator_private_addresses \
                 (id, creator_id, recipient_name_encrypted, street_line1_encrypted, street_line2_encrypted, \
                  city_encrypted, postal_code_encrypted, country, phone_encrypted, updated_at) \
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now()) \
                 ON CONFLICT (creator_id) DO UPDATE SET \
                   recipient_name_encrypted = EXCLUDED.recipient_name_encrypted, \
                   street_line1_encrypted = EXCLUDED.street_line1_encrypted, \
                   street_line2_encrypted = EXCLUDED.street_line2_encrypted, \
                   city_encrypted = EXCLUDED.city_encrypted, \
                   postal_code_encrypted = EXCLUDED.postal_code_encrypted, \
                   country = EXCLUDED.country, \
                   phone_encrypted = EXCLUDED.phone_encrypted, \
                   updated_at = now()",
            )
            .bind(new_uuid_v7())
            .bind(creator_id)
            .bind(addr.recipient_name.trim().as_bytes())
            .bind(addr.street_line1.trim().as_bytes())
            .bind(addr.street_line2.as_deref().map(|s| s.trim().as_bytes()))
            .bind(addr.city.trim().as_bytes())
            .bind(addr.postal_code.trim().as_bytes())
            .bind(&ac)
            .bind(addr.phone.trim().as_bytes())
            .execute(&mut *tx)
            .await;
        }
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }
    Json(json!({ "status": "saved" })).into_response()
}

#[derive(Deserialize)]
pub struct AddPortfolioItemReq {
    pub title: String,
    pub niche: String,
    pub format: String,
    pub duration_seconds: i32,
    #[serde(default, alias = "file_url")]
    pub media_url: Option<String>,
    #[serde(default)]
    pub width: Option<i32>,
    #[serde(default)]
    pub height: Option<i32>,
    #[serde(default)]
    pub aspect_ratio: Option<String>,
    #[serde(default)]
    pub bitrate_kbps: Option<i32>,
}

pub async fn add_creator_portfolio_item(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<AddPortfolioItemReq>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let lower = req.title.to_ascii_lowercase();
    if lower.ends_with(".svg") || lower.ends_with(".html") {
        return error_response(AppError::unprocessable(
            "forbidden_file_type",
            "SVG and HTML files are forbidden (DEC-13)",
        ));
    }
    let media_url = req
        .media_url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let Some(media_url) = media_url else {
        return error_response(AppError::unprocessable(
            "media_url_required",
            "A verified uploaded file or media_url is required to add a portfolio sample",
        ));
    };
    if !(media_url.starts_with("https://")
        || media_url.starts_with("http://")
        || media_url.starts_with("/api/")
        || media_url.starts_with("data:video/")
        || media_url.starts_with("data:image/"))
    {
        return error_response(AppError::unprocessable(
            "invalid_media_url",
            "media_url must be a verified http(s), /api/, or uploaded video/image data URI",
        ));
    }
    let derived_aspect = req.aspect_ratio.clone().or_else(|| match (req.width, req.height) {
        (Some(w), Some(h)) if w > 0 && h > 0 => {
            let ratio = w as f64 / h as f64;
            if (ratio - (9.0 / 16.0)).abs() < 0.08 {
                Some("9:16".to_string())
            } else if (ratio - (16.0 / 9.0)).abs() < 0.08 {
                Some("16:9".to_string())
            } else if (ratio - (4.0 / 3.0)).abs() < 0.08 {
                Some("4:3".to_string())
            } else if (ratio - 1.0).abs() < 0.08 {
                Some("1:1".to_string())
            } else {
                Some(format!("{}x{}", w, h))
            }
        }
        _ => None,
    });
    let id = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO creator_portfolio_items \
         (id, creator_id, title, niche, format, duration_seconds, visibility, media_url, width, height, aspect_ratio, bitrate_kbps) \
         VALUES ($1,$2,$3,$4,$5,$6,'public_profile',$7,$8,$9,$10,$11)",
    )
    .bind(id)
    .bind(creator_id)
    .bind(req.title.trim())
    .bind(req.niche.trim())
    .bind(req.format.trim())
    .bind(req.duration_seconds.max(5))
    .bind(media_url)
    .bind(req.width)
    .bind(req.height)
    .bind(derived_aspect.as_deref())
    .bind(req.bitrate_kbps)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    (
        StatusCode::CREATED,
        Json(json!({
            "id": id,
            "media_url": media_url,
            "width": req.width,
            "height": req.height,
            "aspect_ratio": derived_aspect,
            "bitrate_kbps": req.bitrate_kbps,
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
pub struct CreateSupportTicketReq {
    pub subject: String,
    #[serde(default)]
    pub page_location: Option<String>,
    #[serde(default)]
    pub body: Option<String>,
}

pub async fn create_creator_support_ticket(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<CreateSupportTicketReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (session, _) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let subj = req.subject.trim();
    if subj.is_empty() {
        return error_response(AppError::unprocessable("empty_subject", "subject is required"));
    }
    let page_loc = req
        .page_location
        .as_deref()
        .map(str::trim)
        .unwrap_or("");
    let id = new_uuid_v7();
    let due = Utc::now() + Duration::hours(24); // BR-13: 24h first-reply human SLA
    if let Err(e) = sqlx::query(
        "INSERT INTO support_tickets (id, requester_id, subject, page_location, status, priority, first_reply_due_at) \
         VALUES ($1,$2,$3,$4,'open','normal',$5)",
    )
    .bind(id)
    .bind(session.user_id)
    .bind(subj)
    .bind(page_loc)
    .bind(due)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    if let Some(body) = req.body.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let masked = mask_contacts(body, None);
        let _ = sqlx::query(
            "INSERT INTO ticket_replies (id, ticket_id, author_id, is_internal_note, body) \
             VALUES ($1,$2,$3,false,$4)",
        )
        .bind(new_uuid_v7())
        .bind(id)
        .bind(session.user_id)
        .bind(&masked.masked_text)
        .execute(&st.services.db.primary)
        .await;
    }
    (
        StatusCode::CREATED,
        Json(json!({
            "ticket_id": id,
            "page_location": page_loc,
            "first_reply_due_at": due,
            "sla_hours": 24,
            "ai_status": "coming_soon",
            "confirmation_message": "Your support request has been received. Our team will respond within 24 hours."
        })),
    )
        .into_response()
}

/// Toggle saved opportunity (`POST /api/v1/creator/opportunities/:campaign_id/save`, `CRT-32`).
pub async fn toggle_save_opportunity(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(campaign_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM saved_opportunities WHERE creator_id = $1 AND campaign_id = $2)",
    )
    .bind(creator_id)
    .bind(campaign_id)
    .fetch_one(pool)
    .await
    .unwrap_or(false);

    if exists {
        let _ = sqlx::query("DELETE FROM saved_opportunities WHERE creator_id = $1 AND campaign_id = $2")
            .bind(creator_id)
            .bind(campaign_id)
            .execute(pool)
            .await;
        Json(json!({ "campaign_id": campaign_id, "saved": false })).into_response()
    } else {
        let _ = sqlx::query(
            "INSERT INTO saved_opportunities (creator_id, campaign_id) VALUES ($1,$2) ON CONFLICT DO NOTHING",
        )
        .bind(creator_id)
        .bind(campaign_id)
        .execute(pool)
        .await;
        Json(json!({ "campaign_id": campaign_id, "saved": true })).into_response()
    }
}

/// Confirm selected job within 72h (`POST /api/v1/creator/jobs/:job_id/confirm`, `CRT-05`).
pub async fn confirm_creator_job(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(job_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let row = match sqlx::query(
        "SELECT workspace_id, campaign_id, budget_minor, currency, status \
         FROM jobs WHERE id = $1 AND creator_id = $2 FOR UPDATE",
    )
    .bind(job_id)
    .bind(creator_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("job not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let cur_status: String = row.get("status");
    if !matches!(cur_status.as_str(), "awaiting_confirmation" | "awaiting_funding") {
        return Json(json!({ "job_id": job_id, "status": cur_status })).into_response();
    }

    let wid: Uuid = row.get("workspace_id");
    let m2_exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM milestones WHERE job_id = $1 AND kind = 'm2' AND status IN ('funded','released'))",
    )
    .bind(job_id)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(false);

    let next_status = if m2_exists { "in_production" } else { "awaiting_funding" };
    let _ = sqlx::query(
        "UPDATE jobs SET status = $1, confirmed_at = now(), \
         production_started_at = CASE WHEN $1 = 'in_production' THEN now() ELSE production_started_at END, \
         updated_at = now() WHERE id = $2",
    )
    .bind(next_status)
    .bind(job_id)
    .execute(&mut *tx)
    .await;

    let thr_exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM threads WHERE job_id = $1)")
        .bind(job_id)
        .fetch_one(&mut *tx)
        .await
        .unwrap_or(false);
    if !thr_exists {
        let _ = sqlx::query(
            "INSERT INTO threads (id, workspace_id, kind, job_id, is_locked) VALUES ($1,$2,'job',$3,false)",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(job_id)
        .execute(&mut *tx)
        .await;
    } else {
        let _ = sqlx::query("UPDATE threads SET is_locked = false WHERE job_id = $1")
            .bind(job_id)
            .execute(&mut *tx)
            .await;
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }
    Json(json!({ "job_id": job_id, "status": next_status, "confirmed": true })).into_response()
}

/// Request 14-day Shop purchase refund (`POST /api/v1/creator/shop/purchases/:purchase_id/refund`, `CRT-31`).
pub async fn request_shop_purchase_refund(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(purchase_id): Path<Uuid>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let row = match sqlx::query(
        "SELECT status, hold_until FROM shop_purchases WHERE id = $1 AND buyer_creator_id = $2",
    )
    .bind(purchase_id)
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("purchase not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let status: String = row.get("status");
    let hold_until: DateTime<Utc> = row.get("hold_until");
    if status != "held_14d" || hold_until <= Utc::now() {
        return error_response(AppError::conflict(
            "refund_window_closed",
            "14-day Shop buyer protection window has ended",
        ));
    }

    let _ = sqlx::query("UPDATE shop_purchases SET status = 'refunded' WHERE id = $1")
        .bind(purchase_id)
        .execute(pool)
        .await;

    Json(json!({ "purchase_id": purchase_id, "status": "refunded" })).into_response()
}

#[derive(Deserialize)]
pub struct SubmitOnboardingReq {
    #[serde(default)]
    pub topic: String,
    #[serde(default)]
    pub video_filename: String,
    #[serde(default)]
    pub media_url: Option<String>,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub skip: bool,
}

/// Submit or skip 48-hour creator onboarding practice assignment (`POST /api/v1/creator/onboarding`, `CRT-27`).
pub async fn submit_creator_onboarding(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<SubmitOnboardingReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;

    if req.skip {
        if let Err(e) = sqlx::query(
            "INSERT INTO creator_onboarding_submissions (creator_id, topic, video_filename, media_url, notes, status, submitted_at) \
             VALUES ($1, 'Practice clip skipped for now', '', '', '', 'skipped', now()) \
             ON CONFLICT (creator_id) DO UPDATE SET \
               status = CASE WHEN creator_onboarding_submissions.status IN ('submitted', 'approved') THEN creator_onboarding_submissions.status ELSE 'skipped' END, \
               submitted_at = now()",
        )
        .bind(creator_id)
        .execute(pool)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
        let _ = sqlx::query(
            "UPDATE creator_profiles \
             SET practice_clip_skipped = true, \
                 age_18_confirmed_at = COALESCE(age_18_confirmed_at, now()), \
                 updated_at = now() \
             WHERE id = $1",
        )
        .bind(creator_id)
        .execute(pool)
        .await;
        return (
            StatusCode::OK,
            Json(json!({
                "creator_id": creator_id,
                "status": "skipped",
                "practice_clip_skipped": true
            })),
        )
            .into_response();
    }

    let lower = req.video_filename.to_ascii_lowercase();
    if lower.ends_with(".svg") || lower.ends_with(".html") || lower.ends_with(".htm") {
        return error_response(AppError::unprocessable(
            "forbidden_file_type",
            "SVG and HTML files are forbidden (DEC-13)",
        ));
    }
    let topic = if req.topic.trim().is_empty() {
        "Creator practice clip".to_string()
    } else {
        req.topic.trim().to_string()
    };
    let media_url = req
        .media_url
        .as_deref()
        .map(str::trim)
        .unwrap_or("")
        .to_string();
    let filename = if req.video_filename.trim().is_empty() && !media_url.is_empty() {
        "practice-clip.mp4".to_string()
    } else {
        req.video_filename.trim().to_string()
    };
    if filename.is_empty() && media_url.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_onboarding",
            "Please upload a practice video clip or choose 'Skip for now'",
        ));
    }
    let masked = mask_contacts(req.notes.trim(), None);
    if let Err(e) = sqlx::query(
        "INSERT INTO creator_onboarding_submissions (creator_id, topic, video_filename, media_url, notes, status, submitted_at) \
         VALUES ($1,$2,$3,$4,$5,'submitted',now()) \
         ON CONFLICT (creator_id) DO UPDATE SET \
           topic = EXCLUDED.topic, \
           video_filename = EXCLUDED.video_filename, \
           media_url = EXCLUDED.media_url, \
           notes = EXCLUDED.notes, \
           status = 'submitted', \
           submitted_at = now()",
    )
    .bind(creator_id)
    .bind(&topic)
    .bind(&filename)
    .bind(&media_url)
    .bind(&masked.masked_text)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    let _ = sqlx::query(
        "UPDATE creator_profiles \
         SET practice_clip_completed = true, \
             practice_clip_skipped = false, \
             practice_clip_url = CASE WHEN $2 <> '' THEN $2 ELSE practice_clip_url END, \
             age_18_confirmed_at = COALESCE(age_18_confirmed_at, now()), \
             updated_at = now() \
         WHERE id = $1",
    )
    .bind(creator_id)
    .bind(&media_url)
    .execute(pool)
    .await;
    (
        StatusCode::CREATED,
        Json(json!({
            "creator_id": creator_id,
            "status": "submitted",
            "practice_clip_completed": true,
            "media_url": media_url
        })),
    )
        .into_response()
}

/// One-click accept brief (`POST /api/v1/creator/opportunities/:campaign_id/accept`, Q-09).
pub async fn accept_creator_opportunity(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(campaign_id): Path<Uuid>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    if let Err(e) = crate::v3_routes::check_creator_stripe_onboarding_gate(pool, creator_id).await {
        return error_response(e);
    }
    let camp_row = sqlx::query(
        "SELECT workspace_id, application_deadline, delivery_deadline FROM campaigns \
         WHERE id = $1 \
           AND status IN ('open_for_applications', 'active', 'live') \
           AND (visibility IN ('public', 'managed') \
                OR EXISTS(SELECT 1 FROM campaign_invitations ci WHERE ci.campaign_id = campaigns.id AND ci.creator_id = $2))",
    )
    .bind(campaign_id)
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);
    let Some(camp_row) = camp_row else {
        return error_response(AppError::not_found("campaign is not open for applications"));
    };
    let workspace_id: Uuid = camp_row.get("workspace_id");
    let app_deadline: Option<DateTime<Utc>> = camp_row.get("application_deadline");
    let deliv_deadline: Option<DateTime<Utc>> = camp_row.get("delivery_deadline");
    if let Some(dl) = app_deadline.or(deliv_deadline) {
        if dl < Utc::now() {
            return error_response(AppError::conflict(
                "brief_deadline_passed",
                "This brief's deadline has passed and it is no longer accepting applications",
            ));
        }
    }

    let app_id = new_uuid_v7();
    let contract_snapshot = json!({
        "language": "en",
        "generated_at": Utc::now().to_rfc3339(),
        "status": "pending_dual_signature",
        "campaign_id": campaign_id,
        "creator_id": creator_id,
        "governing_language": "English",
    });
    let res = sqlx::query(
        "INSERT INTO applications (id, workspace_id, campaign_id, creator_id, proposal_text, status, contract_language, contract_snapshot_json) \
         VALUES ($1,$2,$3,$4,'Accepted brief via one-click confirmation','pending_staff_review','en',$5) \
         ON CONFLICT (campaign_id, creator_id) DO UPDATE \
         SET status = CASE WHEN applications.status = 'withdrawn' THEN 'pending_staff_review' ELSE applications.status END, \
             contract_language = 'en', \
             contract_snapshot_json = EXCLUDED.contract_snapshot_json, \
             updated_at = now() \
         RETURNING id, status",
    )
    .bind(app_id)
    .bind(workspace_id)
    .bind(campaign_id)
    .bind(creator_id)
    .bind(&contract_snapshot)
    .fetch_one(pool)
    .await;

    if res.is_ok() {
        let brand_uids: Vec<Uuid> = sqlx::query_scalar(
            "SELECT user_id FROM workspace_members WHERE workspace_id = $1 AND status = 'active' LIMIT 10",
        )
        .bind(workspace_id)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        for buid in brand_uids {
            let _ = sqlx::query(
                "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
                 VALUES ($1, $2, 'application_submitted', 'New creator application', 'A creator applied to your campaign and an English contract snapshot is ready for review.', $3)",
            )
            .bind(new_uuid_v7())
            .bind(buid)
            .bind(format!("/brand/campaigns/{}", campaign_id))
            .execute(pool)
            .await;
        }
    }

    match res {
        Ok(r) => (
            StatusCode::CREATED,
            Json(json!({
                "application_id": r.get::<Uuid, _>("id"),
                "status": r.get::<String, _>("status"),
                "label": "Accepted · Dynamisia is confirming"
            })),
        )
            .into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Deserialize, Default)]
pub struct WithdrawApplicationReq {
    #[serde(default)]
    pub confirmed: bool,
    #[serde(default)]
    pub reason_code: Option<String>,
}

/// Withdraw pending application (`POST /api/v1/creator/applications/:id/withdraw` or `POST /api/briefs/:id/withdraw`).
pub async fn withdraw_creator_application(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(application_or_campaign_id): Path<Uuid>,
    body: Option<Json<WithdrawApplicationReq>>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let req = body.map(|Json(b)| b).unwrap_or_default();
    if !req.confirmed {
        return error_response(AppError::unprocessable(
            "confirmation_required",
            "Withdrawal requires explicit confirmation ({ confirmed: true })",
        ));
    }
    let reason_code = req
        .reason_code
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.chars().take(64).collect::<String>());
    let pool = &st.services.db.primary;
    let cur = sqlx::query(
        "SELECT id, status FROM applications \
         WHERE (id = $1 OR campaign_id = $1) AND creator_id = $2 \
         ORDER BY updated_at DESC LIMIT 1",
    )
    .bind(application_or_campaign_id)
    .bind(creator_id)
    .fetch_optional(pool)
    .await
    .unwrap_or(None);
    let Some(row) = cur else {
        return error_response(AppError::not_found("application not found"));
    };
    let application_id: Uuid = row.get("id");
    let status: String = row.get("status");
    if !matches!(
        status.as_str(),
        "pending_staff_review" | "staff_approved" | "shortlisted" | "selected" | "accepted"
    ) {
        return error_response(AppError::conflict(
            "cannot_withdraw",
            "only pending, shortlisted, or accepted applications can be withdrawn",
        ));
    }
    let _ = sqlx::query(
        "UPDATE applications SET status = 'withdrawn', withdrawal_reason_code = $3, updated_at = now() WHERE id = $1 AND creator_id = $2",
    )
    .bind(application_id)
    .bind(creator_id)
    .bind(reason_code.as_deref())
    .execute(pool)
    .await;

    Json(json!({
        "application_id": application_id,
        "status": "withdrawn",
        "reason_code": reason_code,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct UpdatePayoutScheduleReq {
    pub payout_schedule: String,
}

/// Update creator payout schedule (`PATCH /api/v1/creator/wallet/payout-schedule` and `/api/wallet/payout-schedule`, correction_v9 §2.6).
pub async fn update_creator_payout_schedule(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<UpdatePayoutScheduleReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let schedule = req.payout_schedule.trim().to_ascii_lowercase();
    if !common::VALID_PAYOUT_SCHEDULES.contains(&schedule.as_str()) {
        return error_response(AppError::bad_request(
            "invalid_payout_schedule",
            "payout_schedule must be one of: immediate, weekly, per_project",
        ));
    }
    let pool = &st.services.db.primary;
    if let Err(e) = sqlx::query(
        "UPDATE creator_profiles SET payout_schedule = $1, updated_at = now() WHERE id = $2",
    )
    .bind(&schedule)
    .bind(creator_id)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }
    Json(json!({
        "creator_id": creator_id,
        "payout_schedule": schedule,
    }))
    .into_response()
}

/// Request immediate creator payout (`POST /api/v1/creator/wallet/payout-now`, D-19 / Q-08).
pub async fn request_creator_payout_now(
    State(st): State<ApiState>,
    headers: HeaderMap,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let payouts_active: bool = sqlx::query_scalar(
        "SELECT payouts_active FROM creator_profiles WHERE id = $1",
    )
    .bind(creator_id)
    .fetch_one(pool)
    .await
    .unwrap_or(false);
    if !payouts_active {
        return error_response(AppError::conflict(
            "payouts_not_ready",
            "please finish payout setup before requesting a payout",
        ));
    }

    let released_minor: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(r.creator_net_minor), 0)::bigint \
         FROM releases r JOIN jobs j ON j.id = r.job_id \
         WHERE j.creator_id = $1 AND r.status IN ('released','paid')",
    )
    .bind(creator_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);
    let shop_released_minor: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(seller_net_minor), 0)::bigint FROM shop_purchases WHERE seller_creator_id = $1 AND status = 'released'",
    )
    .bind(creator_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);
    let already_requested: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(amount_minor), 0)::bigint FROM payout_now_requests WHERE creator_id = $1 AND status <> 'failed'",
    )
    .bind(creator_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let available = (released_minor + shop_released_minor - already_requested).max(0);
    if available <= 0 {
        return error_response(AppError::conflict(
            "no_available_balance",
            "no available balance is ready to pay out right now",
        ));
    }

    let pid = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO payout_now_requests (id, creator_id, amount_minor, currency, status, fee_absorbed_by) \
         VALUES ($1,$2,$3,'EUR','queued','dynamisia')",
    )
    .bind(pid)
    .bind(creator_id)
    .bind(available)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "request_id": pid,
            "amount_minor": available,
            "currency": "EUR",
            "status": "queued",
            "fee_absorbed_by": "dynamisia"
        })),
    )
        .into_response()
}

/// Confirm shipped product received by creator (`POST /api/v1/creator/jobs/:job_id/shipping-received`, D-15).
pub async fn confirm_creator_shipping_received(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(job_id): Path<Uuid>,
) -> Response {
    let (_, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let owns: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM jobs WHERE id = $1 AND creator_id = $2)",
    )
    .bind(job_id)
    .bind(creator_id)
    .fetch_one(pool)
    .await
    .unwrap_or(false);
    if !owns {
        return error_response(AppError::not_found("job not found"));
    }

    let res = sqlx::query(
        "UPDATE shipping_tasks SET status = 'delivered', delivered_at = COALESCE(delivered_at, now()), updated_at = now() \
         WHERE job_id = $1",
    )
    .bind(job_id)
    .execute(pool)
    .await;
    match res {
        Ok(_) => Json(json!({ "job_id": job_id, "shipping_status": "delivered" })).into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

#[derive(Deserialize)]
pub struct CreatorDisputeReq {
    pub reason: String,
}

/// Open a pre-approval dispute as creator (`POST /api/v1/creator/jobs/:job_id/dispute`, DSP-001).
pub async fn open_creator_job_dispute(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(job_id): Path<Uuid>,
    Json(req): Json<CreatorDisputeReq>,
) -> Response {
    let (session, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let reason = req.reason.trim();
    if reason.is_empty() {
        return error_response(AppError::unprocessable("empty_reason", "please describe what went wrong"));
    }

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let row = match sqlx::query(
        "SELECT workspace_id, status, currency FROM jobs WHERE id = $1 AND creator_id = $2 FOR UPDATE",
    )
    .bind(job_id)
    .bind(creator_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("job not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let cur_status: String = row.get("status");
    if cur_status == "paid" || cur_status == "approved" {
        return error_response(AppError::conflict(
            "post_approval_final",
            "disputes can only be opened before approval",
        ));
    }

    let workspace_id: Uuid = row.get("workspace_id");
    let curr: String = row.get::<String, _>("currency").trim().to_string();
    let funded_minor: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(amount_minor), 0)::bigint FROM milestones WHERE job_id = $1 AND status IN ('funded','on_hold')",
    )
    .bind(job_id)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(0);

    let did = new_uuid_v7();
    let masked = mask_contacts(reason, None);
    if let Err(e) = sqlx::query(
        "INSERT INTO disputes (id, workspace_id, job_id, opened_by, reason, status, funded_minor, currency) \
         VALUES ($1,$2,$3,$4,$5,'open',$6,$7) \
         ON CONFLICT (job_id) DO UPDATE SET reason = EXCLUDED.reason, updated_at = now()",
    )
    .bind(did)
    .bind(workspace_id)
    .bind(job_id)
    .bind(session.user_id)
    .bind(&masked.masked_text)
    .bind(funded_minor)
    .bind(&curr)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let _ = sqlx::query("UPDATE milestones SET status = 'on_hold', updated_at = now() WHERE job_id = $1 AND status = 'funded'")
        .bind(job_id)
        .execute(&mut *tx)
        .await;
    let _ = sqlx::query("UPDATE jobs SET status = 'disputed', updated_at = now() WHERE id = $1")
        .bind(job_id)
        .execute(&mut *tx)
        .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }
    (
        StatusCode::CREATED,
        Json(json!({ "dispute_id": did, "status": "disputed", "funded_minor": funded_minor })),
    )
        .into_response()
}

/// Delete a creator portfolio sample (`DELETE /api/v1/creator/portfolio/:id`, C3) and reclaim storage quota.
pub async fn delete_creator_portfolio_item(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(item_id): Path<Uuid>,
) -> Response {
    let (session, creator_id) = match require_creator_session(&st, &headers).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let pool = &st.services.db.primary;
    let res = sqlx::query(
        "DELETE FROM creator_portfolio_items WHERE id = $1 AND creator_id = $2 RETURNING media_url",
    )
    .bind(item_id)
    .bind(creator_id)
    .fetch_optional(pool)
    .await;
    match res {
        Ok(Some(row)) => {
            let media_url: String = row.get::<Option<String>, _>("media_url").unwrap_or_default();
            if !media_url.is_empty() {
                crate::media_routes::delete_media_by_url_for_user(pool, session.user_id, &media_url).await;
            }
            let (used, limit) = crate::media_routes::get_user_storage_usage(pool, session.user_id).await;
            Json(json!({
                "id": item_id,
                "deleted": true,
                "storage_used_bytes": used,
                "storage_limit_bytes": limit
            }))
            .into_response()
        }
        Ok(None) => Json(json!({ "id": item_id, "deleted": true })).into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}
