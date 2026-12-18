-- Migration 000019: correction_v8 (15 Dec 2026) — Section 5.1 V1 Launch Integrations
-- Adds Creator Stripe Connect accounts, user OAuth integrations (Google Calendar, Gmail, Notion),
-- confirmed integration action audit log, and Creator Diary moodboard items.

-- 1. Creator Stripe Connect Accounts
CREATE TABLE IF NOT EXISTS creator_stripe_connect_accounts (
  creator_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  stripe_account_id TEXT NOT NULL,
  account_type TEXT NOT NULL DEFAULT 'express',
  charges_enabled BOOLEAN NOT NULL DEFAULT false,
  payouts_enabled BOOLEAN NOT NULL DEFAULT false,
  onboarding_status TEXT NOT NULL DEFAULT 'connected',
  connected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_creator_stripe_connect_acct_id
  ON creator_stripe_connect_accounts (stripe_account_id);

-- 2. User OAuth Integrations (Google Calendar, Gmail, Notion)
CREATE TABLE IF NOT EXISTS user_oauth_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google_calendar','gmail','notion')),
  scopes TEXT NOT NULL DEFAULT '',
  account_email TEXT,
  status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected','disconnected')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider)
);
CREATE INDEX IF NOT EXISTS idx_user_oauth_integrations_user
  ON user_oauth_integrations (user_id, provider);

-- 3. Confirmed Integration Actions Log (Calendar events, Gmail sends, etc.)
CREATE TABLE IF NOT EXISTS user_integration_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  action_type TEXT NOT NULL,
  confirmed BOOLEAN NOT NULL DEFAULT true,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_user_integration_actions_user
  ON user_integration_actions (user_id, created_at DESC);

-- 4. Creator Diary Moodboard & Notion One-Way Import Items
CREATE TABLE IF NOT EXISTS creator_diary_moodboard_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('image','link','postit','template','notion_import')),
  source_platform TEXT NOT NULL DEFAULT 'custom',
  title TEXT NOT NULL,
  url TEXT,
  image_url TEXT,
  content TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#FEF3C7',
  position_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_creator_diary_moodboard_creator
  ON creator_diary_moodboard_items (creator_id, position_order ASC, created_at DESC);

-- 5. Least-privilege grants for Cloud SQL PG 16 runtime roles
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      creator_stripe_connect_accounts,
      user_oauth_integrations,
      user_integration_actions,
      creator_diary_moodboard_items
    TO app;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      creator_stripe_connect_accounts,
      user_oauth_integrations,
      user_integration_actions,
      creator_diary_moodboard_items
    TO staff_admin;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      creator_stripe_connect_accounts,
      user_oauth_integrations,
      user_integration_actions,
      creator_diary_moodboard_items
    TO worker;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
    GRANT SELECT ON TABLE
      creator_stripe_connect_accounts,
      user_oauth_integrations,
      user_integration_actions,
      creator_diary_moodboard_items
    TO readonly;
  END IF;
END $$;
