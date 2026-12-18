-- Migration 000014: correction_v4 (7 Dec 2026) — Final Product Revision Schema
-- Adds multi-objective campaigns, brief_versions backfill (fixes blank briefs such as "donut ice"),
-- multi-creator platform fee formula (€20 + €15 * (N - 1)), US-based EIN tax mode & flexible default
-- direct payment (card or bank), Brand Brain structured columns & real state transitions, Brand Goal
-- checklists, Brand & Creator structured multi-platform social handles, strictly private Creator Diary
-- ("The Creator Brain") with Dynamisia Calendar alert sync, Creator KPI progress history,
-- Public/Private Creator Groups with invite links & optional screening questions, and Community
-- post/comment reporting for Back Office moderation.

-- 1. Campaigns: multi-objective array + backfill from single objective + multi-creator fee consistency
ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS objectives TEXT[] NOT NULL DEFAULT '{}'::text[];

UPDATE campaigns
SET objectives = ARRAY[objective]
WHERE (objectives IS NULL OR COALESCE(array_length(objectives, 1), 0) = 0)
  AND NULLIF(TRIM(objective), '') IS NOT NULL;

UPDATE campaigns
SET brand_fee_minor = 2000 + GREATEST(creator_slots - 1, 0) * 1500
WHERE brand_fee_minor IS NULL OR brand_fee_minor < 2000;

-- 2. Backfill missing or empty brief_versions rows so NO campaign ever displays a blank brief (e.g. "donut ice")
INSERT INTO brief_versions (id, workspace_id, campaign_id, version_no, sections, created_by)
SELECT
  (
    substr(md5(c.id::text || '-v4-brief-backfill'), 1, 8) || '-' ||
    substr(md5(c.id::text || '-v4-brief-backfill'), 9, 4) || '-4' ||
    substr(md5(c.id::text || '-v4-brief-backfill'), 14, 3) || '-a' ||
    substr(md5(c.id::text || '-v4-brief-backfill'), 18, 3) || '-' ||
    substr(md5(c.id::text || '-v4-brief-backfill'), 21, 12)
  )::uuid,
  c.workspace_id,
  c.id,
  1,
  jsonb_build_object(
    'summary', format('Authentic vertical UGC brief for %s focused on %s in the %s niche.', c.title, COALESCE(NULLIF(array_to_string(c.objectives, ', '), ''), c.objective), c.target_niche),
    'objective', COALESCE(NULLIF(array_to_string(c.objectives, ', '), ''), c.objective),
    'target_niche', c.target_niche,
    'audience', format('Core %s shoppers looking for clear, natural proof in everyday settings.', c.target_niche),
    'opening_hooks', jsonb_build_array(
      format('Open in natural daylight showing %s in real use within the first 2 seconds.', c.title),
      'Lead with the everyday problem this product solves before revealing the outcome.',
      'Close with a calm, honest takeaway and clear call to action.'
    ),
    'deliverables', format('%s creator slot(s) · 9:16 vertical video with clean audio and subtitles.', c.creator_slots),
    'usage_rights', format('%s (%s term)', array_to_string(c.usage_rights, ', '), c.usage_rights_term),
    'dos_and_donts', jsonb_build_array(
      'Film in bright natural light with clear framing and unscripted energy.',
      'Follow brand guidelines and avoid unverified claims or competitor mentions.'
    ),
    'revisions', format('%s included revision round(s)', c.revisions_included)
  ),
  c.created_by
FROM campaigns c
WHERE NOT EXISTS (
  SELECT 1 FROM brief_versions bv WHERE bv.campaign_id = c.id
)
ON CONFLICT (campaign_id, version_no) DO NOTHING;

UPDATE brief_versions bv
SET sections = jsonb_build_object(
  'summary', format('Authentic vertical UGC brief for %s focused on %s in the %s niche.', c.title, COALESCE(NULLIF(array_to_string(c.objectives, ', '), ''), c.objective), c.target_niche),
  'objective', COALESCE(NULLIF(array_to_string(c.objectives, ', '), ''), c.objective),
  'target_niche', c.target_niche,
  'audience', format('Core %s shoppers looking for clear, natural proof in everyday settings.', c.target_niche),
  'opening_hooks', jsonb_build_array(
    format('Open in natural daylight showing %s in real use within the first 2 seconds.', c.title),
    'Lead with the everyday problem this product solves before revealing the outcome.'
  ),
  'deliverables', format('%s creator slot(s) · 9:16 vertical video with clean audio and subtitles.', c.creator_slots),
  'usage_rights', format('%s (%s term)', array_to_string(c.usage_rights, ', '), c.usage_rights_term),
  'dos_and_donts', jsonb_build_array(
    'Film in bright natural light with clear framing and unscripted energy.',
    'Follow brand guidelines and avoid unverified claims or competitor mentions.'
  )
)
FROM campaigns c
WHERE bv.campaign_id = c.id
  AND (bv.sections IS NULL OR bv.sections = '{}'::jsonb);

-- 3. Brand profiles: structured social handles, US-based EIN pending tax mode, flexible default direct pay (card or bank)
ALTER TABLE brand_profiles
  ADD COLUMN IF NOT EXISTS social_handles JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS ein_number TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS tax_mode TEXT NOT NULL DEFAULT 'us_ein_pending',
  ADD COLUMN IF NOT EXISTS default_payment_method_type TEXT NOT NULL DEFAULT 'card',
  ADD COLUMN IF NOT EXISTS auto_pay_enabled BOOLEAN NOT NULL DEFAULT true;

-- 4. Brand goals: interactive checklist & current value tracking
ALTER TABLE goals
  ADD COLUMN IF NOT EXISTS current_value NUMERIC(18,4) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS checklist JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 5. Creator goals: timestamped progress history for performance-over-time visualization
ALTER TABLE creator_goals
  ADD COLUMN IF NOT EXISTS history JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 6. Brand Brain (dynabrain_items): structured columns & real workflow status transitions
ALTER TABLE dynabrain_items
  ADD COLUMN IF NOT EXISTS category_niche TEXT NOT NULL DEFAULT 'General',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS metrics_summary TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS notes_next_steps TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
DECLARE
  cname TEXT;
BEGIN
  SELECT conname INTO cname
  FROM pg_constraint
  WHERE conrelid = 'dynabrain_items'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%item_kind%'
  LIMIT 1;
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE dynabrain_items DROP CONSTRAINT %I', cname);
  END IF;
  ALTER TABLE dynabrain_items
    ADD CONSTRAINT dynabrain_items_item_kind_check
    CHECK (item_kind IN ('document', 'link', 'note', 'guideline', 'contact', 'image', 'idea', 'campaign_concept', 'metric'));
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'dynabrain_items'::regclass AND conname = 'dynabrain_items_status_check'
  ) THEN
    ALTER TABLE dynabrain_items
      ADD CONSTRAINT dynabrain_items_status_check
      CHECK (status IN ('pending', 'in_review', 'accepted', 'ready_for_campaign', 'archived'));
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 7. Creator Diary ("The Creator Brain" — strictly private per creator; never attachable to campaign submissions)
CREATE TABLE IF NOT EXISTS creator_diary_items (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  item_kind TEXT NOT NULL DEFAULT 'note'
    CHECK (item_kind IN ('note', 'post_it', 'idea', 'link', 'image', 'pdf', 'video', 'audio', 'media')),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  color_hex TEXT NOT NULL DEFAULT '#FEF3C7',
  position_order INTEGER NOT NULL DEFAULT 0,
  media_url TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  calendar_alert_at TIMESTAMPTZ,
  calendar_category TEXT NOT NULL DEFAULT 'custom',
  alert_completed BOOLEAN NOT NULL DEFAULT false,
  is_private BOOLEAN NOT NULL DEFAULT true CHECK (is_private = true),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_creator_diary_creator ON creator_diary_items (creator_id, position_order ASC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_creator_diary_alerts ON creator_diary_items (creator_id, calendar_alert_at) WHERE calendar_alert_at IS NOT NULL;

-- 8. Creator structured multi-platform social accounts (TikTok, Instagram, YouTube, LinkedIn, X, BlueSky, Pinterest, custom)
CREATE TABLE IF NOT EXISTS creator_social_accounts (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  handle TEXT NOT NULL,
  profile_url TEXT NOT NULL DEFAULT '',
  channel_kind TEXT NOT NULL DEFAULT 'owned' CHECK (channel_kind IN ('owned', 'sponsored', 'brand_collab')),
  followers_count INTEGER,
  metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_creator_social_accounts_creator ON creator_social_accounts (creator_id, created_at DESC);

-- Also expand legacy creator_social_profiles platform check to include bluesky and custom
DO $$
DECLARE
  cname TEXT;
BEGIN
  SELECT conname INTO cname
  FROM pg_constraint
  WHERE conrelid = 'creator_social_profiles'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%platform%'
  LIMIT 1;
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE creator_social_profiles DROP CONSTRAINT %I', cname);
  END IF;
  ALTER TABLE creator_social_profiles
    ADD CONSTRAINT creator_social_profiles_platform_check
    CHECK (platform IN ('tiktok','instagram','youtube','facebook','linkedin','x','bluesky','pinterest','snapchat','custom','other'));
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 9. Community groups: public/private invite links, screening questions & staff/organizer review metadata
ALTER TABLE community_groups
  ADD COLUMN IF NOT EXISTS invite_code TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS screening_question TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general';

UPDATE community_groups
SET invite_code = 'GRP-' || upper(substr(md5(id::text || name), 1, 8))
WHERE invite_code IS NULL OR TRIM(invite_code) = '';

CREATE INDEX IF NOT EXISTS idx_community_groups_invite_code ON community_groups (invite_code);

ALTER TABLE community_group_members
  ADD COLUMN IF NOT EXISTS screening_answer TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- 10. Community post & comment reporting queue (Back Office moderation)
CREATE TABLE IF NOT EXISTS community_reports (
  id UUID PRIMARY KEY,
  target_kind TEXT NOT NULL CHECK (target_kind IN ('post', 'comment')),
  target_id UUID NOT NULL,
  reporter_user_id UUID NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed', 'actioned')),
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_community_reports_status ON community_reports (status, created_at DESC);

-- 11. Least-privilege grants for Cloud SQL runtime roles
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'creator_diary_items',
    'creator_social_accounts',
    'community_reports'
  ] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO app', tbl);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO staff_admin', tbl);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO worker', tbl);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
      EXECUTE format('GRANT SELECT ON TABLE %I TO readonly', tbl);
    END IF;
  END LOOP;
END $$;
