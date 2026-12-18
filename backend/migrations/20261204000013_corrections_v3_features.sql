-- Migration 000013: corrections_v3 (4 Dec 2026) — Brand, Creator & Back-Office End-to-End Schema
-- Adds two-stage shipping + DHL quotes + brand issue-notification gating, DynaBrain context vault,
-- contact redaction flags, calendar notes/prep time, community polls/groups/link moderation,
-- Dyna Stars admin awards, creator brand reviews, goal checklists, VAT/IBAN fields,
-- 72h Stripe Connect onboarding window, usage agreement audit logs, and platform alert routes.

-- 1. Campaigns: two-stage shipping, product URL, recurring thresholds, matching SLA, usage agreement
ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS product_reference_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS shipping_pickup_address TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS shipping_package_weight_grams INTEGER,
  ADD COLUMN IF NOT EXISTS shipping_package_dimensions TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS shipping_dhl_quote_minor BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shipping_dhl_quoted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS shipping_dhl_quoted_by UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS recurring_monthly_volume INTEGER,
  ADD COLUMN IF NOT EXISTS recurring_custom_fee_minor BIGINT,
  ADD COLUMN IF NOT EXISTS matching_sla_due_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS usage_agreement_brand_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS usage_agreement_brand_user_id UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS usage_agreement_brand_ip TEXT NOT NULL DEFAULT '';

-- 2. Jobs: creator usage agreement audit log, shipping opt-in, 2-3s preview duration, abandonment SLA
ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS usage_agreement_creator_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS usage_agreement_creator_user_id UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS usage_agreement_creator_ip TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS creator_shipping_opted_in BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS creator_shipping_address_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS abandonment_status TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS rematch_sla_due_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS preview_clip_duration_sec INTEGER NOT NULL DEFAULT 3;

-- 3. Shipping tasks: DHL quote, tracking URL, issue flagging & Back-Office approval gate before notifying brand
ALTER TABLE shipping_tasks
  ADD COLUMN IF NOT EXISTS dhl_quote_minor BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tracking_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS issue_reason TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS issue_flagged_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS brand_issue_notified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS brand_issue_approved_by UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS brand_issue_approved_at TIMESTAMPTZ;

-- 4. Brand & Creator profiles: multi-currency, VAT VIES status, IBAN, saved payment methods, 72h Stripe window
ALTER TABLE brand_profiles
  ADD COLUMN IF NOT EXISTS currency CHAR(3) NOT NULL DEFAULT 'EUR',
  ADD COLUMN IF NOT EXISTS iban_masked TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS vat_validation_status TEXT NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS vat_validated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS saved_payment_methods JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE creator_profiles
  ADD COLUMN IF NOT EXISTS iban_masked TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS stripe_onboarding_deadline TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS revisions_policy_count INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS vetted_for_shipping BOOLEAN NOT NULL DEFAULT true;

-- 5. Support tickets: page/location where problem occurs
ALTER TABLE support_tickets
  ADD COLUMN IF NOT EXISTS page_location TEXT NOT NULL DEFAULT '';

-- 6. Creator goals: checklist support
ALTER TABLE creator_goals
  ADD COLUMN IF NOT EXISTS checklist JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 7. Community posts: polls, questions, ideas, hashtags, niche topic & back-office link moderation
ALTER TABLE community_posts
  ADD COLUMN IF NOT EXISTS post_kind TEXT NOT NULL DEFAULT 'discussion',
  ADD COLUMN IF NOT EXISTS niche_topic TEXT NOT NULL DEFAULT 'General',
  ADD COLUMN IF NOT EXISTS hashtags TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS poll_options JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS contains_link BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS link_moderation_status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS link_reviewed_by UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS link_reviewed_at TIMESTAMPTZ;

-- 8. Contact redaction flags (server/back-office log for every redacted message)
CREATE TABLE IF NOT EXISTS contact_redaction_flags (
  id UUID PRIMARY KEY,
  thread_id UUID REFERENCES threads(id) ON DELETE SET NULL,
  sender_id UUID NOT NULL REFERENCES users(id),
  receiver_id UUID REFERENCES users(id),
  campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE SET NULL,
  full_message_text TEXT NOT NULL,
  flagged_text TEXT NOT NULL,
  detected_kinds TEXT[] NOT NULL DEFAULT '{}'::text[],
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_redaction_flags_created ON contact_redaction_flags (created_at DESC);

-- 9. DynaBrain knowledge vault (Brand workspace files/links/notes & Creator shared context documents)
CREATE TABLE IF NOT EXISTS dynabrain_items (
  id UUID PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  creator_id UUID REFERENCES creator_profiles(id) ON DELETE CASCADE,
  owner_type TEXT NOT NULL DEFAULT 'brand' CHECK (owner_type IN ('brand', 'creator')),
  item_kind TEXT NOT NULL DEFAULT 'document' CHECK (item_kind IN ('document', 'link', 'note', 'guideline', 'contact', 'image')),
  title TEXT NOT NULL,
  content_or_url TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  uploaded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_dynabrain_workspace ON dynabrain_items (workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dynabrain_creator ON dynabrain_items (creator_id, created_at DESC);

-- 10. Calendar custom notes & preparation time (both Brands and Creators)
CREATE TABLE IF NOT EXISTS calendar_notes (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  creator_id UUID REFERENCES creator_profiles(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'note',
  prep_minutes INTEGER NOT NULL DEFAULT 30,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_calendar_notes_user_date ON calendar_notes (user_id, entry_date);

-- 11. Community poll votes & creator public groups
CREATE TABLE IF NOT EXISTS community_poll_votes (
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  voter_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  option_index INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, voter_user_id)
);

CREATE TABLE IF NOT EXISTS community_groups (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  niche_topic TEXT NOT NULL DEFAULT 'General',
  owner_creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  is_public BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS community_group_members (
  group_id UUID NOT NULL REFERENCES community_groups(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, creator_id)
);

-- 12. Dyna Stars back-office awards & creator brand reviews
CREATE TABLE IF NOT EXISTS dyna_star_awards (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  points INTEGER NOT NULL,
  reason TEXT NOT NULL,
  awarded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_dyna_star_awards_creator ON dyna_star_awards (creator_id, created_at DESC);

CREATE TABLE IF NOT EXISTS creator_brand_reviews (
  id UUID PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
  campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_creator_brand_reviews_creator ON creator_brand_reviews (creator_id, created_at DESC);

-- 13. Back-office error alert routing (WhatsApp / SMS / Phone)
CREATE TABLE IF NOT EXISTS platform_alert_routes (
  id UUID PRIMARY KEY,
  channel TEXT NOT NULL UNIQUE CHECK (channel IN ('whatsapp', 'sms', 'phone')),
  destination TEXT NOT NULL DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT false,
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO platform_alert_routes (id, channel, destination, enabled)
VALUES
  ('01934a80-0000-7000-8000-00000000c101', 'whatsapp', '', false),
  ('01934a80-0000-7000-8000-00000000c102', 'sms', '', false),
  ('01934a80-0000-7000-8000-00000000c103', 'phone', '', false)
ON CONFLICT (channel) DO NOTHING;

-- 14. Expand staff_role_assignments check constraint to support founder, moderation & stars_admin
DO $$
DECLARE
  cname TEXT;
BEGIN
  SELECT conname INTO cname
  FROM pg_constraint
  WHERE conrelid = 'staff_role_assignments'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%role%'
  LIMIT 1;
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE staff_role_assignments DROP CONSTRAINT %I', cname);
  END IF;
  ALTER TABLE staff_role_assignments
    ADD CONSTRAINT staff_role_assignments_role_check
    CHECK (role IN (
      'super_admin', 'founder', 'operations', 'finance', 'support',
      'trust_safety', 'moderation', 'account_manager', 'stars_admin'
    ));
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 15. Seed default saved payment method & sample DynaBrain guidelines on Loopwise demo workspace
UPDATE brand_profiles
SET saved_payment_methods = '[
  {"id":"pm-loopwise-visa","kind":"card","brand":"Visa","last4":"4242","exp":"08/2028","label":"Loopwise Corporate Visa","is_default":true}
]'::jsonb,
    currency = COALESCE(NULLIF(TRIM(currency), ''), 'EUR')
WHERE workspace_id IN (SELECT id FROM workspaces WHERE LOWER(name) LIKE '%loopwise%')
  AND (saved_payment_methods IS NULL OR saved_payment_methods = '[]'::jsonb);

-- 16. Least-privilege grants for Cloud SQL runtime roles
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'contact_redaction_flags',
    'dynabrain_items',
    'calendar_notes',
    'community_poll_votes',
    'community_groups',
    'community_group_members',
    'dyna_star_awards',
    'creator_brand_reviews',
    'platform_alert_routes'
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
