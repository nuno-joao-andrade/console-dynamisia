-- Cloud SQL least-privilege role grants and RLS session-fallback alignment
-- Ensures views/tables added in 000002..000004 are accessible to runtime roles
-- (`app`, `staff_admin`, `worker`, `readonly`) when migrations run under `migrator`.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
    DROP POLICY IF EXISTS pol_worker_workspaces ON workspaces;
    CREATE POLICY pol_worker_workspaces ON workspaces
      FOR ALL TO worker USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS pol_worker_campaigns ON campaigns;
    CREATE POLICY pol_worker_campaigns ON campaigns
      FOR ALL TO worker USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS pol_worker_jobs ON jobs;
    CREATE POLICY pol_worker_jobs ON jobs
      FOR ALL TO worker USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS pol_worker_publications ON asset_publications;
    CREATE POLICY pol_worker_publications ON asset_publications
      FOR ALL TO worker USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS pol_worker_results ON asset_results;
    CREATE POLICY pol_worker_results ON asset_results
      FOR ALL TO worker USING (true) WITH CHECK (true);

    GRANT USAGE ON SCHEMA public TO worker;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO worker;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO worker;
    REVOKE UPDATE, DELETE, TRUNCATE ON audit_events, ledger_entries FROM worker;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN
    DROP POLICY IF EXISTS pol_app_workspaces ON workspaces;
    CREATE POLICY pol_app_workspaces ON workspaces
      FOR ALL TO app
      USING (
        NULLIF(current_setting('app.workspace_id', true), '') IS NULL
        OR id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
      )
      WITH CHECK (
        NULLIF(current_setting('app.workspace_id', true), '') IS NULL
        OR id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
      );

    DROP POLICY IF EXISTS pol_app_campaigns ON campaigns;
    CREATE POLICY pol_app_campaigns ON campaigns
      FOR ALL TO app
      USING (
        NULLIF(current_setting('app.workspace_id', true), '') IS NULL
        OR workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
        OR status = 'open_for_applications'
      )
      WITH CHECK (
        NULLIF(current_setting('app.workspace_id', true), '') IS NULL
        OR workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
      );

    DROP POLICY IF EXISTS pol_app_jobs ON jobs;
    CREATE POLICY pol_app_jobs ON jobs
      FOR ALL TO app
      USING (
        (
          NULLIF(current_setting('app.workspace_id', true), '') IS NULL
          AND NULLIF(current_setting('app.creator_id', true), '') IS NULL
        )
        OR workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
        OR creator_id = NULLIF(current_setting('app.creator_id', true), '')::uuid
      )
      WITH CHECK (
        NULLIF(current_setting('app.workspace_id', true), '') IS NULL
        OR workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
      );

    DROP POLICY IF EXISTS pol_app_publications ON asset_publications;
    CREATE POLICY pol_app_publications ON asset_publications
      FOR ALL TO app
      USING (
        NULLIF(current_setting('app.workspace_id', true), '') IS NULL
        OR workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
      )
      WITH CHECK (
        NULLIF(current_setting('app.workspace_id', true), '') IS NULL
        OR workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
      );

    DROP POLICY IF EXISTS pol_app_results ON asset_results;
    CREATE POLICY pol_app_results ON asset_results
      FOR ALL TO app
      USING (
        NULLIF(current_setting('app.workspace_id', true), '') IS NULL
        OR workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
      )
      WITH CHECK (
        NULLIF(current_setting('app.workspace_id', true), '') IS NULL
        OR workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
      );

    GRANT USAGE ON SCHEMA public TO app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app;
    REVOKE UPDATE, DELETE, TRUNCATE ON audit_events, ledger_entries FROM app;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    GRANT USAGE ON SCHEMA public TO staff_admin;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO staff_admin;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO staff_admin;
    REVOKE UPDATE, DELETE, TRUNCATE ON audit_events, ledger_entries FROM staff_admin;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
    GRANT USAGE ON SCHEMA public TO readonly;
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly;
    REVOKE SELECT ON creator_private_addresses, manual_payout_accounts, under_18_blocklist, under_18_blocklist_handles, auth_action_tokens, user_recovery_codes, local_user_credentials FROM readonly;
  END IF;
END $$;
