-- Migration 000015: correction_v5 (7 Dec 2026) — Final Pre-Launch Review Schema & Data Hygiene
-- Adds creator KPI notes/unit/category, creator performance data ingestion table, creator virtual
-- notebook theme persistence, screenshot diary entry kind, deduplication of stale sent invitations,
-- and immediate live publishing of public campaigns to Creator Opportunities.

-- 1. Creator Goals & KPIs: explicit notes, metric units, and KPI categories
ALTER TABLE creator_goals
  ADD COLUMN IF NOT EXISTS notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS metric_unit TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS kpi_category TEXT NOT NULL DEFAULT 'growth';

-- 2. Creator Performance Data Ingestion (uploaded CSV / JSON performance metrics linked to KPIs)
CREATE TABLE IF NOT EXISTS creator_performance_uploads (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  source_name TEXT NOT NULL DEFAULT 'Manual upload',
  platform TEXT NOT NULL DEFAULT 'general',
  recorded_date DATE NOT NULL DEFAULT CURRENT_DATE,
  campaign_or_post TEXT NOT NULL DEFAULT '',
  views BIGINT NOT NULL DEFAULT 0,
  three_sec_views BIGINT NOT NULL DEFAULT 0,
  likes BIGINT NOT NULL DEFAULT 0,
  comments BIGINT NOT NULL DEFAULT 0,
  shares BIGINT NOT NULL DEFAULT 0,
  deliverables_completed INT NOT NULL DEFAULT 0,
  engagement_rate_pct NUMERIC(8,2) NOT NULL DEFAULT 0,
  raw_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_creator_perf_uploads_creator ON creator_performance_uploads (creator_id, recorded_date DESC, created_at DESC);

-- 3. Creator Virtual Notebook aesthetic personalization (persisted per creator)
ALTER TABLE creator_profiles
  ADD COLUMN IF NOT EXISTS diary_theme JSONB NOT NULL DEFAULT '{"preset":"warm_linen","cover":"#FDE6D6","page_style":"ruled","accent":"#E9849A"}'::jsonb;

-- 4. Creator Diary rich entry kinds: allow 'screenshot' alongside note/post_it/idea/link/image/pdf/video/audio/media
DO $$
DECLARE
  cname TEXT;
BEGIN
  SELECT conname INTO cname
  FROM pg_constraint
  WHERE conrelid = 'creator_diary_items'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%item_kind%'
  LIMIT 1;
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE creator_diary_items DROP CONSTRAINT %I', cname);
  END IF;
  ALTER TABLE creator_diary_items
    ADD CONSTRAINT creator_diary_items_item_kind_check
    CHECK (item_kind IN ('note', 'post_it', 'idea', 'link', 'screenshot', 'image', 'pdf', 'video', 'audio', 'media'));
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 5. Clean up duplicate 'sent' campaign invitations inflating Brand Creators badge counts
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY workspace_id, campaign_id, creator_id
      ORDER BY created_at DESC, id DESC
    ) AS rn
  FROM campaign_invitations
  WHERE status = 'sent'
)
DELETE FROM campaign_invitations
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

-- 6. End-to-end Campaign Publishing -> Creator Opportunities visibility:
-- Disable review-hold bottleneck so newly launched public campaigns appear immediately in Opportunities,
-- and promote existing stuck pending_dynamisia_review public campaigns (e.g. v4 Live Smoke Campaign, donut with ice) live.
UPDATE feature_flags
SET enabled = false,
    updated_at = now()
WHERE key = 'feature_campaign_review';

UPDATE campaigns
SET status = 'open_for_applications',
    published_at = COALESCE(published_at, now()),
    updated_at = now()
WHERE status = 'pending_dynamisia_review'
  AND visibility IN ('public', 'managed');

-- 7. Least-privilege grants for Cloud SQL runtime roles
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE creator_performance_uploads TO app;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE creator_performance_uploads TO staff_admin;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE creator_performance_uploads TO worker;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
    GRANT SELECT ON TABLE creator_performance_uploads TO readonly;
  END IF;
END $$;
