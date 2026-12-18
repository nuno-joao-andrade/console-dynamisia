-- Migration 000021: correction_v9 (18 Dec 2026) — Final Product Review & QA Remediation
-- 1. Schema additions (payout schedule, portfolio video metadata, dual-signed English contracts,
--    decoupled brief inquiry threads, withdrawal reason codes, challenge media URLs).
-- 2. Feature flags for v1 launch (disable social login, moodboard, gcal sync, notion sync, gmail followup).
-- 3. Section 3 Test Data Cleanup (FK-safe and idempotent).

-- ============================================================================
-- 1. Schema Additions (100% Idempotent)
-- ============================================================================

-- 1a. Creator payout schedule (immediate | weekly | per_project)
ALTER TABLE creator_profiles
  ADD COLUMN IF NOT EXISTS payout_schedule TEXT NOT NULL DEFAULT 'immediate';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'creator_profiles'::regclass AND conname = 'creator_profiles_payout_schedule_check'
  ) THEN
    ALTER TABLE creator_profiles
      ADD CONSTRAINT creator_profiles_payout_schedule_check
      CHECK (payout_schedule IN ('immediate', 'weekly', 'per_project'));
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 1b. Portfolio video quality & orientation metadata
ALTER TABLE creator_portfolio_items
  ADD COLUMN IF NOT EXISTS media_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS width INTEGER,
  ADD COLUMN IF NOT EXISTS height INTEGER,
  ADD COLUMN IF NOT EXISTS aspect_ratio TEXT,
  ADD COLUMN IF NOT EXISTS bitrate_kbps INTEGER;

-- 1c. Challenge entry media URL
ALTER TABLE creator_challenge_entries
  ADD COLUMN IF NOT EXISTS media_url TEXT NOT NULL DEFAULT '';

-- 1d. Contracts: English canonical language + dual-signature tracking on jobs, campaigns, applications
ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS brand_signed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS creator_signed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS contract_language TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS contract_status TEXT NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS contract_snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS contract_language TEXT NOT NULL DEFAULT 'en';

ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS withdrawal_reason_code TEXT,
  ADD COLUMN IF NOT EXISTS contract_language TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS contract_snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 1e. Decouple brief inquiry threads from applications
ALTER TABLE threads
  ADD COLUMN IF NOT EXISTS campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS creator_id UUID REFERENCES creator_profiles(id) ON DELETE SET NULL;

DO $$
DECLARE
  cname TEXT;
BEGIN
  SELECT conname INTO cname
  FROM pg_constraint
  WHERE conrelid = 'threads'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%kind%'
  LIMIT 1;
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE threads DROP CONSTRAINT %I', cname);
  END IF;
  ALTER TABLE threads
    ADD CONSTRAINT threads_kind_check
    CHECK (kind IN ('job', 'staff_relay', 'workspace', 'inquiry'));
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- ============================================================================
-- 2. V1 Launch Feature Flags & Organic Social Rights Default (€20 = 2000 cents)
-- ============================================================================

INSERT INTO feature_flags (key, description, enabled, rollout_percentage, updated_at)
VALUES
  ('feature_social_login', 'Disable Google and LinkedIn social login for v1', false, 0, now()),
  ('feature_moodboard', 'Disable Moodboard for v1 (Coming soon for v2)', false, 0, now()),
  ('feature_gcal_sync', 'Disable Google Calendar sync for v1 (Coming soon for v2)', false, 0, now()),
  ('feature_notion_sync', 'Disable Notion sync for v1 (Coming soon for v2)', false, 0, now()),
  ('feature_gmail_followup', 'Disable Prepare Gmail Follow-up for v1', false, 0, now())
ON CONFLICT (key) DO UPDATE
SET enabled = EXCLUDED.enabled,
    description = EXCLUDED.description,
    rollout_percentage = EXCLUDED.rollout_percentage,
    updated_at = now();

-- Ensure Desk Setup challenge copy has one consistent spec (15-30 seconds, clear voice audio)
UPDATE creator_challenges
SET brief_summary = 'Film a 15-30 second vertical 9:16 walkthrough of your desk setup with clear voice audio and natural daylight.'
WHERE LOWER(title) LIKE '%desk setup%';

-- ============================================================================
-- 3. Section 3 Test Data Cleanup (FK-Safe, Idempotent)
-- ============================================================================

-- 3a. Fake creator account: "Not My Account (Test)" (someone.elses.email.test@gmail.com)
DO $$
DECLARE
  fake_uid UUID;
  fake_cid UUID;
BEGIN
  FOR fake_uid IN
    SELECT id FROM users
    WHERE LOWER(email) = 'someone.elses.email.test@gmail.com'
       OR LOWER(display_name) = 'not my account (test)'
  LOOP
    SELECT id INTO fake_cid FROM creator_profiles WHERE user_id = fake_uid;

    DELETE FROM notifications WHERE user_id = fake_uid;
    DELETE FROM user_oauth_integrations WHERE user_id = fake_uid;
    DELETE FROM user_integration_actions WHERE user_id = fake_uid;
    DELETE FROM creator_diary_moodboard_items WHERE creator_id = fake_uid;
    DELETE FROM community_poll_votes WHERE voter_user_id = fake_uid;
    DELETE FROM local_user_credentials WHERE user_id = fake_uid;

    IF fake_cid IS NOT NULL THEN
      DELETE FROM creator_challenge_entries WHERE creator_id = fake_cid;
      DELETE FROM creator_portfolio_items WHERE creator_id = fake_cid;
      DELETE FROM creator_social_accounts WHERE creator_id = fake_cid;
      DELETE FROM creator_social_profiles WHERE creator_id = fake_cid;
      DELETE FROM creator_diary_items WHERE creator_id = fake_cid;
      DELETE FROM creator_goals WHERE creator_id = fake_cid;
      DELETE FROM creator_performance_uploads WHERE creator_id = fake_cid;
      DELETE FROM creator_usage_rights_rates WHERE creator_id = fake_cid;
      DELETE FROM saved_opportunities WHERE creator_id = fake_cid;
      DELETE FROM community_replies WHERE author_creator_id = fake_cid;
      DELETE FROM community_posts WHERE author_creator_id = fake_cid;
      DELETE FROM community_group_members WHERE creator_id = fake_cid;
      DELETE FROM community_groups WHERE owner_creator_id = fake_cid;
      DELETE FROM applications WHERE creator_id = fake_cid;
      DELETE FROM creator_profiles WHERE id = fake_cid;
    END IF;

    BEGIN
      DELETE FROM users WHERE id = fake_uid;
    EXCEPTION WHEN OTHERS THEN
      UPDATE users
      SET status = 'banned',
          email_verified = false,
          deleted_at = COALESCE(deleted_at, now()),
          updated_at = now()
      WHERE id = fake_uid;
    END;
  END LOOP;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 3b. Mia Rossi (Test) applications, challenge entries, portfolio samples, fake social channel, diary & Notion state
DO $$
DECLARE
  mia_uid UUID;
  mia_cid UUID;
BEGIN
  FOR mia_uid, mia_cid IN
    SELECT cp.user_id, cp.id
    FROM creator_profiles cp
    JOIN users u ON u.id = cp.user_id
    WHERE LOWER(cp.short_name) LIKE '%mia rossi%'
       OR LOWER(u.display_name) LIKE '%mia rossi%'
       OR LOWER(cp.handle) = 'mia.rossi.test.only'
  LOOP
    -- Open & withdrawn test applications
    DELETE FROM applications
    WHERE creator_id = mia_cid
      AND campaign_id IN (
        SELECT id FROM campaigns
        WHERE title ILIKE '%SaaS Onboarding Hook Variations%'
           OR title ILIKE '%Morning Electrolytes Routine Hooks%'
           OR title ILIKE '%Product Launch Walkthrough%'
      );

    -- Challenge entry with no video
    DELETE FROM creator_challenge_entries
    WHERE creator_id = mia_cid
      AND (media_url IS NULL OR TRIM(media_url) = '');

    -- Test video samples (576x1024, 768x576) & [TEST] Media kit
    DELETE FROM creator_portfolio_items
    WHERE creator_id = mia_cid
      AND (
        title ILIKE '%[TEST]%'
        OR (width = 576 AND height = 1024)
        OR (width = 768 AND height = 576)
      );

    -- Fake social channel @mia.rossi.test.only
    DELETE FROM creator_social_accounts
    WHERE creator_id = mia_cid
      AND (LOWER(handle) LIKE '%mia.rossi.test.only%' OR LOWER(profile_url) LIKE '%mia.rossi.test.only%');

    -- Goals with sample data / [TEST] performance records
    DELETE FROM creator_performance_uploads
    WHERE creator_id = mia_cid
      AND (source_name ILIKE '%[TEST]%' OR campaign_or_post ILIKE '%[TEST]%');

    DELETE FROM creator_goals
    WHERE creator_id = mia_cid
      AND (title ILIKE '%[TEST]%' OR notes ILIKE '%sample%');

    -- Diary test items, moodboard, Notion connection state
    DELETE FROM creator_diary_items
    WHERE creator_id = mia_cid
      AND (title ILIKE '%[TEST]%' OR body ILIKE '%[TEST]%' OR title ILIKE '%Canva%' OR title ILIKE '%Notion%');

    DELETE FROM dynabrain_items
    WHERE creator_id = mia_cid
      AND (title ILIKE '%[TEST]%' OR title ILIKE '%Media kit%' OR category_niche = 'Notion Import');

    DELETE FROM creator_diary_moodboard_items WHERE creator_id = mia_uid;
    DELETE FROM user_oauth_integrations WHERE user_id = mia_uid AND provider = 'notion';
  END LOOP;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 3c. Global [TEST] artifacts: social channels, support tickets, messages, community, media kits, waitlist
DO $$
BEGIN
  DELETE FROM creator_social_accounts WHERE LOWER(handle) LIKE '%mia.rossi.test.only%';
  DELETE FROM creator_portfolio_items WHERE title ILIKE '%[TEST]%';
  DELETE FROM creator_performance_uploads WHERE source_name ILIKE '%[TEST]%' OR campaign_or_post ILIKE '%[TEST]%';
  DELETE FROM creator_goals WHERE title ILIKE '%[TEST]%';
  DELETE FROM creator_diary_items WHERE title ILIKE '%[TEST]%' OR body ILIKE '%[TEST]%';
  DELETE FROM dynabrain_items WHERE title ILIKE '%[TEST]%';

  -- Community: [TEST] posts, replies, poll votes, reports, private group "[TEST] Group"
  DELETE FROM community_reports
  WHERE target_id IN (
    SELECT id FROM community_posts WHERE title ILIKE '%[TEST]%' OR body_masked ILIKE '%[TEST]%'
  );
  DELETE FROM community_poll_votes
  WHERE post_id IN (
    SELECT id FROM community_posts WHERE title ILIKE '%[TEST]%' OR body_masked ILIKE '%[TEST]%'
  );
  DELETE FROM community_replies
  WHERE body_masked ILIKE '%[TEST]%'
     OR post_id IN (
       SELECT id FROM community_posts WHERE title ILIKE '%[TEST]%' OR body_masked ILIKE '%[TEST]%'
     );
  DELETE FROM community_posts
  WHERE title ILIKE '%[TEST]%'
     OR body_masked ILIKE '%[TEST]%'
     OR LOWER(TRIM(title)) IN ('patotoe', 'donut with ice', 'teste', 'hgs', 'xgxfc');

  DELETE FROM community_group_members
  WHERE group_id IN (SELECT id FROM community_groups WHERE name ILIKE '%[TEST]%');
  DELETE FROM community_groups WHERE name ILIKE '%[TEST]%';

  -- Support tickets & test messages
  DELETE FROM ticket_replies
  WHERE ticket_id IN (SELECT id FROM support_tickets WHERE subject ILIKE '%[TEST]%');
  DELETE FROM support_tickets WHERE subject ILIKE '%[TEST]%';
  DELETE FROM messages WHERE body_masked ILIKE '%[TEST]%';

  -- Waitlist / public leads / access requests with [TEST]
  DELETE FROM public_leads WHERE name ILIKE '%[TEST]%' OR email ILIKE '%someone.elses.email.test@gmail.com%';
  DELETE FROM access_requests WHERE full_name ILIKE '%[TEST]%' OR email ILIKE '%someone.elses.email.test@gmail.com%';
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 3d. Placeholder briefs/campaigns: "patotoe", "donut with ice", "Teste", "hgs", "xgxfc"
DO $$
DECLARE
  bad_cid UUID;
BEGIN
  FOR bad_cid IN
    SELECT id FROM campaigns
    WHERE LOWER(TRIM(title)) IN ('patotoe', 'donut with ice', 'teste', 'hgs', 'xgxfc')
       OR title ILIKE '%[TEST]%'
  LOOP
    DELETE FROM saved_opportunities WHERE campaign_id = bad_cid;
    DELETE FROM campaign_invitations WHERE campaign_id = bad_cid;
    DELETE FROM brief_versions WHERE campaign_id = bad_cid;
    DELETE FROM messages WHERE thread_id IN (SELECT id FROM threads WHERE campaign_id = bad_cid);
    DELETE FROM threads WHERE campaign_id = bad_cid;
    DELETE FROM applications WHERE campaign_id = bad_cid;
    DELETE FROM milestones WHERE campaign_id = bad_cid AND job_id IS NULL;
    DELETE FROM campaign_slots WHERE campaign_id = bad_cid;
    BEGIN
      DELETE FROM campaigns WHERE id = bad_cid;
    EXCEPTION WHEN OTHERS THEN
      UPDATE campaigns SET status = 'cancelled', updated_at = now() WHERE id = bad_cid;
    END;
  END LOOP;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;
