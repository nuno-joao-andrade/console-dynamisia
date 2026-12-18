# Dynamisia (`portal-dyna-dev`) - Complete Data Structures Reference (`v2.1` + `v2.7`)

Authoritative production data-structure specification unifying:
- **Product Specification (`v2.1`, 2 December 2026):** [dynamisia-product-spec_v2.1.md](file:///home/nja/projects/laura/project/corrections_v2/dynamisia-product-spec_v2.1.md) (`D-01..D-67`, `B1..B8`, Part 3.10 Tenancy, Part 11 Money, Part 12.3 Content Results, Part 22 `22.0`..`22.15`, Part 23 State Machines, Part 25.8 Editable Product Text, Part 27.4..27.6 Metric Catalogue)
- **Back Office Specification (`v2.7`, 2 December 2026):** [dynamisia_back_office_spec_v2.7.md](file:///home/nja/projects/laura/project/corrections_v2/dynamisia_back_office_spec_v2.7.md) (`FD-01..FD-36`, Part B.1 6-Role Staff RBAC & Reveals, Part B.3.2a Matching Board `R1..R17`, Part B.3.7a Campaign Review, Part B.3.24 Usage & Engagement, Part B.3.25 Team Insights & Nudges, Part B.4/B.5 16-Account Ledger, Part B.6.5 530-Metric 11-Group Registry)
- **Technical Specifications (`v1.7`, 7 December 2026):** [portal-dyna-dev-technical-spec.md](file:///home/nja/projects/laura/project/portal-dyna-dev-technical-spec.md) and [portal-dyna-dev-backoffice-technical-spec.md](file:///home/nja/projects/laura/project/portal-dyna-dev-backoffice-technical-spec.md) (`v1.5`, Cloud SQL for PostgreSQL 16 + RLS, Cloud Firestore, Memorystore for Valkey, Cloud Storage + locked `audit-archive` bucket, Cloud Armor WAF, Dynamisia MCP Server, Rust Domain/API Read Models)
- **Master Metric Catalogue (`530` metrics):** [dynamisia_metric_groups_530.csv](file:///home/nja/projects/laura/project/corrections/dynamisia_metric_groups_530.csv) & [docs/dynamisia_metric_catalogue_510.xlsx](file:///home/nja/projects/laura/project/docs/dynamisia_metric_catalogue_510.xlsx) (authoritative master seed for all 530 metrics `M-001..M-530` across 11 colour-coded groups, 12 domains, 53 daily review metrics across 9 groups, and customer-facing metrics)
- **Interactive Reference Mockup (`v16`):** [index.html](file:///home/nja/projects/laura/project/frontend_mock/index.html) (`localStorage` key `dynamisia-mvp-v16`)

---

## Table of Contents

1. [Global Conventions, Data Classes, Access Codes & RLS](#1-global-conventions-data-classes-access-codes--rls)
2. [Entity-Relationship Overview](#2-entity-relationship-overview)
3. [PostgreSQL 16 Relational Schema (All Bounded Domains)](#3-postgresql-16-relational-schema-all-bounded-domains)
   - [3.1 Identity, Sessions & 6-Role Staff RBAC (`22.1`, `B.9.1`)](#31-identity-sessions--6-role-staff-rbac-221-b91)
   - [3.2 Workspaces, Agencies & Invitations (`22.1`, `22.2`, `B.9.1`)](#32-workspaces-agencies--invitations-221-222-b91)
   - [3.3 Brand Profile, Strategy & Brief Qualifier (`22.2`)](#33-brand-profile-strategy--brief-qualifier-222)
   - [3.4 Creators, Socials, Usage-Rights Rates, Private Addresses & Minors (`22.3`, `B.9.2`)](#34-creators-socials-usage-rights-rates-private-addresses--minors-223-b92)
   - [3.5 Campaigns, Matching Gate, Niche Equivalences & Briefs (`22.4`, `22.5`, `B.9.2`)](#35-campaigns-matching-gate-niche-equivalences--briefs-224-225-b92)
   - [3.6 Jobs, Recurring Cycles, Shipping & Submissions (`22.6`, `B.9.2`)](#36-jobs-recurring-cycles-shipping--submissions-226-b92)
   - [3.7 Money, 16-Account Double-Entry Ledger, Managed Funds & Reconciliation (`22.7`, `B.4`, `B.9.2`)](#37-money-16-account-double-entry-ledger-managed-funds--reconciliation-227-b4-b92)
   - [3.8 Messaging (`staff_relay`), Support, Disputes & Safety (`22.8`, `B.9.2`)](#38-messaging-staff_relay-support-disputes--safety-228-b92)
   - [3.9 Growth, AI, Files, 20 Join Tables, Infrastructure, Editable Text CMS & Analytics (`22.9`..`22.15`, `B.6`, `B.9.2`)](#39-growth-ai-files-20-join-tables-infrastructure-editable-text-cms--analytics-2292215-b6-b92)
4. [JSONB Sub-Structures (Immutable Snapshot Schemas)](#4-jsonb-sub-structures-immutable-snapshot-schemas)
5. [Canonical Status Enumerations & State Machines (`Part 23`, `B.5`)](#5-canonical-status-enumerations--state-machines-part-23-b5)
6. [Cloud Firestore Real-Time Projection Documents](#6-cloud-firestore-real-time-projection-documents)
7. [Memorystore for Valkey Key Schemas](#7-memorystore-for-valkey-key-schemas)
8. [Cloud Storage (GCS) Bucket & Object Key Layout](#8-cloud-storage-gcs-bucket--object-key-layout)
9. [Rust / OpenAPI Read Models, Capability Tokens & Push Payloads](#9-rust--openapi-read-models-capability-tokens--push-payloads)
10. [Mockup (`v16`) State-to-Backend Mapping](#10-mockup-v16-state-to-backend-mapping)

---

## 1. Global Conventions, Data Classes, Access Codes & RLS

### 1.1 Relational Column Conventions (`22.0`, `TEC-SCH-1` .. `TEC-SCH-10`)

| Rule | Specification |
|---|---|
| **Primary keys** | `id UUID PRIMARY KEY` generated as **UUIDv7** (time-ordered, B-tree friendly). Composite PKs are used only on pure join or sequence tables where stated. External IDs (`firebase_uid`, `stripe_payment_intent_id`, `stripe_account_id`) are `UNIQUE` columns, never primary keys. |
| **Timestamps & soft delete** | Every mutable table carries `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` and `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` in UTC. Append-only tables carry `created_at` only. Soft deletion uses `deleted_at TIMESTAMPTZ`. |
| **Optimistic concurrency** | Mutable aggregate and decision roots carry `version INTEGER NOT NULL DEFAULT 1`. Update and decision endpoints require `If-Match: <version>`, returning `412 Precondition Failed` on customer APIs (`TEC-API-4`) and `409 version_conflict` on `/admin/api/*` (`B.7.1`). |
| **Tenant isolation (`3.10`)** | **The tenant is the brand workspace.** Every workspace-owned table carries `workspace_id UUID NOT NULL REFERENCES workspaces(id)` directly on the row (never resolved via join chains), indexed as the leading column `(workspace_id, ...)` and protected by `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`. Agency-owned rows carry `agency_id`; creator-owned rows carry `creator_id`. |
| **Money, basis points & FX** | Never `FLOAT`. Currency amounts use integer minor units (`*_minor BIGINT`, e.g. `EUR 300.00` = `30000`) paired with ISO 4217 `currency CHAR(3) NOT NULL`. Settlement currencies are `'EUR'`, `'USD'`, `'GBP'`; `users.display_currency` accepts any live ISO 4217 code (`CUR-004`). Rates/commissions use integer basis points (`INTEGER`, `1500` = `15.00%`). Live FX rates store `rate_micros BIGINT` (`1_080_000` = `1.080000`) and `NUMERIC(18,8)`. |
| **Lists & JSONB (`22.0`)** | Lists of FKs or structured items are **always explicit join tables** (`22.11`). `TEXT[]` is restricted to fixed option codes (with GIN index when filtered) or short plain-text rules. `JSONB` is restricted to immutable snapshots (brief version sections, match breakdown, config payload) or raw provider webhooks. |
| **Identity boundary (`22.0`)** | In production Identity Platform mode, passwords, password hashes, TOTP secrets, and sign-in credentials live exclusively in **Firebase Identity Platform**, never in PostgreSQL (`users` stores `firebase_uid` and operational flags `mfa_enrolled`, `tokens_valid_after`). For self-contained local/dev environments without the Firebase Auth emulator (`scripts/ci/verify-live-stack.py`), `backend/migrations/20261123000004_local_auth_credentials.sql` adds `local_user_credentials(user_id PK, password_hash [secret], updated_at)` (Argon2id), which is strictly bypassed in Identity Platform mode and revoked from `readonly`. |
| **Append-only immutability & Cloud SQL grants (`000005`..`000009`)** | `ledger_groups`, `ledger_entries`, `audit_events`, and `audit_request_meta` revoke `UPDATE`, `DELETE`, and `TRUNCATE` from `app`, `staff_admin`, and `worker` roles and enforce `BEFORE UPDATE OR DELETE` exception triggers (`BKO-006a`, `TEC-SCH-5`). `backend/migrations/20261126000005_cloudsql_role_grants.sql` grants runtime privileges to `app`, `staff_admin`, `worker`, and `readonly`, defines `pol_worker_*` permissive RLS policies, and revokes `readonly` access to `[sensitive]`/`[secret]` tables; `20261126000006_creator_growth_and_community.sql` adds Creator portfolio, Academy, Challenges, Goals, Studio, Community, and Shop tables (`CRT-01..33`); `20261127000007_complete_platform_domains.sql` and `20261127000008_staff_admin_rls_null_safe.sql` add brand budgets, saved lists, revisions, invoices, help CMS, broadcasts, DSRs, onboarding submissions, and NULL-safe `pol_staff_admin_*` RLS policies; **`20261128000009_v21_v27_corrections.sql`** expands `campaigns.status` (`pending_dynamisia_review`, `unpublished`, `archived`) and adds Matching Board `R1..R17` requirement columns (`languages`, `countries`, `formats`, `delivery_type`, `required_capabilities`, `relaxed_requirements`, `review_notes`, `reviewed_by`, `reviewed_at`), 17-item creator profile columns, agency onboarding columns, `users.{email_verified_at, push_notifications_enabled}`, `metric_definitions.{metric_group, group_colour, sub_group, chart_type, is_north_star}` + 20 new Group 11 Usage & Engagement metrics (`M-511..M-530` + `v_kpi_*` views), creates `team_insights`, `access_requests`, and `payout_now_requests` with least-privilege grants, and aligns pilot `feature_flags` (`feature_social_login=true`, `feature_campaign_review=true`, `feature_academy_lessons/shop_selling/studio/managed_funds=false`); **`20261202000010_sanitize_d59_copy.sql`** and **`20261202000011_sanitize_notifications_and_metrics_d59.sql`** sanitize any legacy pre-`v2.1` `"80%+ Fit"` copy across invitations, notifications, help articles, config versions, broadcasts, and metric definitions in upgraded databases to `"Matched by Dynamisia"` (`D-59`); **`20261202000012_ui_parity_seed_cleanup.sql`** restores accented `"Inês"` on the demo creator account, cleans stray test community post `"xgxfc"`, removes the fake seeded `€16.15` Shop preview sale (`D-61`/`D-67`), and aligns challenge rewards to `+10 ★`; **`20261204000013_corrections_v3_features.sql`** adds 9 new tables (`contact_redaction_flags`, `dynabrain_items`, `calendar_notes`, `community_poll_votes`, `community_groups`, `community_group_members`, `dyna_star_awards`, `creator_brand_reviews`, `platform_alert_routes`) plus two-stage shipping/DHL quote/brand-issue-gate columns, usage-agreement audit columns, VAT/IBAN/payment-method/72h-Stripe columns, goal checklists, community poll/link-moderation columns, `support_tickets.page_location`, and 9-role staff RBAC (`founder`, `moderation`, `stars_admin`); **`20261207000014_correction_v4_features.sql`** adds `campaigns.objectives TEXT[]`, backfills missing/empty `brief_versions` rows so zero campaigns render blank, adds `brand_profiles.{social_handles, ein_number, tax_mode, default_payment_method_type, auto_pay_enabled}`, `goals.{current_value, checklist}`, `creator_goals.history`, `dynabrain_items.{category_niche, status, metrics_summary, notes_next_steps, updated_at}`, `community_groups.{invite_code, screening_question, category}`, `community_group_members.{screening_answer, reviewed_by, reviewed_at}`, expands `creator_social_profiles` platforms (`bluesky`, `custom`), and creates 3 new tables (`creator_diary_items` with `CHECK (is_private = true)`, `creator_social_accounts`, and `community_reports`) with least-privilege runtime role grants; **`20261207000015_correction_v5_features.sql`** adds `creator_goals.{notes, metric_unit, kpi_category}`, creates `creator_performance_uploads` (CSV/JSON creator performance ingestion table with runtime grants), adds `creator_profiles.diary_theme JSONB` for persisted Virtual Notebook aesthetics, expands `creator_diary_items.item_kind` to include `'screenshot'`, deduplicates duplicate `'sent'` `campaign_invitations`, sets `feature_campaign_review = false`, and promotes stuck `'pending_dynamisia_review'` public campaigns to `'open_for_applications'`. |
| **Canonical 9000+ ports (`TEC-PORT-1`)** | Every local/test/container technical port MUST be `>= 9000`: PostgreSQL primary `9020` (`PG_PORT`), analytics read replica `9021` (`PG_REPLICA_PORT`), Valkey `9030` (`VALKEY_PORT`), GCS emulator `9040`, ClamAV stub `9041`, Firebase Auth `9050`, Firestore `9051`, Pub/Sub `9052`, Emulator UI `9053`, Stripe mock `9060`, Mailpit `9070`/`9071`, Customer API `9000`, Admin API `9001`, Worker `9002`, Customer UI `9010`, Admin UI `9011`, Diagnostics `9090`. |

### 1.2 Five Data Classification Levels (`22.0`, `26.3`)

Every column belongs to one of five classification tiers. Each table declares a **default class**, and columns differing from the table default carry an inline tag:

| Data Class | Tag | Protection & Exposure Rules |
|---|---|---|
| **Public** | `[public]` | Safe to render to any principal permitted to view the surface (e.g. approved creator `short_name`, `bio`, `city`, `niches`, approved `portfolio_items`). |
| **Internal** | `[internal]` | Default operational metadata. Returned only to principals authorized by table access codes and role scopes. |
| **Personal** | `[personal]` | GDPR personal data identifying or relating to an individual (`email`, `full_name`, `ip`, `device_label`). Subject to `data_subject_requests` export/erasure (`PRV-004`). |
| **Sensitive** | `[sensitive]` | High-risk personal data (`creator_private_addresses`, `phone`, `manual_payout_accounts`, demographic opt-ins, private feedback, unmasked `original_body`). **Column-level envelope-encrypted (`AES-256-GCM` + Cloud KMS wrapped DEK)**. Masked by default in `/admin/*`; readable only via audited `POST /admin/api/reveals` (`B.1.8`). |
| **Secret** | `[secret]` | Cryptographic hashes, provider tokens, Stripe object secrets, KMS HMAC digests (`token_hash`, `csrf_secret_hash`, `under_18_blocklist` HMACs, `prompt_ciphertext`). **Never leaves server/KMS; never returned by any API, log, or export.** |

### 1.3 Six Principal Access Codes (`22.0`, `3.10`, `ACL-009`..`ACL-014`)

Every table header specifies `owner · access codes · default class`. Anything not granted by an access code is denied by PostgreSQL RLS and server read models:

| Code | Principal | Grant Path & Column Boundary |
|---|---|---|
| **`M`** | **Workspace members** | Active row in `workspace_memberships` for `workspace_id`, constrained by workspace role (`owner`, `campaign_manager`, `content_reviewer`, `finance`, `viewer`) and scope (`membership_campaign_scopes`, `membership_review_assignments`, `workspace_shares`). |
| **`G`** | **Delegated agency** | Active row in `agency_memberships` + active `agency_delegations` on `workspace_id` within `role_ceiling` and `campaign_scope`. |
| **`K`** | **Matched creator** | Creator linked to the row via their own `applications`, `campaign_invitations`, or `jobs` record (`ACL-011`). Sees **creator-facing columns only** (never brand internal notes, unshared brand files, or other creators). |
| **`O`** | **Owner / Public-signed-in** | Owning user, owning creator, or owning agency (`user_id`, `creator_id`, `agency_id`), or signed-in/public reader on `[public]` catalog surfaces where noted. |
| **`S`** | **Authorised staff** | Active `staff_role_assignments` (`super_admin`, `operations`, `finance`, `support`, `trust_safety`, `account_manager`), subject to `account_manager` workspace/agency scoping (`B.1.5`), field-level redaction (`redacted[]`, `B.1.6`), and `sensitive_reveals` (`B.1.8`). |
| **`Y`** | **System / Infrastructure only** | Dedicated Cloud Run job / worker service identity (`ACL-013`, `BKO-015`). **Never returned by customer APIs**; every mutation logs `actor = NULL` + `process_name` in `audit_events`. |

### 1.4 PostgreSQL Transaction Session Context (RLS GUCs & Staff Scoping)

Every transaction opened by `crates/db` sets local GUCs (`SET LOCAL`) enforced by RLS policies and defence-in-depth DB roles (`app`, `worker`, `readonly`, `staff_admin`):

```sql
SET LOCAL app.user_id               = '01934a80-0000-7000-8000-000000000010';
SET LOCAL app.account_type          = 'staff';          -- 'brand_user' | 'creator' | 'staff' | 'system'
SET LOCAL app.workspace_id          = '';               -- active workspace UUID on /api/v1/workspaces/{id}/*
SET LOCAL app.allowed_workspace_ids = '';               -- agency rollup or account_manager scoped workspace UUIDs
SET LOCAL app.creator_id            = '';               -- creator UUID on /api/v1/creator/*
SET LOCAL app.staff_roles           = 'account_manager';-- comma-separated active staff roles (staff_admin DB role)
SET LOCAL app.staff_am_user_id      = '01934a80-0000-7000-8000-000000000010'; -- enforces BKO-016 AM scope in SQL
```

Account Manager (`account_manager`) RLS/query guard (`BKO-016`): when `'account_manager'` is present without `'super_admin'`, rows are restricted to `workspaces.account_manager_id = app.staff_am_user_id` or `agencies.account_manager_id = app.staff_am_user_id` (and client workspaces of those agencies only where `campaigns.payer_type = 'agency'`).

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
  users ||--o{ user_sessions : "authenticates"
  users ||--o{ staff_role_assignments : "holds_rbac"
  users ||--o| creator_profiles : "owns_profile"
  users ||--o{ workspace_memberships : "joins"
  users ||--o{ agency_memberships : "belongs_to"

  agency_organisations ||--o{ agency_memberships : "employs"
  agency_organisations ||--o{ agency_delegations : "delegated_to"
  workspaces ||--o{ workspace_memberships : "grants"
  workspaces ||--o{ agency_delegations : "delegates"
  workspaces ||--|| brand_profiles : "configures"
  workspaces ||--o{ managed_fund_deposits : "funds"
  workspaces ||--o{ campaigns : "owns"

  creator_profiles ||--o{ creator_social_profiles : "declares"
  creator_profiles ||--o{ creator_usage_rights_rates : "prices_rights"
  creator_profiles ||--o| creator_private_addresses : "stores_encrypted"
  creator_profiles ||--o{ creator_portfolio_items : "showcases"

  campaigns ||--o{ briefs : "versions"
  campaigns ||--o{ campaign_slots : "allocates"
  campaigns ||--o{ recurring_cycles : "schedules"
  campaigns ||--o{ applications : "gates"
  campaigns ||--o{ campaign_invitations : "invites"
  campaigns ||--o{ matching_decisions : "records"
  campaigns ||--o{ jobs : "executes"

  jobs ||--o{ milestones : "funded_in_thirds"
  jobs ||--o{ shipping_tasks : "fulfilled_by_dyna"
  jobs ||--o{ submissions : "delivers"
  jobs ||--|| usage_rights_agreements : "licenses"
  jobs ||--o{ approved_assets : "produces"
  jobs ||--o{ releases : "releases_on_approve"
  jobs ||--o{ disputes : "freezes_pre_approval"

  approved_assets ||--o{ asset_publications : "published_at"
  asset_publications ||--o{ asset_results : "tracks_metrics"
  ledger_groups ||--|{ ledger_entries : "balances_to_zero"
```

---

## 3. PostgreSQL 16 Relational Schema (All Bounded Domains)

### 3.1 Identity, Sessions & 6-Role Staff RBAC (`22.1`, `B.1.1`..`B.1.3`, `B.9.1`)

#### `users` · platform · `O, S` · default: `personal`
Firebase Identity Platform-backed user record (`22.1`, `DEC-26`). **Zero password hashes, TOTP secrets, or lockout counters exist in PostgreSQL.**

| Column | PG Type | Null | Default / Constraints / Class |
|---|---|---|---|
| `id` | `UUID` | NO | PK (UUIDv7) `[internal]` |
| `firebase_uid` | `TEXT` | NO | `UNIQUE` Firebase Identity Platform `sub` `[secret]` |
| `email` | `CITEXT` | NO | `UNIQUE` `[personal]` |
| `email_verified` | `BOOLEAN` | NO | `DEFAULT false` (`ACC-003`) `[internal]` |
| `email_verified_at` | `TIMESTAMPTZ` | YES | Timestamp of verification `[internal]` |
| `full_name` | `TEXT` | NO | `[personal]` |
| `account_type` | `TEXT` | NO | `CHECK (account_type IN ('brand_user','creator','staff'))` (`DEC-08` one account, one type) `[internal]` |
| `country` | `CHAR(2)` | YES | ISO 3166-1 alpha-2 `[personal]` |
| `time_zone` | `TEXT` | NO | `DEFAULT 'UTC'` IANA TZ `[internal]` |
| `locale` | `TEXT` | NO | `DEFAULT 'en'` (`LNG-001`, `FD-09`, `FD-15`) `[internal]` |
| `display_currency` | `CHAR(3)` | NO | `DEFAULT 'EUR'` ISO 4217 (`EUR \| USD \| GBP` or live FX code per `CUR-004`, `FD-09`) `[internal]` |
| `status` | `TEXT` | NO | `DEFAULT 'active' CHECK (status IN ('active','invited','disabled','deactivated','deleted'))` (`B.5.9`) `[internal]` |
| `mfa_enrolled` | `BOOLEAN` | NO | `DEFAULT false` mirrored from Firebase; mandatory for all `staff`, workspace `owner`, agency `payer` (`BKO-002`) `[internal]` |
| `mfa_reenroll_required` | `BOOLEAN` | NO | `DEFAULT false` set after recovery code use or admin reset (`ACC-013`, `BKO-004b`) `[internal]` |
| `must_change_password` | `BOOLEAN` | NO | `DEFAULT false` `true` on initial admin provisioning or forced reset (`ACC-017`, `BKO-096`) `[internal]` |
| `tokens_valid_after` | `TIMESTAMPTZ` | NO | `DEFAULT now()` rejects any token/cookie issued earlier (`TEC-SES-6`, `BKO-003`) `[internal]` |
| `confirmed_offence_count` | `INTEGER` | NO | `DEFAULT 0 CHECK (confirmed_offence_count >= 0)` incremented on T&S warning or stronger (`BKO-145`, `B.9.1`) `[internal]` |
| `under_18_hold` | `BOOLEAN` | NO | `DEFAULT false` freezes matching/jobs during minor review (`BKO-126`, `B.9.1`) `[internal]` |
| `messaging_restricted_until` | `TIMESTAMPTZ` | YES | Blocks new threads/applications/posts while active (`BKO-144`, `B.9.1`) `[internal]` |
| `last_login_at` | `TIMESTAMPTZ` | YES | `[internal]` |
| `terms_accepted_at` | `TIMESTAMPTZ` | YES | `[internal]` |
| `terms_version` | `TEXT` | YES | Latest accepted legal version (`legal_acceptances` stores full history) `[internal]` |
| `marketing_opt_in` | `BOOLEAN` | NO | `DEFAULT false` `[internal]` |
| `cookie_consent` | `JSONB` | YES | `{necessary: true, preferences: bool, analytics: bool, updated_at}` `[internal]` |
| `user_dek_wrapped` | `BYTEA` | YES | Per-user KMS-wrapped DEK for crypto-shredding on `ACC-031` `[secret]` |
| `kms_key_version` | `TEXT` | YES | Cloud KMS key version `[internal]` |
| `version` | `INTEGER` | NO | `DEFAULT 1` `[internal]` |
| `deleted_at` | `TIMESTAMPTZ` | YES | Set upon GDPR anonymisation (`ACC-031`) `[internal]` |
| `created_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` `[internal]` |
| `updated_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` `[internal]` |

#### `user_auth_providers` (`22.12` `user_provider_links`) · user · `O, S` · default: `personal`
- `id UUID PK`, `user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`, `provider TEXT NOT NULL CHECK (provider IN ('password','google','linkedin'))` (`'password'` live at pilot launch `ACC-006`), `provider_uid TEXT NOT NULL` `[secret]`, `linked_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `UNIQUE (provider, provider_uid)`, `UNIQUE (user_id, provider)`.

#### `user_mfa_recovery_codes` (`22.12` `user_recovery_codes`) · user · `O (generate), Y (verify)` · default: `secret`
- `id UUID PK`, `user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`, `batch_id UUID NOT NULL`, `code_hash TEXT NOT NULL` (Argon2id hash of normalized 8-char recovery code `[secret]`), `used_at TIMESTAMPTZ` `[internal]`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` `[internal]`. Consuming a code sets `users.mfa_reenroll_required = true` (`BKO-004b`).

#### `auth_action_tokens` (`22.12`) · system · `Y` · default: `secret`
- `id UUID PK`, `user_id UUID REFERENCES users(id) ON DELETE CASCADE`, `email CITEXT NOT NULL` `[personal]`, `purpose TEXT NOT NULL CHECK (purpose IN ('verify_email','change_email','first_login','admin_provisioning','invitation_accept'))` `[internal]`, `token_hash BYTEA UNIQUE NOT NULL` (SHA-256 `[secret]`), `expires_at TIMESTAMPTZ NOT NULL` (24h for `admin_provisioning` `BKO-001b`) `[internal]`, `used_at TIMESTAMPTZ` `[internal]`, `created_ip_ciphertext BYTEA` `[sensitive]`, `dek_wrapped BYTEA` `[secret]`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`.

#### `user_sessions` (`22.1`, `BKO-002a`, `BKO-003`) · user · `O, S` · default: `personal`
Tracks customer device sessions (`30d` remember-me) and `/admin/*` `HttpOnly; Secure; SameSite=Strict` staff cookie sessions (**8 hours absolute, 45 minutes idle**, `FD-21`, `BKO-JOB-020`), plus double-submit CSRF and 10-minute per-family step-up TOTP timestamps.

| Column | PG Type | Null | Constraints / Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK (`X-Session-Id` for customer SPA; session cookie ID for `/admin/*`) `[internal]` |
| `user_id` | `UUID` | NO | FK `users(id) ON DELETE CASCADE` `[internal]` |
| `session_surface` | `TEXT` | NO | `CHECK (session_surface IN ('customer','staff_admin'))` `[internal]` |
| `firebase_auth_time` | `TIMESTAMPTZ` | NO | Firebase authentication timestamp `[internal]` |
| `device_label` | `TEXT` | NO | Parsed UA summary `[personal]` |
| `device_fingerprint_hmac` | `BYTEA` | NO | Keyed HMAC for new-device alerts (`N-ACC-07`, `N-STF-22`) `[secret]` |
| `ip_ciphertext` | `BYTEA` | YES | Envelope-encrypted IP `[sensitive]` |
| `dek_wrapped` | `BYTEA` | YES | KMS-wrapped DEK `[secret]` |
| `user_agent` | `TEXT` | YES | Truncated to 512 chars `[personal]` |
| `csrf_secret_hash` | `BYTEA` | YES | SHA-256 of `X-CSRF-Token` secret (`NOT NULL` when `session_surface = 'staff_admin'`, `B.7.1`) `[secret]` |
| `step_up_family_until` | `JSONB` | NO | `DEFAULT '{}'` map `{payout, approval, dispute_money, config, staff_roles, bank_reveal, audit_export, impersonation -> ISO-8601 expiry}` (10m window `BKO-002a`) `[internal]` |
| `idle_timeout_seconds` | `INTEGER` | NO | `2700` (`45m`) for `staff_admin`; `2592000` (`30d`) for `customer` `[internal]` |
| `created_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` `[internal]` |
| `last_seen_at` | `TIMESTAMPTZ` | NO | Updated per request; idle expiry checked against `last_seen_at + idle_timeout_seconds` `[internal]` |
| `expires_at` | `TIMESTAMPTZ` | NO | `created_at + 8 hours` for `staff_admin` (`BKO-003`) `[internal]` |
| `revoked_at` | `TIMESTAMPTZ` | YES | `[internal]` |
| `revoked_reason` | `TEXT` | YES | `'user_logout' \| 'idle_timeout' \| 'absolute_timeout' \| 'role_change' \| 'admin_revoke' \| 'account_disabled'` `[internal]` |

#### `staff_role_assignments` (`22.1`, `B.1.2`, `B.9.1`) · platform · `S (super_admin)` · default: `internal`
Six-role Back Office RBAC model (`Moderator` removed and replaced by `trust_safety`; `account_manager` added).

| Column | PG Type | Null | Constraints / Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK |
| `user_id` | `UUID` | NO | FK `users(id)` |
| `role` | `TEXT` | NO | `CHECK (role IN ('super_admin','operations','finance','support','trust_safety','account_manager'))` |
| `extra_permissions` | `TEXT[]` | NO | `DEFAULT '{}'`; allowed elements: `'dispute_lead'`, `'ai_review'` |
| `granted_by` | `UUID` | NO | FK `users(id)` |
| `granted_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |
| `revoked_at` | `TIMESTAMPTZ` | YES | Partial unique index `UNIQUE (user_id, role) WHERE revoked_at IS NULL` (`B.9.1`) |
| `revoked_by` | `UUID` | YES | FK `users(id)` |

---

### 3.2 Workspaces, Agencies & Invitations (`22.1`, `22.2`, `B.9.1`)

#### `agency_organisations` (`agencies` in `22.1`, `B.3.5`, `B.9.1`) · agency · `O, S` (linked workspace Owners read `name` & `status`) · default: `internal`

| Column | PG Type | Null | Constraints / Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK |
| `name` | `TEXT` | NO | `[public]` |
| `website` | `TEXT` | YES | |
| `country` | `CHAR(2)` | NO | ISO 3166-1 alpha-2 |
| `time_zone` | `TEXT` | NO | IANA TZ |
| `billing_currency` | `CHAR(3)` | NO | `CHECK (billing_currency IN ('EUR','USD','GBP'))` |
| `team_size` | `TEXT` | YES | `'1-5' \| '6-20' \| '21-50' \| '51+'` |
| `services` | `TEXT[]` | NO | `DEFAULT '{}'` |
| `contact_name` | `TEXT` | NO | `[personal]` |
| `contact_email` | `CITEXT` | NO | `[personal]` |
| `typical_clients_band` | `TEXT` | YES | `'1-3' \| '4-10' \| '11+'` |
| `stripe_customer_id` | `TEXT` | YES | `UNIQUE` `[secret]` |
| `account_manager_id` | `UUID` | YES | FK `users(id)` (`B.9.1` AM scope) |
| `verification_status` | `TEXT` | NO | `DEFAULT 'unverified' CHECK (verification_status IN ('unverified','verified','rejected'))` |
| `verified_at` | `TIMESTAMPTZ` | YES | |
| `verified_by` | `UUID` | YES | FK `users(id)` |
| `status` | `TEXT` | NO | `DEFAULT 'active' CHECK (status IN ('active','suspended'))` |
| `flagged` | `BOOLEAN` | NO | `DEFAULT false` |
| `created_via` | `TEXT` | NO | `CHECK (created_via IN ('self_serve','staff','brand_user'))` |
| `created_by` | `UUID` | NO | FK `users(id)` |
| `version` | `INTEGER` | NO | `DEFAULT 1` |
| `created_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |

#### `agency_memberships` (`agency_members` in `22.1`) · agency · `O (agency admins), S` · default: `internal`
- `id UUID PK`, `agency_id UUID NOT NULL REFERENCES agency_organisations(id)`, `user_id UUID NOT NULL REFERENCES users(id)`, `agency_role TEXT NOT NULL CHECK (agency_role IN ('admin','payer','member'))`, `status TEXT NOT NULL CHECK (status IN ('active','removed'))`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (agency_id, user_id)`.

#### `agency_invitations` (`22.1`) · agency · `O (agency admins), S` · default: `personal`
- `id UUID PK`, `agency_id UUID NOT NULL REFERENCES agency_organisations(id)`, `email CITEXT NOT NULL`, `agency_role TEXT NOT NULL CHECK (agency_role IN ('admin','payer','member'))` `[internal]`, `token_hash BYTEA UNIQUE NOT NULL` `[secret]`, `status TEXT NOT NULL CHECK (status IN ('pending','accepted','expired','revoked'))` `[internal]`, `expires_at TIMESTAMPTZ NOT NULL` `[internal]`, `sent_by UUID NOT NULL REFERENCES users(id)`, `accepted_by UUID REFERENCES users(id)`, `accepted_at TIMESTAMPTZ` `[internal]`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.

#### `workspaces` (`22.1`, `B.3.4`, `B.9.1`) · workspace · `M, G, S` · default: `internal`

| Column | PG Type | Null | Constraints / Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK |
| `name` | `TEXT` | NO | `[public]` on agency-run and creator-facing screens |
| `slug` | `TEXT` | NO | `UNIQUE` |
| `is_personal` | `BOOLEAN` | NO | `DEFAULT false` (`true` for single-founder/sole-trader brand workspace) |
| `industry` | `TEXT` | NO | |
| `company_stage` | `TEXT` | YES | |
| `company_size` | `TEXT` | YES | |
| `country` | `CHAR(2)` | NO | |
| `time_zone` | `TEXT` | NO | |
| `billing_currency` | `CHAR(3)` | NO | `CHECK (billing_currency IN ('EUR','USD','GBP'))` |
| `budget_mode` | `TEXT` | NO | `DEFAULT 'pay_per_campaign' CHECK (budget_mode IN ('pay_per_campaign','admin_managed_fund'))` (`B.9.1`, gated by `feature_managed_funds`) |
| `monthly_content_budget_minor` | `BIGINT` | YES | |
| `typical_budget_band` | `TEXT` | YES | |
| `primary_objective` | `TEXT` | YES | |
| `account_manager_id` | `UUID` | YES | FK `users(id)` (`B.9.1`; required before enabling `admin_managed_fund` `BKO-082`) |
| `brand_fee_override_minor` | `BIGINT` | YES | Optional negotiated campaign fee override (`NULL` = config `brand_fee_minor_by_currency`) |
| `commission_override_bps` | `INTEGER` | YES | Optional negotiated commission override (`NULL` = config `creator_commission_bps`) |
| `stripe_customer_id` | `TEXT` | YES | `UNIQUE` `[secret]` |
| `status` | `TEXT` | NO | `CHECK (status IN ('active','archived','suspended','deletion_requested','deleted'))` |
| `flagged` | `BOOLEAN` | NO | `DEFAULT false` (`B.9.1`) |
| `archived_at` | `TIMESTAMPTZ` | YES | 90-day restore window (`WSP-004`) |
| `ownership_status` | `TEXT` | NO | `CHECK (ownership_status IN ('brand_owned','agency_managed','claim_pending'))` |
| `managed_by_agency_id` | `UUID` | YES | FK `agency_organisations(id)` |
| `created_by_agency` | `BOOLEAN` | NO | `DEFAULT false` |
| `created_by` | `UUID` | NO | FK `users(id)` |
| `version` | `INTEGER` | NO | `DEFAULT 1` |
| `created_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |

#### `workspace_memberships` (`memberships` in `22.1`) · workspace · `M (Owner), S` · default: `internal`
- `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)` (RLS), `user_id UUID NOT NULL REFERENCES users(id)`, `role TEXT NOT NULL CHECK (role IN ('owner','campaign_manager','content_reviewer','finance','viewer'))` (1..2 active `owner`s enforced by trigger `3.2`), `scope_type TEXT NOT NULL CHECK (scope_type IN ('all','campaigns','assignments','shared_items'))`, `via TEXT NOT NULL CHECK (via IN ('direct','agency'))`, `agency_id UUID REFERENCES agency_organisations(id)`, `status TEXT NOT NULL CHECK (status IN ('active','proposal','no_access'))`, `invited_by UUID REFERENCES users(id)`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (workspace_id, user_id)`. Campaign & submission scopes live in join tables `membership_campaign_scopes` and `membership_review_assignments` (`22.11`).

#### `workspace_invitations` (`22.1`) · workspace · `M (Owner), S` · default: `personal`
- `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `invite_kind TEXT NOT NULL DEFAULT 'workspace_member' CHECK (invite_kind IN ('workspace_member','workspace_ownership_claim'))` `[internal]`, `email CITEXT NOT NULL`, `role TEXT NOT NULL CHECK (role IN ('owner','campaign_manager','content_reviewer','finance','viewer'))` `[internal]`, `scope_type TEXT NOT NULL DEFAULT 'all'` `[internal]`, `token_hash BYTEA UNIQUE NOT NULL` `[secret]`, `status TEXT NOT NULL CHECK (status IN ('pending','accepted','expired','revoked'))` `[internal]`, `expires_at TIMESTAMPTZ NOT NULL` `[internal]`, `sent_by UUID NOT NULL REFERENCES users(id)`, `accepted_by UUID REFERENCES users(id)`, `accepted_at TIMESTAMPTZ` `[internal]`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Scoped campaigns in `workspace_invitation_campaigns` (`22.11`).

#### `agency_delegations` (`delegations` in `22.1`) · workspace + agency · `M (Owner), O (agency admins), S` · default: `internal`
- `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `agency_id UUID NOT NULL REFERENCES agency_organisations(id)`, `role_ceiling TEXT NOT NULL CHECK (role_ceiling IN ('owner','campaign_manager','content_reviewer','viewer'))` (`'owner'` permitted only while `workspaces.ownership_status = 'agency_managed'`), `campaign_scope TEXT NOT NULL DEFAULT 'all' CHECK (campaign_scope IN ('all','assigned_only'))`, `approval_required BOOLEAN NOT NULL DEFAULT false`, `default_payer TEXT NOT NULL DEFAULT 'brand' CHECK (default_payer IN ('brand','agency'))`, `requested_by_side TEXT NOT NULL CHECK (requested_by_side IN ('brand','agency'))`, `status TEXT NOT NULL CHECK (status IN ('pending','active','declined','withdrawn','revoked'))`, `granted_by UUID REFERENCES users(id)`, `revoked_at TIMESTAMPTZ`, `revoked_reason TEXT`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (workspace_id, agency_id)`.

#### `workspace_shares` (`BRD-24`) · workspace · `M, G, S` · default: `internal`
- `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `user_id UUID NOT NULL REFERENCES users(id)`, `campaign_id UUID NOT NULL`, `share_kind TEXT NOT NULL CHECK (share_kind IN ('brief','asset','result'))`, `target_id UUID NOT NULL`, `allow_download BOOLEAN NOT NULL DEFAULT false`, `shared_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`, `UNIQUE (workspace_id, user_id, share_kind, target_id)`.

---

### 3.3 Brand Profile, Strategy & Brief Qualifier (`22.2`)

All tables in `3.3` are workspace-owned (`workspace_id UUID NOT NULL REFERENCES workspaces(id)`), access `M, G, S`, default class `internal`:

- **`brand_profiles`** (1:1 `workspaces`, completeness scored as `[x] of 7` `OPEN-BKO-09`): `workspace_id UUID PK REFERENCES workspaces(id)`, `website TEXT` `[public]`, `description TEXT` `[public]`, `product_or_service TEXT`, `target_audience TEXT`, `value_proposition TEXT`, `tone_of_voice TEXT`, `claims_and_avoid TEXT`, `guidelines_text TEXT`, `logo_file_id UUID REFERENCES files(id)` (PNG or WebP; SVG banned `DEC-13`), `contact_name TEXT` `[personal]`, `contact_email CITEXT` `[personal]`, `legal_name TEXT` (Owner/Finance only), `billing_address_ciphertext BYTEA` `[sensitive]`, `tax_id_ciphertext BYTEA` `[sensitive]`, `dek_wrapped BYTEA` `[secret]`, `vat_validated_at TIMESTAMPTZ`, `billing_contact_email CITEXT` `[personal]`, `default_objective TEXT`, `default_product TEXT`, `default_audience TEXT`, `default_usage_term TEXT NOT NULL DEFAULT '12m'`, `approval_workflow TEXT NOT NULL DEFAULT 'single' CHECK (approval_workflow IN ('single','two_step','precheck'))`, `default_revision_rounds SMALLINT NOT NULL DEFAULT 1`, `version INTEGER NOT NULL DEFAULT 1`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`brand_social_links`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `platform TEXT NOT NULL CHECK (platform IN ('instagram','tiktok','linkedin','youtube','other'))`, `url TEXT NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`, `UNIQUE (workspace_id, platform)`.
- **`brand_files`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `file_id UUID NOT NULL REFERENCES files(id)`, `kind TEXT NOT NULL CHECK (kind IN ('logo','guidelines','product_image','past_ad','other'))`, `added_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`.
- **`positionings`** (1:1 `workspaces`): `workspace_id UUID PK REFERENCES workspaces(id)`, `audience TEXT`, `need TEXT`, `category TEXT`, `benefit TEXT`, `alternative TEXT`, `difference TEXT`, `statement TEXT`, `updated_by UUID REFERENCES users(id)`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`objectives`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `specific TEXT NOT NULL`, `kpi_name TEXT`, `baseline NUMERIC(14,4)`, `target NUMERIC(14,4)`, `unit TEXT`, `current_value NUMERIC(14,4)`, `current_updated_at TIMESTAMPTZ`, `achievable TEXT`, `relevant TEXT`, `deadline DATE`, `owner_name TEXT` `[personal]`, `smart_s BOOLEAN NOT NULL DEFAULT false`, `smart_m BOOLEAN NOT NULL DEFAULT false`, `smart_a BOOLEAN NOT NULL DEFAULT false`, `smart_r BOOLEAN NOT NULL DEFAULT false`, `smart_t BOOLEAN NOT NULL DEFAULT false`, `created_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`kpis`** (`6.3.3` incl. content-results auto sources): `id UUID PK`, `workspace_id UUID NOT NULL`, `name TEXT NOT NULL`, `unit TEXT`, `source_text TEXT`, `frequency TEXT NOT NULL CHECK (frequency IN ('weekly','monthly','quarterly'))`, `current_value NUMERIC(14,4)`, `automatic TEXT CHECK (automatic IN ('approved_assets_31d','approval_rate','median_organic_views','hook_rate','engagement_rate','paid_ctr','cpa'))`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`initiatives`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `name TEXT NOT NULL`, `content_needed TEXT`, `objective_id UUID REFERENCES objectives(id) ON DELETE SET NULL`, `when_text TEXT`, `status TEXT NOT NULL CHECK (status IN ('planned','in_progress','done'))`, `campaign_id UUID`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`qualifier_sessions`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `user_id UUID NOT NULL REFERENCES users(id)`, `mode_last TEXT NOT NULL CHECK (mode_last IN ('chat','quiz','paste'))`, `answers JSONB NOT NULL` (immutable snapshot; uploaded files in `qualifier_session_files` `22.11`), `labels JSONB NOT NULL`, `paste_text TEXT`, `completeness SMALLINT NOT NULL CHECK (completeness BETWEEN 0 AND 100)`, `status TEXT NOT NULL CHECK (status IN ('needs_input','ready_for_review','reviewed'))`, `sent_at TIMESTAMPTZ`, `handoff_campaign_id UUID`, `anonymized_at TIMESTAMPTZ` (24m retention), `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`qualifier_reviews`** (access `M, S`): `id UUID PK`, `workspace_id UUID NOT NULL`, `session_id UUID UNIQUE NOT NULL REFERENCES qualifier_sessions(id)`, `staff_id UUID NOT NULL REFERENCES users(id)`, `summary TEXT NOT NULL`, `notes TEXT` (`[internal]` staff-only), `next_step TEXT NOT NULL CHECK (next_step IN ('proceed','request_info','book_call'))`, `reviewed_at TIMESTAMPTZ NOT NULL`.
- **`qualifier_rule_sets`** (platform, access `S`): `id UUID PK`, `version INTEGER UNIQUE NOT NULL`, `weights JSONB NOT NULL`, `ready_threshold SMALLINT NOT NULL`, `active BOOLEAN NOT NULL`, `note TEXT NOT NULL`, `changed_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`.
- **`learning_records`** (access `S, Y`): `id UUID PK`, `workspace_id UUID`, `campaign_id UUID`, `source TEXT NOT NULL CHECK (source IN ('qualifier','matching','review'))`, `field TEXT NOT NULL`, `suggested_value TEXT`, `final_value TEXT`, `outcome TEXT NOT NULL CHECK (outcome IN ('accepted','edited','rejected','handoff','reason'))`, `actor_id UUID REFERENCES users(id)`, `rule_version INTEGER`, `created_at TIMESTAMPTZ NOT NULL`.

---

### 3.4 Creators, Socials, Usage-Rights Rates, Private Addresses & Minors (`22.3`, `B.3.12`, `B.9.2`)

#### `creator_profiles` (`22.3`, `CRP-005`, `FD-10`, `FD-16`) · creator · `O, S` (`[public]` columns to `M, G, K`) · default: `personal`
Brand-facing read models format `short_name` (`First S.`, e.g. `"Ines C."`) from `display_name` and **physically exclude** legal surname, contact fields, private address, social handles, follower counts, and raw demographics (`PRV-006`, `BKO-136`).

| Column | PG Type | Null | Constraints / Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK `[internal]` |
| `user_id` | `UUID` | NO | `UNIQUE` FK `users(id)` `[internal]` |
| `handle` | `CITEXT` | NO | `UNIQUE` `[internal]` |
| `display_name` | `TEXT` | NO | `[public]`; brand DTOs expose derived `short_name` (`First S.`) |
| `legal_first_name_ciphertext` | `BYTEA` | NO | Envelope-encrypted `[sensitive]` |
| `legal_surname_ciphertext` | `BYTEA` | NO | Envelope-encrypted; never serialized to brand/agency/AM DTOs (`B.1.6`) `[sensitive]` |
| `photo_file_id` | `UUID` | YES | FK `files(id)` `[public]` |
| `bio` | `TEXT` | NO | Contact-masked, >= 40 chars for verification (`BKO-071`) `[public]` |
| `country` | `CHAR(2)` | NO | `[public]` |
| `city` | `TEXT` | NO | `[public]` |
| `city_location_id` | `BIGINT` | YES | FK `city_locations(id)` `[internal]` |
| `region` | `TEXT` | YES | `[public]` |
| `latitude` | `NUMERIC(6,2)` | YES | Rounded to ~1 km (`22.3`) `[internal]` |
| `longitude` | `NUMERIC(6,2)` | YES | Rounded to ~1 km (`22.3`) `[internal]` |
| `radius_km` | `SMALLINT` | NO | `DEFAULT 20 CHECK (radius_km BETWEEN 0 AND 100)` `[public]` |
| `work_scope` | `TEXT` | NO | `CHECK (work_scope IN ('local_only','local_and_remote','worldwide_remote'))` `[public]` |
| `languages` | `TEXT[]` | NO | GIN-indexed `[public]` |
| `dialects` | `TEXT[]` | NO | `DEFAULT '{}'` `[public]` |
| `age_18_confirmed_at` | `TIMESTAMPTZ` | NO | Mandatory 18+ declaration (`BKO-071`) `[internal]` |
| `age_range_ciphertext` | `BYTEA` | YES | Opt-in filter only (`B.1.3` row 7) `[sensitive]` |
| `gender_identity_ciphertext` | `BYTEA` | YES | Opt-in filter only (`B.1.3` row 7) `[sensitive]` |
| `demographic_opt_in` | `BOOLEAN` | NO | `DEFAULT false` `[internal]` |
| `dek_wrapped` | `BYTEA` | YES | KMS-wrapped DEK `[secret]` |
| `kms_key_version` | `TEXT` | YES | `[internal]` |
| `niches` | `TEXT[]` | NO | 1..5 codes from Appendix A.9, GIN-indexed `[public]` |
| `formats` | `TEXT[]` | NO | GIN-indexed `[public]` |
| `capabilities` | `TEXT[]` | NO | `DEFAULT '{}'` `[public]` |
| `capability_other` | `TEXT` | YES | `[public]` |
| `equipment` | `TEXT[]` | NO | `DEFAULT '{}'` `[public]` |
| `styles` | `TEXT[]` | NO | `DEFAULT '{}'` `[public]` |
| `raw_footage` | `BOOLEAN` | NO | `DEFAULT false` `[public]` |
| `saas_demo` | `BOOLEAN` | NO | `DEFAULT false` `[public]` |
| `physical_product` | `BOOLEAN` | NO | `DEFAULT false` `[public]` |
| `turnaround_days` | `SMALLINT` | NO | `[public]` |
| `starting_fee_minor` | `BIGINT` | NO | `[public]` |
| `fee_currency` | `CHAR(3)` | NO | `CHECK (fee_currency IN ('EUR','USD','GBP'))` `[public]` |
| `usage_rights_mode` | `TEXT` | NO | `DEFAULT 'add_on' CHECK (usage_rights_mode IN ('included','add_on'))` (`BR-15`, `FD-10`) `[public]` |
| `commission_override_bps` | `INTEGER` | YES | Optional creator-specific commission override (`NULL` = campaign/config rate) `[internal]` |
| `availability` | `TEXT` | NO | `CHECK (availability IN ('available','limited','unavailable'))` `[public]` |
| `portfolio_use` | `TEXT` | NO | `CHECK (portfolio_use IN ('flexible','required'))` (`DEC-12`) `[internal]` |
| `review_status` | `TEXT` | NO | `CHECK (review_status IN ('incomplete','pending_review','approved','changes_requested','rejected','suspended'))` (`CRA-004`, `BKO-070`) `[internal]` |
| `status_reason` | `TEXT` | YES | `[internal]` |
| `approved_at` | `TIMESTAMPTZ` | YES | `[internal]` |
| `approved_by` | `UUID` | YES | FK `users(id)` `[internal]` |
| `level` | `TEXT` | NO | `DEFAULT 'starter' CHECK (level IN ('starter','rising','pro'))` `[public]` |
| `level_override_reason` | `TEXT` | YES | Staff-only `[internal]` |
| `portfolio_quality` | `TEXT` | NO | `DEFAULT 'standard' CHECK (portfolio_quality IN ('standard','strong','outstanding'))` (staff-only) `[internal]` |
| `max_concurrent_jobs` | `SMALLINT` | NO | `DEFAULT 3 CHECK (max_concurrent_jobs >= 1)` (`BKO-056`) `[internal]` |
| `active_jobs_count` | `SMALLINT` | NO | `DEFAULT 0 CHECK (active_jobs_count >= 0)` (`active_jobs_count < max_concurrent_jobs` hard filter `XC-24`) `[internal]` |
| `completed_jobs_count` | `INTEGER` | NO | `DEFAULT 0` `[public]` |
| `on_time_rate_bps` | `INTEGER` | YES | `0..10000` `[public]` |
| `first_version_approval_rate_bps` | `INTEGER` | YES | `0..10000` `[internal]` |
| `revision_rate_bps` | `INTEGER` | YES | `0..10000` `[internal]` |
| `approval_rate_bps` | `INTEGER` | YES | `0..10000` `[internal]` |
| `stars_balance` | `INTEGER` | NO | `DEFAULT 0` non-cash recognition (`BR-10`) `[internal]` |
| `payout_method_kind` | `TEXT` | NO | `CHECK (payout_method_kind IN ('stripe','manual_bank'))` `[internal]` |
| `payout_status` | `TEXT` | NO | `CHECK (payout_status IN ('not_started','pending','ready','restricted'))` `[internal]` |
| `stripe_account_id` | `TEXT` | YES | `UNIQUE` Stripe Connect Express ID `[secret]` |
| `payout_country` | `CHAR(2)` | NO | `[personal]` |
| `payout_currency` | `CHAR(3)` | NO | `CHECK (payout_currency IN ('EUR','USD','GBP'))` `[internal]` |
| `flagged` | `BOOLEAN` | NO | `DEFAULT false` `[internal]` |
| `search_tsv` | `TSVECTOR` | NO | Generated GIN-indexed full-text vector `[internal]` |
| `version` | `INTEGER` | NO | `DEFAULT 1` `[internal]` |
| `created_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` `[internal]` |
| `updated_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` `[internal]` |

#### `creator_social_profiles` (`22.3`, `5.4`, `XC-52`, `B.9.2`) · creator · `O, S (SA, OPS, TS via reveal)` · default: `sensitive`
At least one row (`>= 1`) is required at creator onboarding (`5.4`, `BKO-071`), covering every account held on supported platforms plus optional website. **Never shown to brands or Support (`FD-21`).**
- `id UUID PK`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE`, `platform TEXT NOT NULL CHECK (platform IN ('instagram','tiktok','youtube','linkedin','snapchat','x','facebook','pinterest','website','other'))`, `handle_or_url_ciphertext BYTEA NOT NULL` `[sensitive]`, `dek_wrapped BYTEA NOT NULL` `[secret]`, `kms_key_version TEXT NOT NULL` `[internal]`, `handle_hmac BYTEA NOT NULL` (checked against `under_18_blocklist_handles` `BKO-129` `[secret]`), `follower_count INTEGER` (staff-recorded `[sensitive]`), `verified_by_staff BOOLEAN NOT NULL DEFAULT false` `[internal]`, `verified_by UUID REFERENCES users(id)` `[internal]`, `verified_at TIMESTAMPTZ` `[internal]`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (creator_id, platform, handle_hmac)`.

#### `creator_usage_rights_rates` (`22.14`, `BR-15`, `FD-10`, `FD-16`, `B.9.2`) · creator · `O, S` (brands read offered rights, max terms & computed campaign fee) · default: `internal`
Stores the creator's own per-right terms and fee matrix across the **6 right codes** and **4 term tiers**. Zero commission is ever charged on usage-rights fees (`BR-15`).
- `id UUID PK`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE`, `right_code TEXT NOT NULL CHECK (right_code IN ('organic_social','paid_social','website','email','raw_footage','exclusivity'))`, `offered BOOLEAN NOT NULL DEFAULT false`, `max_term TEXT CHECK (max_term IN ('3m','6m','12m','perpetual'))`, `term TEXT NOT NULL CHECK (term IN ('3m','6m','12m','perpetual'))`, `fee_minor BIGINT` (`NULL` when `offered = true` renders `"Rights fee to agree"` and blocks staff match approval `B.4.1`), `currency CHAR(3) NOT NULL CHECK (currency IN ('EUR','USD','GBP'))`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (creator_id, right_code, term)`.

#### `creator_private_addresses` (`22.14`, `BR-16`, `BKO-135`, `B.9.2`) · creator · `O, S (SA, OPS, TS via reveal)` · default: `sensitive`
Replaces all shipping/phone fields on `creator_profiles`. **Never accessible to brands or agencies (`BKO-136`).** Staff reveals for `operations` and `trust_safety` automatically expire **30 days after the job reaches `paid` or `cancelled`** (`BKO-135`, `BKO-JOB-023`); after that window, only `super_admin` may reveal with `reason_code IN ('legal_request','dispute_evidence')`.
- `creator_id UUID PRIMARY KEY REFERENCES creator_profiles(id) ON DELETE CASCADE`, `line1_ciphertext BYTEA NOT NULL`, `line2_ciphertext BYTEA`, `city_ciphertext BYTEA NOT NULL`, `region_ciphertext BYTEA`, `postal_code_ciphertext BYTEA NOT NULL`, `country CHAR(2) NOT NULL`, `phone_e164_ciphertext BYTEA NOT NULL`, `phone_hmac BYTEA NOT NULL` (`[secret]`, checked against `under_18_blocklist`), `delivery_notes_ciphertext BYTEA`, `dek_wrapped BYTEA NOT NULL` `[secret]`, `kms_key_version TEXT NOT NULL` `[internal]`, `updated_at TIMESTAMPTZ NOT NULL`.

#### `creator_portfolio_items`, `onboarding_assignments` & `city_locations` (`22.3`, `22.12`)
- **`creator_portfolio_items`** (`portfolio_items`, `[public]` when creator is `approved`, hosted files only `BR-08`): `id UUID PK`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `file_id UUID NOT NULL REFERENCES files(id)`, `title TEXT NOT NULL`, `format TEXT NOT NULL`, `niche TEXT`, `language TEXT`, `capabilities TEXT[] NOT NULL DEFAULT '{}'`, `description TEXT`, `share_permission_confirmed BOOLEAN NOT NULL DEFAULT true`, `featured BOOLEAN NOT NULL DEFAULT false`, `sort_order SMALLINT NOT NULL DEFAULT 0`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`onboarding_assignments`** (access `O, S`, default `internal`): `id UUID PK`, `creator_id UUID UNIQUE NOT NULL REFERENCES creator_profiles(id)`, `topic TEXT`, `started_at TIMESTAMPTZ`, `due_at TIMESTAMPTZ` (48h window), `restarts_used SMALLINT NOT NULL DEFAULT 0 CHECK (restarts_used <= 1)`, `submission_file_id UUID REFERENCES files(id)`, `note TEXT`, `self_made_confirmed BOOLEAN NOT NULL DEFAULT false`, `status TEXT NOT NULL CHECK (status IN ('not_started','in_progress','submitted','reviewed'))`, `feedback TEXT`, `tags TEXT[] NOT NULL DEFAULT '{}'`, `reviewed_by UUID REFERENCES users(id)`, `reviewed_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`city_locations`** (`22.12`, platform `[public]`, `earthdistance` GiST index): `id BIGSERIAL PK`, `country_code CHAR(2) NOT NULL`, `city_name TEXT NOT NULL`, `admin_area TEXT`, `latitude DOUBLE PRECISION NOT NULL`, `longitude DOUBLE PRECISION NOT NULL`, `population INTEGER`, `source TEXT NOT NULL`, `earth_coord EARTH GENERATED ALWAYS AS (ll_to_earth(latitude, longitude)) STORED`.

#### Under-18 Compliance & Zero-PII Blocklist (`B.3.12`, `B.5.8`, `B.9.2`, `FD-21`)
- **`under_18_reviews`** (access `S`, default `internal`): `id UUID PK`, `user_id UUID NOT NULL REFERENCES users(id)`, `source TEXT NOT NULL CHECK (source IN ('report','verification_note','keyword_signal','rejection_under_18','staff_manual'))`, `status TEXT NOT NULL CHECK (status IN ('suspected','on_hold','cleared','confirmed'))` (`B.5.8`), `opened_by UUID REFERENCES users(id)` (`NULL` = system), `decided_by UUID REFERENCES users(id)`, `decided_at TIMESTAMPTZ`, `notes_ciphertext BYTEA` `[sensitive]`, `dek_wrapped BYTEA` `[secret]`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`under_18_blocklist`** (access `S (trust_safety, super_admin)`, default `secret`): **Stores Cloud KMS HMAC-SHA256 digests only (key `dyna-under18-hmac`), zero plaintext PII (`BKO-128`, `XC-61`).** Columns: `id UUID PK`, `email_hmac BYTEA UNIQUE` (`HMAC-SHA256(dyna-under18-hmac, canonical_email)`), `phone_hmac BYTEA` (`HMAC-SHA256(dyna-under18-hmac, phone_e164)`), `hmac_key_version TEXT NOT NULL`, `retain_until DATE NOT NULL` (DOB range reaches 19 years, or `created_at + 5 years` if unknown; auto-purged by `BKO-JOB-023` `FD-21`), `source_review_id UUID NOT NULL REFERENCES under_18_reviews(id)`, `blocked_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`. Indexed on `email_hmac`, `phone_hmac`, and `retain_until`.
- **`under_18_blocklist_handles`** (access `S (trust_safety, super_admin)`, default `secret`): `id UUID PK`, `blocklist_id UUID NOT NULL REFERENCES under_18_blocklist(id) ON DELETE CASCADE`, `platform TEXT NOT NULL`, `handle_hmac BYTEA NOT NULL` (`HMAC-SHA256(dyna-under18-hmac, platform || ':' || lower_handle)`), `UNIQUE (platform, handle_hmac)`. Indexed on `(platform, handle_hmac)`.

---

### 3.5 Campaigns, Matching Gate, Niche Equivalences & Briefs (`22.4`, `22.5`, `B.3.2`, `B.9.1`, `B.9.2`)

#### `campaigns` (`22.4`, `Step 3..5`, `BR-16`, `BR-18`, `B.9.1`) · workspace · `M, G, S` (`K` creator-facing columns) · default: `internal`

| Column | PG Type | Null | Constraints / Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK |
| `workspace_id` | `UUID` | NO | FK `workspaces(id)` (RLS-enforced) |
| `created_by` | `UUID` | NO | FK `users(id)` |
| `payer_type` | `TEXT` | NO | `CHECK (payer_type IN ('brand','agency'))` |
| `payer_agency_id` | `UUID` | YES | FK `agency_organisations(id)` (`NOT NULL` when `payer_type = 'agency'`) |
| `managed_fund_allocation_id` | `UUID` | YES | FK `managed_fund_allocations(id)` (`B.9.1`) |
| `title` | `TEXT` | NO | `[public]` on opportunity listings |
| `company` | `TEXT` | NO | `[public]` |
| `product` | `TEXT` | NO | `[public]` |
| `website` | `TEXT` | YES | `[public]` |
| `industry` | `TEXT` | NO | `[public]` |
| `target_niche` | `TEXT` | NO | Required at publish from Appendix A.9 (`BR-18`, `XC-25`) `[public]` |
| `objective` | `TEXT` | NO | `[public]` |
| `audience` | `TEXT` | NO | |
| `idea` | `TEXT` | NO | |
| `claims_avoid` | `TEXT` | YES | |
| `linked_objective_id` | `UUID` | YES | FK `objectives(id)` |
| `initiative_id` | `UUID` | YES | FK `initiatives(id)` |
| `formats` | `TEXT[]` | NO | GIN-indexed |
| `platforms` | `TEXT[]` | NO | |
| `assets_per_creator` | `SMALLINT` | NO | `CHECK (assets_per_creator >= 1)` |
| `video_length` | `TEXT` | NO | |
| `delivery_format` | `TEXT` | NO | `CHECK (delivery_format IN ('raw','light','full','both'))` |
| `deadline_mode` | `TEXT` | NO | `DEFAULT 'fixed_date' CHECK (deadline_mode IN ('fixed_date','days_from_receipt'))` (`Step 3`, `XC-44`) |
| `deadline_from_receipt` | `BOOLEAN` | NO | Generated/synced `deadline_mode = 'days_from_receipt'` (`22.4`) |
| `production_window_days` | `SMALLINT` | YES | `NOT NULL` when `deadline_mode = 'days_from_receipt'` (`B.9.1`) |
| `deadline` | `DATE` | NO | Evaluated at `23:59:59` in `deadline_tz` |
| `deadline_tz` | `TEXT` | NO | IANA TZ |
| `schedule_type` | `TEXT` | NO | `CHECK (schedule_type IN ('one_time','recurring'))` |
| `recurrence_frequency` | `TEXT` | YES | `CHECK (recurrence_frequency IN ('weekly','biweekly','monthly','every_n_days'))` |
| `recurrence_every_n_days` | `SMALLINT` | YES | `CHECK (recurrence_every_n_days BETWEEN 3 AND 90)` |
| `first_delivery_date` | `DATE` | YES | |
| `recurrence_end_mode` | `TEXT` | YES | `CHECK (recurrence_end_mode IN ('cycles','end_date'))` |
| `recurring_cycles_count` | `SMALLINT` | YES | `CHECK (recurring_cycles_count IS NULL OR (recurring_cycles_count BETWEEN 2 AND 24 AND (recurring_cycles_count <= 10 OR managed_fund_allocation_id IS NOT NULL)))` (`FD-21`, `CYC-001`) |
| `recurrence_end_date` | `DATE` | YES | |
| `review_window_hours` | `SMALLINT` | NO | `DEFAULT 72` fixed 72h review SLA (`FD-11`, `REV-009`) |
| `revision_days` | `SMALLINT` | NO | `DEFAULT 3 CHECK (revision_days BETWEEN 1 AND 7)` |
| `shipping_required` | `BOOLEAN` | NO | `DEFAULT false` (`BR-16` Dynamisia-fulfilled) |
| `shipping_product_description` | `TEXT` | YES | Required when `shipping_required = true` (`Step 3`) |
| `shipping_instructions` | `TEXT` | YES | Pickup address / warehouse notes (`shipping_notes` in `22.4`) |
| `shipping_quantity` | `SMALLINT` | YES | `CHECK (shipping_quantity IS NULL OR shipping_quantity >= 1)` |
| `shipping_declared_value_minor` | `BIGINT` | YES | In campaign `currency` |
| `shipping_return_required` | `BOOLEAN` | NO | `DEFAULT false` (`BKO-133`) |
| `creators_needed` | `SMALLINT` | NO | `CHECK (creators_needed BETWEEN 1 AND 50)` |
| `visibility` | `TEXT` | NO | `CHECK (visibility IN ('public','invite','managed'))` |
| `languages` | `TEXT[]` | NO | GIN-indexed |
| `dialects` | `TEXT[]` | NO | `DEFAULT '{}'` |
| `countries` | `CHAR(2)[]` | NO | Empty = worldwide remote |
| `city_location_id` | `BIGINT` | YES | FK `city_locations(id)` |
| `radius_km` | `SMALLINT` | YES | |
| `capabilities` | `TEXT[]` | NO | `DEFAULT '{}'` |
| `capability_other` | `TEXT` | YES | |
| `social_mode` | `TEXT` | NO | `CHECK (social_mode IN ('asset','profile','post'))` |
| `social_platforms` | `TEXT[]` | NO | `DEFAULT '{}'` |
| `posts_per_creator` | `SMALLINT` | NO | `DEFAULT 0` |
| `posting_expectations` | `TEXT` | YES | |
| `equipment` | `TEXT[]` | NO | `DEFAULT '{}'` |
| `demographic_text` | `TEXT` | YES | |
| `budget_per_creator_minor` | `BIGINT` | NO | `CHECK (budget_per_creator_minor BETWEEN 5000 AND 1000000)` (`CUR-007`) |
| `currency` | `CHAR(3)` | NO | `CHECK (currency IN ('EUR','USD','GBP'))` |
| `revision_rounds` | `SMALLINT` | NO | `DEFAULT 1` |
| `approval_workflow` | `TEXT` | NO | `CHECK (approval_workflow IN ('single','two_step','precheck'))` |
| `approver_user_id` | `UUID` | YES | FK `users(id)` (`BKO-103` reassignable approver) |
| `usage_rights` | `TEXT[]` | NO | Subset of the 6 right codes |
| `usage_term` | `TEXT` | NO | `CHECK (usage_term IN ('3m','6m','12m','perpetual'))` |
| `portfolio_use` | `TEXT` | NO | `CHECK (portfolio_use IN ('allowed','not_allowed_required'))` (`DEC-12`) |
| `instructions` | `TEXT` | YES | |
| `value_split` | `JSONB` | NO | Informational guidance snapshot (`Step 5`) |
| `commission_rate_bps_snapshot` | `INTEGER` | NO | Copied at creation (`1500` = `15%`, `BR-05`) |
| `brand_fee_minor_snapshot` | `BIGINT` | NO | Copied at creation (`2000` per currency, `BR-05`) |
| `brief_placeholder_detected` | `BOOLEAN` | NO | `DEFAULT false` flags `[`, `]`, `TBD`, `lorem`, `XX` (`B.9.1`, `BKO-054`) |
| `status` | `TEXT` | NO | Canonical `CampaignStatus` (Section 5.1) |
| `current_brief_version` | `INTEGER` | NO | `DEFAULT 1` |
| `published_at` | `TIMESTAMPTZ` | YES | |
| `paused_at` | `TIMESTAMPTZ` | YES | |
| `cancelled_at` | `TIMESTAMPTZ` | YES | |
| `cancel_reason` | `TEXT` | YES | |
| `version` | `INTEGER` | NO | `DEFAULT 1` |
| `created_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |

#### Briefs, Brief Versions, Slots, Recurring Cycles & Attachments (`22.4`, `22.6`)
- **`briefs`** (1:1 header per campaign, access `M, G, S, K`): `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `campaign_id UUID UNIQUE NOT NULL REFERENCES campaigns(id)`, `active_version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`brief_versions`** (immutable versioned rows `22.4`, access `M, G, S, K`): `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `brief_id UUID NOT NULL REFERENCES briefs(id)`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `version INTEGER NOT NULL`, `state TEXT NOT NULL CHECK (state IN ('draft','shared','approved'))`, `sections JSONB NOT NULL` (immutable snapshot `{section: {text, origin: 'drafted'|'edited'|'written'}}`), `change_summary TEXT`, `created_by UUID NOT NULL REFERENCES users(id)`, `approved_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`, `UNIQUE (campaign_id, version)`.
- **`brief_acknowledgements`** (`22.6`): `id UUID PK`, `workspace_id UUID NOT NULL`, `brief_version_id UUID NOT NULL REFERENCES brief_versions(id)`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `response TEXT NOT NULL CHECK (response IN ('read','scope_change'))`, `reason TEXT`, `responded_at TIMESTAMPTZ NOT NULL`, `UNIQUE (brief_version_id, creator_id)`.
- **`campaign_slots`** (`22.4`): `id UUID PK`, `workspace_id UUID NOT NULL`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `slot_number SMALLINT NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('open','filled','completed','closed'))`, `current_job_id UUID`, `closed_at TIMESTAMPTZ`, `closed_by UUID REFERENCES users(id)` (`NULL` = system), `refund_id UUID`, `replacement_window_ends_at TIMESTAMPTZ` (48h `CAN-005`), `UNIQUE (campaign_id, slot_number)`.
- **`recurring_cycles`** (`campaign_cycles` in `22.4`, `CYC-004`..`CYC-008`): `id UUID PK`, `workspace_id UUID NOT NULL`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `cycle_number SMALLINT NOT NULL`, `start_date DATE NOT NULL`, `deadline DATE NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('scheduled','awaiting_funding','active','skipped','paused','completed','cancelled'))`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (campaign_id, cycle_number)`.
- **`campaign_attachments`** (`22.4`, access `M, G, S, K` selected creators): `workspace_id UUID NOT NULL`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `brand_file_id UUID NOT NULL REFERENCES brand_files(id)`, `PRIMARY KEY (campaign_id, brand_file_id)`.
- **`saved_creators`** (`22.5`, access `M, G`): `id UUID PK`, `workspace_id UUID NOT NULL`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `notes TEXT`, `tags TEXT[] NOT NULL DEFAULT '{}'`, `saved_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (workspace_id, creator_id)`.
- **`saved_opportunities`** (`22.5`, access `O` creator): `id UUID PK`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `created_at TIMESTAMPTZ NOT NULL`, `UNIQUE (creator_id, campaign_id)`.

#### Pilot Staff Matching Gate: `applications`, `invitations`, `recommendations`, `matching_decisions`, `niche_equivalences` (`22.5`, `BR-18`, `B.3.2`, `B.5.1`, `B.5.2`, `B.9.2`)
- **`applications`** (access `M, G, K, S`, default `internal`; brands NEVER see `pending_staff_review` or `staff_declined` rows `B.5.1`):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `origin TEXT NOT NULL CHECK (origin IN ('applied','invited','managed'))`, `proposal TEXT NOT NULL` (masked), `available_confirmed BOOLEAN NOT NULL`, `proposed_date DATE`, `cross_niche BOOLEAN NOT NULL DEFAULT false` (`FD-07`), `cross_niche_recommendation_id UUID REFERENCES recommendations(id)`, `match_score SMALLINT NOT NULL` (**hidden in pilot**; stored for baseline learning only `BKO-058`), `match_breakdown JSONB NOT NULL` (**hidden in pilot**), `fit_label TEXT` (set to `'80%+ Fit'` on staff approval `BKO-063`), `usage_rights_mode TEXT CHECK (usage_rights_mode IN ('included','add_on'))`, `usage_rights_fee_minor BIGINT`, `usage_rights_fee_currency CHAR(3)`, `usage_rights_fx_rate_micros BIGINT`, `usage_rights_fee_locked_at TIMESTAMPTZ`, `usage_rights_fee_brand_accepted_at TIMESTAMPTZ`, `usage_rights_fee_creator_confirmed_at TIMESTAMPTZ`, `status TEXT NOT NULL CHECK (status IN ('pending_staff_review','staff_declined','new','shortlisted','selected','not_selected','withdrawn','closed'))` (creator-facing labels map `pending_staff_review`/`new`/`shortlisted` -> `"Applied"`, `staff_declined`/`not_selected`/`closed` -> `"Not selected"` `B.5.1`), `staff_decision_id UUID REFERENCES matching_decisions(id)`, `decline_reason TEXT`, `decided_by UUID REFERENCES users(id)`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (campaign_id, creator_id)`. Partial index `ON applications(status, created_at) WHERE status = 'pending_staff_review'` (`B.9.3`). Portfolio samples in `application_samples` (`22.11`).
- **`invitations`** (`campaign_invitations` in `22.5`, `B.5.2`, `B.9.1`; creator sees only once `status = 'pending'` after staff gate):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `invited_by UUID NOT NULL REFERENCES users(id)`, `by_staff BOOLEAN NOT NULL DEFAULT false`, `message TEXT NOT NULL` (masked), `status TEXT NOT NULL CHECK (status IN ('pending_staff_review','staff_declined','pending','accepted','declined','expired','withdrawn'))`, `staff_decision_id UUID REFERENCES matching_decisions(id)`, `expires_at TIMESTAMPTZ` (set to `approved_at + 5 days` when staff approve `BKO-063`), `decline_reason TEXT`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Partial index `ON invitations(status, created_at) WHERE status = 'pending_staff_review'` (`B.9.3`).
- **`managed_shortlists`** (`22.5`, `MNG-002`): `id UUID PK`, `workspace_id UUID NOT NULL`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `staff_id UUID NOT NULL REFERENCES users(id)`, `due_at TIMESTAMPTZ NOT NULL` (`48h` SLA, alert at `36h` `BKO-JOB-011`), `status TEXT NOT NULL CHECK (status IN ('open','delivered'))`, `delivered_at TIMESTAMPTZ`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Items and locked usage-rights snapshots live in `managed_shortlist_items` (`22.11`).
- **`recommendations`** (`22.9`, `22.14`, `BKO-056a`, `FD-07`, access `O, S`):
  `id UUID PK`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `campaign_id UUID REFERENCES campaigns(id)`, `rule_code TEXT NOT NULL`, `cross_niche BOOLEAN NOT NULL DEFAULT false` (Dyna cross-niche path `MNG-005`), `fit_label TEXT NOT NULL DEFAULT '80%+ Fit'`, `internal_rank_score SMALLINT` (`[internal]` **never exposed as a 0..100 score to any brand or creator**), `data JSONB NOT NULL DEFAULT '{}'`, `text_noticed TEXT NOT NULL`, `text_try TEXT NOT NULL`, `text_why TEXT NOT NULL`, `action_link TEXT NOT NULL`, `based_on_shared_goal BOOLEAN NOT NULL DEFAULT false`, `shown_at TIMESTAMPTZ`, `acted_at TIMESTAMPTZ`, `acted_via TEXT CHECK (acted_via IN ('application'))`, `dismissed_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`.
- **`matching_decisions`** (`B.9.2`, access `S`, default `internal`):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `slot_id UUID REFERENCES campaign_slots(id)`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `application_id UUID REFERENCES applications(id)`, `invitation_id UUID REFERENCES invitations(id)`, `cross_niche_recommendation_id UUID REFERENCES recommendations(id)`, `origin TEXT NOT NULL CHECK (origin IN ('applied','invited','managed','replacement'))`, `decision TEXT NOT NULL CHECK (decision IN ('approved','declined'))`, `reason_code TEXT NOT NULL`, `reason_text TEXT NOT NULL`, `fit_label_snapshot TEXT`, `match_breakdown JSONB NOT NULL` (hidden baseline score snapshot), `creator_status_snapshot TEXT NOT NULL`, `hard_filters_snapshot JSONB NOT NULL`, `decided_by UUID NOT NULL REFERENCES users(id)`, `undone_at TIMESTAMPTZ` (15-min undo window before counterparty acts `BKO-068`), `undone_by UUID REFERENCES users(id)`, `learning_record_id UUID REFERENCES learning_records(id)`, `created_at TIMESTAMPTZ NOT NULL`. Indexes `(campaign_id, created_at)`, `(creator_id)`.
- **`niche_equivalences`** (`B.3.18`, `FD-07`, platform access `S`, edited by `super_admin`):
  `niche_a TEXT NOT NULL`, `niche_b TEXT NOT NULL CHECK (niche_a < niche_b)`, `reason TEXT NOT NULL`, `created_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `PRIMARY KEY (niche_a, niche_b)`.

---

### 3.6 Jobs, Recurring Cycles, Shipping & Submissions (`22.6`, `B.3.8`, `B.3.10`, `B.9.1`, `B.9.2`)

#### `jobs` (`22.6`, `B.4.1`, `B.5.11`, `B.9.1`) · workspace · `M, G, K, S` · default: `internal`
Contractual execution unit pairing one `campaign_slots` row with one `creator_profiles` row. Carries the **locked usage-rights and commission decomposition** (`B.4.1`, `FD-10`, `FD-16`) and **zero brand-facing shipping address columns** (`shipping_tasks` handles all logistics `BR-16`).

| Column | PG Type | Null | Constraints / Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK |
| `workspace_id` | `UUID` | NO | FK `workspaces(id)` (RLS-enforced) |
| `campaign_id` | `UUID` | NO | FK `campaigns(id)` |
| `slot_id` | `UUID` | NO | FK `campaign_slots(id)` |
| `cycle_id` | `UUID` | YES | FK `recurring_cycles(id)` |
| `creator_id` | `UUID` | NO | FK `creator_profiles(id)` |
| `application_id` | `UUID` | YES | FK `applications(id)` |
| `status` | `TEXT` | NO | Canonical `JobStatus` (Section 5.1; `approved_and_released` on approve `FD-01`) |
| `creator_stage` | `TEXT` | NO | Creator-facing stage (`'approved_and_paid'`, `'payment_on_its_way'`, etc. `10.2`) |
| `selected_by` | `UUID` | NO | FK `users(id)` |
| `selected_at` | `TIMESTAMPTZ` | NO | |
| `confirm_due_at` | `TIMESTAMPTZ` | NO | `selected_at + INTERVAL '72 hours'` (`JOB-003`) |
| `confirmed_at` | `TIMESTAMPTZ` | YES | Requires payout readiness + shipping address if `shipping_required` |
| `no_portfolio_ack_at` | `TIMESTAMPTZ` | YES | Mandatory when `portfolio_use = 'not_allowed_required'` (`DEC-12`) |
| `production_started_at` | `TIMESTAMPTZ` | YES | Set when `2_3` milestone (+ shipping quote) is funded (`BR-01`, `FD-04`) |
| `deadline` | `DATE` | NO | Updated to `delivered_date + production_window_days` when `deadline_from_receipt` |
| `deadline_paused_at` | `TIMESTAMPTZ` | YES | Set during shipping incident or dispute/hold (`B.9.1`, `BKO-132`) |
| `deadline_paused_days_total` | `INTEGER` | NO | `DEFAULT 0` (`B.9.1`) |
| `review_due_at` | `TIMESTAMPTZ` | YES | `submitted_at + INTERVAL '72 hours'` fixed 72h review window (`FD-11`, `REV-009`) |
| `budget_minor` | `BIGINT` | NO | Campaign slot budget `B` |
| `usage_rights_mode_snapshot` | `TEXT` | NO | `CHECK (usage_rights_mode_snapshot IN ('included','add_on'))` (`FD-10`, ` CHECK (usage_rights_mode_snapshot = 'add_on' OR usage_rights_fee_minor < budget_minor)` `B.4.1`) |
| `usage_rights_fee_minor` | `BIGINT` | NO | `DEFAULT 0` locked `R` in campaign `currency` (`0%` commission `FD-16`) |
| `usage_rights_fee_currency` | `CHAR(3)` | NO | Creator's source rate currency prior to FX lock |
| `usage_rights_fx_rate_micros` | `BIGINT` | NO | `DEFAULT 1000000` live FX rate snapshot at staff match approval (`11.1`) |
| `usage_rights_fee_locked_at` | `TIMESTAMPTZ` | NO | |
| `usage_rights_fee_brand_accepted_at` | `TIMESTAMPTZ` | NO | Accepted in selection dialog (`JOB-002`) |
| `usage_rights_fee_creator_confirmed_at` | `TIMESTAMPTZ` | YES | Re-confirmed at `JOB-003` |
| `commission_base_minor` | `BIGINT` | NO | Production part `P`: `B` (`add_on`) or `B - R` (`included`) (`B.4.1`) |
| `commission_rate_bps_snapshot` | `INTEGER` | NO | Copied from campaign/creator override |
| `commission_minor` | `BIGINT` | NO | `(commission_base_minor * commission_rate_bps_snapshot + 5000) / 10000` half-up (`B.4.1`) |
| `creator_net_minor` | `BIGINT` | NO | `commission_base_minor - commission_minor + usage_rights_fee_minor` (`B.4.1`) |
| `currency` | `CHAR(3)` | NO | `CHECK (currency IN ('EUR','USD','GBP'))` |
| `revision_rounds_included` | `SMALLINT` | NO | |
| `revision_rounds_used` | `SMALLINT` | NO | `DEFAULT 0` |
| `under_hold_reason` | `TEXT` | YES | `[internal]` (`B.9.1`) |
| `brand_feedback_ciphertext` | `BYTEA` | YES | `[sensitive]` private feedback to creator + staff |
| `creator_feedback_ciphertext` | `BYTEA` | YES | `[sensitive]` creator + staff only |
| `dek_wrapped` | `BYTEA` | YES | `[secret]` |
| `completed_at` | `TIMESTAMPTZ` | YES | |
| `cancelled_at` | `TIMESTAMPTZ` | YES | |
| `version` | `INTEGER` | NO | `DEFAULT 1` |
| `created_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |

#### Job Extensions, Post Links & Pending Selection Ack (`22.6`)
- **`job_deadline_extensions`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `days SMALLINT NOT NULL`, `reason TEXT NOT NULL`, `created_by UUID REFERENCES users(id)` (`NULL` = system automatic `JOB-005` or pause lift), `created_at TIMESTAMPTZ NOT NULL`.
- **`job_post_links`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `platform TEXT NOT NULL`, `url TEXT NOT NULL`, `added_at TIMESTAMPTZ NOT NULL`, `confirmed_at TIMESTAMPTZ`.
- **`pending_selection_acks`** (`DEC-09`, inactive while `feature_manual_matching_only = true` `CRA-004`): `id UUID PK`, `workspace_id UUID NOT NULL`, `job_id UUID UNIQUE NOT NULL REFERENCES jobs(id)`, `user_id UUID NOT NULL REFERENCES users(id)`, `wording_version TEXT NOT NULL`, `acknowledged_at TIMESTAMPTZ NOT NULL`.

#### Dynamisia-Managed Shipping: `shipping_tasks` & `shipping_lines` (`B.3.10`, `B.5.3`, `B.9.2`, `BR-16`, `FD-03`, `FD-04`, `FD-17`)
- **`shipping_tasks`** (workspace-owned, access `S`; brand/agency API exposes **status, carrier, tracking_number, tracking_url, shipped_at, delivered_at only** via `BrandShippingStatusDto` - zero destination fields `BKO-136`):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `type TEXT NOT NULL CHECK (type IN ('outbound','return'))`, `status TEXT NOT NULL CHECK (status IN ('quote_needed','quote_ready','ready_to_ship','shipped','delivered','incident','returned','cancelled'))` (`B.5.3`; **no override**: `shipped` allowed strictly from `ready_to_ship` after `2_3` + quote payment `FD-04`), `source_notes TEXT`, `product_description TEXT NOT NULL`, `quantity SMALLINT NOT NULL DEFAULT 1`, `declared_value_minor BIGINT`, `currency CHAR(3) NOT NULL`, `quote_carrier TEXT`, `quote_service TEXT`, `quote_minor BIGINT`, `quote_currency CHAR(3)`, `quote_fx_rate_micros BIGINT`, `quote_transit_days SMALLINT`, `quoted_by UUID REFERENCES users(id)`, `quoted_at TIMESTAMPTZ`, `funded_at TIMESTAMPTZ`, `funding_payment_id UUID REFERENCES payments(id)`, `carrier TEXT`, `tracking_number TEXT`, `tracking_url TEXT`, `estimated_delivery_date DATE`, `label_file_id UUID REFERENCES files(id)`, `actual_cost_minor BIGINT`, `actual_cost_currency CHAR(3)`, `difference_minor BIGINT`, `difference_handling TEXT CHECK (difference_handling IN ('charged_with_final_third','credited','separate_request','refunded','absorbed_dynamisia_error'))` (`BKO-132a`), `adjustment_payment_id UUID REFERENCES payments(id)`, `shipped_at TIMESTAMPTZ`, `delivered_at TIMESTAMPTZ`, `delivered_confirmed_by TEXT CHECK (delivered_confirmed_by IN ('staff','creator'))`, `incident_type TEXT CHECK (incident_type IN ('lost','damaged','returned','customs'))`, `incident_notes TEXT`, `cancelled_at TIMESTAMPTZ`, `updated_by UUID REFERENCES users(id)`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Partial unique index `UNIQUE (job_id, type) WHERE status <> 'cancelled'` and index `(status, created_at)` (`B.9.3`).
- **`shipping_lines`** (`B.9.2`, access `S, M (Owner, Finance: amount only)`):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `shipping_task_id UUID NOT NULL REFERENCES shipping_tasks(id)`, `amount_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `billed_via TEXT NOT NULL CHECK (billed_via IN ('next_payment','managed_fund','invoice'))`, `invoice_line_id UUID`, `status TEXT NOT NULL CHECK (status IN ('pending','billed','collected','waived'))`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.

#### Submissions, Review Comments, Decisions, Usage Rights & Approved Assets (`22.6`)
- **`submissions`**: `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `version_number SMALLINT NOT NULL`, `note TEXT` (masked), `confirmed_brief_at TIMESTAMPTZ NOT NULL`, `confirmed_ownership_at TIMESTAMPTZ NOT NULL`, `confirmed_rights_at TIMESTAMPTZ NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('submitted','in_precheck','in_review','approved','partly_approved','revision_requested','rejected'))`, `media_warnings JSONB NOT NULL DEFAULT '[]'` (`BKO-114` non-blocking FFmpeg duration/aspect/audio warnings), `submitted_at TIMESTAMPTZ NOT NULL`, `opened_at TIMESTAMPTZ`, `decided_at TIMESTAMPTZ`, `review_due_at TIMESTAMPTZ NOT NULL` (`submitted_at + INTERVAL '72 hours'`, extendable once up to 72h by staff `BKO-API-054`), `review_extended_once BOOLEAN NOT NULL DEFAULT false`, `version INTEGER NOT NULL DEFAULT 1`, `UNIQUE (job_id, version_number)`. Deliverable items live in `submission_items` (`submission_files` in `22.11`).
- **`review_comments`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `submission_id UUID NOT NULL REFERENCES submissions(id)`, `author_id UUID NOT NULL REFERENCES users(id)`, `timestamp_ms INTEGER` (`NULL` = general), `checklist_item TEXT`, `category TEXT`, `body TEXT NOT NULL` (masked), `translations_cache JSONB NOT NULL DEFAULT '{}'` (`LNG-004`), `requested_change TEXT`, `outside_scope_flag BOOLEAN NOT NULL DEFAULT false` (`REV-007`), `state TEXT NOT NULL CHECK (state IN ('draft','sent'))` (`draft` visible to brand side only), `created_at TIMESTAMPTZ NOT NULL`.
- **`review_decisions`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `submission_id UUID NOT NULL REFERENCES submissions(id)`, `step TEXT NOT NULL CHECK (step IN ('reviewer_recommendation','precheck','decision'))`, `decision TEXT NOT NULL CHECK (decision IN ('approve','approve_assets','revision','reject','ready','needs_changes','pass','return','block'))`, `reason_code TEXT`, `reason_text TEXT`, `extra_round_option TEXT CHECK (extra_round_option IN ('ask','paid','help'))`, `extra_amount_minor BIGINT`, `actor_id UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`. Covered asset numbers in `review_decision_assets` (`22.11`).
- **`usage_rights_agreements`** (`22.6`, `22.14`, `RGT-001`): `id UUID PK`, `workspace_id UUID NOT NULL`, `job_id UUID UNIQUE NOT NULL REFERENCES jobs(id)`, `rights TEXT[] NOT NULL`, `term TEXT NOT NULL CHECK (term IN ('3m','6m','12m','perpetual'))`, `usage_rights_mode TEXT NOT NULL CHECK (usage_rights_mode IN ('included','add_on'))`, `usage_rights_fee_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `portfolio_use TEXT NOT NULL CHECK (portfolio_use IN ('allowed','not_allowed'))`, `start_date DATE`, `end_date DATE` (`NULL` = perpetual), `exclusivity_text TEXT`, `summary_text TEXT NOT NULL`, `brand_ack_at TIMESTAMPTZ NOT NULL`, `brand_ack_by UUID NOT NULL REFERENCES users(id)`, `creator_ack_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`approved_assets`** (`assets` in `22.6`, access `M, G, S` and `K` own work): `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `submission_id UUID NOT NULL REFERENCES submissions(id)`, `file_id UUID NOT NULL REFERENCES files(id)`, `asset_number SMALLINT NOT NULL`, `is_raw BOOLEAN NOT NULL DEFAULT false`, `approved_at TIMESTAMPTZ NOT NULL`, `rights_end_date DATE`, `expiry_notified_at TIMESTAMPTZ` (30d alert `BKO-JOB-006`), `tags TEXT[] NOT NULL DEFAULT '{}'`, `created_at TIMESTAMPTZ NOT NULL`.
- **`rights_extensions`** (`22.6`): `id UUID PK`, `workspace_id UUID NOT NULL`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `amount_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `new_term TEXT NOT NULL`, `new_end_date DATE`, `offered_by UUID NOT NULL REFERENCES users(id)`, `status TEXT NOT NULL CHECK (status IN ('offered','accepted','declined','funded','released'))`, `milestone_id UUID`, `release_id UUID`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Covered assets in `rights_extension_assets` (`22.11`).
- **`usage_rights_amendments`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `agreement_id UUID NOT NULL REFERENCES usage_rights_agreements(id)`, `extension_id UUID NOT NULL REFERENCES rights_extensions(id)`, `old_end_date DATE`, `new_end_date DATE`, `summary_text TEXT NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`.
- **`extra_round_offers`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `submission_id UUID NOT NULL REFERENCES submissions(id)`, `proposed_by UUID NOT NULL REFERENCES users(id)`, `amount_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('offered','accepted','declined','funded','released'))`, `milestone_id UUID`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`cancellation_requests`**: `id UUID PK`, `workspace_id UUID NOT NULL`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `requested_by UUID NOT NULL REFERENCES users(id)`, `side TEXT NOT NULL CHECK (side IN ('brand','creator'))`, `reason TEXT NOT NULL`, `details TEXT`, `status TEXT NOT NULL CHECK (status IN ('open','agreed','escalated','closed'))`, `outcome JSONB` (immutable snapshot), `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.

---

### 3.7 Money, 16-Account Double-Entry Ledger, Managed Funds & Reconciliation (`22.7`, `B.4`, `B.5.5`, `B.5.6`, `B.9.1`, `B.9.2`)

#### `milestones` (`22.7`, `11.1`..`11.3`, `BR-01`, `BR-06`, `BR-07`, `B.4.1`, `B.9.1`) · workspace · payer, `Finance` read, `K` own job states/amounts, `S (Finance)`, `Y` · default: `internal`
Protected milestone funding units: `1_3` (`floor(B / 3)`, funded at publish), `2_3` (`floor(B / 3)`, funded after creator confirms + shipping quote `FD-04`), and `3_3` (`B - M1 - M2`, requested when creator submits and **mandatory before `Approve` unlocks**, `BR-06`, `FD-01`). Add-on usage-rights fees create a separate `usage_rights` milestone funded in the same Stripe payment as `3_3` (`0%` commission); included usage-rights fees create no extra milestone (`B.9.1`).

| Column | PG Type | Null | Constraints / Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK |
| `workspace_id` | `UUID` | NO | FK `workspaces(id)` (RLS-enforced) |
| `campaign_id` | `UUID` | NO | FK `campaigns(id)` |
| `slot_id` | `UUID` | YES | FK `campaign_slots(id)` (`1_3` prior to creator selection) |
| `job_id` | `UUID` | YES | FK `jobs(id)` (`1_3` post-selection, `2_3`, `3_3`, `usage_rights`, `extra_round`, `rights_extension`, `shipping_adjustment`, `settlement`) |
| `cycle_id` | `UUID` | YES | FK `recurring_cycles(id)` |
| `kind` | `TEXT` | NO | `CHECK (kind IN ('1_3','2_3','3_3','brand_fee','usage_rights','extra_round','rights_extension','shipping_adjustment','cycle','settlement'))` |
| `amount_minor` | `BIGINT` | NO | Exact integer minor units (`B.4.2`: `B = 10001 -> 3333 + 3333 + 3335`) |
| `currency` | `CHAR(3)` | NO | `CHECK (currency IN ('EUR','USD','GBP'))` |
| `commission_rate_bps_snapshot` | `INTEGER` | NO | `0` for `brand_fee`, `usage_rights`, and `shipping_adjustment` |
| `state` | `TEXT` | NO | `CHECK (state IN ('not_funded','requested','authorizing','failed','funded','released','refunded','on_hold','disputed'))` |
| `state_before_hold` | `TEXT` | YES | Restored verbatim when `on_hold` clears (`BR-07`) |
| `hold_reason` | `TEXT` | YES | |
| `funded_at` | `TIMESTAMPTZ` | YES | |
| `released_at` | `TIMESTAMPTZ` | YES | Set atomically with `Approve` (`FD-01`) |
| `refunded_amount_minor` | `BIGINT` | NO | `DEFAULT 0` |
| `settled_amount_minor` | `BIGINT` | YES | Populated on partial dispute settlement (`SLT-005`) |
| `refund_reason` | `TEXT` | YES | `CHECK (refund_reason IN ('cancelled_before_selection','replacement_window_expired','all_slots_closed','other'))` |
| `version` | `INTEGER` | NO | `DEFAULT 1` |
| `created_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | NO | `DEFAULT now()` |

Funding links live in `payment_milestones` (`22.11`).

#### Payments, Atomic Approval Releases, Refunds, Payouts, Invoices & Live FX (`22.7`, `22.12`, `FD-01`, `FD-18`)
- **`payments`**: `id UUID PK`, `workspace_id UUID` (`NULL` only for creator Shop), `payer_type TEXT NOT NULL CHECK (payer_type IN ('brand','agency','creator_shop'))`, `agency_id UUID REFERENCES agency_organisations(id)`, `buyer_creator_id UUID REFERENCES creator_profiles(id)`, `initiated_by UUID NOT NULL REFERENCES users(id)`, `amount_minor BIGINT NOT NULL`, `tax_amount_minor BIGINT NOT NULL DEFAULT 0`, `processor_fee_minor BIGINT NOT NULL DEFAULT 0` (absorbed by Dynamisia `BR-19`, `FD-14`), `currency CHAR(3) NOT NULL`, `method_type TEXT`, `stripe_payment_intent_id TEXT UNIQUE` `[secret]`, `stripe_charge_id TEXT` `[secret]`, `status TEXT NOT NULL CHECK (status IN ('requires_action','processing','succeeded','failed','refunded','partially_refunded','disputed'))`, `failure_reason TEXT`, `receipt_url TEXT`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`releases`** (**created atomically in the same transaction when an authorized brand role clicks `Approve`**, `BR-06`, `FD-01`, `BKO-115`):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `release_type TEXT NOT NULL CHECK (release_type IN ('job','settlement','extra_round','rights_extension'))` (`UNIQUE (job_id) WHERE release_type = 'job'` enforces `R-09`), `released_by UUID NOT NULL REFERENCES users(id)` (the approving brand user, or confirming Finance user on settlement/instruction), `gross_minor BIGINT NOT NULL`, `usage_rights_fee_minor BIGINT NOT NULL DEFAULT 0` (`0%` commission), `commission_minor BIGINT NOT NULL`, `net_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `stripe_transfer_id TEXT UNIQUE` `[secret]`, `status TEXT NOT NULL CHECK (status IN ('pending','blocked','succeeded','failed','reversed','manual_payout'))`, `blocked_reason TEXT` (`'milestone_hold' | 'reconciliation_blocked'`), `released_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`.
- **`refunds`**: `id UUID PK`, `workspace_id UUID`, `payment_id UUID NOT NULL REFERENCES payments(id)`, `milestone_id UUID REFERENCES milestones(id)`, `amount_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `reason TEXT NOT NULL`, `is_automatic BOOLEAN NOT NULL DEFAULT false` (`PAY-040`), `created_by UUID REFERENCES users(id)` (`NULL` = automatic rule), `finance_confirmed_by UUID REFERENCES users(id)`, `approval_request_id UUID REFERENCES approval_requests(id)`, `stripe_refund_id TEXT UNIQUE` `[secret]`, `status TEXT NOT NULL CHECK (status IN ('pending','succeeded','failed'))`, `created_at TIMESTAMPTZ NOT NULL`.
- **`chargebacks`** (access `S (Finance)`): `id UUID PK`, `workspace_id UUID`, `payment_id UUID NOT NULL REFERENCES payments(id)`, `stripe_dispute_id TEXT UNIQUE NOT NULL` `[secret]`, `amount_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `reason TEXT`, `evidence_due_at TIMESTAMPTZ`, `status TEXT NOT NULL`, `outcome TEXT`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`payouts`** (Stripe Connect payout mirror, access `O, S`): `id UUID PK`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `stripe_payout_id TEXT UNIQUE NOT NULL` `[secret]`, `amount_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `arrival_date DATE`, `status TEXT NOT NULL CHECK (status IN ('pending','in_transit','paid','failed','canceled'))`, `created_at TIMESTAMPTZ NOT NULL`.
- **`manual_payout_accounts`** (`DEC-07`, `MPO-003`, access `O` masked, `S (finance, super_admin)` via reveal, default `sensitive`): `id UUID PK`, `creator_id UUID UNIQUE NOT NULL REFERENCES creator_profiles(id)`, `holder_name_ciphertext BYTEA NOT NULL`, `holder_address_ciphertext BYTEA`, `bank_name_ciphertext BYTEA NOT NULL`, `bank_country CHAR(2) NOT NULL`, `currency CHAR(3) NOT NULL`, `iban_or_account_ciphertext BYTEA NOT NULL`, `swift_bic_ciphertext BYTEA NOT NULL`, `routing_code_ciphertext BYTEA`, `intermediary_ciphertext BYTEA`, `dek_wrapped BYTEA NOT NULL` `[secret]`, `kms_key_version TEXT NOT NULL` `[internal]`, `last4 CHAR(4) NOT NULL` `[internal]`, `proof_file_id UUID REFERENCES files(id)`, `tax_ack_at TIMESTAMPTZ NOT NULL` `[internal]`, `status TEXT NOT NULL CHECK (status IN ('not_set_up','waiting','verified','changes_needed','rejected'))` `[internal]`, `verified_by UUID REFERENCES users(id)` `[internal]`, `verified_at TIMESTAMPTZ` `[internal]`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`manual_payouts`** (`11.5a`, `MPO-006`..`012`, access `O` own, `S (finance, super_admin)`): `id UUID PK`, `workspace_id UUID NOT NULL`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `release_id UUID NOT NULL REFERENCES releases(id)`, `approval_request_id UUID REFERENCES approval_requests(id)`, `net_amount_minor BIGINT NOT NULL`, `campaign_currency CHAR(3) NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('waiting_release','ready','awaiting_second_approval','sent','confirmed','returned'))`, `sent_at TIMESTAMPTZ`, `amount_sent_minor BIGINT`, `currency_sent CHAR(3)`, `fx_rate_micros BIGINT`, `fees_minor BIGINT NOT NULL DEFAULT 0`, `fees_paid_by TEXT CHECK (fees_paid_by IN ('platform','creator'))`, `bank_reference_ciphertext BYTEA` `[sensitive]`, `dek_wrapped BYTEA` `[secret]`, `proof_file_id UUID REFERENCES files(id)`, `recorded_by UUID REFERENCES users(id)`, `confirmed_by UUID REFERENCES users(id) CHECK (confirmed_by IS NULL OR confirmed_by <> recorded_by)`, `confirmed_at TIMESTAMPTZ`, `creator_confirmed_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`payment_methods`** (tokenized reference only, zero card PANs): `id UUID PK`, `owner_type TEXT NOT NULL CHECK (owner_type IN ('workspace','agency','creator'))`, `owner_id UUID NOT NULL`, `stripe_payment_method_id TEXT UNIQUE NOT NULL` `[secret]`, `card_brand TEXT`, `last4 CHAR(4)`, `expiry_month SMALLINT`, `expiry_year SMALLINT`, `is_default BOOLEAN NOT NULL DEFAULT false`, `created_at TIMESTAMPTZ NOT NULL`.
- **`invoice_sequences`** (`22.12`, `TAX-001`, locked with `SELECT ... FOR UPDATE` for gapless numbering): `entity TEXT NOT NULL`, `doc_kind TEXT NOT NULL CHECK (doc_kind IN ('invoice','credit_note'))`, `year SMALLINT NOT NULL`, `prefix TEXT NOT NULL` (`'DYN'` or `'DYN-CN'`), `next_number BIGINT NOT NULL DEFAULT 1`, `PRIMARY KEY (entity, doc_kind, year)`.
- **`invoices`** (`22.7`, `BKO-160`..`161`): `id UUID PK`, `workspace_id UUID` (`NULL` only for agency-level statements), `agency_id UUID REFERENCES agency_organisations(id)`, `number TEXT UNIQUE NOT NULL` (`DYN-YYYY-#####` or `DYN-CN-YYYY-#####`), `entity TEXT NOT NULL`, `doc_kind TEXT NOT NULL DEFAULT 'invoice' CHECK (doc_kind IN ('invoice','credit_note'))`, `credit_note_for_invoice_id UUID REFERENCES invoices(id)`, `type TEXT NOT NULL CHECK (type IN ('platform','creator_fee_via_stripe'))`, `issued_on_behalf_of_creator_id UUID REFERENCES creator_profiles(id)`, `totals_minor BIGINT NOT NULL`, `tax_total_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `vat_reverse_charge BOOLEAN NOT NULL DEFAULT false`, `issued_at TIMESTAMPTZ NOT NULL`, `pdf_file_id UUID REFERENCES files(id)`, `stripe_invoice_id TEXT UNIQUE` `[secret]`, `created_at TIMESTAMPTZ NOT NULL`. Line items in `invoice_lines` (`22.11`).
- **`fx_rates`** (`22.12`, `22.14`, `CUR-004`, `FD-18`, refreshed hourly by `BKO-JOB-029`; rates older than 24h are treated as stale and hidden on display):
  `id UUID PK`, `base_currency CHAR(3) NOT NULL`, `quote_currency CHAR(3) NOT NULL`, `rate NUMERIC(18,8) NOT NULL`, `rate_micros BIGINT NOT NULL`, `as_of_at TIMESTAMPTZ NOT NULL`, `as_of_date DATE NOT NULL`, `source TEXT NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`. Indexed on `(base_currency, quote_currency, as_of_at DESC)` and `(base_currency, quote_currency, as_of_date)`.

#### 16-Account Double-Entry Chart of Accounts & Journal Templates (`22.12`, `B.4.3`, `B.4.4`, `B.9.1`, `B.9.3`)

Every journal posting creates one `ledger_groups` row and `>= 2` append-only `ledger_entries` rows. A `DEFERRABLE INITIALLY DEFERRED` constraint trigger verifies at transaction `COMMIT` that `SUM(CASE WHEN direction = 'debit' THEN amount_minor ELSE -amount_minor END) = 0` per `(entry_group_id, currency)` (`R-01`, `B.9.3`).

| Code | Account Slug (`ledger_entries.account`) | Category | Normal Balance | Meaning (`B.4.3`) |
|---|---|---|---|---|
| `1100` | `processor_clearing` | Asset | Debit | Funds held in Dynamisia's Stripe balance |
| `1200` | `bank_operating` | Asset | Debit | Dynamisia operating bank account (manual payouts, carriers, bank deposits) |
| `2100` | `payer_funds_held` | Liability | Credit | Milestone and add-on funds collected, pending approval release or refund |
| `2110` | `managed_fund_unallocated` | Liability | Credit | Managed-fund deposits held frozen in Stripe, not yet allocated (`FD-13`) |
| `2120` | `managed_fund_allocated` | Liability | Credit | Managed-fund balance earmarked to a campaign, not yet drawn |
| `2200` | `brand_fee_deferred` | Liability | Credit | Campaign brand fee (`F`) collected at publish, refundable until first job reaches `in_production` (`B.4.6`) |
| `2300` | `creator_payable` | Liability | Credit | Creator net released on approval, awaiting Stripe transfer or manual payout |
| `2400` | `refunds_payable` | Liability | Credit | Refunds decided, awaiting processor settlement |
| `2500` | `shipping_prepaid` | Liability | Credit | Shipping quote/adjustment collected from brand, carrier not yet paid |
| `2600` | `manual_payout_clearing` | Liability | Credit | Manual bank payouts recorded as `sent`, awaiting bank confirmation |
| `4100` | `platform_fee_revenue` | Revenue | Credit | Recognised campaign brand fees (`T-04`) |
| `4200` | `platform_commission_revenue` | Revenue | Credit | Commission on production `P`, settlements, extra rounds, rights extensions, Shop (`0%` on `R`, `BR-15`) |
| `5100` | `processor_fees` | Expense | Debit | Stripe & bank transfer fees absorbed by Dynamisia (`BR-19`, `FD-14`) |
| `5200` | `shipping_cost_absorbed` | Expense | Debit | Shipping overruns paid by Dynamisia strictly when caused by Dynamisia error (`FD-17`) |
| `5250` | `chargeback_losses` | Expense | Debit | Lost card chargebacks absorbed after creator release (`PAY-042`) |
| `5300` | `fx_difference` | Expense / Revenue | Either | Realised FX differences on manual bank payouts and cross-currency carrier quotes |

- **`ledger_groups`** (system `Y` write, `S (Finance)` read, **append-only**): `id UUID PK`, `template TEXT NOT NULL CHECK (template IN ('T-01','T-02','T-03','T-04','T-05','T-06','T-07','T-08','T-09','T-10','T-11','T-11b','T-12','T-13','T-14','T-15','T-16','T-17','T-18','T-99'))`, `workspace_id UUID`, `currency CHAR(3) NOT NULL`, `correction_of_group_id UUID REFERENCES ledger_groups(id)` (`NOT NULL` iff `template = 'T-99'`), `approval_request_id UUID REFERENCES approval_requests(id)`, `description TEXT NOT NULL`, `occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- **`ledger_entries`** (`22.12`, `B.9.1`, **append-only**): `id UUID PK`, `entry_group_id UUID NOT NULL REFERENCES ledger_groups(id)`, `workspace_id UUID`, `account_code CHAR(4) NOT NULL`, `account TEXT NOT NULL` (`CHECK` in 16 slugs above), `direction TEXT NOT NULL CHECK (direction IN ('debit','credit'))`, `amount_minor BIGINT NOT NULL CHECK (amount_minor > 0)`, `currency CHAR(3) NOT NULL`, `template TEXT NOT NULL`, `milestone_id UUID REFERENCES milestones(id)`, `payment_id UUID REFERENCES payments(id)`, `release_id UUID REFERENCES releases(id)`, `refund_id UUID REFERENCES refunds(id)`, `manual_payout_id UUID REFERENCES manual_payouts(id)`, `sale_id UUID REFERENCES shop_sales(id)`, `managed_fund_deposit_id UUID REFERENCES managed_fund_deposits(id)`, `allocation_id UUID REFERENCES managed_fund_allocations(id)`, `shipping_line_id UUID REFERENCES shipping_lines(id)`, `approval_request_id UUID REFERENCES approval_requests(id)`, `correction_of_group_id UUID REFERENCES ledger_groups(id)`, `description TEXT NOT NULL`, `occurred_at TIMESTAMPTZ NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`.

**Canonical Journal Templates (`B.4.4`):**
- **`T-01`** Publish (`1/3` + brand fee): `Dr 1100 processor_clearing (sum M1 + F)` / `Cr 2100 payer_funds_held (sum M1)`, `Cr 2200 brand_fee_deferred F`.
- **`T-02`** `2/3` funded + shipping quote `S`: `Dr 1100 processor_clearing (M2 + S)` / `Cr 2100 payer_funds_held M2`, `Cr 2500 shipping_prepaid S`.
- **`T-03`** `3/3` funded + add-on `R` + shipping adjustment `adj`: `Dr 1100 processor_clearing (M3 + R_addon + adj)` / `Cr 2100 payer_funds_held (M3 + R_addon)`, `Cr 2500 shipping_prepaid adj`.
- **`T-04`** Brand fee recognised (first job enters `in_production`): `Dr 2200 brand_fee_deferred F` / `Cr 4100 platform_fee_revenue F`.
- **`T-05`** **Approval = atomic release (`FD-01`)**: `Dr 2100 payer_funds_held (B + R_addon)` / `Cr 2300 creator_payable creator_net`, `Cr 4200 platform_commission_revenue commission`.
- **`T-06`** Stripe Connect transfer succeeded: `Dr 2300 creator_payable net` / `Cr 1100 processor_clearing net`.
- **`T-07`** Dispute/cancellation settlement: `Dr 2100 payer_funds_held held` / `Cr 2300 creator_payable (gross - commission)`, `Cr 4200 platform_commission_revenue commission`, `Cr 2400 refunds_payable (held - gross)`.
- **`T-08`** Refund decided & settled: Decided `Dr 2100|2200|2500` / `Cr 2400 refunds_payable`; Settled `Dr 2400 refunds_payable` / `Cr 1100 processor_clearing`.
- **`T-09`** Processor fee (`FD-14`): `Dr 5100 processor_fees` / `Cr 1100 processor_clearing`.
- **`T-10`** Managed-fund deposit (`FD-13`): `Dr 1100 processor_clearing` / `Cr 2110 managed_fund_unallocated`.
- **`T-11` / `T-11b`** Campaign allocation / milestone draw: `Dr 2110` / `Cr 2120` (`T-11`); `Dr 2120` / `Cr 2100|2200|2500` (`T-11b`).
- **`T-12`** Unused managed-fund refund: `Dr 2110 managed_fund_unallocated` / `Cr 2400 refunds_payable` (then `T-08` settled).
- **`T-13`** Carrier paid: `Dr 2500 shipping_prepaid`, `Dr 5200 shipping_cost_absorbed` (only on Dynamisia fault) / `Cr 1200 bank_operating`.
- **`T-14`** Manual payout sent & confirmed: Sent `Dr 2300` / `Cr 2600 manual_payout_clearing`; Confirmed `Dr 2600`, `Dr 5100` / `Cr 1200 bank_operating` (+/- `5300 fx_difference`).
- **`T-15`** Stripe payout to operating bank: `Dr 1200 bank_operating` / `Cr 1100 processor_clearing`.
- **`T-16`** Chargeback lost post-release: `Dr 5250 chargeback_losses` / `Cr 1100 processor_clearing`.
- **`T-17`** Creator Shop sale & 14-day release: Paid `Dr 1100` / `Cr 2100`; Day 14 `Dr 2100` / `Cr 2300 net`, `Cr 4200 commission`.
- **`T-18`** Late shipping shortfall collected after `3_3` (`BKO-132a`): `Dr 1100 processor_clearing adj` / `Cr 2500 shipping_prepaid adj`.
- **`T-99`** Ledger correction: exact reversal of `correction_of_group_id`, paired with new corrected group.

#### Managed Funds, Two-Founder Approvals & Hourly Reconciliation (`11.12`, `B.4.7`, `B.5.5`, `B.5.6`, `B.9.2`)
- **`managed_funds`** (1:1 per workspace/currency summary, gated by `feature_managed_funds = false` until `OPEN-09` `FD-13`):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `currency CHAR(3) NOT NULL`, `deposited_minor BIGINT NOT NULL DEFAULT 0`, `allocated_minor BIGINT NOT NULL DEFAULT 0`, `drawn_minor BIGINT NOT NULL DEFAULT 0`, `refunded_minor BIGINT NOT NULL DEFAULT 0`, `CHECK (allocated_minor <= deposited_minor - refunded_minor)` (`BKO-158`), `version INTEGER NOT NULL DEFAULT 1`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (workspace_id, currency)`.
- **`managed_fund_agreements`**: `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `file_id UUID NOT NULL REFERENCES files(id)`, `signed_at TIMESTAMPTZ NOT NULL`, `terms_version TEXT NOT NULL`, `recorded_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`.
- **`managed_fund_deposits`**: `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `managed_fund_id UUID NOT NULL REFERENCES managed_funds(id)`, `amount_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `method TEXT NOT NULL CHECK (method IN ('stripe_invoice','bank_transfer'))`, `stripe_object_id TEXT` `[secret]`, `bank_reference TEXT`, `proof_file_id UUID REFERENCES files(id)`, `received_on DATE NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('awaiting_second_approval','available','refunded_partly','refunded'))`, `recorded_by UUID NOT NULL REFERENCES users(id)`, `approval_request_id UUID REFERENCES approval_requests(id)`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`managed_fund_allocations`** (`B.5.6`): `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `managed_fund_id UUID NOT NULL REFERENCES managed_funds(id)`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `allocated_minor BIGINT NOT NULL`, `drawn_minor BIGINT NOT NULL DEFAULT 0 CHECK (drawn_minor <= allocated_minor)`, `currency CHAR(3) NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('active','exhausted','reduced','closed'))`, `created_by UUID NOT NULL REFERENCES users(id)`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`standing_instructions`** (`BKO-085` Owner opt-in auto-draw per allocation): `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `allocation_id UUID NOT NULL REFERENCES managed_fund_allocations(id)`, `granted_by UUID NOT NULL REFERENCES users(id)`, `wording_version TEXT NOT NULL`, `granted_at TIMESTAMPTZ NOT NULL`, `revoked_at TIMESTAMPTZ`.
- **`approval_requests`** (`B.1.7`, `B.5.5`, `BKO-166`, two-founder rule above `{EUR: 100000, USD: 110000, GBP: 90000}`):
  `id UUID PK`, `type TEXT NOT NULL CHECK (type IN ('manual_payout','settlement','dispute_outcome','staff_refund','release_on_instruction','fund_deposit','fund_refund','ledger_correction'))`, `target_type TEXT NOT NULL`, `target_id UUID NOT NULL`, `workspace_id UUID`, `amount_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `payload JSONB NOT NULL` (immutable execution snapshot), `status TEXT NOT NULL CHECK (status IN ('awaiting_second_approval','approved','executed','execution_failed','rejected','cancelled','expired'))`, `created_by UUID NOT NULL REFERENCES users(id)`, `approved_by UUID REFERENCES users(id) CHECK (approved_by IS NULL OR approved_by <> created_by)` (`BKO-012`), `approved_at TIMESTAMPTZ`, `rejected_by UUID REFERENCES users(id)`, `rejection_reason TEXT`, `executed_at TIMESTAMPTZ`, `execution_error TEXT`, `expires_at TIMESTAMPTZ NOT NULL` (`created_at + INTERVAL '14 days'`), `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Index `(status, created_at)`.
- **`reconciliation_runs`** (`B.4.7`, `BKO-JOB-004`, access `S (Finance)`): `id UUID PK`, `started_at TIMESTAMPTZ NOT NULL`, `finished_at TIMESTAMPTZ`, `scope TEXT NOT NULL CHECK (scope IN ('hourly','daily_full','on_demand'))`, `balanced BOOLEAN NOT NULL`, `discrepancy_count INTEGER NOT NULL DEFAULT 0` (any `discrepancy_count > 0` activates payout/refund block `BKO-152` and fires `N-STF-10`).
- **`reconciliation_failures`** (**9 checks `R-01`..`R-09`**, `B.4.7`): `id UUID PK`, `run_id UUID NOT NULL REFERENCES reconciliation_runs(id) ON DELETE CASCADE`, `check_code TEXT NOT NULL CHECK (check_code IN ('R-01','R-02','R-03','R-04','R-05','R-06','R-07','R-08','R-09'))`, `currency CHAR(3) NOT NULL`, `ref_type TEXT NOT NULL`, `ref_id UUID`, `expected_minor BIGINT NOT NULL`, `actual_minor BIGINT NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('open','resolved'))`, `resolved_by UUID REFERENCES users(id)`, `resolution_note TEXT`, `resolved_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`.

---

### 3.8 Messaging (`staff_relay`), Support, Disputes & Safety (`22.8`, `B.3.9`, `B.3.11`, `B.9.1`, `B.9.2`)

#### Messaging, `"Ask Dynamisia"` Relay & Contact Masking (`22.8`, `22.14`, `MSG-009`, `BKO-067`, `B.9.1`)
- **`threads`** (workspace-owned, access `M, G, K` own job/application/relay, `S` when joined or relay):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `campaign_id UUID REFERENCES campaigns(id)`, `job_id UUID REFERENCES jobs(id)`, `application_id UUID REFERENCES applications(id)`, `dispute_id UUID REFERENCES disputes(id)`, `ticket_id UUID REFERENCES support_tickets(id)`, `creator_id UUID REFERENCES creator_profiles(id)`, `kind TEXT NOT NULL CHECK (kind IN ('job','support','dispute','staff_relay','workspace'))` (`staff_relay` powers pre-confirmation `"Ask Dynamisia"` threads `BKO-067`), `is_locked BOOLEAN NOT NULL DEFAULT true` (unlocked when job reaches `awaiting_funding` after creator confirmation `XC-28`), `staff_joined BOOLEAN NOT NULL DEFAULT false`, `last_message_seq BIGINT NOT NULL DEFAULT 0`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`thread_participants`**: `workspace_id UUID NOT NULL`, `thread_id UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE`, `user_id UUID NOT NULL REFERENCES users(id)`, `participant_role TEXT NOT NULL CHECK (participant_role IN ('brand','creator','staff'))`, `last_read_at TIMESTAMPTZ`, `last_read_seq BIGINT NOT NULL DEFAULT 0`, `PRIMARY KEY (thread_id, user_id)`.
- **`messages`** (default `personal`): `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `thread_id UUID NOT NULL REFERENCES threads(id)`, `seq BIGINT NOT NULL`, `author_id UUID REFERENCES users(id)`, `author_role TEXT NOT NULL CHECK (author_role IN ('brand','creator','staff','system'))`, `kind TEXT NOT NULL CHECK (kind IN ('text','system','file'))` `[internal]`, `is_internal_note BOOLEAN NOT NULL DEFAULT false` (`BKO-172` staff-only whisper note `[internal]`), `body TEXT NOT NULL` (masked placeholder `"[contact hidden]"` `XC-48`), `original_body_ciphertext BYTEA` (`[sensitive]` KMS-encrypted, `trust_safety` & `super_admin` via reveal only), `dek_wrapped BYTEA` `[secret]`, `mask_kinds TEXT[] NOT NULL DEFAULT '{}'` `[internal]`, `translations_cache JSONB NOT NULL DEFAULT '{}'` (`LNG-004` reader-scoped Dyna translations, masked text only `[internal]`), `edited_at TIMESTAMPTZ`, `hidden_by UUID REFERENCES users(id)`, `hidden_reason TEXT`, `created_at TIMESTAMPTZ NOT NULL`, `UNIQUE (thread_id, seq)`. Attachments in `message_attachments` (`22.11`).
- **`masking_events`** (`22.10`, `B.9.2`, access `S (trust_safety), Y`, default `personal`):
  `id UUID PK`, `user_id UUID NOT NULL REFERENCES users(id)`, `workspace_id UUID`, `case_id UUID REFERENCES safety_cases(id)`, `surface TEXT NOT NULL CHECK (surface IN ('message','proposal','application','delivery_note','invitation','staff_relay','post','reply','listing','studio_note','dyna_prompt'))` `[internal]`, `source_id UUID` `[internal]`, `matched_rule_ids TEXT[] NOT NULL` `[internal]`, `kinds TEXT[] NOT NULL` `[internal]`, `masked_text TEXT NOT NULL`, `original_text_ciphertext BYTEA NOT NULL` `[sensitive]`, `dek_wrapped BYTEA NOT NULL` `[secret]`, `created_at TIMESTAMPTZ NOT NULL`.

#### Notifications, Support Desk & Per-Locale Help CMS (`22.8`, `22.14`, `FD-08`, `B.3.15`)
- **`notifications`** (access `O, Y`, 90d retention): `id UUID PK`, `recipient_id UUID NOT NULL REFERENCES users(id)`, `workspace_id UUID`, `type TEXT NOT NULL` (`N-*` catalogue incl. `N-BRD-17..20`, `N-CRT-25..28`, `N-WSP-06`, `N-STF-16..25`, `N-BRC-01`), `locale TEXT NOT NULL DEFAULT 'en'`, `is_mandatory BOOLEAN NOT NULL DEFAULT false`, `title TEXT NOT NULL`, `body TEXT NOT NULL`, `link TEXT NOT NULL`, `channels TEXT[] NOT NULL` (`in_app`, `email`, `push`), `read_at TIMESTAMPTZ`, `email_status TEXT NOT NULL DEFAULT 'not_applicable'`, `created_at TIMESTAMPTZ NOT NULL`.
- **`notification_preferences`** (access `O`): `user_id UUID NOT NULL REFERENCES users(id)`, `category TEXT NOT NULL`, `in_app BOOLEAN NOT NULL DEFAULT true`, `email TEXT NOT NULL DEFAULT 'instant' CHECK (email IN ('instant','digest','off'))`, `updated_at TIMESTAMPTZ NOT NULL`, `PRIMARY KEY (user_id, category)`.
- **`support_tickets`** (`tickets` in `22.8`, `BR-13` 24h first-reply SLA, default `personal`):
  `id UUID PK`, `number TEXT UNIQUE NOT NULL` (`DYN-#####`, omnibox-disambiguated from `DYN-YYYY-######` invoices `XC-57`), `requester_id UUID NOT NULL REFERENCES users(id)`, `role_label TEXT NOT NULL` `[internal]`, `workspace_id UUID`, `campaign_id UUID REFERENCES campaigns(id)`, `job_id UUID REFERENCES jobs(id)`, `thread_id UUID REFERENCES threads(id)`, `topic TEXT NOT NULL CHECK (topic IN ('campaign','payment','deliverable_dispute','account','privacy','other'))` `[internal]`, `message TEXT NOT NULL`, `contact_pref TEXT NOT NULL CHECK (contact_pref IN ('chat','phone','video','email'))`, `time_window TEXT`, `phone_ciphertext BYTEA` `[sensitive]`, `dek_wrapped BYTEA` `[secret]`, `priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent'))` `[internal]`, `status TEXT NOT NULL CHECK (status IN ('received','in_progress','waiting_for_you','resolved','closed'))` `[internal]`, `assignee_id UUID REFERENCES users(id)`, `first_reply_due_at TIMESTAMPTZ NOT NULL` (`created_at + INTERVAL '24 hours'`), `first_replied_at TIMESTAMPTZ`, `first_reply_duration_sec INTEGER`, `resolved_at TIMESTAMPTZ`, `merged_into_ticket_id UUID REFERENCES support_tickets(id)`, `satisfaction TEXT CHECK (satisfaction IN ('yes','no'))`, `satisfaction_comment TEXT`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Attachments in `ticket_attachments` (`22.11`).
- **`ticket_replies`**: `id UUID PK`, `ticket_id UUID NOT NULL REFERENCES support_tickets(id)`, `author_id UUID NOT NULL REFERENCES users(id)`, `public BOOLEAN NOT NULL DEFAULT true` (`false` = staff internal note), `body TEXT NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`. Attachments in `ticket_reply_attachments` (`22.11`).
- **`canned_replies`** (access `S`): `id UUID PK`, `title TEXT NOT NULL`, `locale TEXT NOT NULL DEFAULT 'en'`, `body TEXT NOT NULL`, `topic TEXT`, `created_by UUID NOT NULL REFERENCES users(id)`, `active BOOLEAN NOT NULL DEFAULT true`, `created_at TIMESTAMPTZ NOT NULL`.
- **`support_shifts`** (access `S`, built for P2, hidden in pilot UI `FD-08`): `id UUID PK`, `staff_id UUID NOT NULL REFERENCES users(id)`, `starts_at TIMESTAMPTZ NOT NULL`, `ends_at TIMESTAMPTZ NOT NULL`.
- **`help_articles`** (`22.8`, `B.9.2`, per-locale audience-scoped): `id UUID PK`, `slug TEXT NOT NULL`, `locale TEXT NOT NULL DEFAULT 'en'`, `translation_of_id UUID REFERENCES help_articles(id)`, `title TEXT NOT NULL`, `category TEXT NOT NULL CHECK (category IN ('brands','agencies','creators','payments','account'))`, `summary TEXT NOT NULL`, `body JSONB NOT NULL`, `audience TEXT NOT NULL CHECK (audience IN ('public','brands','agencies','creators','staff'))`, `status TEXT NOT NULL CHECK (status IN ('draft','published','archived'))`, `version INTEGER NOT NULL DEFAULT 1`, `search_tsv TSVECTOR NOT NULL`, `updated_by UUID NOT NULL REFERENCES users(id)` `[internal]`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (slug, locale)`.
- **`article_feedback`** (access `S`): `id UUID PK`, `article_id UUID NOT NULL REFERENCES help_articles(id)`, `user_id UUID REFERENCES users(id)`, `helpful BOOLEAN NOT NULL`, `comment TEXT` `[personal]`, `created_at TIMESTAMPTZ NOT NULL`.
- **`help_context_maps`**: `id UUID PK`, `screen_id TEXT UNIQUE NOT NULL`. Articles mapped in `help_context_articles` (`22.11`).

#### Pre-Approval Disputes & Trust & Safety Cases (`22.6`, `BR-17`, `FD-02`, `B.3.9`, `B.3.11`, `B.5.4`, `B.9.2`, `B.9.3`)
- **`disputes`** (**pre-approval only `BR-17`**; opening freezes every job milestone to `on_hold`, pauses timers, and locks `Approve` + funding `BKO-120a`):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `campaign_id UUID NOT NULL REFERENCES campaigns(id)`, `job_id UUID NOT NULL REFERENCES jobs(id)`, `case_kind TEXT NOT NULL DEFAULT 'dispute' CHECK (case_kind IN ('dispute','rejection','cancellation'))`, `opened_by UUID NOT NULL REFERENCES users(id)`, `reason TEXT NOT NULL CHECK (reason IN ('quality','missed_deadline','scope','payment','conduct','rights','other'))`, `description TEXT NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('open','waiting_for_brand','waiting_for_creator','proposed','awaiting_finance_confirmation','awaiting_second_approval','contested','second_review','resolved','closed'))`, `first_handler_id UUID REFERENCES users(id)` (Operations handler `assignee`), `proposed_resolution JSONB` (immutable outcome snapshot), `funded_minor BIGINT` (held total at decision), `creator_gross_minor BIGINT`, `refund_minor BIGINT`, `CHECK (creator_gross_minor IS NULL OR creator_gross_minor + refund_minor = funded_minor)` (`B.9.3`), `finance_confirmer_id UUID REFERENCES users(id)`, `approval_request_id UUID REFERENCES approval_requests(id)`, `appeal_handler_id UUID REFERENCES users(id) CHECK (appeal_handler_id IS NULL OR (appeal_handler_id <> first_handler_id AND (finance_confirmer_id IS NULL OR appeal_handler_id <> finance_confirmer_id)))` (`BKO-014` second reviewer separation), `outcome_code TEXT`, `resolved_at TIMESTAMPTZ`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Evidence files in `dispute_evidence` (`22.11`).
- **`reports`** (`22.8`): `id UUID PK`, `reporter_id UUID NOT NULL REFERENCES users(id)`, `workspace_id UUID`, `target_type TEXT NOT NULL CHECK (target_type IN ('message','thread','post','reply','product','creator','workspace'))`, `target_id UUID NOT NULL`, `reason TEXT NOT NULL`, `details TEXT`, `priority TEXT NOT NULL DEFAULT 'normal'` `[internal]`, `status TEXT NOT NULL CHECK (status IN ('open','reviewed','dismissed','action_taken'))` `[internal]`, `handled_by UUID REFERENCES users(id)` `[internal]`, `outcome TEXT` `[internal]`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`moderation_actions`** (`22.8`, access `S`): `id UUID PK`, `target_type TEXT NOT NULL`, `target_id UUID NOT NULL`, `action TEXT NOT NULL CHECK (action IN ('hide','unhide','warn','restrict','suspend','reinstate','propose_ban','ban','dismiss'))`, `reason TEXT NOT NULL`, `actor_id UUID NOT NULL REFERENCES users(id)`, `expires_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`.
- **`safety_cases`** (`B.3.11`, `B.5.4`, `B.9.2`, access `S`, one open case per `subject_user_id`):
  `id UUID PK`, `subject_user_id UUID NOT NULL REFERENCES users(id)`, `status TEXT NOT NULL CHECK (status IN ('open','in_review','closed_dismissed','closed_warned','closed_restricted','closed_suspended','ban_proposed','closed_banned'))` (`closed_banned` executable by `super_admin` only `FD-21`), `severity TEXT NOT NULL CHECK (severity IN ('low','medium','high','critical'))`, `opened_at TIMESTAMPTZ NOT NULL`, `last_event_at TIMESTAMPTZ NOT NULL`, `events_count INTEGER NOT NULL DEFAULT 1`, `assignee_id UUID REFERENCES users(id)`, `resolution_action TEXT`, `resolution_reason TEXT`, `restriction_days SMALLINT`, `resolved_by UUID REFERENCES users(id)`, `resolved_at TIMESTAMPTZ`, `linked_case_id UUID REFERENCES safety_cases(id)` (closed cases never reopen `B.5.4`), `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`safety_case_events`** (`B.9.2`, access `S`): `id UUID PK`, `case_id UUID NOT NULL REFERENCES safety_cases(id) ON DELETE CASCADE`, `source TEXT NOT NULL CHECK (source IN ('masking','report','signal'))`, `masking_event_id UUID REFERENCES masking_events(id)`, `report_id UUID REFERENCES reports(id)`, `signal_type TEXT`, `counterparty_user_id UUID REFERENCES users(id)`, `workspace_id UUID`, `thread_id UUID REFERENCES threads(id)`, `occurred_at TIMESTAMPTZ NOT NULL`.

---

### 3.9 Growth, AI, Files, 20 Join Tables, Infrastructure, Editable Text CMS & Analytics (`22.9`..`22.15`, `25.8`, `B.6`, `B.9.2`)

#### Academy, Challenges, Goals, Dyna Stars, Community, Studio & Creator Shop (`22.9`, `B.3.16`, `000006`)
> **Deployed `000006` Creator Growth & Community Tables (`backend/migrations/20261126000006_creator_growth_and_community.sql`):** Materialises `creator_portfolio_items`, `academy_tracks`, `creator_academy_progress`, `creator_challenges`, `creator_challenge_entries`, `creator_goals`, `studio_projects` (`dyna_feedback JSONB`), `community_posts` (`body_masked`), `community_replies` (`body_masked`), `shop_products` (`commission_bps = 1500`), and `shop_purchases` (`status = 'held_14d'`, `hold_until = now() + 14 days`, `CHECK (buyer_creator_id <> seller_creator_id)`), with explicit runtime grants to `app`, `staff_admin`, `worker`, and `readonly`, powering `/api/v1/creator/workspace` and all 16 Creator mutation routes (`CRT-01`..`CRT-33`).

- **`tracks`** (`academy_tracks`, gated by `feature_academy_lessons = false` in pilot): `id UUID PK`, `slug TEXT UNIQUE NOT NULL`, `title TEXT NOT NULL`, `skill_name TEXT NOT NULL`, `level TEXT NOT NULL CHECK (level IN ('starter','rising','pro'))`, `estimated_minutes SMALLINT NOT NULL`, `badge TEXT NOT NULL`, `stars_reward INTEGER NOT NULL`, `sort_order SMALLINT NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('draft','published','archived'))`.
- **`lessons`** (`academy_lessons`): `id UUID PK`, `track_id UUID NOT NULL REFERENCES tracks(id)`, `sort_order SMALLINT NOT NULL`, `title TEXT NOT NULL`, `body TEXT NOT NULL`, `video_file_id UUID REFERENCES files(id)`, `checklist_items TEXT[] NOT NULL DEFAULT '{}'`.
- **`learning_check_questions`**: `id UUID PK`, `track_id UUID NOT NULL REFERENCES tracks(id)`, `sort_order SMALLINT NOT NULL`, `question TEXT NOT NULL`, `options TEXT[] NOT NULL`, `correct_index SMALLINT NOT NULL`.
- **`lesson_progress`**: `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `lesson_id UUID NOT NULL REFERENCES lessons(id)`, `done_at TIMESTAMPTZ`, `PRIMARY KEY (creator_id, lesson_id)`.
- **`check_attempts`**: `id UUID PK`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `track_id UUID NOT NULL REFERENCES tracks(id)`, `score SMALLINT NOT NULL`, `passed BOOLEAN NOT NULL`, `attempted_at TIMESTAMPTZ NOT NULL`.
- **`track_completions`**: `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `track_id UUID NOT NULL REFERENCES tracks(id)`, `completed_at TIMESTAMPTZ NOT NULL`, `badge TEXT NOT NULL` `[public]`, `PRIMARY KEY (creator_id, track_id)`.
- **`challenges`** (`feature_challenges = true`): `id UUID PK`, `title TEXT NOT NULL`, `type TEXT NOT NULL`, `cadence TEXT NOT NULL CHECK (cadence IN ('weekly','monthly'))`, `target_niche TEXT`, `description TEXT NOT NULL`, `rules TEXT[] NOT NULL`, `skill TEXT`, `example TEXT`, `starts_at TIMESTAMPTZ NOT NULL`, `ends_at TIMESTAMPTZ NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('scheduled','active','closed'))`.
- **`challenge_submissions`**: `id UUID PK`, `challenge_id UUID NOT NULL REFERENCES challenges(id)`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `file_id UUID NOT NULL REFERENCES files(id)`, `note TEXT`, `feature_consent BOOLEAN NOT NULL DEFAULT false`, `status TEXT NOT NULL CHECK (status IN ('submitted','reviewed','featured'))` (featured rows readable by all creators), `feedback TEXT`, `reviewed_by UUID REFERENCES users(id)`, `reviewed_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`, `UNIQUE (challenge_id, creator_id)`.
- **`creator_goals`**: `id UUID PK`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `name TEXT NOT NULL`, `kpi TEXT NOT NULL`, `unit TEXT`, `target NUMERIC(14,2) NOT NULL`, `current NUMERIC(14,2) NOT NULL DEFAULT 0`, `deadline DATE NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`creator_goal_settings`**: `creator_id UUID PRIMARY KEY REFERENCES creator_profiles(id)`, `share BOOLEAN NOT NULL DEFAULT false` (staff read goals strictly when `share = true` `22.9`), `updated_at TIMESTAMPTZ NOT NULL`.
- **`star_entries`** (`BR-10` non-cash Dyna Stars ledger; never touches money `ledger_entries` `XC-63`): `id UUID PK`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `amount INTEGER NOT NULL`, `reason TEXT NOT NULL`, `source TEXT NOT NULL CHECK (source IN ('onboarding','profile','on_time','track','challenge','helpful','community','staff'))`, `source_id UUID`, `actor_id UUID REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`.
- **`daily_tips`**: `id UUID PK`, `text TEXT NOT NULL`, `level TEXT NOT NULL CHECK (level IN ('starter','rising','pro','all'))`, `active BOOLEAN NOT NULL DEFAULT true`.
- **`forum_categories`**: `id UUID PK`, `slug TEXT UNIQUE NOT NULL`, `name TEXT NOT NULL`, `region TEXT`, `sort_order SMALLINT NOT NULL`.
- **`forum_groups`**: `id UUID PK`, `name TEXT NOT NULL`, `description TEXT`, `type TEXT NOT NULL CHECK (type IN ('public','invite'))`, `community_links JSONB NOT NULL DEFAULT '[]'` (staff-approved `BKO-190`), `created_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`.
- **`group_members`**: `group_id UUID NOT NULL REFERENCES forum_groups(id)`, `user_id UUID NOT NULL REFERENCES users(id)`, `role TEXT NOT NULL CHECK (role IN ('member','owner'))`, `joined_at TIMESTAMPTZ NOT NULL`, `PRIMARY KEY (group_id, user_id)`.
- **`posts`** (`forum_posts`, default `personal`): `id UUID PK`, `author_id UUID NOT NULL REFERENCES users(id)`, `category_id UUID REFERENCES forum_categories(id)`, `group_id UUID REFERENCES forum_groups(id)`, `title TEXT NOT NULL`, `body TEXT NOT NULL` (masked), `tags TEXT[] NOT NULL DEFAULT '{}'` `[internal]`, `pinned BOOLEAN NOT NULL DEFAULT false`, `locked BOOLEAN NOT NULL DEFAULT false`, `hidden BOOLEAN NOT NULL DEFAULT false` `[internal]`, `answer_reply_id UUID`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Attachments in `post_attachments` (`22.11`).
- **`replies`** (`forum_replies`, default `personal`): `id UUID PK`, `post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE`, `author_id UUID NOT NULL REFERENCES users(id)`, `body TEXT NOT NULL` (masked), `hidden BOOLEAN NOT NULL DEFAULT false` `[internal]`, `created_at TIMESTAMPTZ NOT NULL`. Attachments in `reply_attachments` (`22.11`).
- **`helpful_marks`**: `reply_id UUID NOT NULL REFERENCES replies(id) ON DELETE CASCADE`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `created_at TIMESTAMPTZ NOT NULL`, `PRIMARY KEY (reply_id, creator_id)`.
- **`studio_projects`** (gated by `feature_studio = false` in pilot; 180d idle purge): `id UUID PK`, `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `job_id UUID REFERENCES jobs(id) ON DELETE SET NULL`, `name TEXT NOT NULL`, `last_active_at TIMESTAMPTZ NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`studio_drafts`**: `id UUID PK`, `project_id UUID NOT NULL REFERENCES studio_projects(id) ON DELETE CASCADE`, `name TEXT NOT NULL`, `script TEXT`, `captions JSONB NOT NULL DEFAULT '[]'`, `overlay_lines TEXT[] NOT NULL DEFAULT '{}'`, `shot_list TEXT`, `notes TEXT`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`studio_versions`**: `id UUID PK`, `draft_id UUID NOT NULL REFERENCES studio_drafts(id) ON DELETE CASCADE`, `number SMALLINT NOT NULL`, `snapshot JSONB NOT NULL`, `note TEXT`, `created_at TIMESTAMPTZ NOT NULL`.
- **`studio_files`**: `draft_id UUID NOT NULL REFERENCES studio_drafts(id) ON DELETE CASCADE`, `file_id UUID NOT NULL REFERENCES files(id)`, `sort SMALLINT NOT NULL DEFAULT 0`, `PRIMARY KEY (draft_id, file_id)`.
- **`studio_usage`**: `creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `month CHAR(7) NOT NULL` (`'YYYY-MM'` UTC, max 20 assists), `assists_used SMALLINT NOT NULL DEFAULT 0`, `PRIMARY KEY (creator_id, month)`.
- **`shop_products`** (`products` in `22.9`, `feature_shop_visible = true`, `feature_shop_selling = false` in pilot): `id UUID PK`, `seller_creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `type TEXT NOT NULL CHECK (type IN ('course','lesson','template','preset_pack','guide'))`, `title TEXT NOT NULL` `[public]`, `description TEXT NOT NULL` (masked `[public]`), `price_minor BIGINT NOT NULL CHECK (price_minor BETWEEN 100 AND 50000)` `[public]`, `currency CHAR(3) NOT NULL`, `level TEXT NOT NULL CHECK (level IN ('starter','rising','pro','all'))`, `tags TEXT[] NOT NULL DEFAULT '{}'`, `cover_file_id UUID REFERENCES files(id)`, `included_items TEXT[] NOT NULL DEFAULT '{}'` `[public]`, `status TEXT NOT NULL CHECK (status IN ('draft','waiting','approved','changes_requested','rejected','unlisted','removed'))`, `review_notes TEXT` `[internal]`, `reviewed_by UUID REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Deliverable files in `product_files` (`22.11`).
- **`shop_sales`** (`sales` in `22.9`, **14-day refund hold** before Connect transfer `T-17`): `id UUID PK`, `product_id UUID NOT NULL REFERENCES shop_products(id)`, `buyer_creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `seller_creator_id UUID NOT NULL REFERENCES creator_profiles(id)`, `price_minor BIGINT NOT NULL`, `commission_minor BIGINT NOT NULL`, `net_minor BIGINT NOT NULL`, `currency CHAR(3) NOT NULL`, `payment_id UUID NOT NULL REFERENCES payments(id)`, `status TEXT NOT NULL CHECK (status IN ('pending','available','transferred','refund_requested','refunded'))`, `available_at TIMESTAMPTZ NOT NULL` (`created_at + INTERVAL '14 days'`), `release_id UUID REFERENCES releases(id)`, `refund_reason TEXT`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.

#### Files (`DEC-13` SVG Banned) & Dyna AI / Translation Logs (`22.10`, `B.3.21`, `B.9.2`)
- **`files`** (`22.10`, follows owner RLS; **SVG and HTML strictly rejected on all upload surfaces `DEC-13`**):
  `id UUID PK`, `owner_type TEXT NOT NULL CHECK (owner_type IN ('workspace','creator','agency','platform'))`, `owner_id UUID NOT NULL`, `workspace_id UUID REFERENCES workspaces(id)` (`NOT NULL` when `owner_type = 'workspace'`), `creator_id UUID REFERENCES creator_profiles(id)`, `purpose TEXT NOT NULL`, `storage_bucket TEXT NOT NULL CHECK (storage_bucket IN ('files','public-media','exports'))`, `quarantine_key TEXT` `[secret]`, `storage_key TEXT` `[secret]`, `preview_storage_key TEXT` (`[secret]` watermarked `"Preview, not approved"` 720p proxy `REV-002`), `poster_storage_key TEXT` `[secret]`, `original_name TEXT NOT NULL` `[personal]`, `mime_type TEXT NOT NULL` (`CHECK (mime_type NOT IN ('image/svg+xml','text/html'))`), `declared_size BIGINT NOT NULL`, `size_bytes BIGINT`, `upload_status TEXT NOT NULL CHECK (upload_status IN ('pending','uploaded','scanning','ready','rejected'))`, `upload_expires_at TIMESTAMPTZ`, `checksum_sha256 CHAR(64)`, `malware_status TEXT NOT NULL CHECK (malware_status IN ('pending','clean','infected'))`, `duration_ms INTEGER`, `width INTEGER`, `height INTEGER`, `orientation TEXT CHECK (orientation IN ('vertical','horizontal','square'))`, `visibility TEXT NOT NULL CHECK (visibility IN ('private','workspace','job','public_profile'))`, `uploaded_by UUID NOT NULL REFERENCES users(id)`, `deleted_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`ai_requests`** (`22.10`, access `S` with `ai_review` via logged reveal, `Y`; 30-day prompt/output purge `BKO-JOB-023`):
  `id UUID PK`, `feature TEXT NOT NULL` (`brief_draft`, `brief_section`, `qualifier`, `review_helper`, `creator_guide`, `chat_helper`, `studio_assist`, `help_answer`, `translate_on_request`, `content_draft`, `pilot_summary`), `user_id UUID NOT NULL REFERENCES users(id)`, `workspace_id UUID`, `creator_id UUID`, `model TEXT NOT NULL`, `template_version TEXT NOT NULL`, `input_tokens INTEGER NOT NULL DEFAULT 0`, `output_tokens INTEGER NOT NULL DEFAULT 0`, `latency_ms INTEGER NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('ok','validation_failed','fallback','quota_exceeded','error'))`, `prompt_ciphertext BYTEA` `[secret]`, `output_ciphertext BYTEA` `[secret]`, `dek_wrapped BYTEA` `[secret]`, `purge_after TIMESTAMPTZ NOT NULL` (`created_at + INTERVAL '30 days'`), `feedback TEXT CHECK (feedback IN ('up','down'))`, `feedback_reason TEXT`, `created_at TIMESTAMPTZ NOT NULL`.
- **`translation_jobs`** (`22.14`, `LNG-004`, `LNG-005`, `BKO-275`, `B.9.2`, access `S, Y`):
  `id UUID PK`, `scope TEXT NOT NULL CHECK (scope IN ('key','screen','locale','reader_on_demand'))`, `scope_ref TEXT`, `target_locale TEXT NOT NULL`, `model TEXT NOT NULL`, `template_version TEXT NOT NULL`, `keys_total INTEGER NOT NULL DEFAULT 1`, `keys_done INTEGER NOT NULL DEFAULT 0`, `status TEXT NOT NULL CHECK (status IN ('queued','running','completed','failed'))`, `created_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.

#### Twenty Explicit Join Tables (`22.11`)

Every list of foreign keys or structured child items is normalized into one of the **20 explicit join tables** below, carrying the parent's `workspace_id` where workspace-owned so RLS never joins across tables (`22.0`):

| # | Join Table | Columns & Constraints | Replaces (`v1.4`) |
|---|---|---|---|
| 1 | `membership_campaign_scopes` | `workspace_id UUID NOT NULL`, `membership_id UUID FK workspace_memberships`, `campaign_id UUID FK campaigns`, `PK (membership_id, campaign_id)` | `memberships.scope_campaign_ids[]` |
| 2 | `membership_review_assignments` | `workspace_id UUID NOT NULL`, `membership_id UUID FK workspace_memberships`, `submission_id UUID FK submissions`, `PK (membership_id, submission_id)` | Reviewer submission assignments (`MEM-002`) |
| 3 | `workspace_invitation_campaigns` | `workspace_id UUID NOT NULL`, `invitation_id UUID FK workspace_invitations`, `campaign_id UUID FK campaigns`, `PK (invitation_id, campaign_id)` | `invitations.scope_campaign_ids[]` |
| 4 | `qualifier_session_files` | `workspace_id UUID NOT NULL`, `session_id UUID FK qualifier_sessions`, `file_id UUID FK files`, `PK (session_id, file_id)` | `qualifier_sessions.answers.uploads[]` |
| 5 | `application_samples` | `workspace_id UUID NOT NULL`, `application_id UUID FK applications`, `portfolio_item_id UUID FK creator_portfolio_items`, `position SMALLINT NOT NULL`, `PK (application_id, portfolio_item_id)` | `applications.sample_item_ids[]` |
| 6 | `managed_shortlist_items` | `id UUID PK`, `workspace_id UUID NOT NULL`, `shortlist_id UUID FK managed_shortlists`, `creator_id UUID FK creator_profiles`, `reason TEXT NOT NULL`, `position SMALLINT NOT NULL`, `usage_rights_mode TEXT NOT NULL`, `usage_rights_fee_minor BIGINT NOT NULL`, `usage_rights_fee_currency CHAR(3) NOT NULL`, `usage_rights_fx_rate_micros BIGINT NOT NULL`, `usage_rights_fee_locked_at TIMESTAMPTZ NOT NULL`, `UNIQUE (shortlist_id, creator_id)` | `managed_shortlists.items` JSON + `FD-10` fee lock |
| 7 | `submission_items` (`submission_files`) | `id UUID PK`, `workspace_id UUID NOT NULL`, `submission_id UUID FK submissions`, `file_id UUID FK files`, `slot TEXT CHECK (slot IN ('final','raw','clip','thumb','support'))`, `asset_number SMALLINT`, `sort_order SMALLINT NOT NULL DEFAULT 0`, `UNIQUE (submission_id, file_id)` | `submissions.files` |
| 8 | `review_decision_assets` | `workspace_id UUID NOT NULL`, `decision_id UUID FK review_decisions`, `asset_number SMALLINT NOT NULL`, `PK (decision_id, asset_number)` | `review_decisions.asset_numbers[]` |
| 9 | `rights_extension_assets` | `workspace_id UUID NOT NULL`, `extension_id UUID FK rights_extensions`, `asset_id UUID FK approved_assets`, `PK (extension_id, asset_id)` | `rights_extensions.asset_ids[]` |
| 10 | `dispute_evidence` | `workspace_id UUID NOT NULL`, `dispute_id UUID FK disputes`, `file_id UUID FK files`, `added_by UUID FK users`, `created_at TIMESTAMPTZ NOT NULL`, `PK (dispute_id, file_id)` | `disputes.evidence_file_ids[]` |
| 11 | `payment_milestones` | `workspace_id UUID NOT NULL`, `payment_id UUID FK payments`, `milestone_id UUID FK milestones`, `amount_minor BIGINT NOT NULL`, `PK (payment_id, milestone_id)` | `payments.milestone_ids[]` |
| 12 | `invoice_lines` | `id UUID PK`, `workspace_id UUID`, `invoice_id UUID FK invoices`, `line_no SMALLINT NOT NULL`, `description TEXT NOT NULL`, `kind TEXT CHECK (kind IN ('creator_fee','brand_fee','commission','usage_rights','shipping','extra_round','rights_extension','refund_adjustment'))`, `amount_minor BIGINT NOT NULL`, `tax_rate_bps INTEGER NOT NULL`, `tax_amount_minor BIGINT NOT NULL`, `milestone_id UUID FK milestones`, `UNIQUE (invoice_id, line_no)` | `invoices.lines` JSON |
| 13 | `message_attachments` | `workspace_id UUID NOT NULL`, `message_id UUID FK messages`, `file_id UUID FK files`, `PK (message_id, file_id)` | `messages.attachment_file_ids[]` |
| 14 | `ticket_attachments` | `ticket_id UUID FK support_tickets`, `file_id UUID FK files`, `PK (ticket_id, file_id)` | `tickets.attachment_file_ids[]` |
| 15 | `ticket_reply_attachments` | `ticket_reply_id UUID FK ticket_replies`, `file_id UUID FK files`, `PK (ticket_reply_id, file_id)` | `ticket_replies.attachment_file_ids[]` |
| 16 | `post_attachments` | `post_id UUID FK posts`, `file_id UUID FK files`, `PK (post_id, file_id)` | `posts.attachment_file_ids[]` |
| 17 | `reply_attachments` | `reply_id UUID FK replies`, `file_id UUID FK files`, `PK (reply_id, file_id)` | `replies.attachment_file_ids[]` |
| 18 | `product_files` | `product_id UUID FK shop_products`, `file_id UUID FK files`, `position SMALLINT NOT NULL`, `PK (product_id, file_id)` | `shop_products.item_file_ids[]` |
| 19 | `help_context_articles` | `help_context_map_id UUID FK help_context_maps`, `article_id UUID FK help_articles`, `position SMALLINT NOT NULL`, `PK (help_context_map_id, article_id)` | `help_context_maps.article_slugs[]` |
| 20 | `feature_flag_targets` | `flag_key TEXT FK feature_flags(key)`, `target_type TEXT CHECK (target_type IN ('workspace','agency','user'))`, `target_id UUID NOT NULL`, `PK (flag_key, target_type, target_id)` | `feature_flags` per-tenant overrides |

#### Infrastructure, Hash-Chained Audit, Reveals, Impersonation & Governance Tables (`22.12`, `B.1.8`, `B.1.9`, `B.9.1`, `B.9.2`)
- **`outbox_events`** (`outbox_messages` in `22.12`, access `Y`, dispatched by `BKO-JOB-026` via `FOR UPDATE SKIP LOCKED`):
  `id UUID PK`, `topic TEXT NOT NULL CHECK (topic IN ('firestore_signal','email','push','webhook_out','search_index','analytics','content_cache'))`, `aggregate_type TEXT NOT NULL`, `aggregate_id UUID NOT NULL`, `workspace_id UUID`, `dedupe_key TEXT UNIQUE NOT NULL`, `payload JSONB NOT NULL` (`[personal]` when carrying recipient), `status TEXT NOT NULL CHECK (status IN ('pending','sending','sent','failed','dead'))`, `attempts SMALLINT NOT NULL DEFAULT 0`, `next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `last_error TEXT`, `sent_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`.
- **`scheduled_jobs`** (`22.12`, `B.8` `BKO-JOB-001`..`032`, access `Y, S (operations read)`):
  `id UUID PK`, `job_type TEXT NOT NULL CHECK (job_type IN ('reminder','confirmation_timeout','funding_timeout','final_third_reminder','review_window','revision_window','replacement_window','shipping_quote_sla','shipping_sla','cycle_request','digest','reconciliation','retention_cleanup','pilot_daily_snapshot','results_checkpoint','fx_refresh','other'))`, `dedupe_key TEXT UNIQUE NOT NULL`, `target_type TEXT NOT NULL`, `target_id UUID NOT NULL`, `workspace_id UUID`, `run_at TIMESTAMPTZ NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('scheduled','running','done','cancelled','failed'))`, `attempts SMALLINT NOT NULL DEFAULT 0`, `locked_by TEXT`, `locked_until TIMESTAMPTZ`, `last_error TEXT`, `payload JSONB NOT NULL DEFAULT '{}'`, `created_at TIMESTAMPTZ NOT NULL`.
- **`idempotency_keys`** (`22.12`, `B.7.1`, access `Y`, 24h TTL):
  `scope TEXT NOT NULL` (`actor_id || ':' || route`), `key TEXT NOT NULL`, `workspace_id UUID`, `request_hash BYTEA NOT NULL`, `response_status SMALLINT`, `response_body JSONB`, `created_at TIMESTAMPTZ NOT NULL`, `expires_at TIMESTAMPTZ NOT NULL`, `PRIMARY KEY (scope, key)`.
- **`stripe_webhook_events`** (`webhook_events` in `22.7`, access `Y, S (Finance)`):
  `id UUID PK`, `provider TEXT NOT NULL DEFAULT 'stripe' CHECK (provider IN ('stripe','email_inbound','identity_platform'))`, `event_id TEXT UNIQUE NOT NULL`, `type TEXT NOT NULL`, `received_at TIMESTAMPTZ NOT NULL`, `processed_at TIMESTAMPTZ`, `status TEXT NOT NULL CHECK (status IN ('pending','processed','ignored','failed'))`, `error TEXT`, `payload_ciphertext BYTEA` `[secret]`, `dek_wrapped BYTEA` `[secret]`.
- **`push_tokens`** (`22.12`, access `O, Y`, default `secret`, web/mobile ready):
  `id UUID PK`, `user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`, `platform TEXT NOT NULL CHECK (platform IN ('ios','android','web'))` `[internal]`, `token_ciphertext BYTEA NOT NULL`, `token_hmac BYTEA UNIQUE NOT NULL`, `dek_wrapped BYTEA NOT NULL`, `device_label TEXT` `[personal]`, `last_seen_at TIMESTAMPTZ NOT NULL` `[internal]`, `revoked_at TIMESTAMPTZ` `[internal]`, `created_at TIMESTAMPTZ NOT NULL`.
- **`push_delivery_attempts`** (`22.12`, access `Y`): `id UUID PK`, `notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE`, `push_token_id UUID NOT NULL REFERENCES push_tokens(id) ON DELETE CASCADE`, `status TEXT NOT NULL CHECK (status IN ('sent','failed','invalid_token'))`, `provider_message_id TEXT`, `error TEXT`, `attempted_at TIMESTAMPTZ NOT NULL`.
- **`email_suppressions`** (`22.12`, access `Y, S (Support)`, default `personal`):
  `id UUID PK`, `email_normalized CITEXT UNIQUE NOT NULL`, `email_hmac BYTEA UNIQUE NOT NULL` `[secret]`, `reason TEXT NOT NULL CHECK (reason IN ('bounce','complaint','unsubscribed','manual'))` `[internal]`, `source TEXT NOT NULL` `[internal]`, `lifted_at TIMESTAMPTZ` `[internal]`, `lifted_by UUID REFERENCES users(id)` `[internal]`, `created_at TIMESTAMPTZ NOT NULL`.
- **`audit_events`** (`22.10`, `B.1.9`, `B.9.1`, `PARTITION BY RANGE (created_at)`, **append-only**, 10-year retention + daily SHA-256 tamper-evident hash chain):
  `id UUID NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `audit_date DATE NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date`, `actor_user_id UUID` (`NULL` = system; pseudonymised on GDPR erasure `BKO-097`), `actor_role TEXT NOT NULL`, `actor_roles_snapshot TEXT[] NOT NULL DEFAULT '{}'`, `actor_extra_permissions_snapshot TEXT[] NOT NULL DEFAULT '{}'`, `process_name TEXT` (populated when `actor_user_id IS NULL`), `action TEXT NOT NULL`, `target_type TEXT NOT NULL`, `target_id UUID`, `workspace_id UUID`, `before_state JSONB` (sensitive keys replaced with `"[redacted]"`), `after_state JSONB`, `reason_code TEXT`, `reason TEXT`, `impersonation_session_id UUID`, `approval_request_id UUID`, `prev_hash CHAR(64) NOT NULL` (previous event's `entry_hash` on `audit_date`, or `'0' * 64` for daily genesis), `entry_hash CHAR(64) NOT NULL` (`SHA-256(prev_hash || canonical_row_json)`, aliased `row_hash` in `B.9.1`), `PRIMARY KEY (id, created_at)`. Indexes `(target_type, target_id, created_at)`, `(actor_user_id, created_at)`, `(action, created_at)` (`B.9.3`).
- **`audit_request_meta`** (`22.12`, `PARTITION BY RANGE (created_at)`, **append-only**, monthly partitions dropped after 12 months `BKO-JOB-023`):
  `audit_event_id UUID NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`, `request_id TEXT NOT NULL` `[internal]`, `ip_ciphertext BYTEA` `[sensitive]`, `dek_wrapped BYTEA` `[secret]`, `user_agent TEXT` `[personal]`, `geo_country CHAR(2)` `[internal]`, `auth_method TEXT` `[internal]`, `user_session_id UUID` `[internal]`, `PRIMARY KEY (audit_event_id, created_at)`.
- **`audit_export_manifests`** (`B.9.2`, written nightly at `02:00 UTC` by `BKO-JOB-022` to 10-year locked GCS bucket):
  `id UUID PK`, `export_date DATE UNIQUE NOT NULL`, `object_path TEXT NOT NULL`, `sha256 CHAR(64) NOT NULL`, `row_count BIGINT NOT NULL`, `chain_head_hash CHAR(64) NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- **`sensitive_reveals`** (`B.1.8`, `B.9.2`, 5-minute TTL `reveal_display_seconds = 300`; creator-facing transparency log on Account page + GDPR export `FD-21`, `BKO-026`):
  `id UUID PK`, `staff_user_id UUID NOT NULL REFERENCES users(id)`, `target_type TEXT NOT NULL`, `target_id UUID NOT NULL`, `subject_user_id UUID REFERENCES users(id)`, `field_group TEXT NOT NULL CHECK (field_group IN ('shipping_destination','original_text','private_socials','bank_details','demographics','ai_prompt_output'))`, `reason_code TEXT NOT NULL CHECK (reason_code IN ('shipping_fulfilment','safety_investigation','dispute_evidence','verification','payout_verification','legal_request','other'))`, `reason TEXT NOT NULL`, `audit_event_id UUID NOT NULL`, `expires_at TIMESTAMPTZ NOT NULL` (`created_at + INTERVAL '5 minutes'`), `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- **`impersonation_sessions`** (`B.1.9` `BKO-007`, `B.5.7`, `B.9.2`, 30-minute read-only `"View as"` for `SA, OPS, SUP, TS`; staff accounts forbidden `XC-62`):
  `id UUID PK`, `staff_user_id UUID NOT NULL REFERENCES users(id)`, `target_user_id UUID NOT NULL REFERENCES users(id)`, `reason_code TEXT NOT NULL`, `reason TEXT NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('active','ended','expired','terminated'))`, `started_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `ended_at TIMESTAMPTZ`, `expires_at TIMESTAMPTZ NOT NULL` (`started_at + INTERVAL '30 minutes'`).
- **`impersonation_page_views`** (`B.9.2`): `id UUID PK`, `session_id UUID NOT NULL REFERENCES impersonation_sessions(id) ON DELETE CASCADE`, `path TEXT NOT NULL`, `viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- **`broadcasts`**, **`broadcast_bodies`** & **`broadcast_recipients`** (`B.3.14` `BKO-173`, `B.9.2`):
  - `broadcasts`: `id UUID PK`, `channels TEXT[] NOT NULL`, `filter JSONB NOT NULL`, `reason_line TEXT NOT NULL`, `preview_count INTEGER NOT NULL`, `preview_at TIMESTAMPTZ NOT NULL` (must be `<= 5m` old at send), `recipient_count INTEGER`, `sent_by UUID REFERENCES users(id)`, `second_confirmed_by UUID REFERENCES users(id)` (required when `recipient_count > 500`, `CHECK (second_confirmed_by IS NULL OR second_confirmed_by <> sent_by)`), `sent_at TIMESTAMPTZ`, `withdrawn_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`.
  - `broadcast_bodies`: `broadcast_id UUID NOT NULL REFERENCES broadcasts(id) ON DELETE CASCADE`, `locale TEXT NOT NULL`, `title TEXT NOT NULL`, `body TEXT NOT NULL`, `PRIMARY KEY (broadcast_id, locale)`.
  - `broadcast_recipients`: `broadcast_id UUID NOT NULL REFERENCES broadcasts(id) ON DELETE CASCADE`, `user_id UUID NOT NULL REFERENCES users(id)`, `notification_id UUID REFERENCES notifications(id)`, `email_status TEXT NOT NULL`, `PRIMARY KEY (broadcast_id, user_id)`.
- **`config_releases`**, **`config_versions`** & **`feature_flags`** (`22.7`, `22.12`, `B.3.18`, `B.9.1`, `B.9.2`):
  - `config_releases`: `id UUID PK`, `release_number INTEGER UNIQUE NOT NULL`, `created_by UUID NOT NULL REFERENCES users(id)`, `reason TEXT NOT NULL`, `rolled_back_from_release_id UUID REFERENCES config_releases(id)`, `effective_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `created_at TIMESTAMPTZ NOT NULL`.
  - `config_versions`: `id UUID PK`, `key TEXT NOT NULL`, `version INTEGER NOT NULL`, `release_id UUID NOT NULL REFERENCES config_releases(id)`, `value JSONB NOT NULL`, `changed_by UUID NOT NULL REFERENCES users(id)`, `reason TEXT NOT NULL`, `effective_at TIMESTAMPTZ NOT NULL`, `UNIQUE (key, version)`.
  - `feature_flags`: `key TEXT PRIMARY KEY` (seeded with the 17 pilot flags in `B.3.18`), `description TEXT NOT NULL`, `enabled BOOLEAN NOT NULL`, `rollout_percentage SMALLINT NOT NULL DEFAULT 100 CHECK (rollout_percentage BETWEEN 0 AND 100)`, `updated_by UUID NOT NULL REFERENCES users(id)`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`admin_notes`**, **`staff_tasks`** & **`flags`** (`22.10`):
  - `admin_notes`: `id UUID PK`, `target_type TEXT NOT NULL CHECK (target_type IN ('campaign','job','creator','workspace','agency','dispute','qualifier','user'))`, `target_id UUID NOT NULL`, `workspace_id UUID`, `author_id UUID NOT NULL REFERENCES users(id)`, `body TEXT NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`.
  - `staff_tasks`: `id UUID PK`, `type TEXT NOT NULL CHECK (type IN ('funding_overdue','review_overdue','delivery_overdue','final_third_overdue','shipping_quote','shipping_overdue','shipping_adjustment_unpaid','managed_match','creator_review','deletion_request','payment_failed','reconciliation_mismatch','cycle_skipped','results_overdue','other'))`, `target_type TEXT NOT NULL`, `target_id UUID NOT NULL`, `workspace_id UUID`, `assignee_role TEXT`, `assignee_id UUID REFERENCES users(id)`, `due_at TIMESTAMPTZ`, `status TEXT NOT NULL CHECK (status IN ('open','done','dismissed'))`, `resolved_by UUID REFERENCES users(id)`, `resolved_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`.
  - `flags`: `id UUID PK`, `target_type TEXT NOT NULL CHECK (target_type IN ('creator','workspace','agency','user'))`, `target_id UUID NOT NULL`, `reason TEXT NOT NULL`, `raised_by UUID REFERENCES users(id)` (`NULL` = system), `status TEXT NOT NULL CHECK (status IN ('open','cleared'))`, `cleared_by UUID REFERENCES users(id)`, `cleared_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL`.
- **`public_leads`** (`DEC-14`, `4.1` CSP-clean first-party pre-launch interest form on `PUB-02` / `PUB-03`, optional server-side HubSpot forwarding after consent; access `S, Y`, default `personal`):
  `id UUID PK`, `name TEXT NOT NULL`, `email CITEXT NOT NULL`, `role_interest TEXT NOT NULL CHECK (role_interest IN ('brand','creator'))`, `company_or_niche TEXT NOT NULL`, `locale TEXT NOT NULL DEFAULT 'en'`, `marketing_consent BOOLEAN NOT NULL DEFAULT false`, `hubspot_forwarded_at TIMESTAMPTZ` (`NULL` unless `marketing_consent = true`), `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- **`data_subject_requests`** (`B.3.6` `BKO-097`, `B.5.10`, `B.9.2`, 30-day statutory SLA, access `S`, default `personal`):
  `id UUID PK`, `user_id UUID NOT NULL REFERENCES users(id)`, `type TEXT NOT NULL CHECK (type IN ('access','export','correction','deletion','restriction','objection'))`, `status TEXT NOT NULL CHECK (status IN ('received','in_progress','blocked','completed','refused'))`, `opened_by UUID NOT NULL REFERENCES users(id)`, `ticket_id UUID REFERENCES support_tickets(id)`, `due_at TIMESTAMPTZ NOT NULL` (`created_at + INTERVAL '30 days'`), `blockers JSONB NOT NULL DEFAULT '[]'` (unpaid jobs, open disputes, tax/legal holds), `executed_by UUID REFERENCES users(id)`, `executed_at TIMESTAMPTZ`, `notes TEXT`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.

#### Editable Product Text CMS & Legal Acceptances (`22.14`, `25.8`, `FD-20`, `B.3.23`, `B.9.2`)
- **`content_strings`** (access `S`, default `internal`):
  `key TEXT PRIMARY KEY` (e.g. `'wizard.step5.budget.hint'`), `surface TEXT NOT NULL CHECK (surface IN ('screen','email','notification','option_list','dyna_message','status_label','legal'))`, `description TEXT NOT NULL`, `max_length INTEGER`, `placeholders TEXT[] NOT NULL DEFAULT '{}'` (e.g. `{'{amount}','{creator_short_name}'}` protected by `CPY-023`), `sensitive BOOLEAN NOT NULL DEFAULT false` (`CPY-026` money/rights/legal keys require second staff approver), `glossary_terms TEXT[] NOT NULL DEFAULT '{}'`, `screenshot_file_id UUID REFERENCES files(id)`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- **`content_releases`** (`BKO-272`):
  `id UUID PK`, `number INTEGER UNIQUE NOT NULL`, `author_id UUID NOT NULL REFERENCES users(id)`, `reason TEXT NOT NULL`, `approver_id UUID REFERENCES users(id)` (`CHECK (approver_id IS NULL OR approver_id <> author_id)` required when release contains any `sensitive = true` key), `requires_reacceptance BOOLEAN NOT NULL DEFAULT false` (for `legal` releases `BKO-276`), `rolled_back_from_id UUID REFERENCES content_releases(id)`, `published_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- **`content_string_versions`**:
  `id UUID PK`, `key TEXT NOT NULL REFERENCES content_strings(key)`, `locale TEXT NOT NULL`, `value TEXT NOT NULL` (validated against `CPY-002..004` copy hygiene and exact placeholder parity before publish `BKO-273`), `status TEXT NOT NULL CHECK (status IN ('draft','ai_draft','checked','published','retired'))`, `source TEXT NOT NULL CHECK (source IN ('staff','dyna'))`, `author_id UUID NOT NULL REFERENCES users(id)`, `approved_by UUID REFERENCES users(id)`, `release_id UUID REFERENCES content_releases(id)`, `created_at TIMESTAMPTZ NOT NULL`.
- **`glossary_terms`** (`CPY-022`, `BKO-274`, `super_admin` atomic rename):
  `term TEXT NOT NULL`, `locale TEXT NOT NULL`, `approved_value TEXT NOT NULL`, `do_not_translate BOOLEAN NOT NULL DEFAULT false`, `notes TEXT`, `updated_by UUID NOT NULL REFERENCES users(id)`, `updated_at TIMESTAMPTZ NOT NULL`, `PRIMARY KEY (term, locale)`.
- **`legal_acceptances`** (`BKO-276`, `FD-20`):
  `id UUID PK`, `user_id UUID NOT NULL REFERENCES users(id)`, `document TEXT NOT NULL CHECK (document IN ('terms','privacy','creator_terms','usage_rights_policy'))`, `version TEXT NOT NULL`, `accepted_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `UNIQUE (user_id, document, version)`.

#### Content Results, 510-Metric Registry & Founders' Daily Pilot Review (`12.3`, `22.15`, `27.4`..`27.6`, `DEC-37`, `DEC-38`, `B.6.3`, `B.6.4`, `B.9.2`, `B.9.3`)
- **`results_imports`** (`22.15`, workspace-owned, access `M (Owner, Manager), S`):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `file_id UUID NOT NULL REFERENCES files(id)`, `template TEXT NOT NULL CHECK (template IN ('meta','tiktok','dynamisia'))`, `rows_matched INTEGER NOT NULL DEFAULT 0`, `rows_unmatched INTEGER NOT NULL DEFAULT 0`, `rows_invalid INTEGER NOT NULL DEFAULT 0`, `created_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `confirmed_at TIMESTAMPTZ`.
- **`asset_publications`** (`22.15`, enforced against `usage_rights_agreements` `RES-001`; access `M, G`, `K` shared fields of own asset, `S` read-only via `BKO-API-136`):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `asset_id UUID NOT NULL REFERENCES approved_assets(id)`, `platform TEXT NOT NULL CHECK (platform IN ('tiktok','instagram','facebook','youtube','linkedin','x','pinterest','snapchat','website','email','other'))`, `placement TEXT NOT NULL CHECK (placement IN ('organic','paid','website','email'))`, `url TEXT` (`CHECK (placement = 'paid' OR url IS NOT NULL)`), `external_id TEXT`, `published_at DATE NOT NULL`, `notes TEXT`, `created_by UUID NOT NULL REFERENCES users(id)`, `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`. Index `(workspace_id, asset_id)` (`B.9.3`).
- **`asset_results`** (`22.15`, append-on-save; latest row per `publication_id` is current; `RES-002` & `RES-008` CHECK constraints):
  `id UUID PK`, `workspace_id UUID NOT NULL REFERENCES workspaces(id)`, `publication_id UUID NOT NULL REFERENCES asset_publications(id) ON DELETE CASCADE`, `as_of_date DATE NOT NULL`, `views BIGINT CHECK (views >= 0)`, `reach BIGINT CHECK (reach >= 0)`, `likes BIGINT CHECK (likes >= 0)`, `comments BIGINT CHECK (comments >= 0)`, `shares BIGINT CHECK (shares >= 0)`, `saves BIGINT CHECK (saves >= 0)`, `three_second_views BIGINT CHECK (three_second_views >= 0)`, `complete_views BIGINT CHECK (complete_views >= 0)`, `avg_watch_seconds NUMERIC(8,2) CHECK (avg_watch_seconds >= 0)`, `follows_gained BIGINT CHECK (follows_gained >= 0)`, `link_clicks BIGINT CHECK (link_clicks >= 0)`, `impressions BIGINT CHECK (impressions >= 0)`, `video_plays_3s BIGINT CHECK (video_plays_3s >= 0)`, `clicks BIGINT CHECK (clicks >= 0)`, `spend_minor BIGINT CHECK (spend_minor >= 0)`, `conversions BIGINT CHECK (conversions >= 0)`, `conversion_name TEXT`, `conversion_value_minor BIGINT CHECK (conversion_value_minor >= 0)`, `currency CHAR(3)` (`CHECK ((spend_minor IS NULL AND conversion_value_minor IS NULL) OR currency IS NOT NULL)`), `source TEXT NOT NULL CHECK (source IN ('manual','csv_import','integration'))`, `import_id UUID REFERENCES results_imports(id)`, `proof_file_id UUID REFERENCES files(id)`, `shared_organic BOOLEAN NOT NULL DEFAULT true`, `shared_ads BOOLEAN NOT NULL DEFAULT false`, `created_by UUID NOT NULL REFERENCES users(id)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`. Index `(publication_id, as_of_date DESC)` (`B.9.3`).
- **`product_events`** (`22.12`, `27.2`, monthly `PARTITION BY RANGE (occurred_at)`, 25-month retention, pseudonymized, access `Y` write, `S` analytics read):
  `id UUID NOT NULL`, `occurred_at TIMESTAMPTZ NOT NULL`, `event_name TEXT NOT NULL` (incl. `asset_publication_added`, `results_added`, `results_imported`, `results_shared`, `stats_viewed` `27.2`), `actor_pseudo_id CHAR(64) NOT NULL` (keyed HMAC), `role TEXT`, `workspace_pseudo_id CHAR(64)`, `campaign_id UUID`, `device_type TEXT CHECK (device_type IN ('desktop','tablet','mobile'))`, `properties JSONB NOT NULL DEFAULT '{}'` (zero PII or free text), `PRIMARY KEY (id, occurred_at)`.
- **`metric_definitions`** (`27.4`, `BKO-250`, `FD-22`, `FD-23`; authoritative master seed `docs/dynamisia_metric_catalogue_510.xlsx`, **510 metrics** `M-001`..`M-510` across 11 domains loaded in P0: 382 `pilot`/`live`, 108 `after_pilot`/`draft`, 20 `when_the_feature_exists`/`draft`; 27 brand metrics [26 `live` in pilot + `M-406` `median_roas` `after_pilot`/`draft`], 21 creator metrics [all 21 `live`] `27.5`):
  `metric_key TEXT PRIMARY KEY` (Excel Col B `Key`, e.g. `'published_campaigns'`, `'60_day_repeat_rate'`), `catalogue_id TEXT NOT NULL UNIQUE CHECK (catalogue_id ~ '^M-[0-9]{3}$')` (Excel Col A `ID`, `'M-001'`..`'M-510'`), `name TEXT NOT NULL` (Excel Col C `Metric`), `domain TEXT NOT NULL CHECK (domain IN ('liquidity','creative_results','retention_and_economics','matching','brands','creators','production_and_review_sla','money','content_performance','funnel_drop_offs','community_ai_safety_and_support'))` (Excel Col D normalized from 11 domains), `definition TEXT NOT NULL` (Excel Col E `Definition`), `formula_text TEXT` (optional structured formula annotation; `NULL` on Excel seed), `sql_view_name TEXT UNIQUE NOT NULL CHECK (sql_view_name = 'v_kpi_' || metric_key)` (Excel Col L `SQL view`; `v_kpi_active_campaigns` aliases `v_active_campaigns` for `M-048` `B.6.2`), `unit TEXT NOT NULL CHECK (unit IN ('%','count','money','hours','ratio','days','score','seconds'))` (Excel Col F `Unit`), `grain TEXT NOT NULL CHECK (grain IN ('live','day','week','month'))` (Excel Col G `Grain`; `'month'` reserved per `BKO-250`), `phase TEXT NOT NULL CHECK (phase IN ('pilot','after_pilot','when_the_feature_exists'))` (Excel Col H `Phase`), `source TEXT NOT NULL CHECK (source IN ('north_star','main_kpi','catalogue'))` (Excel Col M `Source`: 7 / 20 / 483), `daily_review_group TEXT CHECK (daily_review_group IN ('1_brands','2_creators','3_matching','4_production','5_quality','6_content_performance','7_money','8_trust_support'))` (Excel Col O `Daily pilot review group`, populated on the 50 daily review metrics `27.6`), `target NUMERIC(18,4)` (parsed numeric from Excel Col P for the 14 numeric-target metrics; `NULL` for `'Set by founders'` [38 daily], `'Monitor (48 h to 7 days promise)'` [`M-301`], and blanks), `target_label TEXT` (verbatim Excel Col P label, e.g. `'> 80%'`, `'100% (MNG-002)'`, `'Set by founders'`), `amber_threshold NUMERIC(18,4)` (not in Excel; `NULL` on seed, edited via `BKO-API-135`), `red_threshold NUMERIC(18,4)` (not in Excel; `NULL` on seed, edited via `BKO-API-135`), `direction TEXT NOT NULL CHECK (direction IN ('higher','lower','monitor'))` (Excel Col Q `Better when`: 291 / 164 / 55), `customer_audience TEXT NOT NULL CHECK (customer_audience IN ('staff_only','brand','creator','both'))` (Excel Col R `Also shown to customers`: 470 / 19 / 13 / 8), `allowed_filters TEXT[] NOT NULL DEFAULT '{}' CHECK (allowed_filters <@ ARRAY['date_range','country','currency','niche','objective','campaign_type','payer_type','budget_mode','workspace_size'])` (Excel Col K normalized snake_case tokens), `owner_role TEXT NOT NULL CHECK (owner_role IN ('super_admin','operations','finance','support','trust_safety','account_manager'))` (Excel Col I `Owner role`), `visibility_roles TEXT[] NOT NULL CHECK (visibility_roles <@ ARRAY['super_admin','operations','finance','support','trust_safety','account_manager'])` (Excel Col J base roles stripped of parenthetical notes; AM workspace scoping enforced by RLS), `version INTEGER NOT NULL DEFAULT 1`, `status TEXT NOT NULL CHECK (status IN ('draft','live','retired'))` (Excel Col N `Status at launch`: 382 `live`, 128 `draft`), `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- **`pilot_daily_snapshots`** (`B.6.4` `BKO-256`, `B.9.2`, `B.9.3`, computed daily at `06:30 Europe/Lisbon` + 7-day rolling recompute by `BKO-JOB-031`):
  `id UUID PK`, `snapshot_date DATE NOT NULL`, `metric_key TEXT NOT NULL REFERENCES metric_definitions(metric_key)`, `value NUMERIC(18,4)`, `numerator NUMERIC(18,4)`, `denominator NUMERIC(18,4)`, `sample_size BIGINT NOT NULL DEFAULT 0` (`< 5` flagged `"small sample"` `BKO-254`), `currency CHAR(3)`, `status TEXT NOT NULL CHECK (status IN ('green','amber','red','monitor','not_computed'))`, `computed_at TIMESTAMPTZ NOT NULL DEFAULT now()`, **`UNIQUE NULLS NOT DISTINCT (snapshot_date, metric_key, currency)`** (`B.9.3`).
- **`pilot_review_entries`** (`B.6.4` `BKO-259`, `B.9.2`, `B.9.3`, Founders' daily review log on `/admin` Today tab):
  `id UUID PK`, `entry_date DATE NOT NULL`, `kind TEXT NOT NULL CHECK (kind IN ('note','decision','action','reviewed','weekly_summary'))`, `body TEXT NOT NULL DEFAULT ''`, `metric_key TEXT REFERENCES metric_definitions(metric_key)`, `linked_record_type TEXT`, `linked_record_id UUID`, `owner_staff_id UUID REFERENCES users(id)`, `due_date DATE`, `status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','done'))`, `created_by UUID REFERENCES users(id)` (`NULL` for system-generated Monday `weekly_summary` via `BKO-JOB-031`), `version INTEGER NOT NULL DEFAULT 1`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`. Partial unique index `UNIQUE (entry_date, kind) WHERE kind IN ('reviewed','weekly_summary')` and index `(status, due_date) WHERE kind = 'action' AND status = 'open'` (`B.9.3`).

---

## 4. JSONB Sub-Structures (Immutable Snapshot Schemas)

Per `22.0`, `JSONB` columns hold **immutable snapshots** or raw provider payloads only; every filterable or mutable list lives in relational columns or the 20 join tables in Section `3.9`.

### 4.1 Versioned Brief Sections (`brief_versions.sections`) & Informational Value Split (`campaigns.value_split`)

```json
{
  "sections": {
    "angle":     { "text": "Founder-to-founder honest workflow reset.", "origin": "edited" },
    "hooks":     { "text": "1. Stop juggling five tools...\n2. Three tabs replaced our Monday...", "origin": "drafted" },
    "script":    { "text": "0:00 Hook -> 0:04 Problem -> 0:12 Screen walkthrough -> 0:22 CTA", "origin": "edited" },
    "shots":     { "text": "Natural window light, 9:16 vertical, clean laptop screen capture", "origin": "drafted" },
    "broll":     { "text": "Close-up of task board, coffee + keyboard transition", "origin": "drafted" },
    "onscreen":  { "text": "5 tools -> 1 calm workspace", "origin": "written" },
    "cta":       { "text": "Try Loopwise with your team this week", "origin": "drafted" },
    "checklist": { "text": "- 9:16 1080x1920 MP4\n- Clean audio without copyrighted music\n- Hook lands under 3 seconds", "origin": "drafted" }
  },
  "value_split": {
    "production_minor": 21000,
    "rights_guidance_minor": 6000,
    "exclusivity_guidance_minor": 3000
  }
}
```

### 4.2 Hidden Baseline Match Snapshot (`matching_decisions.match_breakdown`, `hard_filters_snapshot`)

Stored for internal baseline comparison against staff decisions (`BKO-058`), **never serialized to brand or creator DTOs while `feature_manual_matching_only = true`**:

```json
{
  "match_breakdown": {
    "baseline_total": 92,
    "criteria": [
      { "criterion": "language", "weight": 30, "score": 30 },
      { "criterion": "format", "weight": 25, "score": 22 },
      { "criterion": "location", "weight": 20, "score": 20 },
      { "criterion": "budget", "weight": 15, "score": 12 },
      { "criterion": "turnaround", "weight": 10, "score": 8 }
    ]
  },
  "hard_filters_snapshot": {
    "target_niche_mode": "exact",
    "languages_satisfied": true,
    "usage_rights_offered": true,
    "included_fee_under_budget": true,
    "portfolio_use_compatible": true,
    "creator_review_status": "approved",
    "active_jobs_before": 1,
    "max_concurrent_jobs": 3
  }
}
```

### 4.3 Two-Founder Approval Snapshot (`approval_requests.payload`) & Dispute Proposal (`disputes.proposed_resolution`)

```json
{
  "approval_payload": {
    "action": "dispute_outcome",
    "dispute_id": "01934ac0-1100-7000-8000-000000000501",
    "job_id": "01934a95-2200-7000-8000-000000000210",
    "funded_minor": 20000,
    "creator_gross_minor": 10000,
    "commission_minor": 1500,
    "creator_net_minor": 8500,
    "refund_minor": 10000,
    "currency": "EUR",
    "ledger_template": "T-07"
  },
  "step_up_family_until": {
    "approval": "2026-11-22T18:35:00Z",
    "bank_reveal": "2026-11-22T18:31:10Z"
  }
}
```

---

## 5. Canonical Status Enumerations & State Machines (`Part 23`, `B.5`)

All transitions are validated in `crates/domain` before persistence; `super_admin` forced transitions require step-up TOTP + `audit_reason` (`BKO-API-049`, `B.5`):

| Machine | Allowed Values | Key Guard & Invariant Rules (`v2.0` + `v2.6`) |
|---|---|---|
| **`CampaignStatus`** (`23.1`) | `draft`, `awaiting_payment`, `open_for_applications`, `matching_in_progress`, `creator_shortlisted`, `creator_selected`, `in_production`, `submitted_for_review`, `revision_requested`, `approved`, `payment_released`, `completed`, `disputed`, `paused`, `cancelled` | Derived from the least advanced active job once jobs exist; `v_active_campaigns` (aliased by `v_kpi_active_campaigns` for `M-048`) is the single SQL source of truth (`B.6.2`). |
| **`JobStatus`** (`23.2`, `B.5.11`) | `awaiting_confirmation`, `declined`, `expired`, `awaiting_funding`, `in_production`, `submitted`, `in_precheck`, `revision_requested`, `approved_and_released`, `approved_payment_pending`, `paid`, `cancellation_requested`, `cancelled_no_fault`, `cancelled`, `disputed` | **`FD-01` / `BR-06`:** `submitted -> approved_and_released` requires all assets approved **and** `3_3` (+ any `usage_rights` add-on) funded, creating `releases` atomically. Falls back to `approved_payment_pending` only if blocked by hold, reconciliation block, or failed transfer. Disputes forbidden at or after `approved_and_released` (`FD-02`). |
| **`MilestoneState`** (`11.3`) | `not_funded`, `requested`, `authorizing`, `failed`, `funded`, `released`, `refunded`, `on_hold`, `disputed` | **`BR-07`:** Opening a dispute/cancellation freezes all job milestones to `on_hold` (`state_before_hold` saved) and blocks funding, approval, and release. |
| **`ApplicationStatus`** (`B.5.1`) | `pending_staff_review`, `staff_declined`, `new`, `shortlisted`, `selected`, `not_selected`, `withdrawn`, `closed` | Pilot gate (`feature_manual_matching_only`): brands never see `pending_staff_review` or `staff_declined`; creator sees `"Applied"`, `"Selected"`, `"Not selected"`, or `"Withdrawn"`. |
| **`InvitationStatus`** (`B.5.2`) | `pending_staff_review`, `staff_declined`, `pending`, `accepted`, `declined`, `expired`, `withdrawn` | 5-day expiry clock starts only when staff transition `pending_staff_review -> pending` (`BKO-063`). |
| **`ShippingTaskStatus`** (`B.5.3`) | `quote_needed`, `quote_ready`, `ready_to_ship`, `shipped`, `delivered`, `incident`, `returned`, `cancelled` | **`FD-04`:** `quote_ready` triggers `2_3` + shipping payment request; `shipped` allowed strictly from `ready_to_ship` (zero override). `incident` pauses job deadline. |
| **`SafetyCaseStatus`** (`B.5.4`) | `open`, `in_review`, `closed_dismissed`, `closed_warned`, `closed_restricted`, `closed_suspended`, `ban_proposed`, `closed_banned` | `trust_safety` may transition to `ban_proposed`; only `super_admin` (SU) transitions to `closed_banned` (`FD-21`). Closed cases never reopen. |
| **`ApprovalRequestStatus`** (`B.5.5`) | `awaiting_second_approval`, `approved`, `executed`, `execution_failed`, `rejected`, `cancelled`, `expired` | Enforces `approved_by <> created_by` (`BKO-012`); expires after 14 days (`BKO-JOB-021`). |
| **`ManagedFundAllocationStatus`** (`B.5.6`) | `active`, `exhausted`, `reduced`, `closed` | Enforces `drawn_minor <= allocated_minor`; `closed` returns unused remainder to `managed_fund_unallocated`. |
| **`ImpersonationSessionStatus`** (`B.5.7`) | `active`, `ended`, `expired`, `terminated` | Strict 30-minute read-only preview (`BKO-007`); non-GET customer endpoints return `403 impersonation_read_only`. |
| **`Under18ReviewStatus`** (`B.5.8`) | `suspected`, `on_hold`, `cleared`, `confirmed` | `confirmed` writes KMS HMAC digests (`dyna-under18-hmac`) to `under_18_blocklist` and closes account (`BKO-127`). |
| **`StaffAccountStatus`** (`B.5.9`) | `invited`, `active`, `disabled`, `expired` | 24h provisioning link; disabling revokes sessions and returns open tasks to role queue (`BKO-004a`). |
| **`DataSubjectRequestStatus`** (`B.5.10`) | `received`, `in_progress`, `blocked`, `completed`, `refused` | 30-day statutory clock; `blocked` while unpaid jobs, disputes, or tax holds exist (`BKO-097`). |
| **`CreatorReviewStatus`** (`23.6`) | `incomplete`, `pending_review`, `approved`, `changes_requested`, `rejected`, `suspended` | Pilot (`CRA-004`, `FD-21`): staff approve creator profile before approving any application or invitation (`409 creator_not_reviewed`). |
| **`SubmissionStatus`** (`22.6`) | `submitted`, `in_precheck`, `in_review`, `partly_approved`, `approved`, `revision_requested`, `rejected` | Unapproved files serve `variant=preview` watermarked proxy only; `variant=original` returns `403` until `approved` (`REV-002`). |
| **`ShopSaleStatus`** (`22.9`) | `pending`, `available`, `transferred`, `refund_requested`, `refunded` | 14-day hold (`available_at = created_at + 14d`) prior to Connect transfer (`T-17`). |

---

## 6. Cloud Firestore Real-Time Projection Documents

Server-written, read-only client projections in EU Native Firestore (`TEC-RT-1`..`TEC-RT-5`). Documents contain **counters, monotonic sequence numbers, status flags, and timestamps only** - zero PII, legal names, addresses, amounts, or message bodies.

### 6.1 Customer Workspace, Thread & Self Documents

```text
/users/{firebaseUid}/workspaces/{workspaceId}
```
```json
{
  "workspace_id": "01934a8c-7f00-7000-8000-000000000001",
  "unread_notifications": 3,
  "unread_messages": 1,
  "badge_counts": {
    "campaigns_action": 2,
    "review_queue": 1,
    "applications_new": 4,
    "final_third_needed": 1,
    "results_due": 1
  },
  "campaigns_seq": 45,
  "jobs_seq": 22,
  "shipping_seq": 4,
  "results_seq": 3,
  "files_seq": 29,
  "billing_seq": 11,
  "content_release_no": 7,
  "updated_at": "2026-11-22T18:15:00Z"
}
```

```text
/users/{firebaseUid}/workspaces/{workspaceId}/threads/{threadId}
```
```json
{
  "thread_id": "01934a90-1200-7000-8000-000000000099",
  "kind": "staff_relay",
  "is_locked": false,
  "last_message_seq": 14,
  "other_party_last_read_seq": 13,
  "staff_joined": true,
  "status_seq": 6,
  "updated_at": "2026-11-22T18:14:22Z",
  "ttl_delete_at": "2027-02-20T18:14:22Z"
}
```

```text
/users/{firebaseUid}/self/state
```
```json
{
  "unread_notifications": 2,
  "unread_messages": 1,
  "jobs_seq": 12,
  "files_seq": 6,
  "wallet_seq": 5,
  "stats_seq": 2,
  "capabilities_seq": 3,
  "content_release_no": 7,
  "updated_at": "2026-11-22T18:12:05Z"
}
```

### 6.2 Back Office Staff Top-Bar & SLA Pill Projection (`/staff/{firebaseUid}/topbar`)

Powers `/admin/*` live SLA pills (`B.2.5`), reconciliation status banner (`BKO-152`), and Today tab alerts (`B.6.4`), pre-filtered to the staff member's RBAC roles and Account Manager scope (`B.1.5`):

```text
/staff/{firebaseUid}/topbar
```
```json
{
  "staff_user_id": "01934a80-0000-7000-8000-000000000001",
  "scoped_to_am": false,
  "reconciliation_balanced": true,
  "reconciliation_discrepancies": 0,
  "sla_pills": {
    "matching_pending": 3,
    "matching_breach": 0,
    "managed_shortlists_due": 1,
    "shipping_quotes_needed": 1,
    "reviews_near_72h": 2,
    "final_thirds_overdue": 0,
    "tickets_under_4h": 1,
    "tickets_breached": 0,
    "approvals_waiting": 1,
    "safety_high_critical": 0,
    "under18_reviews": 0
  },
  "pilot_today_status": "green",
  "pilot_today_reviewed": true,
  "queues_seq": 88,
  "config_release_no": 12,
  "content_release_no": 7,
  "updated_at": "2026-11-22T18:15:00Z"
}
```

### 6.3 Firestore Security Rules (`infra/configs/firestore.rules`)

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow write: if false;
    }
    match /staff/{uid}/{document=**} {
      allow read: if request.auth != null && request.auth.uid == uid && request.auth.token.staff == true;
      allow write: if false;
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

---

## 7. Memorystore for Valkey Key Schemas

Ephemeral cache, per-staff rate counters (`B.7.1`), stateful AI quotas, and distributed locks (`Section 9.3`). Every key is rebuildable from PostgreSQL and stores zero PII:

| Key Pattern | Value Structure | TTL | Purpose |
|---|---|---|---|
| `usr:{firebase_uid}` | JSON `{user_id, account_type, status, locale, display_currency, email_verified, mfa_enrolled, mfa_reenroll_required, must_change_password, under_18_hold, tokens_valid_after_unix, staff_roles[], extra_permissions[]}` | `60s` | Fast auth middleware hydration (`TEC-VER-2`, `BKO-002`) |
| `ses:{session_id}` | JSON `{user_id, surface: "customer", expires_at_unix, revoked: bool}` | `60s` | Customer per-device `X-Session-Id` check |
| `adm:ses:{session_id}` | JSON `{user_id, csrf_secret_hash_hex, last_seen_unix, expires_at_unix, step_up_family_until: {...}, impersonation_id}` | `45m` sliding (`<= 8h` cap) | Staff `/admin/*` cookie session, 45m idle timeout & 10m step-up cache (`BKO-002a`, `BKO-003`) |
| `am:scope:{staff_user_id}` | JSON `{workspace_ids[], agency_ids[]}` | `60s` | Account Manager scope cache (`BKO-016`); invalidated immediately on AM reassignment (`BKO-018`) |
| `wsp:{workspace_id}:{user_id}` | JSON `{role, scope_type, via, delegation_active}` | `60s` | Workspace RBAC cache |
| `rl:staff:{user_id}:read:{yyyy_mm_dd_hh_mi}` | Integer counter (`INCR`) | `65s` | Staff API read limit: `600/min` (`B.7.1`) |
| `rl:staff:{user_id}:mut:{yyyy_mm_dd_hh_mi}` | Integer counter (`INCR`) | `65s` | Staff API mutation limit: `60/min` (`B.7.1`) |
| `rl:staff:{user_id}:reveal:{yyyy_mm_dd_hh_mi}` | Integer counter (`INCR`) | `65s` | Sensitive reveal limit: `10/min` (`B.7.1`) |
| `rl:staff:{user_id}:export:{yyyy_mm_dd_hh}` | Integer counter (`INCR`) | `3660s` | Staff export limit: `5/hour` (`B.7.1`) |
| `reveal:{staff_user_id}:{target_type}:{target_id}:{field_group}` | JSON `{reveal_id, expires_at_unix}` | `300s` | 5-minute active reveal reuse token (`BKO-024`) |
| `fx:live:{base}:{quote}` | JSON `{rate_micros, as_of_unix}` | `3600s` | Hourly live FX display rate (`FD-18`; hidden if `now - as_of_unix > 86400`) |
| `cnt:{locale}` | JSON `{release_no, strings: {key: value}}` | `300s` | Published editable product text bundle (`BKO-272`, invalidated via Pub/Sub) |
| `cfg:active` | JSON `{release_number, values: {...}, flags: {...}}` | `60s` | Active platform config & feature flags (`BKO-211`) |
| `quota:ai:{feature}:{scope_id}:{period}` | Integer counter (`INCR`) | `24h` / `32d` | Stateful Dyna & translation quotas (`AI-007`, `LNG-004`) |
| `idem:{actor_id}:{idem_key}` | JSON `{status: "in_flight" \| "done", http_status, request_hash}` | `24h` | Fast-path idempotency guard (`B.7.1`) |
| `lock:job:{bko_job_id}` | Random owner nonce (`SET NX PX`) | `30s`..`600s` | Singleton lock for `BKO-JOB-001`..`032` |

---

## 8. Cloud Storage (GCS) Bucket & Object Key Layout

Strict workspace-prefixed object layout (`Section 8.1`, `BKO-006a`). All 6 buckets enforce uniform bucket-level access and Public Access Prevention; `files`, `exports`, and `audit-archive` (`BUCKET_AUDIT_ARCHIVE`) use Cloud KMS CMEK and zero browser CORS:

```text
gs://<project_id>-static/                               # Private backend bucket (https-lb + cloud-cdn-fill objectViewer + dyna-armor-edge)
  index.html                                            # Root customer SPA / public landing entry uploaded by 55-deploy-app.sh (no-cache)
  app/index.html                                        # Live customer SPA entry (no-cache; ALB fallback per url-map-https.yaml.tpl)
  app/assets/<hash>.*                                   # Immutable content-hashed customer SPA chunks (zero admin JS, BKO-004; zero hard-coded copy, BKO-270)
  admin/index.html                                      # Live isolated /admin/* Back Office SPA entry (no-cache; ALB fallback per url-map-https.yaml.tpl)
  admin/assets/<hash>.*                                 # Immutable content-hashed Back Office SPA chunks
  releases/<git_sha>/{app,admin}/manifest.json          # Previous 5 release manifests retained for instant rollback (TEC-STA-2)
  firebase-messaging-sw.js                              # Root-scoped FCM Web Push worker (no-cache)
  robots.txt                                            # Public crawler directives (public, max-age=3600)
  content-bundles/<locale>.<release>.json               # Published editable product text bundles (CPY-026)
  help/<locale>/<slug>/index.html                       # Pre-rendered public Dynamisia Guide articles

gs://<project_id>-public-media/
  public/<file_uuid>                                    # Approved creator avatars & public_profile portfolio clips

gs://<project_id>-uploads-quarantine/                   # 7-day lifecycle auto-delete; never served (SVG/HTML rejected DEC-13)
  workspaces/<workspace_id>/quarantine/<file_uuid>
  creators/<creator_id>/quarantine/<file_uuid>

gs://<project_id>-files/                                # CMEK-encrypted; streamed exclusively via GET /api/content/{uuid}
  workspaces/<workspace_id>/<file_uuid>                 # Clean brand files, originals, invoices, managed-fund agreements, shipping labels
  workspaces/<workspace_id>/<file_uuid>.preview.mp4     # Burned-in "Preview, not approved" 720p H.264 proxy (REV-002)
  workspaces/<workspace_id>/<file_uuid>.poster.jpg      # Extracted video poster frame
  creators/<creator_id>/<file_uuid>                     # Studio drafts, Shop items, onboarding clips, manual bank proofs

gs://<project_id>-exports/                              # CMEK-encrypted; 7-day lifecycle auto-delete
  workspaces/<workspace_id>/exports/<file_uuid>.zip     # Streaming campaign approved-asset ZIPs (AST-003)
  workspaces/<workspace_id>/exports/<file_uuid>.pdf     # Watermarked dispute case & spend PDFs (BKO-API-059)
  users/<user_id>/exports/<file_uuid>.zip               # GDPR personal data archive incl. sensitive_reveals log (FD-21)
  staff/exports/<file_uuid>.pdf                         # Pilot end report & watermarked analytics/audit exports (BKO-231, BKO-281)

gs://<project_id>-audit-archive/                        # CMEK-encrypted; LOCKED 10-year retention policy (BUCKET_AUDIT_ARCHIVE, BKO-006a, BKO-JOB-022)
  audit/YYYY/MM/DD/audit-YYYY-MM-DD.ndjson.gz           # Nightly signed, SHA-256 hash-chained audit export referenced by audit_export_manifests
```

---

## 9. Rust / OpenAPI Read Models, Capability Tokens & Push Payloads

### 9.1 Exact Integer Money, Thirds Split & Usage-Rights Decomposition (`B.4.1`, `B.4.2`)

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SettlementCurrency {
    EUR,
    USD,
    GBP,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum UsageRightsMode {
    Included,
    AddOn,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Money {
    pub amount_minor: i64,
    pub currency: SettlementCurrency,
}

/// Verified B.4.1 / B.4.2 thirds split: M1 = floor(B/3), M2 = floor(B/3), M3 = B - M1 - M2
/// (e.g. B = 10001 -> [3333, 3333, 3335]; B = 30000 -> [10000, 10000, 10000]).
pub fn split_thirds(budget: Money) -> [Money; 3] {
    let m1 = budget.amount_minor / 3;
    let m2 = budget.amount_minor / 3;
    let m3 = budget.amount_minor - m1 - m2;
    [
        Money { amount_minor: m1, currency: budget.currency },
        Money { amount_minor: m2, currency: budget.currency },
        Money { amount_minor: m3, currency: budget.currency },
    ]
}

/// Verified B.4.1 per-job decomposition: 0% commission on usage_rights_fee_minor (BR-15, FD-16).
pub fn decompose_job(
    budget_minor: i64,
    rights_fee_minor: i64,
    mode: UsageRightsMode,
    commission_bps: i32,
) -> Result<(i64, i64, i64, i64), &'static str> {
    let production_minor = match mode {
        UsageRightsMode::AddOn => budget_minor,
        UsageRightsMode::Included => {
            if rights_fee_minor >= budget_minor {
                return Err("usage_rights_exceeds_budget"); // 409 BKO-064
            }
            budget_minor - rights_fee_minor
        }
    };
    let commission_minor = (production_minor * i64::from(commission_bps) + 5_000) / 10_000;
    let creator_net_minor = production_minor - commission_minor + rights_fee_minor;
    let payer_job_total_minor = match mode {
        UsageRightsMode::AddOn => budget_minor + rights_fee_minor,
        UsageRightsMode::Included => budget_minor,
    };
    Ok((production_minor, commission_minor, creator_net_minor, payer_job_total_minor))
}
```

### 9.2 Principal-Segregated Read Models (Brand vs Creator vs Staff Redacted DTOs)

```rust
/// Brand-facing creator card / application DTO (CRP-005, BR-18, BKO-136).
/// Physically omits legal_surname, email, phone, address, socials, follower_count, and numeric match_score.
#[derive(Debug, Serialize)]
pub struct BrandCreatorCandidateDto {
    pub creator_id: Uuid,
    pub short_name: String,                  // Always formatted "First S." (e.g. "Ines C.")
    pub city: String,
    pub country: String,
    pub reviewed_by_dynamisia: bool,
    pub fit_label: Option<String>,           // Some("80%+ Fit") on staff-approved matches; NEVER a 0..100 score
    pub languages: Vec<String>,
    pub niches: Vec<String>,
    pub formats: Vec<String>,
    pub turnaround_days: i16,
    pub starting_fee: Money,
    pub usage_rights_quote: UsageRightsQuoteDto, // Mode ('included'|'add_on'), per-right breakdown, locked total R
    pub completed_jobs_count: i32,
    pub on_time_rate_bps: Option<i32>,
}

/// Brand-facing shipping status DTO on BRD-20 (BR-16, BKO-136).
/// Contains ZERO creator street address, postal code, or phone fields.
#[derive(Debug, Serialize)]
pub struct BrandShippingStatusDto {
    pub shipping_task_id: Uuid,
    pub job_id: Uuid,
    pub creator_short_name: String,
    pub task_type: String,                   // "outbound" | "return"
    pub status: String,                      // "quote_needed" | "quote_ready" | "ready_to_ship" | "shipped" | "delivered" | "incident"
    pub quote_amount: Option<Money>,
    pub carrier: Option<String>,
    pub tracking_number: Option<String>,
    pub tracking_url: Option<String>,
    pub shipped_at: Option<DateTime<Utc>>,
    pub delivered_at: Option<DateTime<Utc>>,
}

/// Creator-facing job & stats DTO (10.2, 16.7).
#[derive(Debug, Serialize)]
pub struct CreatorJobDetailDto {
    pub job_id: Uuid,
    pub campaign_title: String,
    pub brand_name: String,
    pub stage: String,                       // "approved_and_paid" | "payment_on_its_way" | "in_production" | ...
    pub deadline: NaiveDate,
    pub usage_rights_mode: UsageRightsMode,
    pub usage_rights_fee: Money,
    pub creator_net: Money,
    pub display_currency_approx: Option<DisplayMoneyApproxDto>, // Live FX rate + as_of_at (CUR-004, hidden if >24h old)
    pub milestones: Vec<CreatorMilestoneDto>,
}

/// Back Office staff redacted response wrapper (B.1.6, B.1.8).
/// Fields forbidden to the caller's staff role or awaiting POST /admin/api/reveals are serialized as null
/// and their JSON paths are listed in `redacted`.
#[derive(Debug, Serialize)]
pub struct StaffRedactedDto<T> {
    #[serde(flatten)]
    pub data: T,
    pub redacted: Vec<String>,               // e.g. ["private_socials", "shipping_destination", "bank_details"]
}
```

### 9.3 `/api/content/{uuid}` Short-Lived Capability Token & RFC 9457 Problem Details

- **Content stream token (`POST /api/v1/content/{uuid}/token`, TTL `300s`, `CONTENT_TOKEN_HMAC_KEY`)**: `{ "uid": "<uuid>", "wid": "<uuid>", "fid": "<uuid>", "var": "preview", "disp": "inline", "imp": false, "exp": 1795371300 }` (when `imp = true` during `"View as"`, `var = "original"` is rejected `403 impersonation_read_only` `BKO-007`).
- **FCM Web Push payload (`TEC-PUSH-4`)**: `{ "notification_id": "<uuid>", "title": "...", "body": "...", "deep_link": "/b/c/<id>/messages", "collapse_key": "thread:<id>" }` (localized via `content_strings` in recipient `users.locale`, zero PII or money amounts).
- **RFC 9457 Problem Details (`B.7.1`)**: `{ "type": "https://dynamisia.com/problems/usage-rights-exceeds-budget", "title": "Usage-rights fee exceeds budget", "status": 409, "code": "usage_rights_exceeds_budget", "detail": "...", "request_id": "<uuid>", "errors": [] }`.

---

## 10. Mockup (`v16`) State-to-Backend Mapping

How the client-side `S` store in [index.html](file:///home/nja/projects/laura/project/frontend_mock/index.html) (`localStorage` key `dynamisia-mvp-v16`) maps to the production `v2.0` + `v2.6` PostgreSQL schema, Cloud Firestore projections, and Memorystore for Valkey keys:

| Mockup `S` Key (`dynamisia-mvp-v16`) | Production PostgreSQL Table(s) (`v2.0` + `v2.6`) | Real-Time / Cache Layer |
|---|---|---|
| `S.accounts` | `users` (Firebase `firebase_uid`, `locale`, `display_currency`, `confirmed_offence_count`, `under_18_hold`), `user_auth_providers`, `user_mfa_recovery_codes`, `staff_role_assignments` (**6 roles** incl. `trust_safety`, `account_manager`) | Valkey `usr:{uid}`, `am:scope:{uid}` |
| `S.sessions` & `S.impersonation` | `user_sessions` (customer + 8h/45m `/admin/*` cookie, `step_up_family_until`, `csrf_secret_hash`), `impersonation_sessions`, `impersonation_page_views` | Valkey `ses:{sid}`, `adm:ses:{sid}` |
| `S.cookieConsent` & `S.legalAcceptances` | `users.cookie_consent`, `legal_acceptances`, `public_leads` (`DEC-14`) | Client storage |
| `S.orgs` | `agency_organisations` (`account_manager_id`, `verification_status`), `agency_memberships`, `agency_invitations` | - |
| `S.brands` | `workspaces` (`is_personal`, `budget_mode`, `account_manager_id`, `brand_fee_override_minor`, `commission_override_bps`), `brand_profiles`, `brand_social_links`, `brand_files`, `positionings`, `objectives`, `kpis`, `initiatives` | Firestore `/users/{uid}/workspaces/{wid}` |
| `S.managedFunds` | `managed_funds`, `managed_fund_agreements`, `managed_fund_deposits`, `managed_fund_allocations`, `standing_instructions` | Firestore `billing_seq` |
| `S.members`, `S.invites`, `S.delegations`, `S.agencyRequests` | `workspace_memberships`, `membership_campaign_scopes`, `membership_review_assignments`, `workspace_invitations`, `workspace_invitation_campaigns`, `agency_delegations`, `workspace_shares` | Valkey `wsp:{wid}:{uid}` |
| `S.creators` | `creator_profiles` (`usage_rights_mode`, `review_status`, `commission_override_bps`), `creator_social_profiles` (`>= 1`, staff-only), `creator_usage_rights_rates` (6 right codes), `creator_private_addresses` (**KMS-encrypted**, never sent to brands), `creator_portfolio_items`, `onboarding_assignments` | Firestore `/users/{uid}/self/state` |
| `S.campaigns` | `campaigns` (`target_niche`, `deadline_mode`, `production_window_days`, `recurring_cycles_count <= 10`, `shipping_*`), `briefs`, `brief_versions`, `brief_acknowledgements`, `campaign_slots`, `recurring_cycles`, `campaign_attachments` | Firestore `campaigns_seq` |
| `S.shortlist`, `S.savedMeta`, `S.savedOpps` | `saved_creators`, `saved_opportunities`, `managed_shortlists`, `managed_shortlist_items` | - |
| `S.applications`, `S.invitations`, `S.matchingDecisions` | `applications` (`pending_staff_review`, `fit_label = '80%+ Fit'`, locked `usage_rights_*`), `application_samples`, `invitations`, `matching_decisions`, `recommendations` (`cross_niche`), `niche_equivalences` | Firestore `/staff/{uid}/topbar` (`matching_pending`) |
| `S.matches` | `jobs` (`approved_and_released`, locked `usage_rights_*` & `commission_*`, 72h `review_due_at`), `job_deadline_extensions`, `job_post_links`, `milestones` (`3_3` pre-approval `BR-06`), `submissions`, `submission_items`, `review_comments`, `review_decisions`, `review_decision_assets`, `usage_rights_agreements`, `approved_assets`, `pending_selection_acks` | Firestore `jobs_seq`, `files_seq` |
| `S.shippingTasks` | `shipping_tasks` (`quote_needed -> quote_ready -> ready_to_ship -> shipped -> delivered \| incident`), `shipping_lines` | Firestore `shipping_seq`, `/staff/{uid}/topbar` |
| `S.rightsExt` & `S.feedback` | `rights_extensions`, `rights_extension_assets`, `usage_rights_amendments`, `extra_round_offers`, `jobs.*_feedback_ciphertext` | - |
| `S.payouts`, `S.manualPayouts`, `S.manualTransfers`, `S.approvals`, `S.ledger` | `payments`, `payment_milestones`, `releases` (atomic on `Approve`), `refunds`, `chargebacks`, `payouts`, `manual_payout_accounts`, `manual_payouts`, `approval_requests` (`approved_by <> created_by`), `ledger_groups`, `ledger_entries` (16 accounts `1100`..`5300`, `T-01`..`T-18`, `T-99`), `reconciliation_runs`, `reconciliation_failures` (`R-01`..`R-09`), `invoices`, `invoice_lines`, `invoice_sequences` | Firestore `wallet_seq`, `billing_seq`, `/staff/{uid}/topbar` |
| `S.disputes` | `disputes` (pre-approval only `BR-17`, `creator_gross + refund = funded`), `dispute_evidence`, `cancellation_requests` | Firestore `/staff/{uid}/topbar` |
| `S.threads` & `S.broadcasts` | `threads` (`job \| support \| dispute \| staff_relay \| workspace`, `is_locked`), `thread_participants`, `messages` (`is_internal_note`, `translations_cache`), `message_attachments`, `broadcasts`, `broadcast_bodies`, `broadcast_recipients` | Firestore `.../threads/{tid}` |
| `S.masked`, `S.reports`, `S.safetyCases`, `S.minors` | `masking_events`, `reports`, `moderation_actions`, `safety_cases`, `safety_case_events`, `under_18_reviews`, `under_18_blocklist` (`dyna-under18-hmac`), `under_18_blocklist_handles` | Firestore `/staff/{uid}/topbar` (`safety_high_critical`) |
| `S.notifs`, `S.notifPrefs`, `S.pushOptIn` | `notifications`, `notification_preferences`, `push_tokens`, `push_delivery_attempts`, `email_suppressions` | Firestore `unread_notifications` + FCM |
| `S.tickets`, `S.helpArticles`, `S.helpVotes` | `support_tickets` (`24h` SLA), `ticket_attachments`, `ticket_replies`, `ticket_reply_attachments`, `canned_replies`, `support_shifts`, `help_articles` (`locale`), `article_feedback`, `help_context_maps`, `help_context_articles`, `data_subject_requests` | GCS `static/help/<locale>/*`, `/staff/{uid}/topbar` |
| `S.contentStrings` & `S.glossary` | `content_strings`, `content_string_versions`, `content_releases`, `glossary_terms`, `translation_jobs` | Valkey `cnt:{locale}` + Pub/Sub |
| `S.results` & `S.pilotReview` | `asset_publications`, `asset_results`, `results_imports`, `product_events`, `metric_definitions` (510 metrics), `pilot_daily_snapshots`, `pilot_review_entries` | Firestore `results_seq`, `stats_seq`, `/staff/{uid}/topbar` |
| `S.qual`, `S.academy`, `S.chSubs`, `S.goals`, `S.starLog`, `S.forum`, `S.studio`, `S.shop` | `qualifier_sessions`, `qualifier_session_files`, `qualifier_reviews`, `qualifier_rule_sets`, `learning_records`, `tracks`, `lessons`, `learning_check_questions`, `lesson_progress`, `check_attempts`, `track_completions`, `challenges`, `challenge_submissions`, `creator_goals`, `creator_goal_settings`, `star_entries`, `daily_tips`, `forum_categories`, `forum_groups`, `group_members`, `posts`, `post_attachments`, `replies`, `reply_attachments`, `helpful_marks`, `studio_projects`, `studio_drafts`, `studio_versions`, `studio_files`, `studio_usage`, `shop_products`, `product_files`, `shop_sales` | Valkey `quota:ai:*` |
| `S.config`, `S.flags`, `S.adminNotes`, `S.reveals`, `S.audit` | `config_releases`, `config_versions`, `feature_flags`, `feature_flag_targets`, `fx_rates` (hourly live), `admin_notes`, `staff_tasks`, `flags`, `sensitive_reveals`, `ai_requests`, `audit_events` (hash-chained), `audit_request_meta`, `audit_export_manifests` | Valkey `cfg:active`, `fx:live:*`, `reveal:*` |
