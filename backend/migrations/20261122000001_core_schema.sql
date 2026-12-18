-- Dynamisia (portal-dyna-dev) Core & Back Office Schema v2.0 + v2.6
-- Aligned with portal-dyna-dev-data-structures.md, portal-dyna-dev-backoffice-technical-spec.md,
-- and docs/dynamisia_metric_catalogue_510.xlsx (master 510-metric seed).

-- ============================================================================
-- 1. Extensions & Roles (Cloud SQL provisions roles via 40-data-and-identity.sh;
--    least-privilege local DB user skips role creation cleanly)
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = current_user AND rolsuper) THEN
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
  END IF;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = current_user AND (rolsuper OR rolcreaterole)) THEN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN CREATE ROLE app NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN CREATE ROLE worker NOLOGIN BYPASSRLS; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN CREATE ROLE staff_admin NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN CREATE ROLE readonly NOLOGIN; END IF;
  END IF;
END $$;

-- ============================================================================
-- 2. Identity, Sessions, Staff RBAC & Impersonation (22.1, B.1, B.9.1)
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  firebase_uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('brand_user','creator','staff')),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  display_currency CHAR(3) NOT NULL DEFAULT 'EUR',
  country CHAR(2) NOT NULL DEFAULT 'PT',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending_verification','active','suspended','banned','closed')),
  email_verified BOOLEAN NOT NULL DEFAULT false,
  mfa_enrolled BOOLEAN NOT NULL DEFAULT false,
  mfa_reenroll_required BOOLEAN NOT NULL DEFAULT false,
  must_change_password BOOLEAN NOT NULL DEFAULT false,
  confirmed_offence_count INT NOT NULL DEFAULT 0,
  under_18_hold BOOLEAN NOT NULL DEFAULT false,
  messaging_restricted_until TIMESTAMPTZ,
  tokens_valid_after TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS user_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  surface TEXT NOT NULL CHECK (surface IN ('customer','staff')),
  device_fingerprint TEXT,
  user_agent TEXT,
  ip_address TEXT,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_recovery_codes (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  code_hash TEXT NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auth_action_tokens (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  purpose TEXT NOT NULL CHECK (purpose IN ('email_verify','password_reset','email_change','workspace_invite','agency_invite','admin_provisioning')),
  token_hash TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL DEFAULT '{}',
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public_leads (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('brand','agency','creator','other')),
  company_or_niche TEXT,
  marketing_consent BOOLEAN NOT NULL DEFAULT false,
  geo_country CHAR(2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff_role_assignments (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  role TEXT NOT NULL CHECK (role IN ('super_admin','operations','finance','support','trust_safety','account_manager')),
  extra_permissions TEXT[] NOT NULL DEFAULT '{}' CHECK (extra_permissions <@ ARRAY['dispute_lead','ai_review']),
  granted_by UUID REFERENCES users(id),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_role_active
  ON staff_role_assignments (user_id, role) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS admin_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  csrf_secret_hash TEXT NOT NULL,
  step_up_grants JSONB NOT NULL DEFAULT '{}',
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS impersonation_sessions (
  id UUID PRIMARY KEY,
  staff_user_id UUID NOT NULL REFERENCES users(id),
  target_user_id UUID NOT NULL REFERENCES users(id),
  reason_code TEXT NOT NULL,
  audit_reason TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS impersonation_page_views (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES impersonation_sessions(id) ON DELETE CASCADE,
  route_path TEXT NOT NULL,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. Workspaces, Agencies, Brand Profiles & Goals (22.1, 22.2)
-- ============================================================================
CREATE TABLE IF NOT EXISTS agencies (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  country CHAR(2) NOT NULL DEFAULT 'PT',
  default_currency CHAR(3) NOT NULL DEFAULT 'EUR',
  account_manager_id UUID REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','archived')),
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE VIEW agency_organisations AS SELECT * FROM agencies;

CREATE TABLE IF NOT EXISTS workspaces (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  industry TEXT,
  size_tier TEXT NOT NULL DEFAULT 'small' CHECK (size_tier IN ('solo','small','mid','enterprise')),
  country CHAR(2) NOT NULL DEFAULT 'PT',
  default_currency CHAR(3) NOT NULL DEFAULT 'EUR' CHECK (default_currency IN ('EUR','USD','GBP')),
  time_zone TEXT NOT NULL DEFAULT 'Europe/Lisbon',
  budget_mode TEXT NOT NULL DEFAULT 'pay_per_campaign' CHECK (budget_mode IN ('pay_per_campaign','admin_managed_fund')),
  account_manager_id UUID REFERENCES users(id),
  onboarding_completed_at TIMESTAMPTZ,
  flagged BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived','deleted')),
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS memberships (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  user_id UUID NOT NULL REFERENCES users(id),
  role TEXT NOT NULL CHECK (role IN ('owner','manager','finance','reviewer','viewer')),
  scope_type TEXT NOT NULL DEFAULT 'all_campaigns' CHECK (scope_type IN ('all_campaigns','selected_campaigns')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','removed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS agency_members (
  id UUID PRIMARY KEY,
  agency_id UUID NOT NULL REFERENCES agencies(id),
  user_id UUID NOT NULL REFERENCES users(id),
  role TEXT NOT NULL CHECK (role IN ('agency_owner','agency_manager','agency_finance','agency_viewer')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','removed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (agency_id, user_id)
);

CREATE TABLE IF NOT EXISTS delegations (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  agency_id UUID NOT NULL REFERENCES agencies(id),
  role_ceiling TEXT NOT NULL CHECK (role_ceiling IN ('manager','finance','reviewer','viewer')),
  can_pay BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending','active','revoked')),
  granted_by UUID NOT NULL REFERENCES users(id),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS brand_profiles (
  workspace_id UUID PRIMARY KEY REFERENCES workspaces(id),
  website TEXT,
  linkedin_url TEXT,
  description TEXT,
  differentiator TEXT,
  tone_of_voice TEXT,
  guidelines TEXT,
  logo_file_id UUID,
  completion_steps INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS goals (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  title TEXT NOT NULL,
  kpi_name TEXT NOT NULL,
  baseline_value NUMERIC(18,4) NOT NULL DEFAULT 0,
  target_value NUMERIC(18,4) NOT NULL,
  deadline DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived')),
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. Creators, Socials, Usage-Rights Rates, Addresses & Under-18 (22.3, B.9.2)
-- ============================================================================
CREATE TABLE IF NOT EXISTS creator_profiles (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES users(id),
  short_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  country CHAR(2) NOT NULL DEFAULT 'PT',
  languages TEXT[] NOT NULL DEFAULT ARRAY['en'],
  niches TEXT[] NOT NULL DEFAULT '{}',
  skill_level TEXT NOT NULL DEFAULT 'intermediate' CHECK (skill_level IN ('emerging','intermediate','pro')),
  availability TEXT NOT NULL DEFAULT 'available' CHECK (availability IN ('available','busy','paused')),
  max_concurrent_jobs INT NOT NULL DEFAULT 3 CHECK (max_concurrent_jobs >= 1),
  portfolio_use_policy TEXT NOT NULL DEFAULT 'flexible' CHECK (portfolio_use_policy IN ('flexible','portfolio_required')),
  usage_rights_mode TEXT NOT NULL DEFAULT 'add_on' CHECK (usage_rights_mode IN ('included','add_on')),
  verification_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (verification_status IN ('draft','pending_review','changes_requested','approved','rejected','suspended')),
  payouts_active BOOLEAN NOT NULL DEFAULT false,
  stripe_account_id TEXT UNIQUE,
  verified_at TIMESTAMPTZ,
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS creator_social_profiles (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('tiktok','instagram','youtube','facebook','linkedin','x','pinterest','snapchat','other')),
  handle_encrypted BYTEA NOT NULL,
  url_encrypted BYTEA NOT NULL,
  follower_count INT,
  verified_by_staff BOOLEAN NOT NULL DEFAULT false,
  verified_by UUID REFERENCES users(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS creator_usage_rights_rates (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  right_kind TEXT NOT NULL CHECK (right_kind IN ('organic_social','paid_social','website','email','raw_footage','exclusivity')),
  offered BOOLEAN NOT NULL DEFAULT true,
  max_term TEXT NOT NULL DEFAULT '12m' CHECK (max_term IN ('3m','6m','12m','perpetual')),
  term TEXT NOT NULL CHECK (term IN ('3m','6m','12m','perpetual')),
  amount_minor BIGINT CHECK (amount_minor >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (creator_id, right_kind, term)
);

CREATE TABLE IF NOT EXISTS creator_private_addresses (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL UNIQUE REFERENCES creator_profiles(id) ON DELETE CASCADE,
  recipient_name_encrypted BYTEA NOT NULL,
  street_line1_encrypted BYTEA NOT NULL,
  street_line2_encrypted BYTEA,
  city_encrypted BYTEA NOT NULL,
  postal_code_encrypted BYTEA NOT NULL,
  country CHAR(2) NOT NULL,
  phone_encrypted BYTEA NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_18_blocklist (
  id UUID PRIMARY KEY,
  email_hmac CHAR(64),
  phone_hmac CHAR(64),
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('suspected','confirmed')),
  retain_until DATE NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_18_blocklist_handles (
  id UUID PRIMARY KEY,
  blocklist_id UUID NOT NULL REFERENCES under_18_blocklist(id) ON DELETE CASCADE,
  handle_hmac CHAR(64) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 5. Campaigns, Briefs, Matching Gate & Niche Equivalences (22.4, 22.5)
-- ============================================================================
CREATE TABLE IF NOT EXISTS niche_equivalences (
  niche_a TEXT NOT NULL,
  niche_b TEXT NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (niche_a, niche_b),
  CHECK (niche_a < niche_b)
);

CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  title TEXT NOT NULL,
  objective TEXT NOT NULL,
  target_niche TEXT NOT NULL,
  campaign_type TEXT NOT NULL DEFAULT 'one_time' CHECK (campaign_type IN ('one_time','recurring')),
  recurring_cycles INT CHECK (recurring_cycles IS NULL OR recurring_cycles >= 1),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','invite','managed')),
  payer_type TEXT NOT NULL DEFAULT 'brand' CHECK (payer_type IN ('brand','agency')),
  payer_agency_id UUID REFERENCES agencies(id),
  budget_per_creator_minor BIGINT NOT NULL CHECK (budget_per_creator_minor > 0),
  currency CHAR(3) NOT NULL DEFAULT 'EUR' CHECK (currency IN ('EUR','USD','GBP')),
  creator_slots INT NOT NULL DEFAULT 1 CHECK (creator_slots >= 1),
  revisions_included INT NOT NULL DEFAULT 1 CHECK (revisions_included >= 0),
  usage_rights TEXT[] NOT NULL DEFAULT ARRAY['organic_social'],
  usage_rights_term TEXT NOT NULL DEFAULT '12m' CHECK (usage_rights_term IN ('3m','6m','12m','perpetual')),
  portfolio_policy TEXT NOT NULL DEFAULT 'allowed' CHECK (portfolio_policy IN ('allowed','no_portfolio')),
  requires_shipping BOOLEAN NOT NULL DEFAULT false,
  deadline_tz TEXT NOT NULL DEFAULT 'Europe/Lisbon',
  application_deadline TIMESTAMPTZ,
  delivery_deadline TIMESTAMPTZ,
  brand_fee_minor BIGINT NOT NULL DEFAULT 2000,
  commission_bps INT NOT NULL DEFAULT 1500,
  dyna_brief_used BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
    'draft','awaiting_payment','open_for_applications','matching_in_progress',
    'creator_shortlisted','creator_selected','in_production','submitted_for_review',
    'revision_requested','approved','payment_released','completed','disputed','paused','cancelled'
  )),
  published_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES users(id),
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE VIEW v_active_campaigns AS
SELECT *
FROM campaigns
WHERE status IN (
  'awaiting_payment','open_for_applications','matching_in_progress',
  'creator_shortlisted','creator_selected','in_production',
  'submitted_for_review','revision_requested','approved'
);

CREATE TABLE IF NOT EXISTS brief_versions (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  version_no INT NOT NULL,
  sections JSONB NOT NULL,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, version_no)
);

CREATE TABLE IF NOT EXISTS campaign_slots (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  slot_index INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','filled','closed')),
  closed_by_brand BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, slot_index)
);

CREATE TABLE IF NOT EXISTS recommendations (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  campaign_id UUID REFERENCES campaigns(id),
  cross_niche BOOLEAN NOT NULL DEFAULT false,
  shown_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  acted_at TIMESTAMPTZ,
  acted_via TEXT CHECK (acted_via IS NULL OR acted_via = 'application')
);

CREATE TABLE IF NOT EXISTS applications (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  proposal_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending_staff_review' CHECK (status IN (
    'pending_staff_review','staff_approved','staff_declined','shortlisted','selected','rejected','withdrawn'
  )),
  usage_rights_fee_minor BIGINT NOT NULL DEFAULT 0,
  usage_rights_fee_currency CHAR(3) NOT NULL DEFAULT 'EUR',
  usage_rights_mode TEXT NOT NULL DEFAULT 'add_on' CHECK (usage_rights_mode IN ('included','add_on')),
  usage_rights_fee_locked_at TIMESTAMPTZ,
  cross_niche_recommendation_id UUID REFERENCES recommendations(id),
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, creator_id)
);
CREATE INDEX IF NOT EXISTS idx_applications_pending_staff
  ON applications (status) WHERE status = 'pending_staff_review';

CREATE TABLE IF NOT EXISTS campaign_invitations (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  by_staff BOOLEAN NOT NULL DEFAULT false,
  reason_for_brand TEXT,
  status TEXT NOT NULL DEFAULT 'pending_staff_review' CHECK (status IN (
    'pending_staff_review','sent','accepted','declined','staff_declined','expired'
  )),
  expires_at TIMESTAMPTZ,
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_invitations_pending_staff
  ON campaign_invitations (status) WHERE status = 'pending_staff_review';

CREATE TABLE IF NOT EXISTS matching_decisions (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  campaign_id UUID NOT NULL REFERENCES campaigns(id),
  creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  source_kind TEXT NOT NULL CHECK (source_kind IN ('application','invitation','managed_shortlist')),
  source_id UUID NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approve','decline')),
  reason_code TEXT NOT NULL,
  audit_reason TEXT NOT NULL,
  cross_niche_recommendation_id UUID REFERENCES recommendations(id),
  hard_filters_snapshot JSONB NOT NULL DEFAULT '{}',
  match_breakdown JSONB NOT NULL DEFAULT '{}',
  decided_by UUID NOT NULL REFERENCES users(id),
  undone_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 6. Jobs, Shipping, Submissions, Assets & Usage Rights (22.6, B.3.10)
-- ============================================================================
CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  campaign_id UUID NOT NULL REFERENCES campaigns(id),
  slot_id UUID NOT NULL REFERENCES campaign_slots(id),
  creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  budget_minor BIGINT NOT NULL CHECK (budget_minor > 0),
  usage_rights_fee_minor BIGINT NOT NULL DEFAULT 0 CHECK (usage_rights_fee_minor >= 0),
  usage_rights_mode TEXT NOT NULL DEFAULT 'add_on' CHECK (usage_rights_mode IN ('included','add_on')),
  commission_bps INT NOT NULL DEFAULT 1500,
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  revisions_used INT NOT NULL DEFAULT 0,
  revisions_included INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'awaiting_confirmation' CHECK (status IN (
    'awaiting_confirmation','awaiting_funding','in_production','submitted_for_review',
    'revision_requested','approved','approved_payment_pending','paid',
    'disputed','declined','expired','cancelled'
  )),
  confirmed_at TIMESTAMPTZ,
  production_started_at TIMESTAMPTZ,
  first_submitted_at TIMESTAMPTZ,
  delivery_deadline TIMESTAMPTZ,
  review_due_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  deadline_paused_at TIMESTAMPTZ,
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shipping_tasks (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  job_id UUID NOT NULL REFERENCES jobs(id),
  task_type TEXT NOT NULL DEFAULT 'initial' CHECK (task_type IN ('initial','replacement')),
  status TEXT NOT NULL DEFAULT 'quote_needed' CHECK (status IN (
    'quote_needed','quote_ready','ready_to_ship','shipped','delivered','incident','cancelled'
  )),
  carrier TEXT,
  tracking_number TEXT,
  tracking_url TEXT,
  quoted_cost_minor BIGINT CHECK (quoted_cost_minor IS NULL OR quoted_cost_minor >= 0),
  actual_cost_minor BIGINT CHECK (actual_cost_minor IS NULL OR actual_cost_minor >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  dynamisia_fault BOOLEAN NOT NULL DEFAULT false,
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  reveal_locked_after TIMESTAMPTZ,
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shipping_tasks_status_created ON shipping_tasks (status, created_at);

CREATE TABLE IF NOT EXISTS shipping_lines (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  shipping_task_id UUID NOT NULL REFERENCES shipping_tasks(id) ON DELETE CASCADE,
  line_kind TEXT NOT NULL CHECK (line_kind IN ('initial_quote','actual_adjustment','replacement_quote')),
  amount_minor BIGINT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  charged_to TEXT NOT NULL DEFAULT 'brand' CHECK (charged_to IN ('brand','dynamisia')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS submissions (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  version_no INT NOT NULL CHECK (version_no >= 1),
  notes TEXT NOT NULL DEFAULT '',
  decision TEXT CHECK (decision IN ('approved','revision_requested','rejected')),
  decided_by UUID REFERENCES users(id),
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (job_id, version_no)
);

CREATE TABLE IF NOT EXISTS files (
  id UUID PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id),
  creator_id UUID REFERENCES creator_profiles(id),
  bucket TEXT NOT NULL,
  object_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
  sha256 CHAR(64),
  malware_status TEXT NOT NULL DEFAULT 'pending' CHECK (malware_status IN ('pending','clean','infected','rejected')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','public_profile','staff_only')),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS approved_assets (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  campaign_id UUID NOT NULL REFERENCES campaigns(id),
  job_id UUID NOT NULL REFERENCES jobs(id),
  creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  file_id UUID NOT NULL REFERENCES files(id),
  format TEXT NOT NULL DEFAULT '9:16_video',
  hook_variant TEXT,
  download_count INT NOT NULL DEFAULT 0,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS usage_rights_agreements (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  asset_id UUID NOT NULL REFERENCES approved_assets(id) ON DELETE CASCADE,
  rights TEXT[] NOT NULL,
  term TEXT NOT NULL CHECK (term IN ('3m','6m','12m','perpetual')),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ,
  portfolio_allowed BOOLEAN NOT NULL DEFAULT true,
  fee_minor BIGINT NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 7. Money, 16-Account Double-Entry Ledger, Approvals & Reconciliation (B.4)
-- ============================================================================
CREATE TABLE IF NOT EXISTS milestones (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  campaign_id UUID NOT NULL REFERENCES campaigns(id),
  job_id UUID REFERENCES jobs(id),
  kind TEXT NOT NULL CHECK (kind IN ('m1','m2','m3','brand_fee','usage_rights','shipping_quote','shipping_adjustment','extra_revision')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','funded','on_hold','released','refunded')),
  funded_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ,
  stripe_payment_intent_id TEXT,
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS releases (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  job_id UUID NOT NULL UNIQUE REFERENCES jobs(id),
  gross_production_minor BIGINT NOT NULL,
  usage_rights_minor BIGINT NOT NULL DEFAULT 0,
  commission_minor BIGINT NOT NULL,
  creator_net_minor BIGINT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  released_by UUID NOT NULL REFERENCES users(id),
  stripe_transfer_id TEXT,
  status TEXT NOT NULL DEFAULT 'released' CHECK (status IN ('pending_payout','released','paid','blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS manual_payout_accounts (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL UNIQUE REFERENCES creator_profiles(id),
  holder_name_encrypted BYTEA NOT NULL,
  iban_or_account_encrypted BYTEA NOT NULL,
  last4 CHAR(4) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS manual_payouts (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  release_id UUID REFERENCES releases(id),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('ready','awaiting_second_approval','sent','settled','failed')),
  bank_reference TEXT,
  created_by UUID REFERENCES users(id),
  sent_at TIMESTAMPTZ,
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS invoice_sequences (
  entity TEXT NOT NULL,
  year INT NOT NULL,
  prefix TEXT NOT NULL DEFAULT 'DYN',
  next_number INT NOT NULL DEFAULT 1,
  PRIMARY KEY (entity, year)
);

CREATE TABLE IF NOT EXISTS fx_rates (
  id UUID PRIMARY KEY,
  base_currency CHAR(3) NOT NULL,
  quote_currency CHAR(3) NOT NULL,
  rate_micros BIGINT NOT NULL CHECK (rate_micros > 0),
  rate_numeric NUMERIC(18,8) NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_fx_rates_pair_fetched ON fx_rates (base_currency, quote_currency, fetched_at DESC);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY,
  entry_group_id UUID NOT NULL,
  template_code TEXT NOT NULL CHECK (template_code IN (
    'T-01','T-02','T-03','T-04','T-05','T-06','T-07','T-08','T-09',
    'T-10','T-11','T-11b','T-12','T-13','T-14a','T-14b','T-15','T-16','T-17','T-18','T-99'
  )),
  account_code INT NOT NULL,
  account TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('debit','credit')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency CHAR(3) NOT NULL CHECK (currency IN ('EUR','USD','GBP')),
  workspace_id UUID REFERENCES workspaces(id),
  job_id UUID REFERENCES jobs(id),
  ref_type TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (account_code = 1100 AND account = 'processor_clearing') OR
    (account_code = 1200 AND account = 'bank_operating') OR
    (account_code = 2100 AND account = 'payer_funds_held') OR
    (account_code = 2110 AND account = 'managed_fund_unallocated') OR
    (account_code = 2120 AND account = 'managed_fund_allocated') OR
    (account_code = 2200 AND account = 'brand_fee_deferred') OR
    (account_code = 2300 AND account = 'creator_payable') OR
    (account_code = 2310 AND account = 'manual_payout_clearing') OR
    (account_code = 2400 AND account = 'refunds_payable') OR
    (account_code = 2500 AND account = 'shipping_prepaid') OR
    (account_code = 4100 AND account = 'platform_fee_revenue') OR
    (account_code = 4200 AND account = 'platform_commission_revenue') OR
    (account_code = 5100 AND account = 'processor_fees') OR
    (account_code = 5200 AND account = 'shipping_cost_absorbed') OR
    (account_code = 5250 AND account = 'chargeback_losses') OR
    (account_code = 5300 AND account = 'fx_gain_loss')
  )
);
CREATE INDEX IF NOT EXISTS idx_ledger_group_currency ON ledger_entries (entry_group_id, currency);

CREATE OR REPLACE FUNCTION fn_ledger_check_balanced() RETURNS TRIGGER AS $$
DECLARE
  v_imbalance BIGINT;
BEGIN
  SELECT COALESCE(SUM(CASE WHEN direction = 'debit' THEN amount_minor ELSE -amount_minor END), 0)
    INTO v_imbalance
  FROM ledger_entries
  WHERE entry_group_id = NEW.entry_group_id AND currency = NEW.currency;

  IF v_imbalance <> 0 THEN
    RAISE EXCEPTION 'Unbalanced ledger entry_group_id % for currency %: delta %',
      NEW.entry_group_id, NEW.currency, v_imbalance
      USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ledger_balanced ON ledger_entries;
CREATE CONSTRAINT TRIGGER trg_ledger_balanced
  AFTER INSERT ON ledger_entries
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_ledger_check_balanced();

CREATE OR REPLACE FUNCTION fn_append_only_guard() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only; UPDATE and DELETE are forbidden', TG_TABLE_NAME
    USING ERRCODE = '55000';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ledger_immutable ON ledger_entries;
CREATE TRIGGER trg_ledger_immutable
  BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION fn_append_only_guard();

CREATE TABLE IF NOT EXISTS approval_requests (
  id UUID PRIMARY KEY,
  action_kind TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  amount_minor BIGINT,
  currency CHAR(3),
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired')),
  created_by UUID NOT NULL REFERENCES users(id),
  approved_by UUID REFERENCES users(id),
  decision_reason TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (approved_by IS NULL OR approved_by <> created_by)
);
CREATE INDEX IF NOT EXISTS idx_approval_requests_status_created ON approval_requests (status, created_at);

CREATE TABLE IF NOT EXISTS reconciliation_runs (
  id UUID PRIMARY KEY,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  scope TEXT NOT NULL CHECK (scope IN ('hourly','daily_full','on_demand')),
  balanced BOOLEAN NOT NULL,
  discrepancy_count INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reconciliation_failures (
  id UUID PRIMARY KEY,
  run_id UUID NOT NULL REFERENCES reconciliation_runs(id) ON DELETE CASCADE,
  check_code TEXT NOT NULL CHECK (check_code IN ('R-01','R-02','R-03','R-04','R-05','R-06','R-07','R-08','R-09')),
  currency CHAR(3) NOT NULL,
  ref_type TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  expected_minor BIGINT NOT NULL,
  actual_minor BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  resolved_by UUID REFERENCES users(id),
  resolution_note TEXT,
  resolved_at TIMESTAMPTZ
);

-- ============================================================================
-- 8. Messaging, Masking, Support, Disputes & Trust/Safety (22.8, B.3.9..11)
-- ============================================================================
CREATE TABLE IF NOT EXISTS threads (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  kind TEXT NOT NULL CHECK (kind IN ('job','staff_relay','workspace')),
  job_id UUID REFERENCES jobs(id),
  application_id UUID REFERENCES applications(id),
  is_locked BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  thread_id UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id),
  body_masked TEXT NOT NULL,
  is_internal_note BOOLEAN NOT NULL DEFAULT false,
  hidden_by_staff BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS masking_events (
  id UUID PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id),
  sender_id UUID NOT NULL REFERENCES users(id),
  thread_id UUID REFERENCES threads(id),
  surface TEXT NOT NULL,
  detected_kinds TEXT[] NOT NULL,
  original_text_encrypted BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id UUID PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id),
  requester_id UUID NOT NULL REFERENCES users(id),
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','pending_customer','resolved','closed')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  first_reply_due_at TIMESTAMPTZ NOT NULL,
  first_replied_at TIMESTAMPTZ,
  assigned_staff_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS disputes (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  job_id UUID NOT NULL UNIQUE REFERENCES jobs(id),
  opened_by UUID NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','proposed','contested','resolved','closed')),
  funded_minor BIGINT NOT NULL CHECK (funded_minor >= 0),
  creator_gross_minor BIGINT,
  refund_minor BIGINT,
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  first_handler_id UUID REFERENCES users(id),
  finance_confirmer_id UUID REFERENCES users(id),
  second_reviewer_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    creator_gross_minor IS NULL OR refund_minor IS NULL
    OR (creator_gross_minor + refund_minor = funded_minor)
  )
);

CREATE TABLE IF NOT EXISTS safety_cases (
  id UUID PRIMARY KEY,
  subject_user_id UUID NOT NULL REFERENCES users(id),
  severity TEXT NOT NULL DEFAULT 'low' CHECK (severity IN ('low','medium','high','critical')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','investigating','actioned','dismissed','closed')),
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 9. Immutable Hash-Chained Audit Log, Reveals, Config & Editable Copy CMS
-- ============================================================================
CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY,
  event_date DATE NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  seq_in_day BIGINT NOT NULL,
  actor_user_id UUID REFERENCES users(id),
  actor_roles_snapshot TEXT[] NOT NULL DEFAULT '{}',
  process_name TEXT,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason_code TEXT,
  audit_reason TEXT,
  before_state JSONB,
  after_state JSONB,
  prev_hash CHAR(64) NOT NULL,
  row_hash CHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event_date, seq_in_day)
);
CREATE INDEX IF NOT EXISTS idx_audit_target ON audit_events (target_type, target_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_events (actor_user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_events (action, created_at);

DROP TRIGGER IF EXISTS trg_audit_immutable ON audit_events;
CREATE TRIGGER trg_audit_immutable
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION fn_append_only_guard();

CREATE TABLE IF NOT EXISTS audit_export_manifests (
  export_date DATE PRIMARY KEY,
  object_path TEXT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  row_count BIGINT NOT NULL,
  chain_head_hash CHAR(64) NOT NULL,
  signature_hex TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sensitive_reveals (
  id UUID PRIMARY KEY,
  staff_user_id UUID NOT NULL REFERENCES users(id),
  target_user_id UUID REFERENCES users(id),
  target_type TEXT NOT NULL,
  target_id UUID NOT NULL,
  field_group TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  audit_reason TEXT NOT NULL,
  suppress_creator_notice BOOLEAN NOT NULL DEFAULT false,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS config_releases (
  id UUID PRIMARY KEY,
  release_number INT NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  rolled_back_from_release_id UUID REFERENCES config_releases(id),
  effective_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS config_versions (
  id UUID PRIMARY KEY,
  release_id UUID NOT NULL REFERENCES config_releases(id),
  key TEXT NOT NULL,
  value JSONB NOT NULL,
  updated_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feature_flags (
  key TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT false,
  rollout_percentage INT NOT NULL DEFAULT 100 CHECK (rollout_percentage BETWEEN 0 AND 100),
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content_strings (
  key TEXT PRIMARY KEY,
  surface TEXT NOT NULL CHECK (surface IN ('screen','email','notification','option_list','legal')),
  description TEXT NOT NULL,
  max_length INT,
  placeholders TEXT[] NOT NULL DEFAULT '{}',
  sensitive BOOLEAN NOT NULL DEFAULT false,
  glossary_terms TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content_releases (
  id UUID PRIMARY KEY,
  release_number INT NOT NULL UNIQUE,
  author_id UUID NOT NULL REFERENCES users(id),
  approver_id UUID REFERENCES users(id),
  reason TEXT NOT NULL,
  rolled_back_from_id UUID REFERENCES content_releases(id),
  published_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content_string_versions (
  id UUID PRIMARY KEY,
  content_key TEXT NOT NULL REFERENCES content_strings(key) ON DELETE CASCADE,
  locale TEXT NOT NULL DEFAULT 'en',
  value TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','ai_draft','checked','published','retired')),
  source TEXT NOT NULL DEFAULT 'staff' CHECK (source IN ('staff','dyna')),
  author_id UUID REFERENCES users(id),
  approved_by UUID REFERENCES users(id),
  release_id UUID REFERENCES content_releases(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS glossary_terms (
  term TEXT NOT NULL,
  locale TEXT NOT NULL,
  approved_value TEXT NOT NULL,
  do_not_translate BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (term, locale)
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  scope TEXT NOT NULL,
  idem_key TEXT NOT NULL,
  request_hash CHAR(64) NOT NULL,
  http_status INT NOT NULL,
  response_body JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (scope, idem_key)
);

CREATE TABLE IF NOT EXISTS outbox_messages (
  id UUID PRIMARY KEY,
  dedupe_key TEXT UNIQUE,
  channel TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','dispatched','failed')),
  attempts INT NOT NULL DEFAULT 0,
  available_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  dispatched_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  code TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  deep_link TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 10. Content Results, Product Events, 510-Metric Catalogue & Daily Review
-- ============================================================================
CREATE TABLE IF NOT EXISTS results_imports (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  file_id UUID REFERENCES files(id),
  template TEXT NOT NULL CHECK (template IN ('meta','tiktok','dynamisia')),
  rows_matched INT NOT NULL DEFAULT 0,
  rows_unmatched INT NOT NULL DEFAULT 0,
  rows_invalid INT NOT NULL DEFAULT 0,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS asset_publications (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  asset_id UUID NOT NULL REFERENCES approved_assets(id),
  platform TEXT NOT NULL CHECK (platform IN ('tiktok','instagram','facebook','youtube','linkedin','x','pinterest','snapchat','website','email','other')),
  placement TEXT NOT NULL CHECK (placement IN ('organic','paid','website','email')),
  url TEXT,
  external_id TEXT,
  published_at DATE NOT NULL,
  notes TEXT,
  created_by UUID NOT NULL REFERENCES users(id),
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (placement = 'paid' OR url IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_asset_publications_wsp_asset ON asset_publications (workspace_id, asset_id);

CREATE TABLE IF NOT EXISTS asset_results (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  publication_id UUID NOT NULL REFERENCES asset_publications(id) ON DELETE CASCADE,
  as_of_date DATE NOT NULL,
  views BIGINT CHECK (views IS NULL OR views >= 0),
  reach BIGINT CHECK (reach IS NULL OR reach >= 0),
  likes BIGINT CHECK (likes IS NULL OR likes >= 0),
  comments BIGINT CHECK (comments IS NULL OR comments >= 0),
  shares BIGINT CHECK (shares IS NULL OR shares >= 0),
  saves BIGINT CHECK (saves IS NULL OR saves >= 0),
  three_second_views BIGINT CHECK (three_second_views IS NULL OR three_second_views >= 0),
  complete_views BIGINT CHECK (complete_views IS NULL OR complete_views >= 0),
  avg_watch_seconds NUMERIC(8,2) CHECK (avg_watch_seconds IS NULL OR avg_watch_seconds >= 0),
  follows_gained BIGINT CHECK (follows_gained IS NULL OR follows_gained >= 0),
  link_clicks BIGINT CHECK (link_clicks IS NULL OR link_clicks >= 0),
  impressions BIGINT CHECK (impressions IS NULL OR impressions >= 0),
  video_plays_3s BIGINT CHECK (video_plays_3s IS NULL OR video_plays_3s >= 0),
  clicks BIGINT CHECK (clicks IS NULL OR clicks >= 0),
  spend_minor BIGINT CHECK (spend_minor IS NULL OR spend_minor >= 0),
  conversions BIGINT CHECK (conversions IS NULL OR conversions >= 0),
  conversion_name TEXT,
  conversion_value_minor BIGINT CHECK (conversion_value_minor IS NULL OR conversion_value_minor >= 0),
  currency CHAR(3),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','csv_import','integration')),
  import_id UUID REFERENCES results_imports(id),
  proof_file_id UUID REFERENCES files(id),
  shared_organic BOOLEAN NOT NULL DEFAULT true,
  shared_ads BOOLEAN NOT NULL DEFAULT false,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (likes IS NULL OR views IS NULL OR likes <= views),
  CHECK (comments IS NULL OR views IS NULL OR comments <= views),
  CHECK (complete_views IS NULL OR views IS NULL OR complete_views <= views),
  CHECK (clicks IS NULL OR impressions IS NULL OR clicks <= impressions),
  CHECK ((spend_minor IS NULL AND conversion_value_minor IS NULL) OR currency IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_asset_results_pub_date ON asset_results (publication_id, as_of_date DESC);

CREATE TABLE IF NOT EXISTS product_events (
  id UUID PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  event_name TEXT NOT NULL,
  actor_pseudo_id CHAR(64) NOT NULL,
  role TEXT,
  workspace_pseudo_id CHAR(64),
  campaign_id UUID,
  device_type TEXT CHECK (device_type IS NULL OR device_type IN ('desktop','tablet','mobile')),
  properties JSONB NOT NULL DEFAULT '{}'
);

-- Master seed source: docs/dynamisia_metric_catalogue_510.xlsx (510 rows)
CREATE TABLE IF NOT EXISTS metric_definitions (
  metric_key TEXT PRIMARY KEY,
  catalogue_id TEXT NOT NULL UNIQUE CHECK (catalogue_id ~ '^M-[0-9]{3}$'),
  name TEXT NOT NULL,
  domain TEXT NOT NULL CHECK (domain IN (
    'liquidity','creative_results','retention_and_economics','matching','brands',
    'creators','production_and_review_sla','money','content_performance',
    'funnel_drop_offs','community_ai_safety_and_support'
  )),
  definition TEXT NOT NULL,
  formula_text TEXT,
  sql_view_name TEXT NOT NULL UNIQUE CHECK (sql_view_name = 'v_kpi_' || metric_key),
  unit TEXT NOT NULL CHECK (unit IN ('%','count','money','hours','ratio','days','score','seconds')),
  grain TEXT NOT NULL CHECK (grain IN ('live','day','week','month')),
  phase TEXT NOT NULL CHECK (phase IN ('pilot','after_pilot','when_the_feature_exists')),
  source TEXT NOT NULL CHECK (source IN ('north_star','main_kpi','catalogue')),
  daily_review_group TEXT CHECK (daily_review_group IN (
    '1_brands','2_creators','3_matching','4_production',
    '5_quality','6_content_performance','7_money','8_trust_support'
  )),
  target NUMERIC(18,4),
  target_label TEXT,
  amber_threshold NUMERIC(18,4),
  red_threshold NUMERIC(18,4),
  direction TEXT NOT NULL CHECK (direction IN ('higher','lower','monitor')),
  customer_audience TEXT NOT NULL CHECK (customer_audience IN ('staff_only','brand','creator','both')),
  allowed_filters TEXT[] NOT NULL DEFAULT '{}' CHECK (allowed_filters <@ ARRAY[
    'date_range','country','currency','niche','objective',
    'campaign_type','payer_type','budget_mode','workspace_size'
  ]),
  owner_role TEXT NOT NULL CHECK (owner_role IN ('super_admin','operations','finance','support','trust_safety','account_manager')),
  visibility_roles TEXT[] NOT NULL CHECK (visibility_roles <@ ARRAY[
    'super_admin','operations','finance','support','trust_safety','account_manager'
  ]),
  version INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('draft','live','retired')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE VIEW v_kpi_active_campaigns AS
SELECT
  CURRENT_DATE AS metric_date,
  COUNT(*)::NUMERIC(18,4) AS value,
  COUNT(*)::NUMERIC(18,4) AS numerator,
  1::NUMERIC(18,4) AS denominator,
  COUNT(*)::BIGINT AS sample_size,
  NULL::CHAR(3) AS currency
FROM v_active_campaigns;

CREATE TABLE IF NOT EXISTS pilot_daily_snapshots (
  id UUID PRIMARY KEY,
  snapshot_date DATE NOT NULL,
  metric_key TEXT NOT NULL REFERENCES metric_definitions(metric_key),
  value NUMERIC(18,4),
  numerator NUMERIC(18,4),
  denominator NUMERIC(18,4),
  sample_size BIGINT NOT NULL DEFAULT 0,
  currency CHAR(3),
  status TEXT NOT NULL CHECK (status IN ('green','amber','red','monitor','not_computed')),
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (snapshot_date, metric_key, currency)
);

CREATE TABLE IF NOT EXISTS pilot_review_entries (
  id UUID PRIMARY KEY,
  entry_date DATE NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('note','decision','action','reviewed','weekly_summary')),
  body TEXT NOT NULL DEFAULT '',
  metric_key TEXT REFERENCES metric_definitions(metric_key),
  linked_record_type TEXT,
  linked_record_id UUID,
  owner_staff_id UUID REFERENCES users(id),
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','done')),
  created_by UUID REFERENCES users(id),
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pilot_review_singleton
  ON pilot_review_entries (entry_date, kind) WHERE kind IN ('reviewed','weekly_summary');
CREATE INDEX IF NOT EXISTS idx_pilot_review_open_actions
  ON pilot_review_entries (status, due_date) WHERE kind = 'action' AND status = 'open';

-- ============================================================================
-- 11. Row-Level Security (Section 3.10 & Back Office AM Scoping)
-- ============================================================================
CREATE OR REPLACE FUNCTION app_am_allowed_workspace_ids(p_staff_uid UUID)
RETURNS TABLE(workspace_id UUID) AS $$
  SELECT id FROM workspaces WHERE account_manager_id = p_staff_uid
  UNION
  SELECT d.workspace_id
  FROM delegations d
  JOIN agencies a ON a.id = d.agency_id
  WHERE a.account_manager_id = p_staff_uid AND d.status = 'active';
$$ LANGUAGE sql STABLE;

ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_results ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN
    DROP POLICY IF EXISTS pol_app_workspaces ON workspaces;
    CREATE POLICY pol_app_workspaces ON workspaces
      FOR ALL TO app
      USING (id = NULLIF(current_setting('app.workspace_id', true), '')::uuid);

    DROP POLICY IF EXISTS pol_app_campaigns ON campaigns;
    CREATE POLICY pol_app_campaigns ON campaigns
      FOR ALL TO app
      USING (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid);

    DROP POLICY IF EXISTS pol_app_jobs ON jobs;
    CREATE POLICY pol_app_jobs ON jobs
      FOR ALL TO app
      USING (
        workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
        OR creator_id = NULLIF(current_setting('app.creator_id', true), '')::uuid
      );

    DROP POLICY IF EXISTS pol_app_publications ON asset_publications;
    CREATE POLICY pol_app_publications ON asset_publications
      FOR ALL TO app
      USING (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid);

    DROP POLICY IF EXISTS pol_app_results ON asset_results;
    CREATE POLICY pol_app_results ON asset_results
      FOR ALL TO app
      USING (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid);

    GRANT USAGE ON SCHEMA public TO app;
    GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO app;
    REVOKE UPDATE, DELETE, TRUNCATE ON audit_events, ledger_entries FROM app;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    DROP POLICY IF EXISTS pol_staff_admin_workspaces ON workspaces;
    CREATE POLICY pol_staff_admin_workspaces ON workspaces
      FOR ALL TO staff_admin
      USING (
        current_setting('app.staff_am_scoped', true) <> 'true'
        OR id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      );

    DROP POLICY IF EXISTS pol_staff_admin_campaigns ON campaigns;
    CREATE POLICY pol_staff_admin_campaigns ON campaigns
      FOR ALL TO staff_admin
      USING (
        current_setting('app.staff_am_scoped', true) <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      );

    DROP POLICY IF EXISTS pol_staff_admin_jobs ON jobs;
    CREATE POLICY pol_staff_admin_jobs ON jobs
      FOR ALL TO staff_admin
      USING (
        current_setting('app.staff_am_scoped', true) <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      );

    GRANT USAGE ON SCHEMA public TO staff_admin;
    GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO staff_admin;
    REVOKE UPDATE, DELETE, TRUNCATE ON audit_events, ledger_entries FROM staff_admin;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
    GRANT USAGE ON SCHEMA public TO worker;
    GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO worker;
    REVOKE UPDATE, DELETE, TRUNCATE ON audit_events, ledger_entries FROM worker;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
    GRANT USAGE ON SCHEMA public TO readonly;
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly;
    REVOKE SELECT ON creator_private_addresses, manual_payout_accounts, under_18_blocklist, under_18_blocklist_handles, auth_action_tokens, user_recovery_codes FROM readonly;
  END IF;
END $$;
