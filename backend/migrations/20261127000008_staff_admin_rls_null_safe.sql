-- Null-safe staff_admin RLS policies for Cloud SQL least-privilege connections
-- When `app.staff_am_scoped` has not been SET in a session, `current_setting('app.staff_am_scoped', true)`
-- returns NULL in PostgreSQL (`NULL <> 'true'` evaluates to UNKNOWN/false in RLS USING predicates).
-- Wrapping with COALESCE(..., 'false') ensures unscoped staff roles (`super_admin`, `operations`,
-- `finance`, `support`, `trust_safety`) read/write workspace-owned rows while AM-scoped sessions
-- (`app.staff_am_scoped = 'true'`) remain strictly filtered by `app_am_allowed_workspace_ids(...)`.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    DROP POLICY IF EXISTS pol_staff_admin_workspaces ON workspaces;
    CREATE POLICY pol_staff_admin_workspaces ON workspaces
      FOR ALL TO staff_admin
      USING (
        COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
        OR id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      )
      WITH CHECK (
        COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
        OR id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      );

    DROP POLICY IF EXISTS pol_staff_admin_campaigns ON campaigns;
    CREATE POLICY pol_staff_admin_campaigns ON campaigns
      FOR ALL TO staff_admin
      USING (
        COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      )
      WITH CHECK (
        COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      );

    DROP POLICY IF EXISTS pol_staff_admin_jobs ON jobs;
    CREATE POLICY pol_staff_admin_jobs ON jobs
      FOR ALL TO staff_admin
      USING (
        COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      )
      WITH CHECK (
        COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      );

    DROP POLICY IF EXISTS pol_staff_admin_publications ON asset_publications;
    CREATE POLICY pol_staff_admin_publications ON asset_publications
      FOR ALL TO staff_admin
      USING (
        COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      )
      WITH CHECK (
        COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      );

    DROP POLICY IF EXISTS pol_staff_admin_results ON asset_results;
    CREATE POLICY pol_staff_admin_results ON asset_results
      FOR ALL TO staff_admin
      USING (
        COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      )
      WITH CHECK (
        COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
        OR workspace_id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
      );
  END IF;
END $$;
