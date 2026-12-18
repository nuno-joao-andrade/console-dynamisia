-- Complete Platform Domains Migration (v2.0 Product Spec + v2.6 Back Office Spec)
-- Materializes Brand settings/budgets, Saved Creators, Saved Briefs, Timestamped Revision Requests,
-- Sequential Invoices & Credit Notes, Help Guide Articles, Ticket Replies (incl. internal whisper notes),
-- Staff Broadcasts, GDPR Data Subject Requests, Creator 48h Onboarding Submissions, and staff_admin RLS policies.

CREATE TABLE IF NOT EXISTS brand_monthly_budgets (
  workspace_id UUID PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  monthly_budget_minor BIGINT NOT NULL DEFAULT 150000 CHECK (monthly_budget_minor >= 0),
  approval_workflow TEXT NOT NULL DEFAULT 'single_approver' CHECK (approval_workflow IN ('single_approver','two_step','dynamisia_precheck')),
  vat_number TEXT NOT NULL DEFAULT '',
  legal_entity_name TEXT NOT NULL DEFAULT '',
  billing_address TEXT NOT NULL DEFAULT '',
  positioning_statement TEXT NOT NULL DEFAULT '',
  product_summary TEXT NOT NULL DEFAULT '',
  target_audience TEXT NOT NULL DEFAULT '',
  monthly_assets_target INT NOT NULL DEFAULT 6,
  monthly_hooks_target INT NOT NULL DEFAULT 12,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS saved_creators (
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, creator_id)
);

CREATE TABLE IF NOT EXISTS saved_opportunities (
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (creator_id, campaign_id)
);

CREATE TABLE IF NOT EXISTS revision_requests (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  submission_id UUID REFERENCES submissions(id) ON DELETE SET NULL,
  round_no INT NOT NULL DEFAULT 1 CHECK (round_no >= 1),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_revision_requests_job ON revision_requests (job_id, round_no DESC);

CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY,
  invoice_number TEXT NOT NULL UNIQUE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE SET NULL,
  agency_id UUID REFERENCES agencies(id) ON DELETE SET NULL,
  kind TEXT NOT NULL DEFAULT 'invoice' CHECK (kind IN ('invoice','credit_note')),
  subtotal_minor BIGINT NOT NULL,
  tax_minor BIGINT NOT NULL DEFAULT 0,
  total_minor BIGINT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'EUR' CHECK (currency IN ('EUR','USD','GBP')),
  status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('issued','paid','void','credited')),
  items_summary TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_invoices_workspace ON invoices (workspace_id, issued_at DESC);

CREATE TABLE IF NOT EXISTS help_articles (
  id UUID PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  locale TEXT NOT NULL DEFAULT 'en',
  category TEXT NOT NULL CHECK (category IN ('brands','agencies','creators','payments','account')),
  audience TEXT NOT NULL DEFAULT 'public' CHECK (audience IN ('public','brands','agencies','creators','staff')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  body_markdown TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft','published','archived')),
  helpful_yes INT NOT NULL DEFAULT 0,
  helpful_no INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ticket_replies (
  id UUID PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES users(id),
  is_internal_note BOOLEAN NOT NULL DEFAULT false,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ticket_replies_ticket ON ticket_replies (ticket_id, created_at ASC);

CREATE TABLE IF NOT EXISTS broadcasts (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience_filter TEXT NOT NULL DEFAULT 'all_creators',
  recipient_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'scheduled_5m_undo' CHECK (status IN ('scheduled_5m_undo','sent','withdrawn')),
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '5 minutes'),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS data_subject_requests (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  request_type TEXT NOT NULL CHECK (request_type IN ('export','deletion','correction','restriction')),
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','in_progress','blocked','completed')),
  blockers JSONB NOT NULL DEFAULT '[]'::jsonb,
  due_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days'),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS creator_onboarding_submissions (
  creator_id UUID PRIMARY KEY REFERENCES creator_profiles(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  video_filename TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  rubric_score INT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','approved','changes_requested')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    DROP POLICY IF EXISTS pol_staff_admin_publications ON asset_publications;
    CREATE POLICY pol_staff_admin_publications ON asset_publications
      FOR ALL TO staff_admin
      USING (
        current_setting('app.staff_am_scoped', true) <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      );

    DROP POLICY IF EXISTS pol_staff_admin_results ON asset_results;
    CREATE POLICY pol_staff_admin_results ON asset_results
      FOR ALL TO staff_admin
      USING (
        current_setting('app.staff_am_scoped', true) <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      );

    GRANT SELECT, INSERT, UPDATE, DELETE ON
      brand_monthly_budgets, saved_creators, saved_opportunities, revision_requests,
      invoices, help_articles, ticket_replies, broadcasts, data_subject_requests,
      creator_onboarding_submissions
    TO staff_admin;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      brand_monthly_budgets, saved_creators, saved_opportunities, revision_requests,
      invoices, help_articles, ticket_replies, broadcasts, data_subject_requests,
      creator_onboarding_submissions
    TO app;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      brand_monthly_budgets, saved_creators, saved_opportunities, revision_requests,
      invoices, help_articles, ticket_replies, broadcasts, data_subject_requests,
      creator_onboarding_submissions
    TO worker;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
    GRANT SELECT ON
      brand_monthly_budgets, saved_creators, saved_opportunities, revision_requests,
      invoices, help_articles, ticket_replies, broadcasts, data_subject_requests,
      creator_onboarding_submissions
    TO readonly;
  END IF;
END $$;
