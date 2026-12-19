-- Migration 000022: correction_v10 — Durable media storage + 400 MB account quota,
-- practice-clip completion/skip persistence, is_test flag, and test-junk purge.

-- ============================================================================
-- 1. User Storage Objects (400 MB Combined Cloud Storage Quota per Account)
-- ============================================================================
CREATE TABLE IF NOT EXISTS user_storage_objects (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bucket TEXT NOT NULL,
  object_path TEXT NOT NULL,
  filename TEXT NOT NULL DEFAULT '',
  content_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
  entity_kind TEXT NOT NULL DEFAULT 'general',
  entity_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_storage_objects_user_id
  ON user_storage_objects (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_storage_objects_entity
  ON user_storage_objects (entity_kind, entity_id)
  WHERE entity_id IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE user_storage_objects TO app;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE user_storage_objects TO staff_admin;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE user_storage_objects TO worker;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
    GRANT SELECT ON TABLE user_storage_objects TO readonly;
  END IF;
END $$;

-- ============================================================================
-- 2. Practice-Clip Completion & Skip Persistence (Fixes 82% Dead End)
-- ============================================================================
ALTER TABLE creator_profiles
  ADD COLUMN IF NOT EXISTS practice_clip_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS practice_clip_skipped BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS practice_clip_url TEXT NOT NULL DEFAULT '';

ALTER TABLE creator_onboarding_submissions
  ADD COLUMN IF NOT EXISTS media_url TEXT NOT NULL DEFAULT '';

DO $$
DECLARE
  cname TEXT;
BEGIN
  SELECT conname INTO cname
  FROM pg_constraint
  WHERE conrelid = 'creator_onboarding_submissions'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%status%'
  LIMIT 1;
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE creator_onboarding_submissions DROP CONSTRAINT %I', cname);
  END IF;
  ALTER TABLE creator_onboarding_submissions
    ADD CONSTRAINT creator_onboarding_submissions_status_check
    CHECK (status IN ('submitted', 'approved', 'changes_requested', 'skipped'));
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- Backfill practice_clip_completed for creators who already submitted or were approved
UPDATE creator_profiles cp
SET practice_clip_completed = true
WHERE practice_clip_completed = false
  AND (
    EXISTS (
      SELECT 1 FROM creator_onboarding_submissions cos
      WHERE cos.creator_id = cp.id AND cos.status IN ('submitted', 'approved')
    )
    OR cp.verification_status = 'approved'
  );

-- ============================================================================
-- 3. is_test Flag for Public Feed / Discovery Isolation
-- ============================================================================
ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE community_posts
  ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_campaigns_is_test ON campaigns (is_test) WHERE is_test = false;
CREATE INDEX IF NOT EXISTS idx_community_posts_is_test ON community_posts (is_test) WHERE is_test = false;

-- Clear any dead ephemeral browser blob: URLs persisted from earlier builds
UPDATE creator_portfolio_items
SET media_url = ''
WHERE media_url LIKE 'blob:%';

-- ============================================================================
-- 4. Purge Old Test Junk ("patotoe", "donut with ice", nonsense posts, etc.)
-- ============================================================================

-- 4a. Purge test campaigns and cascading dependent rows
DO $$
DECLARE
  cid UUID;
BEGIN
  FOR cid IN
    SELECT id FROM campaigns
    WHERE LOWER(title) ~ '(patotoe|potatoe|donut with ice|donuts? with ice|\[test\]|^teste$|^test\b|xgxfc|^hgs$|lorem ipsum|asdf)'
       OR LOWER(COALESCE(objective, '')) ~ '(patotoe|potatoe|donut with ice|xgxfc|^hgs$)'
  LOOP
    BEGIN
      DELETE FROM messages
      WHERE thread_id IN (
        SELECT id FROM threads
        WHERE campaign_id = cid
           OR job_id IN (SELECT id FROM jobs WHERE campaign_id = cid)
      );
      DELETE FROM threads
      WHERE campaign_id = cid
         OR job_id IN (SELECT id FROM jobs WHERE campaign_id = cid);
      DELETE FROM milestones WHERE job_id IN (SELECT id FROM jobs WHERE campaign_id = cid);
      DELETE FROM deliverables WHERE job_id IN (SELECT id FROM jobs WHERE campaign_id = cid);
      DELETE FROM shipments WHERE job_id IN (SELECT id FROM jobs WHERE campaign_id = cid);
      DELETE FROM disputes WHERE job_id IN (SELECT id FROM jobs WHERE campaign_id = cid);
      DELETE FROM reviews WHERE job_id IN (SELECT id FROM jobs WHERE campaign_id = cid);
      DELETE FROM saved_opportunities WHERE campaign_id = cid;
      DELETE FROM campaign_invitations WHERE campaign_id = cid;
      DELETE FROM brief_versions WHERE campaign_id = cid;
      DELETE FROM jobs WHERE campaign_id = cid;
      DELETE FROM applications WHERE campaign_id = cid;
      DELETE FROM campaigns WHERE id = cid;
    EXCEPTION WHEN OTHERS THEN
      UPDATE campaigns
      SET is_test = true, status = 'cancelled', updated_at = now()
      WHERE id = cid;
    END;
  END LOOP;
END $$;

-- 4b. Purge test community posts and replies
DELETE FROM community_replies
WHERE LOWER(body_masked) ~ '(patotoe|potatoe|donut with ice|\[test\]|^teste$|xgxfc|^hgs$)'
   OR post_id IN (
     SELECT id FROM community_posts
     WHERE LOWER(title) ~ '(patotoe|potatoe|donut with ice|\[test\]|^teste$|^test\b|xgxfc|^hgs$|lorem ipsum)'
        OR LOWER(body_masked) ~ '(patotoe|potatoe|donut with ice|\[test\]|^teste$|xgxfc|^hgs$)'
   );

DELETE FROM community_posts
WHERE LOWER(title) ~ '(patotoe|potatoe|donut with ice|\[test\]|^teste$|^test\b|xgxfc|^hgs$|lorem ipsum)'
   OR LOWER(body_masked) ~ '(patotoe|potatoe|donut with ice|\[test\]|^teste$|xgxfc|^hgs$)';

-- 4c. Purge test portfolio items, diary items, challenge entries, support tickets
DELETE FROM creator_portfolio_items
WHERE LOWER(title) ~ '(patotoe|potatoe|donut with ice|\[test\]|^teste$|xgxfc|^hgs$)';

DELETE FROM creator_diary_items
WHERE LOWER(title) ~ '(patotoe|potatoe|donut with ice|\[test\]|^teste$|xgxfc|^hgs$)'
   OR LOWER(body) ~ '(patotoe|potatoe|donut with ice|\[test\]|^teste$|xgxfc|^hgs$)';

DELETE FROM creator_challenge_entries
WHERE LOWER(submission_note) ~ '(patotoe|potatoe|donut with ice|\[test\]|^teste$|xgxfc|^hgs$)';

DELETE FROM support_tickets
WHERE LOWER(subject) ~ '(patotoe|potatoe|donut with ice|\[test\]|^teste$|xgxfc|^hgs$)';
