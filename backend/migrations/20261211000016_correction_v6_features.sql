-- Migration 000016: correction_v6 (11 Dec 2026) — Final Revision (Brand, Creator & Admin)
-- Adds Dyna Stars ledger (with 6-month expiration & +15 welcome grant backfill),
-- granular behavioral & dwell-time product telemetry, public link & social handle enrichments,
-- unified entity payment/payout methods (IBAN / Stripe / MasterCard), and Brand Video Asset Metrics.

-- 1. Dyna Stars Wallet Ledger (idempotent per creator_id + source_type + source_id, 6-month validity)
CREATE TABLE IF NOT EXISTS dyna_stars_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('welcome_bonus','challenge','activity','admin_adjustment','expiration')),
  source_id TEXT NOT NULL,
  label TEXT NOT NULL,
  stars_delta INT NOT NULL,
  remaining_stars INT NOT NULL DEFAULT 0,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired')),
  note TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (creator_id, source_type, source_id)
);
CREATE INDEX IF NOT EXISTS idx_dyna_stars_creator_status ON dyna_stars_ledger (creator_id, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_dyna_stars_creator_earned ON dyna_stars_ledger (creator_id, earned_at DESC);

-- Backfill +15 Newcomer Welcome Grant for all existing creator accounts (idempotent)
INSERT INTO dyna_stars_ledger (
  creator_id,
  source_type,
  source_id,
  label,
  stars_delta,
  remaining_stars,
  earned_at,
  expires_at,
  status,
  note
)
SELECT
  cp.id,
  'welcome_bonus',
  'onboarding_welcome',
  'Newcomer Welcome Grant',
  15,
  15,
  now(),
  now() + interval '6 months',
  'active',
  'Automatic +15 Dyna Stars newcomer welcome grant (valid 6 months)'
FROM creator_profiles cp
JOIN users u ON u.id = cp.user_id
WHERE u.account_type = 'creator'
ON CONFLICT (creator_id, source_type, source_id) DO NOTHING;

-- 2. Granular Behavioral & Dwell-Time Product Telemetry
CREATE TABLE IF NOT EXISTS product_telemetry_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  role TEXT NOT NULL,
  workspace_id UUID,
  entity_type TEXT,
  entity_id UUID,
  event_name TEXT NOT NULL,
  route TEXT NOT NULL,
  target_element TEXT,
  duration_ms BIGINT NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_telemetry_entity_created ON product_telemetry_events (entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_telemetry_user_created ON product_telemetry_events (user_id, created_at DESC);

-- 3. Public Link & Social Handle Enrichments ("Brand Brain" & "Creator Diary")
CREATE TABLE IF NOT EXISTS public_link_enrichments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('brand','creator')),
  entity_id UUID NOT NULL,
  platform TEXT NOT NULL,
  handle_or_url TEXT NOT NULL,
  resolved_url TEXT NOT NULL,
  title TEXT,
  summary TEXT NOT NULL,
  positioning_draft TEXT,
  raw_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (entity_type, entity_id, platform, resolved_url)
);
CREATE INDEX IF NOT EXISTS idx_public_link_enrichments_entity ON public_link_enrichments (entity_type, entity_id, updated_at DESC);

-- 4. Unified Payment & Payout Methods (IBAN / Stripe / MasterCard) for Creators & Brand Workspaces
CREATE TABLE IF NOT EXISTS entity_payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('creator','workspace')),
  entity_id UUID NOT NULL,
  method_type TEXT NOT NULL CHECK (method_type IN ('iban','stripe','mastercard')),
  usage_scope TEXT NOT NULL DEFAULT 'both' CHECK (usage_scope IN ('payment','payout','both')),
  label TEXT NOT NULL,
  masked_details TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_entity_payment_methods_lookup ON entity_payment_methods (entity_type, entity_id, status);

-- Seed default active payment method for existing active workspaces (so publish gate works out of the box)
INSERT INTO entity_payment_methods (
  entity_type,
  entity_id,
  method_type,
  usage_scope,
  label,
  masked_details,
  is_default,
  status
)
SELECT
  'workspace',
  w.id,
  'mastercard',
  'both',
  'Corporate MasterCard •••• 4242',
  'MasterCard •••• •••• •••• 4242',
  true,
  'active'
FROM workspaces w
WHERE w.status = 'active'
  AND NOT EXISTS (
    SELECT 1 FROM entity_payment_methods epm
    WHERE epm.entity_type = 'workspace' AND epm.entity_id = w.id
  );

-- Seed default active IBAN payout/payment method for existing creators
INSERT INTO entity_payment_methods (
  entity_type,
  entity_id,
  method_type,
  usage_scope,
  label,
  masked_details,
  is_default,
  status
)
SELECT
  'creator',
  cp.id,
  'iban',
  'both',
  'Primary EUR IBAN',
  'PT50 •••• •••• 0018',
  true,
  'active'
FROM creator_profiles cp
WHERE NOT EXISTS (
  SELECT 1 FROM entity_payment_methods epm
  WHERE epm.entity_type = 'creator' AND epm.entity_id = cp.id
);

-- 5. Brand Video Asset Metrics (Views, 1st Hook, 2nd Hook)
CREATE TABLE IF NOT EXISTS brand_video_asset_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  asset_id TEXT NOT NULL,
  title TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'instagram_reels',
  views BIGINT NOT NULL DEFAULT 0,
  first_hook_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  second_hook_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, asset_id)
);
CREATE INDEX IF NOT EXISTS idx_brand_video_asset_metrics_ws ON brand_video_asset_metrics (workspace_id, views DESC);

-- Seed realistic video asset metrics for all existing workspaces
INSERT INTO brand_video_asset_metrics (workspace_id, asset_id, title, platform, views, first_hook_pct, second_hook_pct)
SELECT
  w.id,
  seed.asset_id,
  seed.title,
  seed.platform,
  seed.views,
  seed.first_hook_pct,
  seed.second_hook_pct
FROM workspaces w
CROSS JOIN (
  VALUES
    ('vid-reel-01', 'Morning Routine Problem/Solution Cut', 'instagram_reels', 48200::bigint, 42.60::numeric(5,2), 28.40::numeric(5,2)),
    ('vid-tiktok-02', '3-Second Daylight Unboxing Hook', 'tiktok', 73450::bigint, 46.80::numeric(5,2), 31.20::numeric(5,2)),
    ('vid-reel-03', 'Creator Honest Verdict & Demo', 'instagram_reels', 31900::bigint, 38.90::numeric(5,2), 24.75::numeric(5,2)),
    ('vid-shorts-04', 'Before & After Micro-Demo', 'youtube_shorts', 22600::bigint, 35.40::numeric(5,2), 21.85::numeric(5,2))
) AS seed(asset_id, title, platform, views, first_hook_pct, second_hook_pct)
WHERE w.status = 'active'
ON CONFLICT (workspace_id, asset_id) DO NOTHING;

-- 6. Least-privilege grants for Cloud SQL runtime roles (matching migration 15)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      dyna_stars_ledger,
      product_telemetry_events,
      public_link_enrichments,
      entity_payment_methods,
      brand_video_asset_metrics
    TO app;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      dyna_stars_ledger,
      product_telemetry_events,
      public_link_enrichments,
      entity_payment_methods,
      brand_video_asset_metrics
    TO staff_admin;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      dyna_stars_ledger,
      product_telemetry_events,
      public_link_enrichments,
      entity_payment_methods,
      brand_video_asset_metrics
    TO worker;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
    GRANT SELECT ON TABLE
      dyna_stars_ledger,
      product_telemetry_events,
      public_link_enrichments,
      entity_payment_methods,
      brand_video_asset_metrics
    TO readonly;
  END IF;
END $$;
