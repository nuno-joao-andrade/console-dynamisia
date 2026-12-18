# Dynamisia (`portal-dyna-dev`): Back Office (`/admin/*`) Technical Specification

**Version:** 1.5 (aligned with `correction_v4` dated 7 Dec 2026, `corrections_v3` dated 4 Dec 2026, Back Office Functional Specification `v2.7`, Main Product Specification `v2.1`, 530-metric 11-group catalogue, `frontend_mock/index.html` `.bo-shell` parity, and Platform Technical Specification `v1.6`)  
**Date:** 7 December 2026 (`v1.4`: 4 December 2026; `v1.3`: 2 December 2026; `v1.2`: 27 November 2026; `v1.1`: 26 November 2026; `v1.0`: 22 November 2026)  
**Owner:** Laura Andrade, Dynamisia  
**Target audience:** Backend (Rust), Frontend (TypeScript), Cloud/SRE (GCP), Security, Data/Analytics, and QA Engineering  
**Status:** Production technical specification for pilot and scale (`feature_manual_matching_only = true`, `feature_campaign_review = false` per `correction_v5` instant Opportunities launch while shipping/recurring ops flags still alert staff, `feature_social_login = true`)  
**Companion documents:**
- [20261207part2.md](file:///home/nja/projects/laura/project/correction_v5/20261207part2.md) (`correction_v5`: final pre-launch polish, messaging/WAF 403 fix, Creator Notebook/KPI ingestion & immediate Campaign-to-Opportunities publishing)
- [20261207_review_brands_creators.md](file:///home/nja/projects/laura/project/correction_v4/20261207_review_brands_creators.md) (`correction_v4`: final product revision)
- [dynamisia_back_office_spec_v2.7.md](file:///home/nja/projects/laura/project/corrections/dynamisia_back_office_spec_v2.7.md) (`v2.7`: primary functional specification for `/admin/*`, `FD-01` to `FD-36`)
- [dynamisia-product-spec_v2.1.md](file:///home/nja/projects/laura/project/corrections/dynamisia-product-spec_v2.1.md) (`v2.1`: customer product specification, `D-01` to `D-65`)
- [portal-dyna-dev-technical-spec.md](file:///home/nja/projects/laura/project/portal-dyna-dev-technical-spec.md) (`v1.7`: shared Google Cloud Platform architecture, Rust workspace, Dynamisia MCP Server, security baseline)
- [portal-dyna-dev-data-structures.md](file:///home/nja/projects/laura/project/portal-dyna-dev-data-structures.md) (`v1.7`: shared PostgreSQL 16, Firestore, Valkey, and GCS schemas, migrations `000001..000015`)
- [dynamisia_metric_groups_530.csv](file:///home/nja/projects/laura/project/corrections/dynamisia_metric_groups_530.csv) & [docs/dynamisia_metric_catalogue_510.xlsx](file:///home/nja/projects/laura/project/docs/dynamisia_metric_catalogue_510.xlsx) (authoritative master seed for all 530 metrics across 11 colour-coded groups and 12 domains, including Group 11 `M-511..M-530` Usage & Engagement)

**v1.5 updates (7 December 2026):** Implemented `correction_v4` Back Office moderation and preview fixes (`backend/crates/admin_api/src/v3_routes.rs`, `lib.rs`, `frontend/src/admin/boV3Ops.tsx`, `BackOfficeApp.tsx`, migration `20261207000014_correction_v4_features.sql`): (1) **Full Public & Private Creator Groups Oversight** (`GET /admin/api/v3/community/groups` & `/api/admin/v1/community/groups`, `POST .../groups/:group_id/members/:creator_id/review`) giving `super_admin`, `founder`, `operations`, `moderation`, `trust_safety`, and `support` visibility across all public and private creator groups (with invite codes, screening questions, and applicant screening answers) and audited Approve/Decline controls for pending join requests; (2) **Community Post & Comment Reports Queue** (`GET /admin/api/v3/community/reports`, `POST .../reports/:report_id/review`) enabling staff to review, dismiss, or redact reported community posts and replies with hash-chained `audit_events`; (3) **Fixed `view_as` Impersonation URLs & Role Guard Parity** passing `activeImpersonation.impersonation_id` to customer origins (`admin.<domain>` -> `<domain>`, `:9011` -> `:9010`) and aligning top SLA bar role checks with `canViewAdminPage`.

**v1.4 updates (4 December 2026):** Implemented `corrections_v3` Back Office operations (`backend/crates/admin_api/src/v3_routes.rs`, `frontend/src/admin/boV3Ops.tsx`, `BackOfficeApp.tsx`, migration `20261204000013_corrections_v3_features.sql`): (1) **9 Staff Roles** adding `founder`, `moderation`, and `stars_admin` alongside `super_admin`, `operations`, `finance`, `support`, `trust_safety`, and `account_manager`; (2) **Shipping & DHL Desk (`/admin/shipping-desk`)** displaying Stage-1 product reference links, Stage-2 brand pickup address/weight/dimensions, staff-only decrypted creator private address, creator track-record vetting toggle, manual DHL quote & tracking updates, creator issue messaging, and a strict **Back Office approval gate before notifying brands of any shipment issue** (`brand_issue_notified`); (3) **Stars & Challenges (`/admin/stars`)** allowing `super_admin` / `stars_admin` / `founder` to view balances, delegate Dyna Stars (`POST /admin/api/v3/stars/award`), and create creator challenges (`POST /admin/api/v3/challenges`); (4) **Safety, Links & Alerts (`/admin/safety-ops`)** providing the **Contact Redaction Flags** log (`contact_redaction_flags`), **Community Link Approvals** queue (`POST /admin/api/v3/community/links/:post_id/decide`), configurable **WhatsApp / SMS / Phone Error Alert Routing** (`platform_alert_routes`), and staff role delegation (`POST /admin/api/v3/staff-roles/assign`).

**v1.3 updates (2 December 2026):** Implemented Back Office `v2.7` (`FD-24`–`FD-36`, `K1`–`K10`) in `backend/crates/admin_api/src/v27_routes.rs`, `ops_routes.rs`, `frontend/src/admin/boMatchingAndUsage.tsx`, `boAnalyticsGroups.tsx`, `BackOfficeApp.tsx`, and migration `20261128000009_v21_v27_corrections.sql`: (1) **Campaign Review Queue (`B.3.7a`, `D-63`)** with top-bar Campaigns review SLA pill, `POST /admin/api/campaigns/:id/review` (`accept`/`return`/`reject` with full M1+fee refund), `POST /admin/api/campaigns/:id/manage` (`edit`/`unpublish`/`archive`/`delete_draft`, `BKO-105`), and `POST /admin/api/jobs/:id/review-manage` (`BKO-118`); (2) **Matching Board (`B.3.2a`, `D-59`/`D-60`)** (`GET /admin/api/matching/board`, `POST /admin/api/matching/board/match`) evaluating all 17 live checks (`R1..R17`) across cool-blue campaigns and warm-pink creators with ZERO numeric fit scores, hard `409 locked_requirement_failed` guard on `R1..R3`, brand-agreed relaxation dialog on `R4..R14`, and `"Matched by Dynamisia"` badges; (3) **Capability Map (`B.3.0`)** interactive 6-role viewer; (4) **Usage & Engagement (`B.3.24`)** (`GET /admin/api/usage`) tracking DAU/WAU/MAU, per-brand & per-creator attention flags, and brand-creator pairs; (5) **Team Insights, Reports & Nudges (`B.3.25`)** (`GET/POST /admin/api/team-insights`) with copy-hygiene checks and 7-day per-target nudge cap (`429 nudge_weekly_cap_reached`); (6) **11 Colour-Coded Metric Group Dashboards (`B.6.5`, `FD-24`)** (`GET /admin/api/metrics/groups`) covering all 530 metrics (`M-001..M-530`, 53 daily review metrics, 402 live views) with WCAG SVG charts (`BarChart`, `LineChart`, `DonutChart`, `GaugeChart`, `FunnelChart`); (7) **Pay out now (`FD-28`)**, **Per-creator performance record (`FD-29`)**, **Access Requests (`FD-30`)**, `ComingSoonPill` feature flags (`FD-27`), official `CanopyBrandMark` (`mode="admin"`), self-hosted Plus Jakarta Sans `.woff2`, `PasswordInput`, and `VoiceTextArea`.

**v1.2 updates (27 November 2026):** Implemented full mockup-accurate `.bo-shell` console (`frontend/src/admin/BackOfficeApp.tsx`, `boShared.tsx`, `boOverviewAndMarket.tsx`, `boSupportAndFinance.tsx`, `boContentAndGov.tsx`) and `backend/crates/admin_api/src/ops_routes.rs` across all 7 domains (`Overview`, `Marketplace`, `Community & Shop`, `Support & Relay`, `Trust & Safety`, `Finance`, `Content & Governance`) and 29 interactive views: `GET /admin/api/console/bootstrap` (with idempotent pilot defaults seed), 7-rule Omnibox (`GET /admin/api/search`), 6 clickable `.bo-sla-pill`s, `StaffActionModal` (`reason_code` + `8..=1000` char `X-Audit-Reason` + aligned 5-family `StepUpFamily` TOTP step-up: `money`, `roles_security`, `reveals_exports`, `destructive_moderation`, `config_content`), 5-minute `POST /admin/api/reveals` with live `mm:ss` `.reveal-pill` countdown and 30-day post-job shipping address lock, 30-minute read-only `"View as"` impersonation (`POST /admin/api/impersonations` / `DELETE /admin/api/impersonations/:id` launching `/app/?view_as=<id>`), 16-account CoA & `R-01..R-09` reconciliation matrix, whisper notes (`ticket_replies.is_internal_note`), Broadcasts, Help Guide CMS, GDPR DSR completion, and `pol_staff_admin_publications`/`pol_staff_admin_results` RLS policies in `20261127000007_complete_platform_domains.sql`.

**v1.1 updates (26 November 2026):** Reconciled Section `3.1` (`dyna-armor-admin`) 1:1 with `infra/scripts/60-edge-lb-and-armor.sh` and `70-verify-posture.sh` (atomic JSON import with `advancedOptionsConfig.jsonParsing=STANDARD`, packing all 13 preconfigured OWASP CRS v3.3 + `cve-canary` + `json-sqli-canary` WAF sets, HTTP method allowlist, sanctioned-geo block, optional `220` CIDR lock, and `1010`/`1100`/`1200` IP rate/ban thresholds within GCP's default `20.0` `SECURITY_POLICY_CEVAL_RULES` quota), documented `/admin/healthz` ALB routing, `dev` Cloud SQL Enterprise Sandbox preset (`db-f1-micro`) + regional CMEK, `55-deploy-app.sh` Secret Manager bindings (`database-url-admin`, `audit-sign-hmac-key`), `ADMIN_MAX_INSTANCES=1` in `dev`, and `20261126000005_cloudsql_role_grants.sql`.

**Precedence:** (1) Founder decisions `FD-01` to `FD-23` (`DEC-13` to `DEC-38`); (2) `dynamisia_back_office_spec_v2.6.md` for staff console behaviour, permissions, and back-office workflows; (3) `dynamisia-product-spec.md` `v2.0` for customer-facing behaviour; (4) `docs/dynamisia_metric_catalogue_510.xlsx` as the master data definition for `metric_definitions` seeding, view names, daily review membership, role visibility, and customer audience flags (`FD-22`, `FD-23`); (5) this document and `portal-dyna-dev-technical-spec.md` for Google Cloud infrastructure, Rust crates, database enforcement, and CI gates.

**Requirement language:** `MUST` / `MUST NOT` / `SHOULD` / `MAY` follow RFC 2119. Functional IDs (`BKO-###`, `BKO-API-###`, `BKO-JOB-###`, `BKO-E2E-###`) map 1:1 to `dynamisia_back_office_spec_v2.6.md`; platform engineering IDs use `BKO-TEC-###`.

---

## Table of Contents

1. [Unified GCP Architecture & Service Isolation (`TEC-P1`, `BKO-001..005`)](#1-unified-gcp-architecture--service-isolation-tec-p1-bko-001005)
2. [Staff Identity, Sessions, TOTP, Step-Up, CSRF & Audit Middleware (`B.1.1`, `BKO-001..015`)](#2-staff-identity-sessions-totp-step-up-csrf--audit-middleware-b11-bko-001015)
3. [Edge Defense & Per-Staff Rate Limiting (`B.7`, `dyna-armor-admin` + Valkey)](#3-edge-defense--per-staff-rate-limiting-b7-dyna-armor-admin--valkey)
4. [RBAC Policy Engine, AM Scoping, Redaction, Reveals, Impersonation & Two-Founder Rule (`B.1.2`–`B.1.7`)](#4-rbac-policy-engine-am-scoping-redaction-reveals-impersonation--two-founder-rule-b12b17)
5. [Immutable Hash-Chained Audit Log & 10-Year WORM Archive (`B.1.8`–`B.1.9`, `BKO-027..029`)](#5-immutable-hash-chained-audit-log--10-year-worm-archive-b18b19-bko-027029)
6. [Admin UI Shell, Omnibox & Real-Time Top Bar (`B.2`, `BKO-030..045`, `BKO-API-122..123`)](#6-admin-ui-shell-omnibox--real-time-top-bar-b2-bko-030045-bko-api-122123)
7. [Back Office Domain Engines (`B.3`, `B.5`)](#7-back-office-domain-engines-b3-b5)
8. [Double-Entry Ledger, Money Math & Automated Reconciliation (`B.4`, `BKO-150..168`)](#8-double-entry-ledger-money-math--automated-reconciliation-b4-bko-150168)
9. [510-Metric Analytics Engine & Founders' Daily Pilot Review (`B.6`, `BKO-250..281`)](#9-510-metric-analytics-engine--founders-daily-pilot-review-b6-bko-250281)
10. [Complete Back Office API Catalogue (`BKO-API-001..137`)](#10-complete-back-office-api-catalogue-bko-api-001137)
11. [Background Jobs & Cloud Scheduler Catalogue (`BKO-JOB-001..032`)](#11-background-jobs--cloud-scheduler-catalogue-bko-job-001032)
12. [PostgreSQL 16 Migrations, Constraints, Triggers & RLS (`B.9`)](#12-postgresql-16-migrations-constraints-triggers--rls-b9)
13. [CI RBAC Matrix Generator, Copy Hygiene & Staging Acceptance Gates (`BKO-E2E-01..34`)](#13-ci-rbac-matrix-generator-copy-hygiene--staging-acceptance-gates-bko-e2e-0134)

---

## 1. Unified GCP Architecture & Service Isolation (`TEC-P1`, `BKO-001..005`)

### 1.1 Environments, Regions & Data Residency

All Back Office workloads share the unified Google Cloud Platform project per environment with zero cross-environment connectivity (`TEC-INF-9`):

| Environment | GCP Project ID | Admin Hostname | Stripe Mode | Data & Banner Rules |
|---|---|---|---|---|
| **dev** | `portal-dyna-dev` | `admin.dev.dynamisia.com` (`localhost:9011` local UI -> `localhost:9001` API) | Test mode | Synthetic Appendix C fixtures only; persistent amber `"TEST MODE"` ribbon |
| **stg** | `portal-dyna-stg` | `admin.stg.dynamisia.com` | Test mode | Production-like topology; full `BKO-E2E-01..34` suite; persistent amber `"TEST MODE"` ribbon; zero production PII |
| **prod** | `portal-dyna-prod` | `admin.dynamisia.com` | Test until `OPEN-09` clears, then Live | Live operations; break-glass DB access only (`BKO-022`); Binary Authorization enforced |

**Regional placement contract (`TEC-REG-1`, `TEC-REG-2`):**
- **Primary compute & transactional data (`europe-west1`, Belgium):** Cloud Run (`admin-api`, `api`, `worker`, Cloud Run Jobs), Cloud SQL for PostgreSQL 16 Enterprise HA (`dyna-pg`) + dedicated analytics read replica (`dyna-pg-replica`), Memorystore for Valkey 8.0 (`dyna-valkey`), Cloud Scheduler, Cloud Tasks, Pub/Sub regional endpoints, and `uploads-quarantine` bucket.
- **Disaster recovery (`europe-west4`, Netherlands):** Cloud SQL cross-region replica and automated backup copy (`RPO <= 5 min`, `RTO <= 1 h`).
- **Dual/multi-region durable storage & cryptography (`eur4`, Finland + Netherlands):** Cloud Storage buckets (`static`, `public-media`, `files`, `exports`, and locked WORM archive `BUCKET_AUDIT_ARCHIVE` = `${PROJECT_ID}-audit-archive`) and Cloud KMS keyring `dyna-keyring` (`dyna-storage-cmek`, `dyna-sql-cmek`, `dyna-field-kek`, `dyna-under18-hmac`).
- **Real-time projection store (`eur3`, Europe multi-region):** Cloud Firestore Native mode `(default)` database (`/staff/{uid}/topbar` mirror and `/users/{uid}/...` customer signals).

### 1.2 Modular Monolith Image, Dedicated `admin-api` Service

Following `TEC-P1`, the Back Office backend lives inside the single Rust workspace (`backend/`) and compiles into the single hardened distroless container image (`bin/dynamisia`), but runs as a **physically isolated Cloud Run service** with its own network endpoint group, Cloud Armor security policy, IAM service account, session cookie jar, and PostgreSQL role:

```
                   Staff Browser (https://admin.<domain>, >= 1024px for mutations)
                          │  HTTPS (TLS 1.2/1.3, HTTP/2, HTTP/3)
                          │  Cookie: __Host-dyna_admin_sid · Header: X-CSRF-Token, X-Audit-Reason
                          ▼
         ┌──────────────────────────────────────────────────────────────────┐
         │ Global External Application Load Balancer (dyna-url-map-https)   │
         │  • /a/*           ──► 301 Redirect to /admin/* (BKO-030)         │
         │  • /admin/api/*   ──► dyna-bs-admin + Cloud Armor:               │
         │                       dyna-armor-admin (IP allowlist, WAF, bans) │
         │  • /admin, /admin/* ► dyna-bb-static (/admin/index.html bundle)  │
         └────────────────┬─────────────────────────────────┬───────────────┘
                          │                                 │
                          ▼ (dyna-neg-admin)                ▼ (Private Bucket Access)
         ┌────────────────────────────────┐   ┌─────────────────────────────┐
         │ Cloud Run: admin-api           │   │ GCS: static (eur4 + CDN)    │
         │ RUN_MODE=serve-admin           │   │  /releases/<sha>/admin/*    │
         │ SA: dyna-sa-admin              │   │  (Zero admin JS in /app/*)  │
         └──┬─────┬─────┬─────┬───────────┘   └─────────────────────────────┘
            │     │     │     │
            │     │     │     └──► Pub/Sub: dyna-admin-topbar (SSE fan-out, 0 DB conns)
            │     │     │          Pub/Sub: dyna-config-events (< 5m config/CMS cache sync)
            │     │     │          Firestore (eur3): /staff/{uid}/topbar fallback mirror
            │     │     │
            │     │     └────────► Memorystore for Valkey (dyna-valkey, TLS + IAM):
            │     │                __Host-dyna_admin_sid store (8h/45m), 10m step-up grants,
            │     │                per-staff sliding rate limits, reveal 5m cache, locks
            │     │
            │     └──────────────► Cloud KMS (eur4, dyna-keyring):
            │                      dyna-field-kek (reveals) · dyna-under18-hmac (MAC)
            │
            └────────────────────► Cloud SQL PG 16 (dyna-pg, private IP, SSL):
                                   • Primary pool (role: staff_admin, max 5 conns/instance)
                                   • Analytics pool -> dyna-pg-replica (role: readonly)

   Nightly Cloud Run Job: audit-export (BKO-JOB-022, 02:00 UTC)
     └──► Verifies SHA-256 chain ──► Writes NDJSON + manifest ──► GCS BUCKET_AUDIT_ARCHIVE (10y WORM)
```

### 1.3 Rust Workspace Additions & Service Account Separation

Following the canonical monorepo layout in `portal-dyna-dev-technical-spec.md` Section `1.3` and `7.2` (17 crates total), `backend/` includes two crates dedicated to Back Office isolation (`admin_auth`, `admin_api`) alongside customer `api` and the 14 shared crates (`app`, `domain`, `db`, `auth`, `payments`, `shipping`, `content`, `notifications`, `storage`, `documents`, `ai`, `masking`, `jobs`, `common`), with SQL migrations in `backend/migrations/`:

```
backend/
  migrations/       Forward-only SQL DDL, RLS policies, triggers & 510 v_kpi_* views (embedded by crates/db)
  crates/
    admin_auth/     Staff session store, TOTP & 10m step-up verifier, CSRF HMAC, 6-role + 2-perm
                    policy engine (rbac_manifest.toml), AM workspace/agency scoping, 8-group
                    redaction serializer, impersonation capability token minter
    admin_api/      Axum router mounted ONLY when RUN_MODE=serve-admin (/admin/api/*),
                    RequireAuditReasonLayer, PerStaffRateLimitLayer, Omnibox 7-rule parser,
                    zero-DB-connection SSE hub (/admin/api/stream), OpenAPI (docs/openapi/openapi-admin.json)
  bin/
    dynamisia/      Modes: serve | serve-admin | worker | migrate | seed | seed-metrics | bootstrap-admin | job <name>
```

| Requirement | Specification |
|---|---|
| `BKO-TEC-001` | **Process-level route segregation:** `RUN_MODE=serve` (`api`) mounts ONLY customer and webhook routers (`/api/v1/*`, `/api/content/{uuid}`, `/healthz`); `RUN_MODE=serve-admin` (`admin-api`) mounts ONLY `/admin/api/*` and `/admin/healthz` (`ADMIN_MAX_INSTANCES=1` in `dev.env` while `ENABLE_VALKEY=false` so in-memory session state stays consistent across requests). A misconfiguration on customer `api` can never expose an `/admin/api/*` handler because the router is not wired in `serve` mode. |
| `BKO-TEC-002` | **Dedicated IAM identity (`dyna-sa-admin`):** `admin-api` runs as `dyna-sa-admin@${PROJECT_ID}.iam.gserviceaccount.com`. Permissions: `roles/cloudsql.client` + `roles/cloudsql.instanceUser` (`staff_admin` and `readonly` DB users only), Secret Manager accessor on `database-url-admin`, `db-staff-admin-password`, `admin-session-hmac-key`, `admin-csrf-hmac-key`, `audit-sign-hmac-key`, `content-token-hmac-key`, `stripe-secret-key`, and `anthropic-api-key`, Cloud KMS `cryptoKeyEncrypterDecrypter` on `dyna-field-kek` (for audited reveals) and `signerVerifier` (`cryptoKeyVersions.useToMac`) on `dyna-under18-hmac`, Storage `objectViewer` on `files`/`audit-archive` and `objectAdmin` on `exports`, Pub/Sub publisher/subscriber on `dyna-config-events` and subscriber on `dyna-admin-topbar`, Firestore `datastore.user` (scoped to `/staff/*` and outbox), and Identity Platform Admin viewer/modifier (for `BKO-096` / `BKO-110..113` account actions). `dyna-sa-admin` has **no** write permission on `BUCKET_AUDIT_ARCHIVE` (only `dyna-sa-worker` has `storage.objectCreator`). |
| `BKO-TEC-003` | **Frontend bundle isolation (`BKO-004`):** Vite (`frontend/vite.config.ts`) builds two independent HTML entry points: `frontend/app/index.html` (`frontend/src/app/main.tsx` -> `frontend/dist/app/`) and `frontend/admin/index.html` (`frontend/src/admin/main.tsx` -> `frontend/dist/admin/`), both stripped of external Google Fonts links (`TEC-FE-8`). Shared UI primitives (`frontend/src/shared/ui/*`, Canopy CSS variables) may be imported by both, but `eslint-plugin-boundaries` and the post-build CI script `scripts/ci/check-admin-bundle-isolation.mjs` inspect `frontend/dist/app/.vite/manifest.json` to guarantee **zero** chunks reachable from `frontend/app/index.html` reference `frontend/src/admin/*`, `openapi-admin`, `/admin/api`, or staff role definitions. The same CI gate greps the entire build output and source tree for mock/bypass tokens (`2FA=000000`, `skipMfa`, `DEMO_ADMIN`, `bypassStepUp`) and fails the pipeline on any hit. |
| `BKO-TEC-004` | **ALB host, path, SPA fallback & `/a/*` redirect rules (`BKO-030`, `B.2.3`):** On `dyna-url-map-https` (`infra/configs/url-map-https.yaml.tpl`): (1) `admin.<domain>` routes `/admin/healthz`, `/admin/api`, and `/admin/api/*` (priority `10`) to `dyna-bs-admin`, `/api/content/*` (priority `40`) to `dyna-bs-api` for watermarked previews, `/media/*` (priority `50`) to `dyna-bb-public-media`, and all `/admin` / `/admin/*` paths (and default routes) to `dyna-bb-static` (`https-lb` + `cloud-cdn-fill` Private Bucket Access + `dyna-armor-edge`) with `customErrorResponsePolicy` returning `/admin/index.html` (`200` on `404`), with immutable hashed chunks under `/admin/assets/*` and previous 5 release manifests archived under `/releases/<git-sha>/admin/manifest.json` (`TEC-STA-2`); (2) on the primary customer host (`dynamisia.com` / `app.dynamisia.com`), priority `10` routes `/admin/healthz`, `/admin/api`, and `/admin/api/*` to `dyna-bs-admin`, priority `20` serves `/admin/index.html` on `/admin` and `/admin/*`, customer routes fall back to `/app/index.html`, and priorities `30..36` return `301 Moved Permanently` for all legacy `/a/*` routes (`Section 6.2`) to their exact `/admin/*` target. |
| `BKO-TEC-005` | **Admin Content-Security-Policy:** `dyna-bs-admin` and `/admin/index.html` emit a stricter CSP than the customer SPA (no Stripe.js frame, no public analytics; `style-src 'self' 'unsafe-inline'` permits React element `style` transforms while `script-src` remains strictly locked down without `'unsafe-inline'`): `default-src 'self'; script-src 'self' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/; frame-src https://www.google.com/recaptcha/; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`, plus `X-Frame-Options: DENY`, `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, and `Cache-Control: private, no-store` on every `/admin/api/*` response. |
| `BKO-TEC-006` | **Canonical 9000+ port allocation (`TEC-PORT-1`):** All technical ports MUST be `>= 9000`: Back Office `admin-api` listens on **`9001`** (`ADMIN_API_PORT`, both locally and as Cloud Run `--port=9001`), customer `api` on **`9000`** (`API_PORT`), `worker` on **`9002`** (`WORKER_PORT`), Back Office Vite dev server on **`9011`** (`FRONTEND_ADMIN_PORT`), customer Vite dev server on **`9010`** (`FRONTEND_APP_PORT`), local PostgreSQL primary/replica on **`9020`/`9021`**, Valkey on **`9030`**, GCS/ClamAV stubs on **`9040`/`9041`**, Firebase/Firestore/PubSub/UI emulators on **`9050`–`9053`**, Stripe mock on **`9060`**, Mailpit on **`9070`/`9071`**, and diagnostics on **`9090`** (full registry in `portal-dyna-dev-technical-spec.md` Section `1.4`). |

---

## 2. Staff Identity, Sessions, TOTP, Step-Up, CSRF & Audit Middleware (`B.1.1`, `BKO-001..015`)

### 2.1 Provisioning, Single-Account-Type Rule & Founding Bootstrap (`BKO-001..001b`)

1. **Public sign-up block (`BKO-001`, `BKO-001a`, `DEC-08`):**
   - `POST /api/v1/auth/signup` rejects `account_type = 'staff'` at deserialization (`CustomerAccountType = BrandUser | Creator`).
   - Workspace invitations (`workspace_invitations`), agency invitations (`agency_invitations`), and OAuth link handlers query `SELECT account_type FROM users WHERE email = $1`; if `account_type = 'staff'`, the request is rejected (`409 staff_email_reserved`) so a staff account can never become a brand member, agency user, or creator.
   - An Identity Platform Blocking Function (`beforeSignIn` / `beforeCreate`, deployed via Cloud Run generation 2) rejects any direct client sign-up attempt (`disabledUserSignup = true` is also set at tenant level) and blocks `admin.<domain>` sign-ins for Firebase users lacking custom claim `staff: true`.
2. **Founding Super Admin bootstrap (`TEC-AUTH-11`):**
   - `dynamisia bootstrap-admin --email hello@dynamisia.com --name "Laura Andrade"` (idempotent CLI run once per environment) creates the Identity Platform user with a 24-char CSPRNG temporary password printed once to operator TTY, creates `users` (`account_type = 'staff'`, `must_change_password = true`, `mfa_reenroll_required = true`) + `staff_role_assignments` (`role = 'super_admin'`) + `audit_events` (`action = 'staff.bootstrap'`, `process_name = 'bootstrap-admin'`).
3. **Super Admin staff provisioning (`POST /admin/api/staff`, `BKO-API-110`, `BKO-001b`):**
   - Requires `super_admin` + fresh step-up (`roles_security` family) + `X-Audit-Reason`.
   - Creates disabled/pending Firebase user (`staff: true` custom claim), inserts `users` (`status = 'invited'`, `must_change_password = true`, `mfa_reenroll_required = true`), `staff_role_assignments`, optional AM scope assignments, and a 24-hour single-use token in `auth_action_tokens` (`purpose = 'admin_provisioning'`, SHA-256 hashed).
   - Activation at `/admin/activate?token=...` enforces:
     - Password length **>= 14 characters** (stricter than the 12-char customer rule, `BKO-001b`) and HIBP k-anonymity SHA-1 prefix check (`api.pwnedpasswords.com/range/`).
     - Mandatory **RFC 6238 TOTP** enrolment (`SHA-1`, 6 digits, 30-second period, accepting `[-1, 0, +1]` step drift for clock skew) via Identity Platform MFA enrolment API.
     - Generation and acknowledgement of **10 single-use CSPRNG recovery codes** (`XXXX-XXXX-XXXX`, Argon2id hashed in `user_recovery_codes`).
     - Transitions `users.status = 'active'`, `must_change_password = false`, `mfa_reenroll_required = false`, `mfa_enrolled = true`.

### 2.2 Login Exchange, `__Host-dyna_admin_sid` Cookie & CSRF Protection (`BKO-002`, `BKO-003`)

Customer apps use `Authorization: Bearer <Firebase ID Token>` to allow 30-day persistence (`TEC-SES-3`). In contrast, the Back Office (`BKO-003`) uses **server-side, opaque HttpOnly session cookies** backed by `user_sessions` in PostgreSQL and `dyna-valkey` so sessions cannot be exfiltrated via XSS and can be revoked in `< 1 ms`:

1. **Step 1 (Client Firebase + TOTP authentication):**
   - At `/admin/login` (unified `/login` redirects `staff` accounts to `https://admin.<domain>/admin/login`), the browser authenticates against Identity Platform (`signInWithEmailAndPassword` -> `MultiFactorError` -> `TotpMultiFactorGenerator.assertionForSignIn`), producing a fresh Firebase ID token containing `firebase.sign_in_second_factor == "totp"`.
   - If the staff user has `mfa_reenroll_required = true` or has not yet enrolled TOTP, `/admin/login` routes exclusively to the TOTP enrolment wizard; every `/admin/api/*` endpoint except enrolment verification returns `403` Problem JSON (`code = "mfa_enrollment_required"`, `BKO-E2E-01`).
2. **Step 2 (`POST /admin/api/auth/login` session issuance):**
   - Browser sends `POST /admin/api/auth/login` with `Authorization: Bearer <ID_TOKEN>` and device metadata.
   - `admin-api` executes in order:
     1. Checks per-account lockout counter in Valkey (`lockout:staff:{email_hmac}`) and `users.locked_until` (`BKO-003a`).
     2. Verifies RS256 Firebase JWT signature, `iss`, `aud`, `auth_time >= now() - 60s`, and `iat >= users.tokens_valid_after`.
     3. Verifies `users.account_type == 'staff'`, `users.status == 'active'`, `must_change_password == false`, `mfa_reenroll_required == false`, and **`claims.firebase.sign_in_second_factor == Some("totp")`** (`403 mfa_enrollment_required` if missing).
     4. Computes `device_fingerprint_hmac = HMAC-SHA256(DEVICE_KEY, ua_family || ":" || client_geo_country)`. If unseen for this `user_id` in `user_sessions`, dispatches `N-ACC-07` to the staff member and `N-STF-22` to all other active `super_admin`s (`BKO-003b`).
     5. Generates 32-byte CSPRNG raw session token (`base64url` encoded, 43 chars -> `raw_sid`), hashes `sid_hash = SHA-256(raw_sid)` for storage (raw session ID is never persisted in Postgres or Valkey keys!).
     6. Writes `user_sessions` (`id = uuidv7()`, `user_id`, `session_token_sha256 = sid_hash`, `is_admin_session = true`, `created_at = now()`, `last_seen_at = now()`, `idle_expires_at = now() + 45m`, `expires_at = now() + 8h`) + `audit_events` (`action = 'staff.auth.login'`) + `audit_request_meta` in one transaction.
     7. Writes cached session record to Valkey `admin_ses:{hex(sid_hash)}` with `EXAT = expires_at_unix`.
     8. Derives deterministic per-session CSRF token:
        `csrf_token = hex(HMAC-SHA256(ADMIN_CSRF_SECRET, sid_hash || ":" || user_id.as_bytes() || ":" || created_at_unix))`
     9. Responds `200 OK` with `{ user, roles, extra_permissions, am_scope, csrf_token, expires_at, idle_expires_at, environment }` and sets cookie:
        ```http
        Set-Cookie: __Host-dyna_admin_sid=<raw_sid>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800
        ```
        *(Note: the `__Host-` cookie prefix is browser-enforced to require `Secure`, `Path=/`, and NO `Domain` attribute, locking the cookie strictly to `admin.<domain>` and preventing subdomain cookie tossing.)*
3. **CSRF & Origin verification on every mutation (`B.7.1`):**
   - Every `POST`, `PUT`, `PATCH`, and `DELETE` on `/admin/api/*` (except `POST /admin/api/auth/login`, which authenticates via `Authorization: Bearer <ID_TOKEN>` + reCAPTCHA Enterprise) MUST include:
     - Header `X-CSRF-Token: <csrf_token>`, verified in constant time (`subtle::ConstantTimeEq`) against the session's expected HMAC.
     - Header `Origin: https://admin.<domain>` (and `Sec-Fetch-Site: same-origin` when sent by modern browsers).
   - Missing or mismatched CSRF/Origin returns `403` (`code = "csrf_validation_failed"`) and logs an `audit_events` denial.

### 2.3 Lockouts, Timeouts & Immediate Server-Side Revocation (`BKO-003..004b`)

| Mechanism | Technical Implementation |
|---|---|
| **5-strike lockout (`BKO-003a`)** | Failed password attempts (ingested via Identity Platform Cloud Audit Log Pub/Sub sink + failed `/admin/api/auth/login` or `/admin/api/auth/step-up` TOTP checks) increment sliding-window counter `lockout:staff:{uid}` (`TTL 900s`) in Valkey. At count == `5` within 15 minutes: sets `users.locked_until = now() + interval '15 minutes'`, revokes active sessions, writes `audit_events` (`action = 'staff.auth.locked'`), sends `N-ACC-04` to the user, and sends `N-STF-22` immediately to all `super_admin`s. |
| **8-hour absolute TTL (`BKO-003`, `FD-21`)** | `expires_at = created_at + 8 hours` (`staff_session_absolute_hours = 8`). Enforced on every request in `AdminSessionLayer` (`now() < session.expires_at`), regardless of activity (`BKO-E2E-19`). Never extended on keepalive. |
| **45-minute idle timeout & 40m warning (`BKO-003`)** | `idle_expires_at = last_activity_at + 45 minutes` (`staff_session_idle_minutes = 45`). Every interactive API call (`GET`/`POST`/`PUT`/`PATCH`/`DELETE` excluding background `/admin/api/stream` SSE and passive polling `?passive=1`) updates `last_activity_at` in Valkey immediately and flushes `user_sessions.last_seen_at` asynchronously every 60s. The SPA tracks local + server `idle_expires_at` and opens a modal at **40 minutes** (`"You'll be signed out in 5 minutes. Stay signed in?"`); clicking "Stay signed in" calls `POST /admin/api/auth/keepalive` (`204 No Content`). `BKO-JOB-020` runs every 1 minute to mark expired rows in `user_sessions` and write `staff.auth.session_expired` audit rows. |
| **Immediate revocation (`BKO-003`, `BKO-004a`, `BKO-221`)** | Triggered on `POST /admin/api/auth/logout`, `PATCH /admin/api/staff/:id/roles`, `POST /admin/api/staff/:id/disable`, `POST /admin/api/staff/:id/mfa-reset`, recovery-code consumption, password change, or lockout. In a single transaction + synchronous Valkey pipeline: (1) sets `user_sessions.revoked_at = now()` for all open sessions of that user; (2) sets `users.tokens_valid_after = now()`; (3) deletes all `admin_ses:*` keys indexed in `staff_ses_idx:{user_id}` from Valkey; (4) terminates active `impersonation_sessions` (`status = 'terminated'`); (5) invokes Identity Platform `revokeRefreshTokens(firebase_uid)`. Next API call fails closed with `401 session_revoked` within milliseconds (`BKO-E2E-19`). |
| **Last Super Admin guard (`BKO-004a`, `BKO-013`)** | `PATCH /admin/api/staff/:id/roles` and `POST /admin/api/staff/:id/disable` lock active `super_admin` rows (`SELECT user_id FROM staff_role_assignments WHERE role = 'super_admin' AND revoked_at IS NULL FOR UPDATE`) and verify: (a) `actor_id != target_id` (`403 self_modification_forbidden`), and (b) at least one other active, unlocked `super_admin` remains (`409 last_super_admin`). |

### 2.4 Scoped Step-Up Authentication (`POST /admin/api/auth/step-up`, `BKO-API-019`, `BKO-002a`)

High-impact actions (`SU` in Section 10) require a live second-factor proof within the last **10 minutes**, isolated by **action family** so stepping up to edit configuration does not unlock payout approvals:

| Action Family Slug | Endpoints / Operations Covered |
|---|---|
| `money` | `BKO-API-006` (fund deposit), `BKO-API-012` (dispute money confirm), `BKO-API-014` / `081` (approve/reject `approval_requests`), `BKO-API-037` (fund refund), `BKO-API-071` (staff refund), `BKO-API-072` (release on written instruction), `BKO-API-075` (credit note), `BKO-API-078` (bank account verify), `BKO-API-079` (record manual payout), `BKO-API-086` (`T-99` ledger correction) |
| `roles_security` | `BKO-API-017` (start `"View as"` impersonation), `BKO-API-036` (emergency workspace ownership transfer), `BKO-API-110` (provision staff), `BKO-API-111` (edit staff roles/AM scope), `BKO-API-112` (disable/reactivate staff), `BKO-API-113` (reset staff MFA) |
| `reveals_exports` | `BKO-API-021` (when `field_group == 'bank_details'`), `BKO-API-045` (execute GDPR data subject request), `BKO-API-115` (audit log export) |
| `destructive_moderation` | `BKO-API-011` (when `action == 'ban'`), `BKO-API-049` (forced campaign status transition), `BKO-API-065` (confirm under-18 blocklist decision) |
| `config_content` | `BKO-API-018` (`PUT /config`), `BKO-API-107` (config rollback), `BKO-API-108` (`PUT /feature-flags/:key`), `BKO-API-131` (glossary rename across all texts), `BKO-API-132` (publish legal page version), `BKO-API-135` (edit daily pilot metric targets) |

**`POST /admin/api/auth/step-up` execution flow:**
1. Request body: `{ "family": "money", "method": "totp" | "webauthn", "totp_assertion_id_token": "<fresh Firebase reauth ID token>", "webauthn_assertion": null }`.
   *(Because TOTP secrets reside exclusively inside Identity Platform per `Part 22.0` and never in PostgreSQL, the SPA calls Firebase `reauthenticateWithCredential` + `TotpMultiFactorGenerator.assertionForSignIn(code)` to verify the live 6-digit RFC 6238 code against Identity Platform and submits the resulting fresh ID token whose `auth_time` is `<= 15s` old and whose `jti`/token hash has never been used for step-up. When WebAuthn passkeys are enrolled on the staff account in Phase 2, FIDO2 `navigator.credentials.get` assertions verified by `webauthn-rs` against `staff_passkeys` are accepted equivalently.)*
2. Replay guard: `SET totp_stepup_used:{uid}:{token_sha256} 1 NX EX 900` in Valkey prevents replaying the same assertion across multiple families.
3. Failed verification increments `lockout:staff:{uid}` (`BKO-003a`) and logs `staff.auth.step_up_failed`.
4. Success sets `step_up_until[family] = now() + 600s` (`10 minutes`) inside Valkey `admin_ses:{hex(sid_hash)}` and `user_sessions.step_up_grants`, writes `audit_events` (`action = 'staff.auth.step_up'`, `after = {"family": family, "expires_at": ...}`), and returns `{ "family": "money", "step_up_until": "..." }`.

### 2.5 Mandatory Audit Reason Middleware (`RequireAuditReasonLayer`, `BKO-005`)

Every state-changing endpoint under `/admin/api/*` (`POST`, `PUT`, `PATCH`, `DELETE`) passes through `RequireAuditReasonLayer` **before** reaching route handlers:

- **Exempt auth/keepalive paths:** `/admin/api/auth/login`, `/admin/api/auth/logout`, `/admin/api/auth/step-up`, `/admin/api/auth/keepalive`, and minor UI-only state routes explicitly exempted in `BKO-005` (`POST /admin/api/me/saved-views`, `POST /admin/api/notifications/:id/read`, draft-only autosaves where flagged).
- **Extraction & normalization:** Reads `X-Audit-Reason` HTTP header (percent-decoded or UTF-8 text; mandatory for `DELETE` or bodyless requests, `XC-17`) and/or top-level JSON body field `audit_reason`. If both are provided, they must match after trimming or `X-Audit-Reason` wins. Unicode control characters (`Cc` except `\n` and `\t`) are stripped and leading/trailing whitespace is trimmed.
- **Validation rule:** Length MUST be **`8..=1000` UTF-8 scalar characters** (`reason.chars().count()`), and where `reason_code == Some("other")` on matching approvals (`BKO-062`), at least `20` characters.
- **Rejection semantics:**
  - If `X-Audit-Reason` header is missing/invalid on a request with no `audit_reason` field (middleware header rejection): returns `400 Bad Request` (`application/problem+json`, `code = "audit_reason_required"`).
  - If JSON payload carries an empty or `< 8` / `> 1000` char `audit_reason` (`BKO-E2E-02`): returns `422 Unprocessable Entity` (`application/problem+json`, `code = "audit_reason_required"`).
  - Zero database mutations occur on rejection. Verified reason is injected into Axum request extensions as `VerifiedAuditReason(String)` so repository transaction helpers require `&VerifiedAuditReason` at compile time (`#![forbid(unsafe_code)]`).

---

## 3. Edge Defense & Per-Staff Rate Limiting (`B.7`, `dyna-armor-admin` + Valkey)

### 3.1 Cloud Armor Backend Security Policy (`dyna-armor-admin`)

`dyna-bs-admin` (`admin-api`) is protected by dedicated Cloud Armor backend policy `dyna-armor-admin` (`infra/scripts/60-edge-lb-and-armor.sh`, imported atomically via `gcloud compute security-policies import --file-format=json` with `advancedOptionsConfig.jsonParsing = "STANDARD"`, verified post-deploy by `infra/scripts/70-verify-posture.sh`). Following `TEC-ARM-2`, all `deny(403)` rules sit strictly below priority `1000` so `throttle` / `rate_based_ban` `conform_action = allow` rules at `1000+` never bypass geo, IP allowlist, HTTP method, or WAF checks, while packing up to 5 CEL subexpressions per rule (and `SRC_IPS_V1` on `1200`) so all 3 project policies stay within GCP's `20.0` `SECURITY_POLICY_CEVAL_RULES` quota:

| Priority | Match Expression | Action | Threshold / Ban | Purpose |
|---|---|---|---|---|
| `210` | `origin.region_code.matches('^(?:CU\|IR\|KP\|SY\|RU\|BY)$') \|\| !request.method.matches('^(?:GET\|HEAD\|POST\|PUT\|PATCH\|DELETE\|OPTIONS)$')` | `deny(403)` | Immediate | Blocks sanctioned jurisdictions (`GLB-005`, `TEC-ARM-4`) and dangerous HTTP methods (`TRACE`, `TRACK`, `CONNECT`, WebDAV) |
| `220` | `!inIpRange(origin.ip, <ADMIN_ALLOWED_CIDRS>)` *(provisioned when `ADMIN_ALLOWED_CIDRS != '*'`; complemented by runtime `admin_ip_allowlist`)* | `deny(403)` | Immediate | Optional VPN / static egress IP lock (`BKO-003c`, `TEC-ARM-7`); negative match ensures allowlisted traffic still traverses `300..1200` |
| `300` | `evaluatePreconfiguredWaf('cve-canary') \|\| evaluatePreconfiguredWaf('rce-v33-stable') \|\| evaluatePreconfiguredWaf('lfi-v33-stable') \|\| evaluatePreconfiguredWaf('rfi-v33-stable') \|\| evaluatePreconfiguredWaf('protocolattack-v33-stable')` | `deny(403)` | Immediate | Critical CVEs (Log4Shell/Spring4Shell), OWASP CRS RCE, LFI/path traversal, RFI/SSRF & HTTP smuggling |
| `320` | `evaluatePreconfiguredWaf('scannerdetection-v33-stable') \|\| evaluatePreconfiguredWaf('sessionfixation-v33-stable') \|\| evaluatePreconfiguredWaf('nodejs-v33-stable') \|\| evaluatePreconfiguredWaf('java-v33-stable') \|\| evaluatePreconfiguredWaf('php-v33-stable')` | `deny(403)` | Immediate | OWASP DAST scanner detection, session fixation, Node.js prototype pollution, Java SSTI & webshell probes |
| `350` | `evaluatePreconfiguredWaf('sqli-v33-stable', {'sensitivity': 1}) \|\| evaluatePreconfiguredWaf('json-sqli-canary') \|\| evaluatePreconfiguredWaf('xss-v33-stable', {'sensitivity': 1})` | `deny(403)` | Immediate | Enforced SQLi (s1), nested JSON-body SQLi canary, and XSS (s1) protection |
| `375` | `evaluatePreconfiguredWaf('sqli-v33-stable', {'sensitivity': 2}) \|\| evaluatePreconfiguredWaf('xss-v33-stable', {'sensitivity': 2})` | `deny(403)` (`preview` in dev/stg; enforced in prod) | Immediate in prod | Higher-sensitivity SQLi & XSS heuristics (`WAF_HIGH_SENSITIVITY_PREVIEW=false` in `prod.env`) |
| `1010` | `request.method == 'POST' && request.path.startsWith('/admin/api/auth/')` | `rate_based_ban` | `10 / 300s` (`429`); ban at `25 / 300s` for `900s` (`IP`) | Edge brute-force shield on staff login, session exchange & TOTP step-up |
| `1100` | `request.method.matches('^(?:POST\|PUT\|PATCH\|DELETE)$')` | `throttle` | `120 / 60s` (`429`, `IP`) | Caps burst state-changing mutations, reveals & exports behind shared office/VPN NAT (per-staff `60/m`, `10/m` reveals & `5/h` exports in Valkey) |
| `1200` | `SRC_IPS_V1` `['*']` | `rate_based_ban` | `600 / 60s` (`429`); ban at `1800 / 60s` for `600s` (`IP`) | L7 flood defense & SSE reconnect cap while permitting parallel SPA drawer/queue queries |
| `2147483647` | `*` | `allow` | - | Default pass to `dyna-bs-admin` |

### 3.2 Authenticated Per-Staff Sliding-Window Counters in Valkey (`B.7.1`)

Because both founders or multiple team members may share one VPN IP, `PerStaffRateLimitLayer` inside `admin-api` enforces exact **per-authenticated-staff-user** sliding-window limits in `dyna-valkey` (`VALKEY_8_0`) using an atomic Lua sorted-set (`ZREMRANGEBYSCORE` + `ZCARD` + `ZADD` + `EXPIRE`) script:

| Bucket | Scope | Limit | Window | Valkey Key | Breach Response |
|---|---|---|---|---|---|
| `reads` | All `GET` / `HEAD` `/admin/api/*` (except `/admin/api/stream` connection open, capped at 5 concurrent streams/user) | **`600`** | `60 s` | `rl:stf:{uid}:r` | `429` + `Retry-After` + `AuditEvent` + alert on >= 3 breaches/10m |
| `writes` | All `POST` / `PUT` / `PATCH` / `DELETE` `/admin/api/*` (excluding `POST /reveals` and export endpoints counted in stricter buckets too) | **`60`** | `60 s` | `rl:stf:{uid}:w` | `429` + `Retry-After` + `AuditEvent` + `N-STF-22` security alert |
| `reveals` | `POST /admin/api/reveals` and `GET /admin/api/ai-requests/:id` prompt/output reveal | **`10`** | `60 s` | `rl:stf:{uid}:rev` | `429` + `Retry-After` + `AuditEvent` (`security.reveal_rate_exceeded`) + **immediate `N-STF-22` + Cloud Monitoring alert** |
| `exports` | `POST /admin/api/audit-events/exports`, `POST /admin/api/metrics/exports`, `GET /admin/api/disputes/:id/export.pdf`, `GET /admin/api/pilot/report/export` | **`5`** | `3600 s` (1 h) | `rl:stf:{uid}:exp` | `429` + `Retry-After` + `AuditEvent` (`security.export_rate_exceeded`) + **immediate `N-STF-22` + Cloud Monitoring alert** |

**Fail-closed rule (`TEC-P8`):** For `reveals` and `exports`, if `dyna-valkey` is unreachable, `admin-api` falls back to counting recent rows in PostgreSQL (`SELECT count(*) FROM sensitive_reveals WHERE staff_user_id = $1 AND created_at > now() - interval '1 minute'`); if PostgreSQL is also unreachable, the action is refused (`503`).

---

## 4. RBAC Policy Engine, AM Scoping, Redaction, Reveals, Impersonation & Two-Founder Rule (`B.1.2`–`B.1.7`)

### 4.1 Policy Engine in Rust (`crates/admin_auth`)

Staff permissions are the union of active `staff_role_assignments.role` values (`revoked_at IS NULL`) plus `extra_permissions` (`B.1.2`). Every `/admin/api/*` route declares a static `EndpointPolicy` enforced by `AdminAuthzLayer` and verified at compile time + CI (`BKO-E2E-29`):

```rust
#![forbid(unsafe_code)]

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StaffRole {
    SuperAdmin,     // SA
    Operations,     // OPS
    Finance,        // FIN
    Support,        // SUP
    TrustSafety,    // TS
    AccountManager, // AM
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ExtraPermission {
    DisputeLead, // Second reviewer on contested disputes (DSP-005, BKO-014)
    AiReview,    // Prompt/output quality inspection within 30d retention (BKO-API-120)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StepUpFamily {
    Money,
    RolesSecurity,
    RevealsExports,
    DestructiveModeration,
    ConfigContent,
}

#[derive(Debug, Clone)]
pub enum ScopeConstraint {
    Unrestricted,
    AssignedWorkspacesAndAgencies {
        workspace_ids: Arc<HashSet<Uuid>>,
        agency_ids: Arc<HashSet<Uuid>>,
    },
}

#[derive(Debug, Clone)]
pub struct AdminPrincipal {
    pub user_id: Uuid,
    pub session_id: Uuid,
    pub roles: HashSet<StaffRole>,
    pub extra_permissions: HashSet<ExtraPermission>,
    pub step_up_grants: HashMap<StepUpFamily, OffsetDateTime>,
    pub am_scope: ScopeConstraint, // Unrestricted if holds SA/OPS/FIN/SUP/TS; Assigned if AM-only
}

pub fn authorize_endpoint(
    principal: &AdminPrincipal,
    policy: &EndpointPolicy,
    now: OffsetDateTime,
) -> Result<AccessGrant, AdminAuthzError> {
    // 1. Role & extra-permission evaluation (exact match to B.1.3 rows 1..70)
    let access_mode = policy.evaluate_roles(&principal.roles, &principal.extra_permissions)
        .ok_or(AdminAuthzError::Forbidden)?; // 403 + AuditEvent(action="security.access_denied")

    // 2. Step-up window verification (10-minute TTL per action family)
    if let Some(required_family) = policy.step_up {
        match principal.step_up_grants.get(&required_family) {
            Some(&until) if until > now => {}
            _ => return Err(AdminAuthzError::StepUpRequired(required_family)), // 401 step_up_required
        }
    }

    // 3. Scope resolution: if caller only qualifies via AccountManager, enforce ScopeConstraint::Assigned
    let effective_scope = if access_mode.is_am_scoped_only() {
        principal.am_scope.clone()
    } else {
        ScopeConstraint::Unrestricted
    };

    Ok(AccessGrant { mode: access_mode, scope: effective_scope })
}
```

**Canonical 70-row RBAC parity (`B.1.3` & Appendix F):**
- Every row (`1` to `70`) of `dynamisia_back_office_spec_v2.6.md` Section `B.1.3` is encoded in `crates/admin_auth/src/matrix.rs` as a `const POLICY_MATRIX: [MatrixRow; 70]`.
- Special sub-action gates enforced inside `EndpointPolicy`:
  - `BKO-API-011` (`POST /safety/cases/:id/actions`): `SA` and `TS` allowed for `dismiss | warn | restrict | suspend | propose_ban`; **`ban` requires `SuperAdmin` + `StepUpFamily::DestructiveModeration`** (`FD-21`, row 27).
  - `BKO-API-015` (`POST /threads/:id/messages`): `FIN` allowed **only** when `is_internal_note == true` (`FIN` never joins threads customer-visibly, rows 36 & 37).
  - `BKO-API-018` (`PUT /config`): `SA` edits any key; `FIN` edits **only** keys tagged `Owner = Money` (`Section 7.8`, `BKO-213`); non-money keys sent by `FIN` return `403 forbidden` (`BKO-E2E-01`).
  - `BKO-API-043` (`POST /users/:id/actions`): `disable` and `reactivate` require `SuperAdmin` (`BKO-096`).
  - `BKO-API-048` (`POST /campaigns/:id/interventions`) & `BKO-API-050` (`POST /jobs/:id/interventions`): `AM` allowed **only** on assigned workspaces and **only** for `extend_deadline` and `reassign_approver` (`manual_match`, `pause`, `resume`, `close_slots`, `cancel` return `403` for `AM`, `BKO-103`).
  - `BKO-API-053` (`POST /submissions/:id/moderation`): `TS` allowed **only** for `decision == 'block'` (row 19).
  - `BKO-API-126` & `BKO-API-128` (`/content/*`): `SUP` can save draft suggestions (`PATCH /content/strings/:key`), while only `SA` or `OPS` can publish releases (`POST /content/releases`, rows 66 & 68).

### 4.2 Account Manager (`AM`) Workspace & Agency Scoping (`BKO-016..018`)

When a staff principal holds `account_manager` without an unrestricted role (`SA`, `OPS`, `FIN`, `SUP`, `TS`) for the requested endpoint:

1. **Exact SQL scope predicate (`BKO-016`):**
   *(Note: In PostgreSQL the agency organisation table is `agencies`, with SQL view alias `agency_organisations` maintained for naming parity across specs.)*
   ```sql
   -- Direct workspace assignment OR agency assignment (and agency-paid client workspaces with active delegation)
   CREATE OR REPLACE FUNCTION app_am_allowed_workspace_ids(p_staff_id UUID)
   RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER AS $$
     SELECT w.id
       FROM workspaces w
      WHERE w.account_manager_id = p_staff_id
     UNION
     SELECT DISTINCT d.workspace_id
       FROM agencies ao -- aliased as agency_organisations
       JOIN delegations d ON d.agency_id = ao.id AND d.status = 'active'
       JOIN campaigns c   ON c.workspace_id = d.workspace_id AND c.payer_type = 'agency'
      WHERE ao.account_manager_id = p_staff_id;
   $$;
   ```
   And for agency views (`/admin/api/agencies`): `agency_organisations.account_manager_id = p_staff_id` (or agencies holding an active delegation on a workspace where `workspaces.account_manager_id = p_staff_id`).
2. **Defence-in-depth enforcement (`BKO-017`):**
   - Every transaction opened by `admin-api` executes:
     ```sql
     SET LOCAL app.staff_user_id      = '<uuid>';
     SET LOCAL app.staff_roles        = 'account_manager';
     SET LOCAL app.staff_am_scoped    = 'true'; -- 'false' when an unrestricted role applies to the action
     ```
   - Both the Rust `sqlx` query builder (`WHERE workspace_id = ANY($am_workspace_ids)`) and PostgreSQL RLS policies for `staff_admin` enforce containment across list queries, detail drawers, omnibox (`GET /admin/api/search`), top-bar SLA pills, North-Star cards (labelled `"Your accounts"`), Today tab metrics, and CSV/PDF exports (`BKO-E2E-16`).
   - Accessing an out-of-scope `/admin/api/workspaces/:id` returns **`403 forbidden`** with an empty error detail (identical whether `id` exists or not, `BKO-011`) and logs `security.access_denied`.
   - Updating `workspaces.account_manager_id` or `agencies.account_manager_id` (`BKO-018`) immediately deletes cached `am_scope:{prev_am_id}` in Valkey so access drops on the very next request.

### 4.3 8-Group Field-Level Redaction Serializer (`B.1.6`)

Sensitive fields are never stripped ad-hoc in frontend components. In `crates/admin_auth/src/redaction.rs`, response DTOs wrap restricted fields in `Redactable<T, Group>` and serialize an object-level `"redacted": Vec<&'static str>` array whenever one or more fields are withheld (`B.1.6`):

| Group # | `field_group` Slug | Fields Covered | Roles Eligible to Receive Full Value | Fallback Value Sent to Other Roles (or Unrevealed) |
|---|---|---|---|---|
| **1** | `original_text` | `messages.original_body`, `masking_events.original_text`, `safety_cases` unmasked tokens | `super_admin`, `trust_safety` (**only after active 5m reveal**) | `null` + `"redacted": ["original_body"]` (`body` always holds masked text `"[contact hidden]"`) |
| **2** | `shipping_destination` | `creator_private_addresses.{line1,line2,city,region,postal_code,country,phone_e164,delivery_notes}` | `super_admin`, `operations`, `trust_safety` (read-only) (**only after active 5m reveal**, and within 30d post-Paid/Cancelled unless `SA`, `BKO-135`) | `null` + `"redacted": ["shipping_address", "phone_e164"]` *(Note: `GET /shipping/tasks` NEVER embeds destination keys; fetched via `POST /reveals`)* |
| **3** | `creator_legal_surname` | `users.full_name` / `creator_profiles.legal_surname` | `super_admin`, `operations`, `finance`, `support`, `trust_safety` (no reveal needed) | Short name `"First I."` for `account_manager` + `"redacted": ["legal_surname"]` |
| **4** | `creator_private_socials` | `creator_social_profiles.{handle,url,follower_count}` | `super_admin`, `operations`, `trust_safety` (**only after active 5m reveal**; `support` explicitly excluded per `FD-21`) | `null` + `"redacted": ["social_profiles", "follower_counts"]` |
| **5** | `bank_details` | `manual_payout_accounts.{holder_name,holder_address,iban_or_account,swift_bic,routing_code,intermediary}` | `super_admin`, `finance` (**only after active 5m reveal** + **`reveals_exports` step-up**) | Masked `"••••" + last4` on list/detail + `"redacted": ["iban_or_account", "holder_address", ...]` |
| **6** | `stripe_object_ids` | `stripe_payment_intent_id`, `stripe_charge_id`, `stripe_transfer_id`, `stripe_refund_id`, `stripe_payout_id`, `stripe_dispute_id`, `stripe_invoice_id` | `super_admin`, `finance` (inline on read, no reveal step) | `null` + `"redacted": ["stripe_payment_intent_id", ...]` |
| **7** | `ticket_phone` | `tickets.phone` | `super_admin`, `support` (inline on read; reveal if exported) | `null` + `"redacted": ["phone"]` |
| **8** | `shipping_cost` | `shipping_tasks.{quote_minor,actual_cost_minor,difference_minor}`, `shipping_lines.amount_minor` | `super_admin`, `operations`, `finance`; `account_manager` for assigned workspaces only | `null` for `support` and `trust_safety` + `"redacted": ["quote_minor", "actual_cost_minor"]` |

*(Additional demographic rule, `B.1.3` row 7: creator opt-in `age_range` and `gender` are returned only to `super_admin`, `operations`, and `trust_safety`, else `null` + `"redacted"`.)*

### 4.4 Sensitive Reveals & Creator Transparency (`POST /admin/api/reveals`, `BKO-023..026`)

1. **Request & validation (`BKO-API-021`):**
   - Payload: `{ "target_type": "creator" | "shipping_task" | "safety_case" | "message" | "manual_payout_account" | "ai_request", "target_id": "<uuid>", "field_group": "<slug>", "reason_code": "shipping_fulfilment" | "safety_investigation" | "dispute_evidence" | "verification" | "payout_verification" | "legal_request" | "other", "suppress_subject_notice": false, "audit_reason": "<8..500 chars>" }`.
   - Checks caller's eligibility in the 8-group table above (`403` if ineligible).
   - If `field_group == "bank_details"`, enforces `StepUpFamily::RevealsExports` (`401 step_up_required` if absent).
   - If `field_group == "shipping_destination"`, joins `jobs` to check `completed_at` / `cancelled_at`: if `> 30 days` ago, rejects non-`super_admin` callers (`403 reveal_window_expired`) and requires `reason_code IN ('legal_request', 'dispute_evidence')` for `super_admin` (`BKO-135`).
   - Checks `PerStaffRateLimitLayer` (`10` reveals/min, `Section 3.2`).
2. **5-minute idempotent reuse & Cloud KMS decryption (`BKO-024`):**
   - Queries Valkey `reveal:{staff_uid}:{target_type}:{target_id}:{field_group}`: if an unexpired grant (`expires_at > now()`) exists, decrypts and returns `{ values, expires_at, reveal_id, reused: true }` without prompting for a second reason.
   - Otherwise, unwraps the row's `dek_wrapped` via Cloud KMS `dyna-field-kek` (`projects/${PROJECT_ID}/locations/eur4/keyRings/dyna-keyring/cryptoKeys/dyna-field-kek`), decrypts the AES-256-GCM ciphertext in memory (using `zeroize::Zeroizing` buffers), inserts `audit_events` (`action = 'sensitive.reveal'`, `before = null`, `after = {"field_group": ..., "target_type": ...}`) + `sensitive_reveals` (`expires_at = now() + 300s`, `suppress_subject_notice`) in one transaction, caches the grant metadata (never the plaintext!) in Valkey for `300s`, and returns the plaintext values with `Cache-Control: no-store`.
   - Frontend auto-purges revealed state from React memory after `300s` (`reveal_display_seconds = 300`) and logs clipboard copy actions via `POST /admin/api/reveals/:id/copied` (`BKO-025`).
3. **Creator Account Transparency & Investigation Suppression (`BKO-026`, `FD-21`):**
   - Whenever `target_type` resolves to a creator (`creator`, `shipping_task`, `manual_payout_account`), `sensitive_reveals` records `subject_creator_id`.
   - On the Creator Account page (`/c/account` -> Privacy) and in GDPR data exports (`ACC-030` / `PRV-004`), `GET /api/v1/creator/privacy-access-log` surfaces rows as `"Dynamisia team accessed your private details"` showing `(accessed_date_utc, field_group_label, reason_code_label)` and **never** `staff_user_id` or staff name.
   - **Anti-tipping-off suppression rule:** `suppress_subject_notice = true` is accepted **only** when the caller holds `trust_safety` or `super_admin` AND `reason_code == 'safety_investigation'` (linked to an open `safety_cases` or `under_18_reviews` investigation); any other role/reason setting `suppress_subject_notice = true` receives `403`. Suppressed rows remain in `sensitive_reveals` and `audit_events` for `super_admin` / regulator audit, and un-suppress automatically if the case closes with `closed_dismissed`.

### 4.5 Read-Only `"View as"` Impersonation (`BKO-007`, `ACL-007`, `BKO-API-017`, `BKO-API-121`)

1. **Initiation (`POST /admin/api/impersonations`):**
   - Allowed roles: `super_admin`, `operations`, `support`, `trust_safety` (`finance` and `account_manager` receive `403`, `XC-10`). Requires `StepUpFamily::RolesSecurity` + `reason_code` (`support_request | bug_reproduction | safety_investigation | dispute_review | other`) + `audit_reason`.
   - Target validation (`XC-62`): loads `target_user` from `users`. If `target_user.account_type == 'staff'`, rejects with **`403 impersonation_target_forbidden`** (`BKO-E2E-07`). Allowed targets: `brand_user` (direct brand workspace members and agency members) and `creator`.
   - Inserts `impersonation_sessions` (`status = 'active'`, `started_at = now()`, `expires_at = now() + interval '30 minutes'`) + `audit_events` (`action = 'impersonation.start'`).
   - Mints a signed, short-lived read-only capability token (`X-Impersonation-Token`, HMAC-SHA256 / PASETO v4.local encrypted with `IMPERSONATION_TOKEN_KEY` in Secret Manager, TTL = `min(30m, staff_session.expires_at - now())`) containing `{ imp_id, staff_user_id, staff_session_id, target_user_id, exp }`.
2. **Customer `api` read-only sandbox enforcement:**
   - The preview opens in an isolated tab/context sending `X-Impersonation-Token` (never minting a Firebase ID token for the target user and never touching `target_user.last_login_at`).
   - Customer `api` middleware (`ImpersonationSandboxLayer`) intercepts every request carrying `X-Impersonation-Token`:
     - Verifies signature, `exp > now()`, and Valkey `imp_active:{imp_id}` (revoked immediately on `DELETE /admin/api/impersonations/:id`, staff logout, or role change, `B.5.7`).
     - **Blocks all mutations:** any HTTP method other than `GET` or `HEAD` (except `POST /api/v1/content/{uuid}/token` strictly for `variant=preview` or `variant=poster`, which writes zero business rows) is rejected at middleware level with **`403` (`code = "impersonation_read_only"`, `BKO-E2E-07`)**.
     - **Blocks original asset downloads & AI:** `GET /api/content/{uuid}?variant=original` returns `403 impersonation_read_only` (watermarked `variant=preview` only); all `/api/v1/*/ai/*` and `/api/v1/ai/*` routes return `403 impersonation_read_only`; Firestore `onSnapshot` is disabled in preview mode (queries use standard `GET` fetches).
     - **Zero read-state mutation (`BKO-E2E-07`):** injects `ReadOnlyPreviewContext` into request extensions so `GET` handlers on threads, messages, notifications, and submissions skip `UPDATE thread_participants SET last_read_at`, skip `UPDATE submissions SET opened_at`, and emit zero `product_events`.
     - **Every route logged:** SPA router navigation dispatches `POST /admin/api/impersonations/:id/page-views` `{ path }` writing to `impersonation_page_views`, and `api` logs `impersonation_session_id` on every request trace.
   - **Mandatory UI banner (`ACL-007`):** Renders fixed top bar across the entire viewport:
     `"Viewing as [name]. Read-only preview: every action is disabled and this session is in the audit log."` with `"Exit preview"` (`DELETE /admin/api/impersonations/:id`).

### 4.6 Two-Founder Separation of Duties (`approval_requests`, `B.1.7`, `BKO-012`, `BKO-165..166`)

With a two-person founding team (CEO and CFO both holding `super_admin`, `FD-21`), separation of duties is enforced without exception (`BKO-020`):

- **Per-currency thresholds (`two_person_threshold_minor_by_currency`, `XC-34`):**
  - `EUR`: **`100000`** (`EUR 1,000.00`)
  - `USD`: **`110000`** (`USD 1,100.00`)
  - `GBP`: **`90000`** (`GBP 900.00`)
- **8 money action types gated (`approval_requests.type`):**
  1. `manual_payout` (`BKO-API-079`, when `net_amount_minor >= threshold`)
  2. `settlement` (`SLT-005` cancellation settlement, when `gross_minor >= threshold`)
  3. `dispute_outcome` (`BKO-API-012`, when `creator_gross_minor + refund_minor >= threshold` or settled/refunded amount `>= threshold`)
  4. `staff_refund` (`BKO-API-071`, manual staff refund `>= threshold`; automatic rule-based refunds under `PAY-040` are exempt per `BKO-166`)
  5. `release_on_instruction` (`BKO-API-072`, payer written instruction attached, `>= threshold`)
  6. `fund_deposit` (`BKO-API-006`, managed-fund deposit `>= threshold`)
  7. `fund_refund` (`BKO-API-037`, unused managed-fund balance refund `>= threshold`)
  8. `ledger_correction` (`BKO-API-086`, `T-99` reversing group whose absolute debit sum `>= threshold`)
  *(Plus sensitive CMS text releases in `content_releases`, `BKO-273`, requiring a distinct second `SA`/`OPS` approver regardless of currency.)*
- **Enforcement & lifecycle (`B.5.5`):**
  - Initiator (`FIN` or `SA`, with `StepUpFamily::Money`) submits the action -> backend validates all business preconditions, freezes the immutable execution parameters in `approval_requests.payload` (`JSONB`), sets `status = 'awaiting_second_approval'`, emits **`N-STF-17`** immediately to all qualified `FIN`/`SA` users **except `created_by`**, and returns `202 Accepted` `{ approval_request_id, status: "awaiting_second_approval" }`.
  - **Self-approval block (`BKO-012`):**
    - API check: if `caller.user_id == req.created_by`, returns **`403` (`code = "self_approval_forbidden"`, `BKO-E2E-06`)**; UI hides the Approve button and renders `"Someone else needs to approve this. You created it."`
    - Database check: `CONSTRAINT chk_approval_requests_no_self_approval CHECK (approved_by IS NULL OR approved_by <> created_by)`.
  - **Reminders & 14-day expiry (`BKO-021`, `BKO-JOB-021`):** Every 6 hours, `BKO-JOB-021` checks open `approval_requests`: if `age >= 24 hours`, turns top-bar `Approvals` pill red and sends `N-STF-17` every 24 hours to qualified approvers; if `age >= 14 days`, transitions `status = 'expired'`, writes an `audit_events` row, and sends final `N-STF-17`.
  - **Execution (`POST /admin/api/approval-requests/:id/approve`, `BKO-API-014`):** Distinct `SA` or `FIN` user with `StepUpFamily::Money` approves -> row locked (`FOR UPDATE`), `approved_by` set, deterministic executor replays `payload` inside the transaction (`status = 'executed'`, or `'execution_failed'` on external Stripe error for Finance retry).

---

## 5. Immutable Hash-Chained Audit Log & 10-Year WORM Archive (`B.1.8`–`B.1.9`, `BKO-027..029`)

### 5.1 Daily Cryptographic Hash Chain (`audit_events`, `BKO-006`, `BKO-006a`)

Every Back Office mutation, reveal, login/logout/lockout/step-up, access denial, `"View as"` lifecycle event, background job state change (`BKO-015`), and customer security/money audit event (`Part 26.4`) writes to the single monthly-partitioned `audit_events` table in the **same PostgreSQL transaction** as the domain mutation:

1. **Canonical serialization & SHA-256 chain:**
   - Partitioned by UTC calendar day `chain_date = (created_at AT TIME ZONE 'UTC')::date` (`chain_seq BIGINT` monotonic per `chain_date`).
   - Inside `audit_repo::insert_event(tx, ...)`, the writer acquires a transaction-scoped advisory lock for the current UTC day:
     `SELECT pg_advisory_xact_lock(20261122, ( chain_date - DATE '2026-01-01' ));`
     *(Held only at the end of the transaction right before `COMMIT`, serializing daily hash-chain appends in `< 0.2 ms` with zero deadlocks.)*
   - Fetches the latest `(chain_seq, entry_hash)` for `chain_date`. If `chain_seq == 1` (first event of UTC day `D`), computes genesis `prev_hash`:
     ```text
     prev_hash = SHA256("DYNAMISIA_AUDIT_DAY_GENESIS_V1|" || D || "|" || coalesce(prev_day_head_hash, "0000000000000000000000000000000000000000000000000000000000000000"))
     ```
   - Builds RFC 8785 JSON Canonicalization Scheme (`JCS`, lexicographically sorted keys, UTF-8, deterministic integer formatting, sensitive fields in `before`/`after` already replaced by `"[redacted]"`) over:
     `{ id, chain_date, chain_seq, created_at_unix_micros, actor_user_id, actor_roles_snapshot, actor_extra_permissions_snapshot, process_name, action, target_type, target_id, workspace_id, before, after, reason_code, reason, impersonation_session_id, approval_request_id }`
   - Computes:
     ```text
     entry_hash = hex(SHA256(prev_hash_ascii || "|" || canonical_json_bytes))
     ```
     *(Stored in column `row_hash` with generated/aliased SQL view column `entry_hash` so both `v2.6` `row_hash` and `entry_hash` references resolve identically.)*

2. **Database-enforced append-only immutability (`XC-18`, `BKO-006a`):**
   - `app`, `worker`, and `staff_admin` PostgreSQL roles hold `SELECT, INSERT` ONLY on `audit_events` (`REVOKE UPDATE, DELETE, TRUNCATE`).
   - Trigger `trg_audit_events_immutable` (`BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_events`) unconditionally `RAISE EXCEPTION 'audit_events is append-only (BKO-006a)' USING ERRCODE = '55000'` (`BKO-E2E-02`).

### 5.2 GDPR 12-Month Request Metadata Split (`audit_request_meta`, `XC-15`, `TEC-SCH-5`)

To retain `audit_events` intact for **10 years** (`Part 26.2`) while deleting personal network identifiers (`ip`, `user_agent`) after **12 months** without mutating `audit_events` or breaking `entry_hash`:
- `audit_request_meta` (`audit_event_id UUID PRIMARY KEY`, `created_at TIMESTAMPTZ NOT NULL`, `request_id TEXT`, `ip_ciphertext BYTEA`, `dek_wrapped BYTEA`, `kms_key_version TEXT`, `user_agent TEXT`, `geo_country CHAR(2)`, `auth_method TEXT`, `user_session_id UUID`) is **range-partitioned by month** on `created_at`.
- Neither `ip_ciphertext` nor `user_agent` participates in `audit_events.row_hash`.
- Only `super_admin` can view `audit_request_meta` within the 12-month window (`BKO-230`).
- Nightly `retention-purge` (`BKO-JOB-023`) drops monthly partitions of `audit_request_meta` older than 12 months (`DROP TABLE audit_request_meta_y2025m10`), achieving instant, zero-bloat erasure while leaving the 10-year `audit_events` hash chain 100% verifiable.

### 5.3 Nightly WORM Archive Job (`audit-export`, `BKO-JOB-022`, `BUCKET_AUDIT_ARCHIVE`)

1. **Bucket configuration (`infra/scripts/30-storage.sh`):**
   - Bucket name: `BUCKET_AUDIT_ARCHIVE="${PROJECT_ID}-audit-archive"` in `eur4` dual-region.
   - Encrypted with Cloud KMS CMEK key `dyna-storage-cmek` (`eur4`).
   - `uniform_bucket_level_access = true`, `public_access_prevention = enforced`.
   - **Retention Policy (Bucket Lock / WORM):** `retention_period = 315576000s` (**10 years**), locked (`gcloud storage buckets update gs://${PROJECT_ID}-audit-archive --lock-retention-policy`) in `portal-dyna-prod` before launch so neither application service accounts nor project Owners can overwrite or delete archived objects before 10 years elapse.
2. **Nightly `audit-export` execution (`02:00 UTC`, `BKO-JOB-022`):**
   - Streams all rows of `audit_events` for `chain_date = CURRENT_DATE - 1` ordered by `chain_seq ASC`.
   - Re-computes every `entry_hash` from genesis `prev_hash` through row `N`, verifying zero gaps in `chain_seq` (`1..=N`) and exact byte equality on every `row_hash`.
   - If verification fails: aborts export, writes P0 structured error log triggering Cloud Monitoring Pager/Push alert to both founders, and sends `N-STF-22`.
   - Streams gzipped NDJSON to `gs://${PROJECT_ID}-audit-archive/v1/YYYY/MM/DD/audit-events-YYYY-MM-DD.ndjson.gz`, signs `(export_date, row_count, file_sha256, chain_head_hash)` with Cloud KMS asymmetric signing key `dyna-audit-sign` (or HMAC), uploads `audit-manifest-YYYY-MM-DD.json`, and inserts `audit_export_manifests` (`export_date`, `object_path`, `sha256`, `row_count`, `chain_head_hash`).
   - `/admin/audit-log` (`BKO-232`, `GET /admin/api/audit-events/integrity?date=YYYY-MM-DD`, `BKO-API-116`) runs live chain verification on demand and compares `chain_head_hash` against `audit_export_manifests`.

---

## 6. Admin UI Shell, Omnibox & Real-Time Top Bar (`B.2`, `BKO-030..045`, `BKO-API-122..123`)

### 6.1 Admin SPA Shell, Viewport Guard & Environment Ribbon (`B.2.1`, `BKO-030..039`)

The Back Office frontend (`frontend/src/admin/`) compiles to `frontend/dist/admin/` (deployed to `gs://<project>-static/admin/index.html` + `/admin/assets/*`, with release manifests archived under `/releases/<git-sha>/admin/manifest.json`) and uses TypeScript, React/Preact, TanStack Router, TanStack Query, and the generated `frontend/src/admin/generated/admin-api/` client (from `docs/openapi/openapi-admin.json`):

1. **Shell geometry (`B.2.1`):**
   - **Sticky Top Utility Bar (`height: 56px`, `z-index: 50`):** Omnibox trigger (`Cmd/Ctrl + K`), 6 live SLA pills (`Section 6.4`), staging/dev environment ribbon, in-app notifications bell, and staff avatar menu (My Account: password, TOTP, recovery codes, active sessions; Policies; Keyboard shortcuts; Sign out with live session countdown).
   - **Collapsible Left Rail:** Full labels at `>= 1280px`, icon-only collapsible rail at `1024px..1279px`. Views forbidden to the caller's role union are omitted from navigation; domains with zero visible views are hidden (`B.2.1`).
   - **Master-Detail Workspace:** Paginated data table (`cursor`, `limit=25`, saved filter views per staff user, column chooser) paired with a non-destructive right-hand **Detail Drawer** (`width: 640px..840px`) preserving table scroll position and URL query parameters, plus `"Open full page"` deep link (`BKO-030`).
2. **Small-screen read-only mutation guard (`< 1024px`, `B.2.1`):**
   - A `ResizeObserver` / `matchMedia('(min-width: 1024px)')` hook (`useAdminDesktopGuard`) wraps every action button, form submit, and confirmation dialog (`BKO-033`). Below `1024px` viewport width, all mutating controls are disabled (`aria-disabled="true"`), mutations are blocked in the API client wrapper, and a persistent top notice renders: `"Use a larger screen to take actions."`
3. **Staging & Test-Mode Ribbon (`B.0.5`, `B.11.6`):**
   - Whenever `GET /admin/api/me` returns `environment != "prod"` OR `stripe_livemode == false`, a non-dismissible amber banner spans the top utility bar (`"TEST MODE · Stripe test keys · Synthetic data"`).
4. **Optimistic Concurrency & Live Record Presence (`BKO-034`):**
   - Opening a detail drawer sends a lightweight heartbeat (`POST /admin/api/presence` `{ target_type, target_id }`, stored in Valkey `pres:{target_type}:{target_id}` hash with `45s` TTL) and broadcasts co-viewers over `/admin/api/stream` so concurrent staff see `"Being viewed by [First name]"`.
   - Every decision and update request sends `If-Match: <version>`. On version mismatch, `admin-api` returns `409 Conflict` (`code = "version_conflict"`) and the UI reloads the entity with toast `"This changed while you were looking at it."`

### 6.2 Canonical 7-Domain / 31-View Navigation & Legacy `/a/*` Redirects (`B.2.2`, `B.2.3`)

| # | Domain | View Title | Canonical Route | Legacy `/a/*` `301` Source | Parent Screen |
|---|---|---|---|---|---|
| 1 | **1. Overview** | Pilot North-Star (`Today` & `Live` tabs) | `/admin` | `/a/overview` | `STF-01` |
| 2 | **1. Overview** | Analytics explorer (510 metrics) | `/admin/analytics` | `/a/analytics` | `STF-09` |
| 3 | **2. Matching and ops** | Manual matching queue | `/admin/matching` | - | `STF-03` |
| 4 | **2. Matching and ops** | Campaigns (`:id` detail `/admin/campaigns/:id`) | `/admin/campaigns` | `/a/campaigns`, `/a/campaign/:id` | `STF-02`, `STF-03` |
| 5 | **2. Matching and ops** | Deliverables and review SLA | `/admin/deliverables` | `/a/deliverables` | `STF-07` |
| 6 | **2. Matching and ops** | Disputes and cancellations | `/admin/disputes` | `/a/disputes` | `STF-08` |
| 7 | **2. Matching and ops** | Shipping desk | `/admin/shipping` | - | new (`FD-03`) |
| 8 | **2. Matching and ops** | Brief Qualifier | `/admin/qualifier` | `/a/qualifier` | `STF-15` |
| 9 | **3. Users and safety** | Creators | `/admin/creators` | `/a/creators` | `STF-04` |
| 10 | **3. Users and safety** | Brands and workspaces | `/admin/brands` | `/a/brands` | `STF-05` |
| 11 | **3. Users and safety** | Agencies | `/admin/agencies` | - | `STF-10` |
| 12 | **3. Users and safety** | Accounts | `/admin/accounts` | `/a/accounts` | `STF-10` |
| 13 | **3. Users and safety** | Trust and safety | `/admin/safety` | `/a/trust` | `STF-11` |
| 14 | **3. Users and safety** | Under-18 blocklist | `/admin/compliance/minors` | - | new (`B.3.12`) |
| 15 | **4. Money** | Ledger and reconciliation | `/admin/finance/ledger` | - | `STF-06` |
| 16 | **4. Money** | Payments and milestones | `/admin/finance/payments` | `/a/payments` | `STF-06` |
| 17 | **4. Money** | Budgets and managed funds | `/admin/finance/budgets` | - | new (`FD-13`) |
| 18 | **4. Money** | Invoices | `/admin/finance/invoices` | - | `STF-06` |
| 19 | **4. Money** | Payouts and approvals | `/admin/finance/payouts` | - | `STF-06` |
| 20 | **4. Money** | Chargebacks and webhooks | `/admin/finance/stripe` | - | `STF-06` |
| 21 | **5. Comms and support** | Messages and broadcasts | `/admin/messages` | `/a/messages` | `STF-20` |
| 22 | **5. Comms and support** | Support desk | `/admin/support` | `/a/support` | `STF-12` |
| 23 | **5. Comms and support** | Help Center CMS | `/admin/help-cms` | `/a/help` | `STF-17` |
| 24 | **6. Community and growth** | Community moderation | `/admin/community` | `/a/community` | `STF-14` |
| 25 | **6. Community and growth** | Challenges and Dyna Stars | `/admin/growth` | `/a/growth` | `STF-13` |
| 26 | **6. Community and growth** | Academy and Shop | `/admin/shop` | `/a/shop` | `STF-16` |
| 27 | **7. System** | Configuration and feature flags | `/admin/config` | `/a/config` | `STF-21` |
| 28 | **7. System** | Staff accounts | `/admin/staff` | `/a/staff` | `STF-18` |
| 29 | **7. System** | Audit log | `/admin/audit-log` | `/a/audit` | `STF-19` |
| 30 | **7. System** | AI request review | `/admin/ai-review` | - | `20.13` |
| 31 | **7. System** | Content and translations | `/admin/content` | - | `25.8` (`FD-20`) |

*(All 21 `/a/*` paths above, plus catch-all `/a/*` fallback -> `/admin`, return `HTTP 301 Moved Permanently` in `infra/configs/url-map-https.yaml.tpl`.)*

### 6.3 Omnibox Deterministic 7-Rule Parser (`GET /admin/api/search?q=`, `BKO-API-123`, `B.2.4`)

Omnibox queries (`300ms` client debounce, `2..=120` trimmed chars, target `p95 < 150ms`, SLO `< 400ms`) execute a **deterministic 7-step regex classifier** in `crates/admin_api/src/omnibox.rs` using Rust's linear-time `regex::RegexSet` **before** touching trigram or full-text indexes (`XC-57`):

```rust
pub enum OmniboxPattern {
    InvoiceNumber,      // Rule 1: ^DYN-(?:CN-)?\d{4}-\d{6}$ (checked BEFORE TicketNumber!)
    TicketNumber,       // Rule 2: ^DYN-\d{4,}$
    EntityUuid,         // Rule 3: ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$
    EmailAddress,       // Rule 4: ^[^\s@]+@[^\s@]+\.[^\s@]+$
    StripeObjectId,     // Rule 5: ^(pi|ch|re|tr|po|acct|dp|in)_[A-Za-z0-9]+$
    TrackingCandidate,  // Rule 6: ^[A-Za-z0-9]{8,40}$
    FreeText,           // Rule 7: fallback
}
```

| Order | Matched Pattern | Index / Query Strategy | RBAC, AM Scope & Redaction Rules |
|---|---|---|---|
| **1** | `^DYN-(?:CN-)?\d{4}-\d{6}$` | Exact B-tree `invoices(upper(number))` | Allowed roles for row 29 (`SA, FIN, OPS, SUP`; `AM` scoped to assigned workspaces). Checked before Rule 2 so `DYN-2026-000042` never parses as a ticket (`XC-57`). |
| **2** | `^DYN-\d{4,}$` | Exact B-tree `tickets(upper(number))` | Allowed roles for row 40 (`AM` scoped to assigned workspace tickets). |
| **3** | UUID | Single `UNION ALL` PK lookup across `users`, `workspaces`, `agencies`, `campaigns`, `jobs`, `safety_cases`, `disputes`, `manual_payouts`, `approval_requests` | Each arm filtered by caller's role & AM scope (`safety_cases` excluded for `FIN`/`AM`; `manual_payouts`/`approval_requests` `SA`/`FIN` only). |
| **4** | Email address | Exact `CITEXT` index `users(email)` (`account_manager` restricted to members of assigned workspaces/agencies) | Returns user record summary without unrevealed private fields. |
| **5** | `^(pi\|ch\|re\|tr\|po\|acct\|dp\|in)_[A-Za-z0-9]+$` | Exact B-tree lookup on `payments`, `refunds`, `releases`, `payouts`, `creator_profiles`, `chargebacks`, `invoices` | **Evaluated ONLY when caller holds `SA` or `FIN`** (`B.2.4`, `B.1.6`); other roles skip straight to Rule 6/7 so Stripe ID existence cannot be probed. |
| **6** | `^[A-Za-z0-9]{8,40}$` | Exact B-tree `shipping_tasks(upper(tracking_number))` | Allowed roles for row 24 (`SA, OPS, FIN, SUP`, `AM` scoped; `TS` excluded). If zero rows match, **falls through to Rule 7** so single-word brand/creator names of 8..40 letters still match! |
| **7** | Free text | `GIN` `pg_trgm` + `tsvector` across `workspaces.name`, `campaigns.title`, `agencies.name`, `creator_profiles.display_name`, and `users.full_name` | `AM` searches only assigned workspaces/agencies/campaigns (and never `creator_profiles.legal_surname`). Masked fields are never returned (`B.2.4`). |

### 6.4 Real-Time Top Bar & Zero-SQL-Connection SSE Stream (`GET /admin/api/stream`, `BKO-API-122`)

Customer `api` disables SSE completely (`TEC-LB-3`) to protect Cloud SQL connection budgets across thousands of browsers. On `admin-api`, `GET /admin/api/stream` (`B.2.5`, `BKO-API-122`) is supported safely for the bounded staff population because **no SSE handler ever acquires or holds a PostgreSQL connection**:

1. **6 Live SLA Pills (`B.2.5`):**
   - `matching`: Queue items in `pending_staff_review` + open managed shortlists; `green` (`0`), `gold` (`> 0` within SLA), `red` (any item `> 24h` or managed match `> 36h`). Links to `/admin/matching`.
   - `reviews`: Submissions past `review_due_at` (`72h`); `green` (`0`), `red` (`> 0`). Links to `/admin/deliverables?tab=review-sla`.
   - `safety`: Open `safety_cases`; `red` if any `severity == 'critical'`, `gold` if `> 0`, `green` (`0`). Hidden for `FIN` and `AM`. Links to `/admin/safety`.
   - `support`: Open tickets with `< 4h` remaining to 24h first-reply SLA (`peach`) or breached (`red`). Links to `/admin/support`.
   - `approvals`: `approval_requests` in `awaiting_second_approval` (**`SA` and `FIN` only**); `red` if any `age > 24h`, `gold` if `> 0`. Links to `/admin/finance/payouts?tab=approvals`.
   - `ledger`: Latest `reconciliation_runs.discrepancy_count` (**`SA` and `FIN` only**); `green` (`0`), `red` (`> 0`). Links to `/admin/finance/ledger`.
2. **Fan-out pipeline (0 Cloud SQL connections on `admin-api`):**
   - `worker` (on outbox state transitions and every `30s` tick) runs a single batched SQL query on `dyna-pg`, writes the computed JSON snapshot to Valkey (`topbar:global` and `topbar:am:{staff_id}`), publishes a compact message on Pub/Sub topic **`dyna-admin-topbar`** (and Valkey Pub/Sub channel `ch:admin:topbar`), **and** mirrors each active staff user's filtered pill document to **Cloud Firestore `/staff/{firebase_uid}/topbar`** (`eur3`).
   - Each `admin-api` instance runs **one** background task subscribed to `dyna-admin-topbar` / Valkey Pub/Sub, fanning events into an in-memory `tokio::sync::broadcast::Sender<TopbarEvent>`.
   - When a browser opens `GET /admin/api/stream`, `admin-api` validates `__Host-dyna_admin_sid` in Valkey, reads `topbar:global` (or `topbar:am:{uid}`), filters pills by `AdminPrincipal.roles`, and streams `event: sla_pills`, `event: presence`, and `event: job_progress` frames plus `: keepalive\n\n` every `25s` (max stream duration `55m` with seamless browser `EventSource` reconnect).
   - **Firestore fallback mirror:** `infra/configs/firestore.rules` adds:
     ```text
     match /staff/{uid}/topbar {
       allow read: if request.auth != null && request.auth.uid == uid && request.auth.token.staff == true;
       allow write: if false;
     }
     ```
     If a restrictive corporate proxy buffers SSE, the Admin SPA seamlessly reads `/staff/{uid}/topbar` via `onSnapshot` so SLA freshness (`<= 30s`, `B.11.2`) never degrades.

---

## 7. Back Office Domain Engines (`B.3`, `B.5`)

### 7.1 Manual Matching Gate Engine (`B.3.2`, `B.5.1`–`B.5.2`, `BKO-050..069`)

Active whenever `feature_manual_matching_only = true` (`FD-07`, `FD-10`, `FD-16`, `FD-21`, `BR-18`):

1. **Pilot Gate State Machines (`B.5.1`, `B.5.2`):**
   - **Creator Application (`applications`):** `POST /api/v1/creator/campaigns/:id/applications` sets `status = 'pending_staff_review'` (creator UI shows `"Applied"`; brand UI sees **nothing**).
     - Staff Approve (`BKO-API-004`): `pending_staff_review -> new`, snapshots `fit_label = config.approved_match_fit_label` (`"80%+ Fit"`), locks `usage_rights_fee_*`, emits `N-BRD-01`.
     - Staff Decline (`BKO-API-004`): `pending_staff_review -> staff_declined` (creator UI shows `"Not selected"`, emits neutral `N-CRT-25`; brand never sees it).
   - **Brand Invitation (`campaign_invitations`):** Brand clicking `"Invite"` sets `status = 'pending_staff_review'` (5-day `expires_at` clock does **not** start yet).
     - Staff Approve (`BKO-API-004`): `pending_staff_review -> pending`, sets `expires_at = now() + interval '5 days'`, emits `N-CRT-05`.
     - Staff Decline (`BKO-API-004`): `pending_staff_review -> staff_declined`, emits `N-BRD-18` with `"Request a managed match"` link; creator is never notified.

2. **Deterministic Hard-Filter & Eligibility Engine (`crates/domain/src/matching.rs`, `BKO-056`, `BKO-064`):**
   Both `GET /admin/api/matching/campaigns/:id/candidates` (`BKO-API-003`) and `POST /admin/api/matching/decisions` (`BKO-API-004`) / `POST /admin/api/campaigns/:id/managed-shortlist/items` (`BKO-API-023`) run the identical server-side guard set:
   - **Guard 1: Creator Profile Reviewed (`FD-21`, `BKO-064`):** `creator_profiles.status == 'approved'`. If `'pending_review'`, approval returns **`409 creator_not_reviewed`** (drawer surfaces inline `"Review profile now"`). Suspended, rejected, `under_18_hold = true`, or active T&S messaging-restricted creators are rejected (`409 hard_filter_failed`).
   - **Guard 2: Strict Capacity (`XC-24`):** `active_jobs_count < creator.max_concurrent_jobs` (strictly `<`, never `<=`; default `3`); otherwise returns **`409 capacity_full`**.
   - **Guard 3: Niche Gate with Three Valid Paths (`FD-07`, `BKO-056`, `BKO-056a`):**
     1. *Direct match:* `campaign.target_niche == ANY(creator.niches)`.
     2. *Configured equivalence:* `config.niche_equivalences[campaign.target_niche]` contains any element of `creator.niches` (symmetric lookup maintained by `SA`).
     3. *Apply-only Dyna Cross-Niche (`feature_dyna_cross_niche == true`, `X-20`):* Allowed **strictly when `origin == 'applied'`** (never for `invited`, `managed`, or `replacement`) AND a row exists in `recommendations` with `creator_id = $c AND campaign_id = $camp AND cross_niche = true AND shown_at IS NOT NULL AND acted_at IS NOT NULL AND acted_via = 'application'`. When used, `matching_decisions` records `reason_code = 'dyna_cross_niche'` and `cross_niche_recommendation_id`.
     If none of the three paths holds, returns **`409 hard_filter_failed`** (`failed_filters: ["target_niche"]`, `BKO-E2E-11`).
   - **Guard 4: Languages, Geography, Formats & Portfolio Rights:** Creator holds all required `campaign.languages`, matches country or PostGIS/`earthdistance` city radius (`city_locations`), offers at least one required `campaign.formats`, and satisfies `portfolio_use` (`RGT-005`).
   - **Guard 5: Usage-Rights Offer, Live FX Conversion & Included-Mode Budget Ceiling (`FD-10`, `FD-16`, `FD-18`, `B.4.1`):**
     - For every `right` in `campaign.usage_rights` at `campaign.usage_term` (`3m < 6m < 12m < perpetual`), queries `creator_usage_rights_rates(creator_id, right, campaign.usage_term)`: requires `offered == true`, `term_rank(max_term) >= term_rank(campaign.usage_term)`, and a non-null `amount_minor` (`409 hard_filter_failed` `"rights_fee_missing"` if missing; UI displays `"Rights fee to agree"`).
     - Sums rate rows in creator's rate currency -> converts to `campaign.currency` using the latest live market rate in `fx_rates` (`age <= fx_max_age_hours`, default `24h`) -> rounds **half-up** to whole minor units (`R_minor`):
       `r_campaign_minor = (r_creator_minor * fx_rate_micros + 500_000) / 1_000_000`
     - **Included-mode ceiling (`B.4.1`, `I-04.2`):** If `creator_profiles.usage_rights_mode == 'included'` and **`R_minor >= campaign.budget_per_creator_minor`**, rejects approval with **`409 usage_rights_exceeds_budget`** (since production base `P = B - R` must be strictly `> 0`; staff never flip a creator's mode on their behalf).
     - **Snapshot lock moment (`I-04.1`):** For `applied` and `invited`, locked on `POST /matching/decisions`; for `managed` and `replacement`, locked immediately when Operations adds the creator via `POST /campaigns/:id/managed-shortlist/items` (`BKO-063`) so the brand sees an immutable fee on the shortlist.

3. **Zero Numeric Scores & Hidden Baseline Calibration (`BKO-057`, `BKO-058`):**
   - `CandidateCardDto`, `ApplicationBrandDto`, and `CreatorOpportunityDto` contain **no** `match_score` field (`#[serde(skip)]` / omitted from OpenAPI).
   - Internally, `crates/domain/src/matching.rs` computes the rules-based `match_breakdown` (`language 30, format 25, location 20, budget 15, turnaround 10`) and writes it **only** to `matching_decisions.match_breakdown` (`JSONB`) + `learning_records` for offline comparison against human decisions.

4. **Managed Shortlists, 15-Minute Undo & `"Ask Dynamisia"` Relay (`BKO-063`, `BKO-067`, `BKO-068`):**
   - `POST /admin/api/campaigns/:id/managed-shortlist/deliver` (`BKO-API-024`) checks `COUNT(items) >= config.managed_shortlist_min` (`default 3`, `MNG-002`) and non-empty brand-facing `reason` per item (`BKO-E2E-13`). Delivery creates `campaign_invitations` (`by_staff = true`, `status = 'pending'`), sends `N-BRD-07` to brand and `N-CRT-05` to creators.
   - `POST /admin/api/matching/decisions/:id/undo` (`BKO-API-022`) permits reversal within `15 minutes` (`created_at >= now() - interval '15 minutes'`) **only** if `application.opened_by_brand_at IS NULL` / `invitation.opened_by_creator_at IS NULL` and status has not advanced.
   - **Pre-confirmation thread lock (`BKO-067`, `MSG-009`):** Job threads stay `is_locked = true` until job reaches `awaiting_funding` (both brand selected and creator confirmed). Pre-confirmation `"Ask Dynamisia"` buttons open `threads` (`kind = 'staff_relay'`, title `"Dynamisia · {campaign_title} · {creator_short_name}"`), isolated to one customer side + staff, filtered through `crates/masking`, and automatically transitioned to read-only with a link to the unlocked job thread upon creator confirmation.

### 7.2 Creator Verification, Workspaces, Managed Funds & DSR Engine (`B.3.3`–`B.3.7`)

1. **Creator Verification (`POST /admin/api/creators/:id/verification`, `BKO-API-005`, `BKO-070..074`):**
   - Enforces all 6 mandatory boolean checks in `VerificationChecklist` before `decision == 'approve'` succeeds: (1) required profile fields + photo + 40+ char bio + 1..5 niches, (2) `>= 1` portfolio sample reviewed (`XC-53`; payout readiness is **not** required for profile approval), (3) `>= 1` social account listed and checked (`creator_social_profiles.verified_by_staff`), (4) 18+ confirmation & zero minor signals, (5) identity plausibility & no duplicate account, (6) onboarding assignment reviewed if present.
   - Rejecting with `reject_reason == 'under_18'` (`BKO-073`) atomically opens and confirms an `under_18_reviews` case, computes KMS HMAC blocklist hashes (`Section 7.6`), cancels open applications, and closes the account (`BKO-127`).
2. **Gated Managed Funds (`feature_managed_funds`, `B.3.4`, `B.3.13 C`, `FD-13`, `FD-19`):**
   - While `feature_managed_funds == false` (default until `OPEN-09` legal sign-off), `PATCH /workspaces/:id` (`budget_mode = 'admin_managed_fund'`), `POST /workspaces/:id/fund-deposits`, and `POST /workspaces/:id/allocations` return `403` (`code = "feature_disabled"`).
   - Campaign publish validation (`CYC-001`, `FD-21`): if `campaign.is_recurring && campaign.cycles_count > config.max_cycles_pay_per_campaign` (`10`) and `workspace.budget_mode != 'admin_managed_fund'`, rejects with `422 managed_fund_required_above_10_cycles` (`BKO-E2E-22`).
   - When enabled: switching a workspace to `admin_managed_fund` requires `workspaces.account_manager_id IS NOT NULL` and a row in `managed_fund_agreements`. Deposits (`T-10`) stay earmarked in Stripe (`managed_fund_unallocated`), allocations (`T-11`) lock `SELECT ... FOR UPDATE` on workspace fund totals verifying `SUM(allocated_minor) <= SUM(deposited_minor) - SUM(refunded_minor)`, and milestone draws (`T-11b`) require either an explicit payer confirmation click or an active, unrevoked `standing_instructions` row (`BR-08`).
3. **GDPR Data Subject Requests (`BKO-097`, `B.5.10`, `BKO-API-044..045`):**
   - `POST /admin/api/data-subject-requests` (`SA, SUP`) creates a 30-day tracked request (`due_at = now() + interval '30 days'`).
   - `POST /admin/api/data-subject-requests/:id/execute` (`SA` + `StepUpFamily::RevealsExports`) runs deterministic blocker queries (open/unpaid jobs, active `disputes`, `on_hold` milestones, active chargebacks/legal holds). If blocked, transitions to `blocked` recording `blockers` JSONB; otherwise executes export (`async_zip` to `exports` bucket) or erasure (destroys per-user KMS-wrapped `user_dek_wrapped` crypto-shredding encrypted PII, scrubs `users.email`/`full_name`, and pseudonymizes actor display to `"Deleted user [short_hash]"` while preserving immutable `audit_events` and `ledger_entries`).

### 7.3 Dynamisia-Managed Shipping State Machine (`B.3.10`, `B.5.3`, `BKO-130..136`)

Brands and agencies **never** receive creator street addresses or phone numbers (`FD-03`, `BR-16`, `BKO-136`). Every physical-product job executes the deterministic `shipping_tasks` state machine (`crates/domain/src/shipping.rs`):

```mermaid
stateDiagram-v2
    [*] --> quote_needed : Creator confirms job (shipping_required = true, N-STF-16)
    quote_needed --> quote_ready : OPS saves quote (POST /shipping/tasks/:id/quote -> sends N-PAY-02 2/3 + S)
    quote_ready --> ready_to_ship : Payer funds 2/3 + shipping quote S (Stripe webhook -> T-02)
    ready_to_ship --> shipped : OPS marks shipped + tracking (PATCH /shipping/tasks/:id, N-CRT-21, N-BRD-19)
    shipped --> delivered : Creator "Mark received" OR OPS marks delivered (first wins, N-CRT-26, N-BRD-19)
    shipped --> incident : Lost / damaged / returned / customs (POST /incidents -> pauses job deadline)
    incident --> ready_to_ship : Replacement quoted & funded (or absorbed if Dynamisia error)
    incident --> cancelled : Job cancelled
    quote_needed --> cancelled : Job cancelled before ship
    quote_ready --> cancelled : Job cancelled before ship
    ready_to_ship --> cancelled : Job cancelled before ship (refunds S via T-08)
```

**Critical Engineering Invariants (`FD-04`, `FD-17`, `BKO-130..136`):**
1. **Zero-override pre-ship funding gate (`FD-04`, `BKO-132`, `B.9.2` v2.6):**
   - Until Operations saves the shipping quote (`POST /admin/api/shipping/tasks/:id/quote`, `BKO-API-124`), **no 2/3 payment request is sent** to the payer and the 72h 2/3 funding clock (`BKO-JOB-007`) does not start (`BKO-130a`).
   - `PATCH /admin/api/shipping/tasks/:id` with `status = "shipped"` checks `task.status == 'ready_to_ship'` AND `job.m2_milestone_state == 'funded'` AND `task.funded_at IS NOT NULL`. Any attempt to mark shipped before `2/3 + S` is funded returns **`409 Conflict` (`code = "shipping_not_funded"`) for ALL roles including `super_admin`** (`BKO-E2E-04`). No override column exists in `shipping_tasks`.
2. **Real carrier cost reconciliation without blocking creator approval (`FD-17`, `BKO-132a`):**
   - Let `S` = `quote_minor` collected at `2/3` (`T-02`) and `A` = `actual_cost_minor` (converted to campaign currency at live `fx_rates` when label is bought), `delta = A - S`:
   - **Case 1 (`delta != 0` recorded BEFORE final `1/3` is paid):**
     - `delta > 0` (shortfall): added as a `"Shipping adjustment"` line on the `3/3` payment request (`T-03` credits `shipping_prepaid` by `delta`).
     - `delta < 0` (overpayment): credited against the `3/3` payment request (`T-03`); if `|delta| > M3 + R(add_on)`, the net excess is automatically refunded (`T-08`).
   - **Case 2 (`delta != 0` or replacement shipment recorded AFTER final `1/3` is already paid):**
     - `delta > 0` (shortfall, unless `difference_handling == 'absorbed_dynamisia_error'`): creates a standalone `milestones` row with **`kind = 'shipping_adjustment'`** for `delta`, sends `N-PAY-01` to the payer, and posts journal **`T-18`** (`Dr processor_clearing / Cr shipping_prepaid`) when paid.
     - `delta < 0` (overpayment): issues an automatic Stripe refund (`N-PAY-08`) posting journal **`T-08`** (`Dr shipping_prepaid / Cr refunds_payable -> processor_clearing`).
     - **Non-blocking approval invariant (`BKO-132a`):** Standalone post-`3/3` `shipping_adjustment` milestones are **excluded** from the `Approve` button gate (`Section 7.4`) so late carrier invoices never delay deliverable approval or creator payout! If unpaid after `7 days`, `BKO-JOB-016` opens a Finance `staff_tasks` row and sets `workspaces.flagged = true`.
3. **Compile-time DTO isolation & 30-day address hiding (`BKO-135`, `BKO-136`):**
   - `creator_private_addresses` is a separate table (`B.9.2`) with zero FK projection into `BrandJobDto`, `BrandShippingTaskDto`, or `AdminShippingTaskListItemDto`. Even in `/admin/api/shipping/tasks`, destination fields are absent and fetched exclusively via `POST /admin/api/reveals` (`field_group = "shipping_destination"`), which closes automatically `30 days` after `jobs.completed_at` or `jobs.cancelled_at` (`BKO-JOB-023`).

### 7.4 Deliverables, 72h Review SLA & Approve-Releases-Payment Engine (`B.3.8`, `B.5.11`, `FD-01`, `FD-11`)

1. **Submission triggers `3/3` funding (`BR-01`, `BR-06`, `BKO-115a`):**
   - When a creator submits deliverables (`POST /api/v1/creator/jobs/:id/submissions`, `v1` or revision, including recurring cycles `CYC-004`), if final `1/3` (`M3 = B - M1 - M2`, plus `milestones.kind = 'usage_rights'` for `add_on` mode, plus any `extra_round` or pre-known shipping delta) is not yet `funded`, the system immediately sends **`N-PAY-04`** to the payer.
   - `BKO-JOB-010` sends reminders at `24h` and `48h` (`N-PAY-05`) and opens an Operations/Finance `staff_tasks` row + **`N-STF-09`** at `48h`.
2. **72-Hour Review Window & Strict No-Auto-Approve Invariant (`FD-11`, `DEC-04`, `XC-30`, `BKO-111..112`):**
   - `submissions.review_due_at = submitted_at + interval '72 hours'` (`brand_approval_window_hours = 72`).
   - `BKO-JOB-001` (every `5 min`) sends `N-BRD-05` at `-48h` and `-24h`. When `now() >= review_due_at` with no final decision:
     - Executes `config.approval_expiry_action`, whose PostgreSQL `CHECK` and Rust enum allow **only** `'escalate_to_admin'` (pilot locked default -> creates urgent `staff_tasks` row + sends **`N-STF-05`**) or `'send_reminder_only'` (sends `N-BRD-05` every `24h`, escalates at `+72h`).
     - `PUT /admin/api/config` attempting `approval_expiry_action = "auto_approve"` fails deserialization with **`422 Unprocessable Entity`** (`BKO-E2E-08`). **A review timeout NEVER approves assets and NEVER releases funds.**
3. **Atomic `Approve == Release` Transaction (`FD-01`, `BR-06`, `B.5.11`, `BKO-115d..f`):**
   - Customer `POST /api/v1/workspaces/:wid/submissions/:sid/approve` (and staff dispute full-release / `BKO-API-072` written-instruction release):
     1. Locks `jobs` and all `milestones` (`SELECT ... FOR UPDATE`).
     2. Verifies `M1`, `M2`, `M3`, `usage_rights` (if `add_on`), and any accepted `extra_round` are all `state == 'funded'` (`409 final_third_not_funded` if missing; UI button locked as `"Waiting for the final 1/3"`).
     3. Partial asset approval (`REV-005`) unlocks clean downloads for approved assets only and keeps `jobs.status = 'submitted_for_review'` with zero money movement.
     4. When **all** required assets are approved:
        - Checks if any milestone is `'on_hold'` / `'disputed'` (`BR-07`) or if the global payout circuit-breaker `reconciliation_blocked` (`Section 8.4`) is active.
        - **Normal path (unblocked):** Transitions `jobs.status = 'approved_and_released'`, sets `milestones.state = 'released'`, inserts `releases` (`type = 'job'`, `released_by = approving_user_id`, `gross_minor = B + R_addon`, `commission_minor`, `net_minor`), posts balanced journal **`T-05`**, and inserts transactional `outbox_messages` to: (a) execute Stripe Connect `Transfer` (`T-06` -> transitions `jobs.status = 'paid'` on webhook/success, or moves `manual_payouts.status = 'ready'` + `N-STF-12` for manual-bank creators, `MPO-008a`), (b) send combined `"Approved and paid"` notification (`N-CRT-11` + `N-CRT-13`), and (c) issue gapless platform invoice `DYN-YYYY-######` (`TAX-001`) + Stripe creator invoice (`TAX-002`).
        - **Blocked/failed transfer path (`B.5.11`):** Records asset approval and sets `jobs.status = 'approved_payment_pending'` (customer UI: `"Approved, payment on its way"`; note that the retired pre-v2.2 post-approval holding state is never used). Once the hold or reconciliation block clears, `BKO-JOB-010` automatically executes `T-05` + `T-06`.

### 7.5 Pre-Approval-Only Disputes Engine (`B.3.9`, `BKO-120..124`, `FD-02`, `BR-17`)

1. **Strict pre-approval gate & immediate freeze (`BKO-120`, `BKO-120a`):**
   - Opening a dispute (`POST /api/v1/workspaces/:wid/jobs/:jid/disputes` or creator equivalent) checks `jobs.status NOT IN ('approved_and_released', 'approved_payment_pending', 'paid', 'completed')`; if already approved, returns **`409 invalid_transition`** (`BKO-E2E-09`).
   - In the same transaction: sets every funded/pending milestone of the job to `state = 'on_hold'` (storing `state_before_hold`), pauses `deadline`/`review_due_at`, locks customer approve/fund/cancel actions, adds Operations to `thread_participants`, and emits `N-PAY-10` + `N-DSP-01`.
2. **Three-stage Separation-of-Duties Resolution (`BKO-122..124`):**
   - **Stage 1: Operations Proposal (`POST /admin/api/disputes/:id/proposals`, `BKO-API-056`, `SA | OPS`):**
     - Computes `held_minor = SUM(amount_minor)` over milestones of the job where `state_before_hold == 'funded'` (excluding `brand_fee`, which is campaign-level `BKO-123c`, and already-spent carrier shipping `BKO-123d`).
     - Enforces exact conservation of held funds: **`creator_gross_minor + refund_minor == held_minor`** (`422 amount_exceeds_funded` if `> held_minor`; `422 amounts_do_not_match_funded` if `< held_minor`).
     - Computes server-side `commission_minor = (settled_production_minor * commission_bps + 5000) / 10000` (0% commission on any settled usage-rights share, `BR-15`).
     - Sends `N-DSP-03` to brand and creator with a **72-hour** accept/contest window.
   - **Stage 2: Finance Confirmation (`POST /admin/api/disputes/:id/confirmations`, `BKO-API-012`, `SA | FIN` + `StepUpFamily::Money`):**
     - Enabled once both sides accept or 72h elapses without contest.
     - If `held_minor >= two_person_threshold_minor_by_currency[currency]`, inserts `approval_requests` (`type = 'dispute_outcome'`, `status = 'awaiting_second_approval'`) requiring a second distinct `FIN`/`SA` user via `BKO-API-014`; otherwise executes `T-07` / `T-08`, lifts holds, and sends `N-DSP-04`.
   - **Stage 3: Contested Appeal (`POST /admin/api/disputes/:id/second-review`, `BKO-API-058`):**
     - If either party contests within 72h, only a user holding `super_admin` OR (`operations` + `ExtraPermission::DisputeLead`) where **`caller.user_id != dispute.first_handler_id && caller.user_id != dispute.finance_confirmed_by`** (`BKO-014`, `BKO-E2E-10`) can issue the final platform binding decision, which then routes through Finance / 2P money execution if money moves.

### 7.6 Trust & Safety, Masking Aggregation & Under-18 HMAC Blocklist (`B.3.11`–`B.3.12`)

1. **Masking Case Grouping & Escalation (`BKO-140..146`, `B.5.4`, `BKO-JOB-017`):**
   - `crates/masking` replaces off-platform contact vectors (emails, 9+ digit phone numbers across international separators/spelled-out tokens, WhatsApp/Telegram/Signal/social handles & URLs) with **`"[contact hidden]"`** (`XC-48`).
   - Writes `masking_events` with `original_text_encrypted` (AES-256-GCM wrapped by `dyna-field-kek`) and attaches to the subject user's single open `safety_cases` row (creating one at `severity = 'low'` if none is open; closed cases are never reopened, `B.5.4`).
   - `BKO-JOB-017` (and inline ingestion check) elevates severity: `medium` (2 events in 7d or user report), `high` (`>= masking_flag_threshold` [3] in `masking_flag_window_days` [7] or fraud/harassment/minor report -> sends **`N-STF-18`**), `critical` (`users.confirmed_offence_count >= 3`, suspected minor, or money fraud -> sends **`N-STF-18`** and turns top-bar `Safety` pill red).
   - `POST /admin/api/safety/cases/:id/actions` (`BKO-API-011`): `dismiss` (does not increment `confirmed_offence_count`), `warn` (`+1` offence, `N-TS-03`), `restrict` (sets `users.messaging_restricted_until = now() + days`, blocking new threads/applications/posts while keeping active job threads open), `suspend` (puts unreleased milestones `on_hold` + holds unsent `manual_payouts`, `XC-50`), `propose_ban` (`TS` sets `status = 'ban_proposed'`), and `ban` (`SA` only + `StepUpFamily::DestructiveModeration` -> `status = 'closed_banned'`, revokes login, routes active jobs to `CAN-003`/`CAN-004`).

2. **Under-18 Cloud KMS HMAC Blocklist (`B.3.12`, `BKO-125..129`, `FD-21`, `XC-61`):**
   - Uses dedicated Cloud KMS MAC key **`KMS_KEY_HMAC`** (`projects/${PROJECT_ID}/locations/eur4/keyRings/dyna-keyring/cryptoKeys/dyna-under18-hmac`, purpose `MAC`, algorithm `HMAC_SHA256`, non-exportable hardware/software HSM key; raw pepper never leaves Cloud KMS!).
   - **Canonicalization before `MacSign` (`crates/domain/src/under18.rs`):**
     - *Email (`email_hmac`):* Unicode NFKC -> trim -> ASCII lowercase domain & local-part -> split `local@domain`. Canonicalize `googlemail.com` -> `gmail.com`. Strip `+.*` subaddress tag on all domains; additionally strip all `.` characters from `local` when domain is `gmail.com` (`BKO-E2E-17`). Call Cloud KMS `MacSign` over `"email:v1:" || canonical_email`.
     - *Phone (`phone_hmac`):* Parse via `phonenumber` crate -> format strict E.164 (`+351912345678`) -> KMS `MacSign` over `"phone:v1:" || e164`.
     - *Social Handle (`handle_hmac` in `under_18_blocklist_handles`):* Lowercase platform slug + `:` + NFKC trimmed lowercase handle stripped of leading `@` and trailing URL path slashes -> KMS `MacSign` over `"handle:v1:" || platform || ":" || clean_handle`.
   - **Zero plaintext & retention (`FD-21`, `BKO-128..129`):** `under_18_blocklist` stores **only** `BYTEA` HMAC digests and `retain_until DATE` (`dob_earliest_estimate + interval '19 years'` [18 + 1 year] when DOB range is recorded, else `CURRENT_DATE + interval '5 years'`). Checked synchronously on `POST /api/v1/auth/signup`, email change, phone save, and social link save: any match returns neutral `403` sign-up/update refusal, logs an audit event, and sends **`N-STF-23`** to `TS`. `BKO-JOB-023` purges rows where `retain_until < CURRENT_DATE`.

### 7.7 Comms, Broadcasts, Support Desk (No Pilot Rota) & Growth (`B.3.14`–`B.3.17`)

- **Thread Oversight & Whisper Notes (`BKO-170..172`):** `POST /admin/api/threads/:id/join` (`BKO-API-088`, `SA, OPS, SUP, TS, AM[scoped]`; `FIN` forbidden) inserts a customer-visible system message `"Dynamisia team joined the conversation"`. `POST /admin/api/threads/:id/messages` (`BKO-API-015`) with `is_internal_note = true` (allowed for all 6 roles including `FIN`, without joining) stores staff-only whisper notes physically excluded from customer SQL views, exports, notifications, and Dyna prompts.
- **Segmented Broadcasts (`BKO-173`, `BKO-API-089`, `BKO-API-016`):** `POST /broadcasts/preview` snapshots audience filter + `preview_count` + `preview_at`. `POST /broadcasts` requires `preview_at >= now() - interval '5 minutes'` (`409 preview_expired` after 5m, `BKO-E2E-21`), runs copy-hygiene validator (`Section 7.8`), requires a second distinct staff confirmation if `recipient_count > 500`, skips `email_suppressions`, and dispatches `N-BRC-01`.
- **Support Desk & 24h Pilot Coverage (`BKO-180..183`, `FD-08`):** Sorted by `first_reply_due_at = created_at + 24h` (`BR-13`). First `public == true` reply (`BKO-API-093`) stops the SLA clock (`is_internal_note` / `public == false` does **not** stop the clock, `BKO-E2E-20`). Per `FD-08`, no hourly rota UI is shown in the pilot (`support_shifts` & `BKO-API-097` remain dormant until P2); `BKO-JOB-027` sends the `09:00 UTC` daily open-ticket digest to both founders and `BKO-JOB-003` alerts all `support` + `super_admin` users at `20h` elapsed (`4h` pre-breach, `N-STF-08`) and hourly after `24h`.
- **Help Center CMS (`BKO-183`, `BKO-API-096`):** Enforces mandatory `audience` (`public | brands | agencies | creators | staff-only`) so creator articles never leak brand funding mechanics and Dyna RAG (`TEC-AI-8`) never retrieves `staff-only` articles for customers.

### 7.8 Configuration, Feature Flags, Live FX & Editable Product Text CMS (`B.3.18`, `B.3.22`–`B.3.23`)

1. **Versioned Config & One-Click Rollback (`BKO-210..213`, `BKO-API-018`, `BKO-API-106..108`):**
   - `PUT /admin/api/config` validates every `(key, value)` against strong Rust types (`ConfigKeySchema`), enforces `Owner == Money` restriction when caller is `FIN` without `SA`, writes incremented rows in `config_versions` linked to a new `config_releases` row, sends **`N-STF-19`** to all `super_admin`s, updates Valkey `cfg:active`, and publishes an invalidation message to Pub/Sub **`dyna-config-events`**.
   - Campaign fees and commissions are snapshotted onto `campaigns` and `milestones` at creation (`BR-05`), so config edits never mutate in-flight jobs (`BKO-E2E-18`).
2. **Live Market Exchange Rates (`FD-09`, `FD-18`, `BKO-262..263`, `BKO-JOB-029`):**
   - `BKO-JOB-029` runs every `60 minutes` (`fx_refresh_minutes = 60`), fetching live mid-market spot rates (primary commercial/institutional FX API with ECB/Stripe fallback) into `fx_rates(base_currency, quote_currency, rate_micros, fetched_at, as_of_date, source)`. Two consecutive failures alert `super_admin`s. Customer approximate local-currency labels (`CUR-004`) hide automatically if `now() - fetched_at > 24 hours` (`fx_max_age_hours`).
3. **Editable Product Text CMS & `< 5m` Pub/Sub Rollout (`FD-20`, `B.3.23`, `BKO-270..277`, `BKO-API-125..132`):**
   - **Zero hard-coded customer strings (`BKO-270`):** Customer UI, emails, notifications, status pills, option lists, and legal documents read keyed strings from `content_strings` + `content_string_versions`. CI runs `scripts/ci/check-hardcoded-copy.mjs` (TypeScript AST scanner) failing any PR that introduces unkeyed JSX text or template literals in `frontend/src/app/`.
   - **Deterministic Copy & Placeholder Validator (`crates/domain/src/copy_lint.rs`, `BKO-273`, `CPY-002..004`):**
     Before `POST /admin/api/content/releases` (`BKO-API-128`), `POST /admin/api/broadcasts`, or `POST /admin/api/help-articles` can publish, the server-side validator rejects (`422 copy_validation_failed`) any text that:
     1. Contains `U+2014` (em dash).
     2. Matches any word-boundary pattern in the protected copy-hygiene denylist: the banned third-party holding term and its inflections (`BR-02`), the banned ease adverbs (`CPY-002`), or the retired pre-v2.2 post-approval holding phrase (`CPY-004`).
     3. Adds, omits, or renames any `{placeholder}` declared in `content_strings.placeholders` (`BKO-E2E-30`), or references `{creator_legal_name}` on a customer surface (`BKO-036`).
     4. Exceeds `content_strings.max_length` or contains HTML outside allowlisted inline formatting (`<b>`, `<i>`, `<br>`, `<a href="...">` with safe scheme).
     5. Violates `do_not_translate = true` entries in `glossary_terms` (e.g. `"Dynamisia"`, `"Dyna"`, `"Dyna Stars"`).
   - **Two-person approval on `sensitive` keys (`BKO-273`, `CPY-026`):** If a release contains any `content_strings` row with `sensitive = true` (fee breakdowns, usage-rights terms, payment confirmation dialogs, legal summaries), `POST /admin/api/content/releases` sets `status = 'awaiting_second_approval'` and requires a second distinct `SA` or `OPS` user (`approver <> author`) to confirm before publishing (`BKO-E2E-30`).
   - **Sub-5-minute propagation (`BKO-272`, `BKO-JOB-030`):** Publishing writes immutable JSON bundles `/i18n/{locale}.r{release_number}.json` + `/i18n/manifest.json` (`Cache-Control: public, max-age=60`) to `static`, updates Valkey `cms:release`, and publishes `{ type: "content_release", release_number }` to Pub/Sub **`dyna-config-events`** so all `api`, `admin-api`, and `worker` instances hot-swap their in-memory template caches in `< 5 seconds` (well inside the `< 5 minutes` SLA, verified every 5m by `BKO-JOB-030`).

---

## 8. Double-Entry Ledger, Money Math & Automated Reconciliation (`B.4`, `BKO-150..168`)

### 8.1 Integer Money Math, 0% Rights Commission & Rounding (`B.4.1`, `B.4.2`, `BR-15`, `BR-19`)

All money calculations execute in `crates/domain/src/money.rs` using `i64` minor units (`i128` intermediate products to make overflow mathematically impossible) with **zero floating-point operations**:

```rust
pub struct JobDecomposition {
    pub m1_minor: i64,             // B / 3 (integer floor)
    pub m2_minor: i64,             // B / 3 (integer floor)
    pub m3_minor: i64,             // B - m1 - m2 (absorbs 1 or 2 remainder cents)
    pub production_base_minor: i64,// B (if add_on) or B - R (if included; requires R < B)
    pub rights_fee_minor: i64,     // R (0% commission in BOTH modes, BR-15 / FD-16)
    pub commission_minor: i64,     // (production_base_minor * c_bps + 5000) / 10_000 (half-up)
    pub creator_net_minor: i64,    // production_base_minor - commission_minor + rights_fee_minor
    pub payer_job_subtotal: i64,   // B + (if add_on { R } else { 0 }) + shipping_actual_minor
}
```

- **Zero commission on usage-rights fee (`BR-15`, `FD-16`):** Commission (`default 1500 bps = 15%`) applies **strictly** to `production_base_minor` (`P`). Never to `R`, campaign brand fee `F` (`2000` minor units in `EUR`, `USD`, or `GBP`), or shipping `S`.
  - *Verification fixture 1 (`add_on`):* `B = 30000`, `R = 10000` (`add_on`), `c_bps = 1500` -> `P = 30000`, `commission = 4500`, `creator_net = 35500`, payer job total before `F`/shipping = `40000` (`BKO-E2E-25`).
  - *Verification fixture 2 (`included`):* `B = 30000`, `R = 10000` (`included`), `c_bps = 1500` -> `P = 20000`, `commission = 3000`, `creator_net = 27000`, payer job total before `F`/shipping = `30000` (`BKO-E2E-26`).
- **Stripe fee absorption (`BR-19`, `FD-14`):** Payer charges and creator payouts are never reduced by Stripe processing fees; Stripe fees from `balance_transaction` webhooks post to expense account `5100` (`processor_fees`) via template `T-09`.

### 8.2 Complete 16-Account Chart of Accounts (`1100`..`5300`, `B.4.3`)

Every account is tracked strictly per ISO 4217 settlement currency (`EUR`, `USD`, `GBP`; plus manual-payout settlement currencies in `1200`/`5300`):

| Code | Account Slug (`ledger_entries.account`) | Classification | Normal Balance | Operational Meaning |
|---|---|---|---|---|
| `1100` | `processor_clearing` | Asset | Debit | Platform funds held in Dynamisia's Stripe balance |
| `1200` | `bank_operating` | Asset | Debit | Dynamisia corporate operating bank accounts (carriers, manual payouts, wire deposits) |
| `2100` | `payer_funds_held` | Liability | Credit | Funded milestones (`M1, M2, M3`), `add_on` usage-rights fees, and extra rounds held pending approval or refund |
| `2110` | `managed_fund_unallocated` | Liability | Credit | Prepaid workspace deposits held in Stripe, not yet allocated to a campaign (`FD-13`) |
| `2120` | `managed_fund_allocated` | Liability | Credit | Workspace managed-fund balance earmarked to a campaign, not yet drawn into milestones |
| `2200` | `brand_fee_deferred` | Liability | Credit | Campaign flat fee (`F = 2000`) collected at publish, refundable until the first job reaches `In production` (`B.4.6`) |
| `2300` | `creator_payable` | Liability | Credit | Creator net released on approval (or settlement), awaiting Stripe Connect transfer or manual bank payout |
| `2310` | `manual_payout_clearing` | Liability | Credit | Manual bank payouts recorded as `sent`, awaiting bank settlement confirmation |
| `2400` | `refunds_payable` | Liability | Credit | Refunds decided (automatic `PAY-040` or staff/dispute), awaiting Stripe refund or wire settlement |
| `2500` | `shipping_prepaid` | Liability | Credit | Shipping quotes (`2/3`) and positive adjustments (`3/3` or `T-18`) collected from brand, carrier not yet paid |
| `4100` | `platform_fee_revenue` | Revenue | Credit | Recognised campaign flat brand fees (recognised once first job enters `In production`) |
| `4200` | `platform_commission_revenue` | Revenue | Credit | Recognised platform commission on job releases, settlements, extra rounds, rights extensions, and Shop sales |
| `5100` | `processor_fees` | Expense | Debit | Stripe processing fees and manual wire bank fees absorbed by Dynamisia (`BR-19`, `FD-14`) |
| `5200` | `shipping_cost_absorbed` | Expense | Debit | Shipping overruns or replacement shipments paid by Dynamisia solely when Dynamisia caused the error (`FD-17`) |
| `5250` | `chargeback_losses` | Expense | Debit | Card chargebacks lost after creator funds were already released (`PAY-042`) |
| `5300` | `fx_difference` | Expense / Revenue | Either | Realised FX conversion differences on cross-currency manual payouts and carrier invoices |

### 8.3 Journal Entry Templates (`T-01`..`T-18` & `T-99`, `B.4.4`)

Every money event writes an immutable `entry_group_id` (`UUIDv7`) in `ledger_entries`. A PostgreSQL `DEFERRABLE INITIALLY DEFERRED` constraint trigger (`trg_ledger_group_balanced`, `Section 12.2`) verifies at `COMMIT` that **`SUM(debit) == SUM(credit)` per `(entry_group_id, currency)`**:

| Template | Triggering Domain Event | Debit Lines (`account_code` / slug) | Credit Lines (`account_code` / slug) |
|---|---|---|---|
| **`T-01`** | Campaign publish: `1/3` (`Σ M1`) + brand fee `F` paid | `1100 processor_clearing`: `Σ M1 + F` | `2100 payer_funds_held`: `Σ M1`<br>`2200 brand_fee_deferred`: `F` |
| **`T-02`** | `2/3` (`M2`) + shipping quote `S` paid | `1100 processor_clearing`: `M2 + S` | `2100 payer_funds_held`: `M2`<br>`2500 shipping_prepaid`: `S` |
| **`T-03`** | Final `1/3` (`M3`) + `R(add_on)` + pre-known shipping `adj` paid | `1100 processor_clearing`: `M3 + R_addon + adj` *(if `adj < 0`, lowers cash collected & debits `2500 shipping_prepaid` by `\|adj\|`)* | `2100 payer_funds_held`: `M3 + R_addon`<br>`2500 shipping_prepaid`: `adj` *(when `adj > 0`)* |
| **`T-04`** | First job of campaign enters `In production` | `2200 brand_fee_deferred`: `F` | `4100 platform_fee_revenue`: `F` |
| **`T-05`** | **Brand approves all assets = Release (`FD-01`)** | `2100 payer_funds_held`: `B + R_addon` | `2300 creator_payable`: `net`<br>`4200 platform_commission_revenue`: `commission` |
| **`T-06`** | Stripe Connect `Transfer` to creator succeeds | `2300 creator_payable`: `net` | `1100 processor_clearing`: `net` |
| **`T-07`** | Dispute / cancellation settlement confirmed (`held = gross + refund`) | `2100 payer_funds_held`: `held` | `2300 creator_payable`: `gross - comm`<br>`4200 platform_commission_revenue`: `comm`<br>`2400 refunds_payable`: `refund` |
| **`T-08`** | Refund decided (`T-08a`) and settled (`T-08b`) | *Decided:* `2100 payer_funds_held` (or `2200` / `2500`): `amt`<br>*Settled:* `2400 refunds_payable`: `amt` | *Decided:* `2400 refunds_payable`: `amt`<br>*Settled:* `1100 processor_clearing` (or `1200`): `amt` |
| **`T-09`** | Stripe processing fee recorded | `5100 processor_fees`: `fee` | `1100 processor_clearing`: `fee` |
| **`T-10`** | Managed-fund deposit received in Stripe (`FD-13`) | `1100 processor_clearing`: `dep` | `2110 managed_fund_unallocated`: `dep` |
| **`T-11`** | Managed-fund campaign allocation (`T-11`) & milestone draw (`T-11b`) | *Alloc:* `2110 managed_fund_unallocated`: `alloc`<br>*Draw:* `2120 managed_fund_allocated`: `draw` | *Alloc:* `2120 managed_fund_allocated`: `alloc`<br>*Draw:* `2100 payer_funds_held` (or `2200` / `2500`): `draw` |
| **`T-12`** | Unused managed-fund balance refund | `2110 managed_fund_unallocated`: `amt` | `2400 refunds_payable`: `amt` *(followed by `T-08b`)* |
| **`T-13`** | Carrier invoice paid | `2500 shipping_prepaid`: `covered_amt`<br>`5200 shipping_cost_absorbed`: `dyna_err_amt` *(0 unless Dynamisia caused error)* | `1200 bank_operating`: `actual_cost` |
| **`T-14`** | Manual bank payout recorded `sent` (`T-14a`) & settled (`T-14b`) | *Sent:* `2300 creator_payable`: `net`<br>*Settled:* `2310 manual_payout_clearing`: `net` + `5100 processor_fees`: `wire_fee` (+ `5300` FX loss) | *Sent:* `2310 manual_payout_clearing`: `net`<br>*Settled:* `1200 bank_operating`: `bank_debit` (+ `5300` FX gain) |
| **`T-15`** | Stripe balance sweep/payout to Dynamisia bank | `1200 bank_operating`: `amt` | `1100 processor_clearing`: `amt` |
| **`T-16`** | Card chargeback lost post-release (`PAY-042`) | `5250 chargeback_losses`: `amt + dispute_fee` | `1100 processor_clearing`: `amt + dispute_fee` |
| **`T-17`** | Creator Shop sale paid (`T-17a`) & 14-day release (`T-17b`) | *Sale:* `1100 processor_clearing`: `price`<br>*14d:* `2100 payer_funds_held`: `price` | *Sale:* `2100 payer_funds_held`: `price`<br>*14d:* `2300 creator_payable`: `net` + `4200 platform_commission_revenue`: `comm` |
| **`T-18`** | **Post-`3/3` standalone shipping shortfall collected (`BKO-132a`)** | `1100 processor_clearing`: `adj` | `2500 shipping_prepaid`: `adj` |
| **`T-99`** | Append-only ledger correction (`FIN`/`SA`, `SU`, `2P`) | Exact mirror swap (Cr -> Dr) of `correction_of_group_id`, followed by new replacement group | Exact mirror swap (Dr -> Cr) of `correction_of_group_id` |

### 8.4 All 9 Automated Reconciliation Checks & Payout Circuit-Breaker (`B.4.7`, `BKO-152`, `BKO-JOB-004`)

Executed hourly by `BKO-JOB-004` (`reconcile-payments`, plus daily full cut-off against Stripe's Balance Transactions API and on-demand via `GET /admin/api/finance/reconciliation`, `BKO-API-013`). Every check runs **per currency**:

| Check | Invariant Verified (SQL + Stripe State) | Failure Granularity (`ref_type`) |
|---|---|---|
| **`R-01`** | **Entry-group balance:** Every `(entry_group_id, currency)` in `ledger_entries` has `SUM(debit) - SUM(credit) == 0` and `COUNT(*) >= 2`. | `entry_group` |
| **`R-02`** | **Milestone liability parity:** Per job & currency, net credit balance of `2100 payer_funds_held` == `SUM(amount_minor - refunded_amount_minor - settled_amount_minor)` of `milestones` in `('funded', 'on_hold')` not yet released (`BKO-E2E-15`). | `job` |
| **`R-03`** | **Creator payable parity:** Per creator & currency, net credit balance of `2300 creator_payable` == `SUM(releases.net_minor WHERE status IN ('pending','failed') AND manual_payout_id IS NULL)` + `SUM(manual_payouts.net_amount_minor WHERE status = 'ready')`. | `creator` |
| **`R-04`** | **Stripe processor clearing parity:** Per currency, net debit balance of `1100 processor_clearing` == Stripe Balance (`available + pending`) at the exact webhook/balance-transaction cut-off timestamp. | `stripe_balance` |
| **`R-05`** | **Revenue-to-invoice parity:** Per period & currency, net credit of `4100 + 4200` == `SUM(invoice_lines.amount_minor WHERE kind IN ('brand_fee','commission'))` minus credit notes (`DYN-CN-YYYY-######`). | `period_currency` |
| **`R-06`** | **Creator Wallet parity:** Every creator's Wallet projection (`released_total`, `pending_release_total`, `paid_out_total` per currency) equals the exact ledger-derived totals for that creator. | `creator_wallet` |
| **`R-07`** | **Payer isolation integrity (`[G3]`):** Milestones of `payer_type = 'agency'` campaigns are funded exclusively by `payments` with `payer_type = 'agency'` and matching `agency_id`; `payer_type = 'brand'` exclusively by that `workspace_id` or its own `managed_fund_allocations`. | `payment_milestone` |
| **`R-08`** | **Managed funds & shipping prepaid parity:** Per workspace, `2110 + 2120` == `deposits - draws - refunds`; per `shipping_tasks` row, `2500 shipping_prepaid` == `collected_shipping - carrier_paid_from_prepaid` and is **never `< 0`** (`BKO-E2E-33`). | `workspace` / `shipping_task` |
| **`R-09`** | **Approval-release 1:1 parity (`FD-01`):** Every job in `'approved_and_released'` or `'paid'` has **exactly one** job `releases` row; zero `releases` rows exist without either an all-assets approval decision, a confirmed dispute/cancellation settlement, or an audited written-instruction release (`BKO-E2E-08`). | `job` |

**Automatic Payout Circuit-Breaker (`BKO-152`, `BKO-E2E-15`):**
- If `discrepancy_count > 0` on any check `R-01..R-09`:
  1. Inserts `reconciliation_runs` (`balanced = false`, `discrepancy_count = k`) and `k` open rows in `reconciliation_failures`.
  2. Atomically sets Valkey `circuit:reconciliation_blocked = 1` (and DB state checked by `payments` crate).
  3. Dispatches P0 alert (Cloud Monitoring push + email) and **`N-STF-10`** immediately to all `FIN` and `SA` users, and turns the top-bar `Ledger` pill and Finance banner red.
  4. **Blocks outgoing money:** Outgoing Stripe Connect transfers (`T-06`), `POST /admin/api/transfers/:id/retry`, `POST /admin/api/manual-payouts/:id/record`, and `POST /admin/api/refunds` immediately return **`409 Conflict` (`code = "reconciliation_blocked"`)** (customer deliverable approvals record `'approved_payment_pending'` without losing the creative decision).
  5. Unblocks **only** when Finance posts any required `T-99` / webhook-replay fix, resolves every open `reconciliation_failures` row with an `audit_reason` (`POST /admin/api/finance/reconciliation/failures/:id/resolve`, `BKO-API-068`), AND a fresh reconciliation run returns `discrepancy_count == 0`.

---

## 9. 510-Metric Analytics Engine & Founders' Daily Pilot Review (`B.6`, `BKO-250..281`)

### 9.1 510-Metric Registry, Read-Replica Execution & Materialized Views (`B.6.1`–`B.6.3`)

1. **Master Catalogue Seed (`docs/dynamisia_metric_catalogue_510.xlsx` -> `metric_definitions`, `FD-22`, `FD-23`, `BKO-250`):**
   - `docs/dynamisia_metric_catalogue_510.xlsx` (`Catalogue` sheet: 510 rows; `Daily pilot review` sheet: 50 rows; `Summary` sheet) is the **authoritative master** for `metric_definitions`. Because P0 requires the 50 daily pilot review metrics and customer-facing metrics (`FD-23`, `B.13`), `dynamisia migrate` / `dynamisia seed-metrics` loads all **510 metrics** (`catalogue_id` `M-001` to `M-510`, `metric_key` PK) in **P0** (with pilot metrics `live` and later-phase metrics `draft`), while `/admin/analytics` opens the full explorer in **P1** (`FD-22`).
   - **11 canonical domains** (matching Excel Col `D` -> snake_case `domain`):
     `Liquidity` (`liquidity`, 48: 39 pilot, 9 after pilot, 0 when feature exists, 7 daily), `Creative results` (`creative_results`, 46: 28 / 15 / 3, 5 daily), `Retention and economics` (`retention_and_economics`, 46: 19 / 21 / 6, 1 daily), `Matching` (`matching`, 48: 30 / 15 / 3, 3 daily), `Brands` (`brands`, 48: 32 / 15 / 1, 5 daily), `Creators` (`creators`, 50: 45 / 4 / 1, 5 daily), `Production and review SLA` (`production_and_review_sla`, 48: 44 / 4 / 0, 7 daily), `Money` (`money`, 56: 52 / 4 / 0, 6 daily), `Content performance` (`content_performance`, 36: 29 / 7 / 0, 6 daily), `Funnel drop-offs` (`funnel_drop_offs`, 42: 36 / 5 / 1, 0 daily), and `Community, AI, Safety and Support` (`community_ai_safety_and_support`, 42: 28 / 9 / 5, 5 daily) -> **382 `pilot` (`status = 'live'`)**, **108 `after_pilot` (`status = 'draft'`)**, **20 `when_the_feature_exists` (`status = 'draft'`)**.
   - **Deterministic Excel-to-PostgreSQL normalization (`dynamisia seed-metrics`):**
     - `ID` (Col A) -> `catalogue_id` (`M-001`..`M-510`); `Key` (Col B) -> `metric_key` PK (includes 3 digit-prefixed slugs: `60_day_repeat_rate`, `2_3_funding_time_after_confirmation`, `2_3_funding_overdue`, all valid `TEXT` keys and valid view suffixes under `v_kpi_*`); `Metric` (Col C) -> `name`; `Definition` (Col E) -> `definition` (`formula_text` is optional/nullable and seeds as `NULL`).
     - `Unit` (Col F) -> exact 8 tokens (`%`, `count`, `money`, `hours`, `ratio`, `days`, `score`, `seconds`); `Grain` (Col G) -> `live` (21), `day` (221), `week` (268) (`month` reserved per `BKO-250`); `Phase` (Col H) -> `Pilot` -> `pilot`, `After pilot` -> `after_pilot`, `When the feature exists` -> `when_the_feature_exists`; `Source` (Col M) -> `North-Star (B.6.1)` -> `north_star` (7), `Main 27.1 KPI` -> `main_kpi` (20), `Catalogue` -> `catalogue` (483); `Status at launch` (Col N) -> `live` (382) or `draft` (128).
     - `Owner role` (Col I) -> exact 6 roles (`super_admin`, `operations`, `finance`, `support`, `trust_safety`, `account_manager`). `Visible to (staff)` (Col J) -> split on `,`, strip parenthetical scope annotations (`(own workspaces)`, `(support metrics)`, `(safety metrics)`), store canonical role slugs in `visibility_roles TEXT[]`. `Allowed filters` (Col K) -> split on `,`, lowercase and replace spaces with `_` into `allowed_filters TEXT[]` (subset of `date_range`, `country`, `currency`, `niche`, `objective`, `campaign_type`, `payer_type`, `budget_mode`, `workspace_size`).
     - `Daily pilot review group` (Col O) -> `1 Brands` -> `1_brands` .. `8 Trust and support` -> `8_trust_support` (50 rows; `NULL` on 460). `Better when` (Col Q) -> `Higher` -> `higher` (291), `Lower` -> `lower` (164), `Monitor` -> `monitor` (55).
     - `Target` (Col P) -> stored verbatim in `target_label TEXT` (53 non-null rows: 50 daily + 3 non-daily `M-301`, `M-386`, `M-394`) and parsed into `target NUMERIC(18,4)` for the 14 numeric targets (`12` daily + `2` non-daily `M-386`, `M-394`: leading `>`/`<` stripped, e.g. `> 80%` -> `80`, `< 48 h` -> `48`, `100% (MNG-002)` -> `100`, `0` -> `0`); `"Set by founders"` (38 daily rows), `"Monitor (48 h to 7 days promise)"` (`M-301`), and blanks seed `target = NULL` (evaluated as `status = 'monitor'` until Super admin sets targets via `BKO-API-135`). `amber_threshold` and `red_threshold` are not columns in the master Excel and seed as `NULL` (editable via `BKO-API-135`, `BKO-279`; when a numeric `target` exists with `NULL` thresholds, status evaluates `green` when meeting `target` per `direction` and `target_label` operator, `red` otherwise).
     - `Also shown to customers` (Col R) -> `Staff only` -> `staff_only` (470), `Brand (own workspace)` -> `brand` (19), `Creator (own work)` -> `creator` (13), `Brand (own workspace) and creator (own work, results the brand shares)` -> `both` (8). Totals: **27 Brand metrics** (26 `live` in pilot; `M-406` `median_roas` is `after_pilot` / `draft` in the master Excel) and **21 Creator metrics** (all 21 `live` in pilot).
   - **Single SQL source of truth (`B.6.2`):** Every row in `metric_definitions` maps 1:1 to `sql_view_name = 'v_kpi_' || metric_key` in `backend/migrations/` (510 views). For `M-048` (`active_campaigns`), `v_kpi_active_campaigns` selects directly from `v_active_campaigns` (`B.6.2`) so the KPI card, status chart, analytics explorer, and exports share one query. Customer `Insights` (27 brand metrics) and creator `My stats` (21 creator metrics, `Part 27.5`) read the same `v_kpi_*` views scoped to the caller's workspace or creator ID, preventing metric drift.
2. **Read-Replica Routing & `metrics-refresh` (`BKO-251`, `BKO-JOB-025`):**
   - `admin-api` routes `BKO-API-117..119` (`/admin/api/metrics/*`) and `BKO-API-136` (`/admin/api/content-results`) exclusively to the Cloud SQL read replica pool (`dyna-pg-replica`, PostgreSQL role `readonly`, `SET LOCAL default_transaction_read_only = on; SET LOCAL statement_timeout = '15s'`), isolating transactional `dyna-pg` CPU/IO from multi-month time-series scans.
   - `BKO-JOB-025` (`metrics-refresh`, every `15 min`) executes `REFRESH MATERIALIZED VIEW CONCURRENTLY mv_overview_kpis, mv_campaign_risk_badges, mv_north_star_gates` so `/admin` (`BKO-040`) loads in `< 80ms`.
   - **Optional BigQuery Sink (`B.11.1`, `BKO-251`):** Nightly batch export (`bigquery-export`, gated by `ANALYTICS_BQ_ENABLED`) streams `product_events` (pseudonymised, 25-month retention), `ledger_entries`, and `pilot_daily_snapshots` to EU dataset `${PROJECT_ID}:dyna_analytics_eu` (`location = EU`) for long-horizon cohort analysis without changing `/admin/api/metrics/*` contracts.
3. **Data-Driven RBAC, Scoping & Small-Sample Guard (`BKO-250`, `BKO-252..254`):**
   - Metric authorization is strictly data-driven from `metric_definitions.visibility_roles` (`caller_role = ANY(visibility_roles)`), seeded from Excel Col `J`: `SA`/`OPS`/`FIN` see all **510** metrics; `AM` sees **186** metrics across 7 domains (23 in daily pilot review) with every query strictly scoped to `WHERE workspace_id = ANY($am_workspace_ids)`; `TS` sees **18** safety metrics across 5 domains (2 in `8_trust_support`); `SUP` sees **15** support metrics across 4 domains (2 in `8_trust_support`).
   - Any series point or breakdown bucket where `sample_size < 5` sets `"small_sample": true` (`BKO-254`) so the UI badges `"small sample"` and suppresses comparative ranking (`BKO-258`).

### 9.2 Founders' Daily Pilot Review (`/admin` **Today** Tab, `FD-23`, `B.6.4`, `BKO-255..281`)

1. **8-Group, 50-Metric Architecture (`BKO-255`, `BKO-257`):**
   - Active as default landing tab on `/admin` whenever `CURRENT_DATE BETWEEN config.pilot_start_date AND config.pilot_end_date` (`Live` tab preserves real-time work queues `BKO-040`).
   - Renders the **50 daily catalogue metrics** (`metric_definitions.daily_review_group IS NOT NULL`, verified 1:1 against the `Daily pilot review` sheet of `docs/dynamisia_metric_catalogue_510.xlsx`) ordered into **8 operational groups**:
     1. `1_brands` (**7** metrics: *Are brands coming and launching?*)
     2. `2_creators` (**6** metrics: *Are creators joining and ready?*)
     3. `3_matching` (**8** metrics: *Are we matching fast?*)
     4. `4_production` (**6** metrics: *Is work on time?*)
     5. `5_quality` (**5** metrics: *Is the work good?*)
     6. `6_content_performance` (**6** metrics: *Is the content performing for brands?*: fed by `asset_publications` & `asset_results`, `Part 12.3`)
     7. `7_money` (**7** metrics: *Does the money work and reconcile?*)
     8. `8_trust_support` (**5** metrics: *Are safety and support healthy?*)
   - Each row displays: `yesterday`, `last_7d`, `pilot_to_date`, `target_label` / `target`, RAG status (`green | amber | red | monitor`), `delta_vs_prev_7d`, sparkline since `pilot_start_date`, and deep-link to `/admin/analytics?metric=<metric_key>`. The 38 daily metrics seeded with `target_label = 'Set by founders'` (`target IS NULL`) render `monitor` until a `super_admin` configures numeric targets via `BKO-API-135` (`BKO-279`).
2. **`pilot-daily-snapshot` Schedule & Rolling 7-Day Backfill (`BKO-JOB-031`, `BKO-256`, `BKO-278`):**
   - **Snapshot compute (`06:05 UTC` daily via Cloud Scheduler -> `pilot-daily-snapshot`):** Runs at `06:05 UTC` so all 50 metrics for `CURRENT_DATE - 1` plus the **7-day rolling backfill** (`CURRENT_DATE - 7 .. CURRENT_DATE - 1`, capturing late-arriving `asset_results` CSV imports and refunds) finish well before **`06:30 Europe/Lisbon`** across both WET (`UTC+0`) and WEST (`UTC+1`).
   - Upserts into `pilot_daily_snapshots` using PostgreSQL 16 `UNIQUE NULLS NOT DISTINCT (snapshot_date, metric_key, currency)` (`ON CONFLICT (snapshot_date, metric_key, currency) DO UPDATE ...`). Any metric query error writes `status = 'not_computed'` without aborting the other 49 metrics and alerts `super_admin`s.
   - Computes deterministic `"What's working / What isn't"` segments (`sample_size >= 5` across format, hook variant, objective, niche, creator skill level, platform, placement) and `"Stuck now"` oldest queue items (including publications whose 7d/30d `asset_results` checkpoints from `BKO-JOB-032` are `> 3 days` overdue, `BKO-280`).
   - **Morning Digest (`07:30 Europe/Lisbon` via Cloud Scheduler `timeZone = "Europe/Lisbon"`):** Dispatches **`N-STF-25`** email + in-app notification to both `super_admin` founders (and opted-in staff) summarizing red/amber metrics, `"Stuck now"` blockers, and open actions due today (`BKO-E2E-34`). On Mondays, auto-inserts the `weekly_summary` entry into `pilot_review_entries`.
3. **Idempotent Review Log & Pilot End Report (`BKO-259`, `BKO-281`, `BKO-API-133..137`):**
   - `pilot_review_entries` stores founder `note`, `decision`, `action` (with `owner_staff_id`, `due_date`, `status = 'open' | 'done'`, carrying over across days until `'done'`), `reviewed`, and `weekly_summary`. A partial unique index `UNIQUE (entry_date, kind) WHERE kind IN ('reviewed', 'weekly_summary')` guarantees idempotency on double-clicks (`I-04`).
   - `GET /admin/api/pilot/report/export` (`BKO-API-137`) renders a Typst PDF containing all `B.6.1` Pilot Success Gate results, all 50 daily metric trajectories, top/bottom creative segments, and the complete founder decision log.

---

## 10. Complete Back Office API Catalogue (`BKO-API-001..137`)

All Back Office HTTP endpoints are mounted under base path **`/admin/api`** on `admin-api` (`https://admin.<domain>/admin/api`), versioned via header `Dynamisia-Api-Version: 2026-11-22`, returning `application/json` on success and RFC 9457 `application/problem+json` on error (`B.7.1`).

**Legend:**
- **Roles:** `SA` = `super_admin`, `OPS` = `operations`, `FIN` = `finance`, `SUP` = `support`, `TS` = `trust_safety`, `AM` = `account_manager` (`[A]` = strictly scoped to assigned workspaces/agencies per `Section 4.2`). `(R)` = read-only with 8-group field redaction (`Section 4.3`); `(M)` = masked text only.
- **SU (Step-Up Family, `10m` TTL):** `-` (none), `money`, `roles_security`, `reveals_exports`, `destructive_moderation`, `config_content`.
- **2P (Two-Person Rule):** `2P` = creates `approval_requests` (`202 awaiting_second_approval`) at or above `two_person_threshold_minor_by_currency` (`EUR 100000`, `USD 110000`, `GBP 90000`) or for `sensitive` CMS strings (`2P-CMS`).
- **Row:** Exact row number in `dynamisia_back_office_spec_v2.6.md` Section `B.1.3` (`Appendix F` parity: **137 endpoints, 0 mismatches**).

### 10.1 Session Bootstrap Endpoints (`BKO-AUTH-001..004`)

| ID | Method & Path | Auth / CSRF / Reason | Purpose & Notes |
|---|---|---|---|
| `BKO-AUTH-001` | `POST /admin/api/auth/login` | `Bearer <Firebase ID Token with TOTP>` (reCAPTCHA Enterprise; exempt from CSRF & `X-Audit-Reason`) | Verifies `account_type = 'staff'`, `firebase.sign_in_second_factor == 'totp'`, lockout & device fingerprint; issues `__Host-dyna_admin_sid` (`8h` max / `45m` idle) + `csrf_token`. |
| `BKO-AUTH-002` | `POST /admin/api/auth/logout` | Cookie + `X-CSRF-Token` (exempt from `X-Audit-Reason`) | Revokes `user_sessions` row, deletes Valkey `admin_ses:*`, terminates active `impersonation_sessions`, clears cookie, logs `staff.auth.logout`. |
| `BKO-AUTH-003` | `POST /admin/api/auth/keepalive` | Cookie + `X-CSRF-Token` (exempt from `X-Audit-Reason`) | Explicit 40m idle-modal `"Stay signed in"` heartbeat; resets `45m` idle timer without extending `8h` absolute TTL (`204 No Content`). |
| `BKO-AUTH-004` | `POST /admin/api/presence` | Cookie + `X-CSRF-Token` (exempt from `X-Audit-Reason`) | Drawer presence ping (`45s` Valkey TTL) for `"Being viewed by [name]"` (`BKO-034`). |

### 10.2 Numbered Operational Catalogue (`BKO-API-001` to `BKO-API-137`)

| ID | Method & Path (under `/admin/api`) | Allowed Roles | SU | 2P | Row | Request, Response & Redaction Contract Notes |
|---|---|---|---|---|---|---|
| `BKO-API-001` | `GET /overview/north-star` | All staff (`AM[A]`, `SUP`/`TS` scoped) | - | - | 1 | Gate tracker (6 cards), live queue counts, KPI cards (`mv_overview_kpis`), reconciliation banner state. |
| `BKO-API-002` | `GET /matching/queue` | `SA, OPS`; `SUP, TS (R)`; `AM[A] (R)` | - | - | 2 | `?tab=managed\|applied\|invited\|replacement`, cursor pagination; sorted by `deadline ASC, waiting_sec DESC`. |
| `BKO-API-003` | `GET /matching/campaigns/:id/candidates` | `SA, OPS` | - | - | 3 | Hard-filtered candidates (`Section 7.1`); **zero numeric score**; socials `null` until revealed; includes computed `R` & mode. |
| `BKO-API-004` | `POST /matching/decisions` | `SA, OPS` | - | - | 3 | `Idempotency-Key` + `If-Match`. Approve/decline (`applied`/`invited`); locks live-FX `R` (`409 usage_rights_exceeds_budget` if `included` & `R >= B`); alias `/matching/decide` kept 1 release. |
| `BKO-API-005` | `POST /creators/:id/verification` | `SA, OPS` | - | - | 4 | `If-Match`. `approve \| request_changes \| reject`; enforces 6-item checklist (`BKO-071`); `under_18` triggers `BKO-127`. |
| `BKO-API-006` | `POST /workspaces/:id/fund-deposits` | `SA, FIN` | `money` | `2P` | 33 | Gated by `feature_managed_funds`. Records Stripe invoice or bank-wire deposit + proof (`T-10`, `N-PAY-09`). |
| `BKO-API-007` | `POST /workspaces/:id/allocations` | `SA, FIN, AM[A]` | - | - | 34 | Gated by `feature_managed_funds`. Allocates unallocated deposit to campaign (`T-11`). |
| `BKO-API-008` | `GET /shipping/tasks` | `SA, OPS`; `FIN (R, costs)`; `SUP (R)`; `AM[A] (R)` | - | - | 24 | **Never** includes street address or phone keys; costs redacted for `SUP`. |
| `BKO-API-009` | `PATCH /shipping/tasks/:id` | `SA, OPS` | - | - | 24 | `If-Match`. Transitions `ready_to_ship -> shipped` (`409 shipping_not_funded` before `2/3 + S`), `delivered`, `cancelled`; records `actual_cost_minor` (`BKO-132a`). |
| `BKO-API-010` | `GET /safety/cases` | `SA, TS`; `OPS, SUP (M)` | - | - | 25 | Masked message body by default; unmasked `original_body` only via `BKO-API-021` (`SA, TS`). |
| `BKO-API-011` | `POST /safety/cases/:id/actions` | `SA, TS` (`ban`: `SA` only) | `destructive_moderation` on `ban` | - | 26, 27 | `dismiss \| warn \| restrict \| suspend \| propose_ban \| ban` (`FD-21`); increments `confirmed_offence_count` on `warn+`. |
| `BKO-API-012` | `POST /disputes/:id/confirmations` | `SA, FIN` | `money` | `2P` | 22 | Confirms money outcome of accepted/uncontested dispute proposal (`T-07`/`T-08`, `N-DSP-04`). |
| `BKO-API-013` | `GET /finance/reconciliation` | `SA, FIN` | - | - | 35 | Returns latest or `?run=true` on-demand execution of checks `R-01..R-09` (`Section 8.4`). |
| `BKO-API-014` | `POST /approval-requests/:id/approve` | `SA, FIN` | `money` | - | 31 | Enforces `approved_by <> created_by` (`403 self_approval_forbidden`); executes immutable `payload`. |
| `BKO-API-015` | `POST /threads/:id/messages` | `SA, OPS, SUP, TS, AM[A]`; `FIN` (`is_internal_note=true` only) | - | - | 36, 37 | Public reply requires prior `BKO-API-088` join; internal whisper note requires no join (`B-03.2`). |
| `BKO-API-016` | `POST /broadcasts` | `SA, OPS` | - | `>500` 2nd staff | 61 | Requires preview `< 5m` old (`BKO-API-089`), copy-lint pass, and `Idempotency-Key`; sends `N-BRC-01`. |
| `BKO-API-017` | `POST /impersonations` | `SA, OPS, SUP, TS` | `roles_security` | - | 48 | Mints 30m read-only `"View as"` capability token (`brand_user`/`creator` only; `403` on `staff`). |
| `BKO-API-018` | `PUT /config` | `SA`; `FIN` (Money keys only) | `config_content` | - | 49 | Creates `config_releases` + `config_versions`, publishes `dyna-config-events`, sends `N-STF-19`. |
| `BKO-API-019` | `POST /auth/step-up` | All staff | - | - | Session | Verifies live TOTP/WebAuthn assertion; grants `10m` `step_up_until` for one `StepUpFamily`. |
| `BKO-API-020` | `GET /me` | All staff | - | - | Session | Staff profile, active roles, `extra_permissions`, `am_scope`, `csrf_token`, `step_up_grants`, `expires_at`, `environment`. |
| `BKO-API-021` | `POST /reveals` | Per `B.1.6` (`Section 4.3`) | `reveals_exports` on `bank_details` | - | Reveal | KMS decrypts field group (`5m` TTL reuse), writes `sensitive_reveals` + `audit_events`, surfaces `BKO-026` notice unless T&S-suppressed. |
| `BKO-API-022` | `POST /matching/decisions/:id/undo` | `SA, OPS` | - | - | 3 | Reverses decision within `15m` if unopened/unacted (`BKO-068`). |
| `BKO-API-023` | `POST /campaigns/:id/managed-shortlist/items` | `SA, OPS` | - | - | 3 | Runs all `BKO-064` hard filters, converts & locks creator's `R` snapshot, adds creator + brand-visible reason (`I-04.1`). |
| `BKO-API-024` | `POST /campaigns/:id/managed-shortlist/deliver` | `SA, OPS` | - | - | 3 | Enforces `items >= managed_shortlist_min` (`3`); creates staff invitations (`by_staff=true`); sends `N-BRD-07` & `N-CRT-05`. |
| `BKO-API-025` | `GET /creators/:id/inspector` | `SA, OPS`; `TS (R)` | - | - | 6 | 4-tab inspector drawer payload (watermarked portfolio tokens, job history, masked/unmasked T&S, notes). |
| `BKO-API-026` | `GET /creators` | `SA, OPS`; `FIN, SUP, TS (R)` | - | - | 56 | Creator verification queues and directory (`AM` excluded per row 56). |
| `BKO-API-027` | `GET /creators/:id` | `SA, OPS`; `FIN, SUP, TS (R)` | - | - | 56 | Full creator detail with 8-group redaction (`redacted[]`). |
| `BKO-API-028` | `POST /creators/:id/flags` | `SA, OPS, TS` | - | - | 5 | Creates/clears internal `flags` row on creator. |
| `BKO-API-029` | `POST` / `DELETE /creators/:id/suspension` | `SA, OPS, TS` | - | - | 5 | Suspends (`on_hold` on unreleased milestones, `N-CRT-04`/`N-TS-03`) or reinstates (`N-CRT-02`). |
| `BKO-API-030` | `PATCH /creators/:id/staff-attributes` | `SA, OPS` | - | - | 4 | Sets `portfolio_quality_tier` (`standard\|strong\|outstanding`), level override, `max_concurrent_jobs`. |
| `BKO-API-031` | `POST /creators/:id/star-adjustments` | `SA, OPS, TS` | - | - | 43 | Appends non-cash `star_entries` (`BR-10`, never `ledger_entries`). |
| `BKO-API-032` | `POST /creators/:id/social-verifications` | `SA, OPS` | - | - | 4 | Records `follower_count`, `verified_by_staff = true`, `verified_at` on `creator_social_profiles`. |
| `BKO-API-033` | `GET /workspaces` | All staff (`R`; `AM[A]`) | - | - | 10 | Brand workspaces list with `[x] of 7` completeness, spend per currency, budget mode, AM, flags. |
| `BKO-API-034` | `GET /workspaces/:id` | All staff (`R`; `AM[A]`) | - | - | 10 | Workspace detail (`403` with empty detail if out of `AM` scope, `BKO-011`). |
| `BKO-API-035` | `PATCH /workspaces/:id` | `SA, OPS` | - | - | 11 | Assigns `account_manager_id` (invalidates Valkey scope cache), toggles `budget_mode` (flag-gated), flags, or suspends workspace. |
| `BKO-API-036` | `POST /workspaces/:id/ownership-transfers` | `SA` (`OPS` proposes) | `roles_security` (`SA`) | - | 15 | Emergency ownership transfer after 14d documented unreachability (`BKO-088`, `N-WSP-03`, `N-WSP-06`). |
| `BKO-API-037` | `POST /workspaces/:id/fund-refunds` | `SA, FIN` | `money` | `2P` | 30 | Refunds unallocated managed-fund balance (`T-12` -> `T-08b`). |
| `BKO-API-038` | `PATCH /allocations/:id` | `SA, FIN, AM[A]` | - | - | 34 | `If-Match`. Reduces (`allocated_minor >= drawn_minor`) or closes campaign allocation. |
| `BKO-API-039` | `GET /agencies`, `GET /agencies/:id` | All staff (`R`; `AM[A]`) | - | - | 13 | Expandable agency -> members -> client delegations tree and per-currency agency-paid totals. |
| `BKO-API-040` | `PATCH /agencies/:id` | `SA, OPS` | - | - | 14 | Verifies, flags, suspends agency, or assigns `account_manager_id`. |
| `BKO-API-041` | `POST /delegations/:id/actions` | `SA, OPS` | - | - | 14 | Revokes or restores brand-agency delegation (`BR-12`). |
| `BKO-API-042` | `GET /users`, `GET /users/:id` | `SA, OPS, SUP, TS` | - | - | 16 | Account directory & session/2FA/suppression status. |
| `BKO-API-043` | `POST /users/:id/actions` | `SA, OPS, SUP, TS` (`disable`/`reactivate`: `SA` only) | - | - | 16 | `unlock`, `force_password_reset`, `resend_verification`, `revoke_sessions`, `require_mfa_reenrolment`, `lift_email_suppression`, `disable`, `reactivate`. |
| `BKO-API-044` | `POST /data-subject-requests` | `SA, SUP` | - | - | 55 | Opens 30-day GDPR access/export/erasure/restriction request linked to ticket (`BKO-097`). |
| `BKO-API-045` | `POST /data-subject-requests/:id/execute` | `SA` | `reveals_exports` | - | 65 | Verifies zero unpaid/dispute/legal-hold blockers, then executes export or crypto-shredding erasure. |
| `BKO-API-046` | `GET /campaigns` | All staff (`R`; `AM[A]`) | - | - | 17 | Campaign list with 16 computed risk badges (`mv_campaign_risk_badges`, `BKO-101`). |
| `BKO-API-047` | `GET /campaigns/:id` | All staff (`R`; `AM[A]`) | - | - | 17 | Full campaign operations view (Stripe IDs redacted outside `SA, FIN`). |
| `BKO-API-048` | `POST /campaigns/:id/interventions` | `SA, OPS`; `AM[A]` (`extend_deadline`, `reassign_approver` only) | - | - | 17 | `extend_deadline \| pause \| resume \| close_slots \| reassign_approver \| cancel` (`N-BRD-17`, `N-CRT-27`, `N-CRT-08`). |
| `BKO-API-049` | `POST /campaigns/:id/status` | `SA` | `destructive_moderation` | - | 58 | Forced state-machine transition with `"Changed by Dynamisia"` customer activity entry. |
| `BKO-API-050` | `POST /jobs/:id/interventions` | `SA, OPS`; `AM[A]` (`extend_deadline` only) | - | - | 17 | `extend_deadline \| pause \| resume \| manual_match` (`manual_match` `SA, OPS` only, `B-03.3`). |
| `BKO-API-051` | `POST /notes` | All staff (`AM[A]`) | - | - | 57 | Appends staff-only `admin_notes` row on any entity. |
| `BKO-API-052` | `GET /submissions` | `SA, OPS, TS`; `FIN, SUP (R)`; `AM[A] (R)` | - | - | 19 | `?queue=precheck\|flagged\|review_sla` with live `review_due_at` & `3/3` funding status. |
| `BKO-API-053` | `POST /submissions/:id/moderation` | `SA, OPS`; `TS` (`block` only) | - | - | 19 | `pass \| return \| block` on pre-check or flagged deliverables (`BKO-110`). |
| `BKO-API-054` | `POST /submissions/:id/review-window-extensions` | `SA, OPS, AM[A]` | - | - | 20 | One-time extension `<= 72h` on expired review window (`BKO-113`). |
| `BKO-API-055` | `GET /cases` | `SA, OPS, TS`; `FIN, SUP (R)` | - | - | 21 | `?type=dispute\|rejection\|cancellation&status=` queue with `held_minor` & SLA due times. |
| `BKO-API-056` | `POST /disputes/:id/proposals` | `SA, OPS` | - | - | 21 | Enforces `creator_gross + refund == held_minor` (`422` otherwise); starts 72h party response clock (`N-DSP-03`). |
| `BKO-API-057` | *(Reserved: merged into `BKO-API-012` per Appendix E)* | - | - | - | - | Unassigned ID preserved for numbering stability (`I-05`). |
| `BKO-API-058` | `POST /disputes/:id/second-review` | `SA`, `OPS + dispute_lead` | - | - | 23 | Enforces `actor <> first_handler && actor <> finance_confirmer` (`BKO-014`); final binding platform decision. |
| `BKO-API-059` | `GET /disputes/:id/export.pdf` | `SA, OPS, FIN` | - | - | 59 | Streams watermarked Typst evidence bundle PDF (`exports` rate-limit bucket, audited). |
| `BKO-API-060` | `POST /shipping/tasks/:id/incidents` | `SA, OPS` | - | - | 24 | `lost \| damaged \| returned \| customs`; pauses job deadline (`N-CRT-26`, `N-BRD-19`). |
| `BKO-API-061` | `POST /shipping/tasks` | `SA, OPS` | - | - | 24 | Creates `type = 'return'` shipping task (`BKO-133`). |
| `BKO-API-062` | `POST /safety/cases/:id/assign` | `SA, TS` | - | - | 26 | Assigns T&S case owner (`open -> in_review`). |
| `BKO-API-063` | `POST /messages/:id/hide` | `SA, OPS, TS` | - | - | 38 | Replaces customer view with `"Hidden by Dynamisia"` while preserving audit record (`BKO-146`). |
| `BKO-API-064` | `GET` / `POST /minors/reviews` | `SA, OPS, TS` | - | - | 64 | Lists or files suspected-minor review; places user on immediate `under_18_hold` (`BKO-126`). |
| `BKO-API-065` | `POST /minors/reviews/:id/decision` | `SA, TS` | `destructive_moderation` | - | 28 | `cleared` (lifts hold) or `confirmed` (`CAN-004` cancellations + Cloud KMS `dyna-under18-hmac` blocklist). |
| `BKO-API-066` | `GET /finance/jobs/:id/ledger` | `SA, FIN`; `OPS, SUP, AM[A] (R)` | - | - | 29 | Full minor-unit decomposition (`M1, M2, M3, R, S, commission, net`, `BKO-150`). |
| `BKO-API-067` | `GET /finance/journal` | `SA, FIN` | - | - | 35 | Paginated `ledger_entries` groups filtered by currency, account `1100..5300`, template `T-01..T-99`, job, workspace. |
| `BKO-API-068` | `POST /finance/reconciliation/failures/:id/resolve` | `SA, FIN` | - | - | 35 | Marks discrepancy row `resolved` with note (never mutates `ledger_entries`; unblocks circuit-breaker once next run has `0` failures). |
| `BKO-API-069` | `GET /finance/payments` | `SA, FIN`; `OPS, SUP (R)`; `AM[A] (R)` | - | - | 29 | Payments, milestones, unfunded `3/3` in review, blocked releases, refunds, transfers (`BKO-155`). |
| `BKO-API-070` | `POST /milestones/:id/hold`, `/release-hold` | `SA, FIN` | - | - | 30 | Places or lifts milestone hold (`N-PAY-10`). |
| `BKO-API-071` | `POST /refunds` | `SA, FIN` | `money` | `2P` | 30 | `Idempotency-Key`. Creates manual full/partial Stripe refund (`T-08`, blocked if `reconciliation_blocked`). |
| `BKO-API-072` | `POST /jobs/:id/release-on-instruction` | `SA, FIN` | `money` | `2P` | 30 | Requires attached payer written-instruction file ID (`BKO-156`); executes `T-05` + `T-06`. |
| `BKO-API-073` | `POST /transfers/:id/retry` | `SA, FIN` | - | - | 35 | `Idempotency-Key`. Retries failed Stripe Connect transfer (`409 reconciliation_blocked` if tripped). |
| `BKO-API-074` | `GET /invoices` | `SA, FIN`; `OPS, SUP, AM[A] (R)` | - | - | 29 | Lists gapless `DYN-YYYY-######` platform invoices and Stripe creator-fee invoices (`TAX-001`, `TAX-002`). |
| `BKO-API-075` | `POST /invoices/:id/credit-notes` | `SA, FIN` | `money` | - | 30 | Allocates sequential `DYN-CN-YYYY-######` credit note & renders Typst PDF (`BKO-161`). |
| `BKO-API-076` | `POST /invoices/:id/regenerate` | `SA, FIN` | - | - | 30 | Renders new PDF version keeping original invoice number and archived file. |
| `BKO-API-077` | `GET /manual-payout-accounts` | `SA, FIN` | - | - | 9 | Masked `last4` only; full IBAN/SWIFT/address requires `POST /reveals` (`B-03.1`). |
| `BKO-API-078` | `POST /manual-payout-accounts/:id/verification` | `SA, FIN` | `money` | - | 9 | `verified \| changes_needed \| rejected` (`N-CRT-24`). |
| `BKO-API-079` | `POST /manual-payouts/:id/record` | `SA, FIN` | `money` | `2P` | 32 | Requires `proof_file_id`, FX rate, bank ref; posts `T-14` (`409 reconciliation_blocked` if tripped; `N-CRT-23`). |
| `BKO-API-080` | `GET /approval-requests` | `SA, FIN` | - | - | 31 | Lists `approval_requests` (`can_approve: caller.id != created_by`). |
| `BKO-API-081` | `POST /approval-requests/:id/reject` | `SA, FIN` | `money` | - | 31 | Transitions `awaiting_second_approval -> rejected` with reason. |
| `BKO-API-082` | `GET /chargebacks` | `SA, FIN` | - | - | 35 | Lists Stripe `charge.dispute.*` cases with evidence countdown (`BKO-167`). |
| `BKO-API-083` | `POST /chargebacks/:id/evidence` | `SA, FIN` | - | - | 35 | Compiles & submits brief, approval, delivery & thread evidence bundle to Stripe Disputes API. |
| `BKO-API-084` | `GET /webhooks` | `SA, FIN` | - | - | 35 | Paginated `webhook_events` log with status and error filter. |
| `BKO-API-085` | `POST /webhooks/:id/replay` | `SA, FIN` | - | - | 35 | Re-enqueues stored `webhook_events` payload idempotently (`BKO-168`). |
| `BKO-API-086` | `POST /finance/corrections` | `SA, FIN` | `money` | `2P` | 30 | Appends reversing entry group `T-99` + optional replacement group (`BKO-153`). |
| `BKO-API-087` | `GET /threads` | `SA, OPS, SUP, TS`; `FIN (R)`; `AM[A]` | - | - | 60 | Searches `job`, `staff_relay`, and `workspace` threads on masked body (`TS` unmasked search via hashed/authorized path). |
| `BKO-API-088` | `POST /threads/:id/join` | `SA, OPS, SUP, TS, AM[A]` | - | - | 36 | Adds staff participant & posts `"Dynamisia team joined the conversation"` (`FIN` `403`, row 36). |
| `BKO-API-089` | `POST /broadcasts/preview` | `SA, OPS, SUP` | - | - | 39 | Dry-run count + 10 short-name samples; caches preview token valid `5m`. |
| `BKO-API-090` | `POST /broadcasts/:id/withdraw` | `SA, OPS` | - | - | 61 | Sets `withdrawn_at = now()`, hiding announcement from in-app feeds. |
| `BKO-API-091` | `GET /tickets` | `SA, OPS, FIN, SUP`; `TS, AM[A] (R)` | - | - | 40 | Sorted by `first_reply_due_at ASC` with green/gold/peach/red SLA state (`BKO-180`). |
| `BKO-API-092` | `GET /tickets/:id` | `SA, OPS, FIN, SUP`; `TS, AM[A] (R)` | - | - | 40 | Ticket detail + requester context (`phone` redacted except `SA, SUP`). |
| `BKO-API-093` | `POST /tickets/:id/replies` | `SA, OPS, FIN, SUP` | - | - | 40 | `{ body, public }`; first `public == true` reply sets `first_replied_at` and stops 24h SLA timer. |
| `BKO-API-094` | `PATCH /tickets/:id` | `SA, OPS, FIN, SUP` | - | - | 40 | Updates status, priority (`urgent` fires `N-STF-08`), assignee. |
| `BKO-API-095` | `POST /tickets/:id/merge` | `SA, OPS, FIN, SUP` | - | - | 40 | Merges duplicate ticket into canonical ticket. |
| `BKO-API-096` | `GET` / `POST` / `PATCH /help-articles` | `SA, OPS, SUP`; `TS, AM (R)` | - | - | 41 | Versioned Help CMS; mandatory `audience` + copy-lint check; publishing `public` articles updates static CDN HTML. |
| `BKO-API-097` | `GET` / `PUT /support-shifts` | `SA, SUP` | - | - | 62 | Dormant in pilot (`FD-08`, hidden in pilot UI until P2). |
| `BKO-API-098` | `POST /community/moderation` | `SA, OPS, TS` | - | - | 42 | Hide/restore (`N-COM-04`), lock, pin, approve/reject group `community_links` (`BKO-190`). |
| `BKO-API-099` | `GET` / `POST` / `PATCH /challenges` | `SA, OPS` | - | - | 44 | Niche-targeted creator challenge CRUD (`BKO-191`). |
| `BKO-API-100` | `POST /challenge-submissions/:id/review` | `SA, OPS, TS` | - | - | 43 | `reviewed` (`+10` Stars) or `featured` (`+25` Stars, checks `feature_consent == true`). |
| `BKO-API-101` | `POST /products/:id/review` | `SA, TS` | - | - | 45 | Creator Shop product `approve \| request_changes \| reject` (`N-SHP-04`). |
| `BKO-API-102` | `POST /shop-refunds/:id/decision` | `SA, FIN, SUP` | - | - | 46 | Decides Shop buyer refund (`PAY-052`, `N-SHP-03`). |
| `BKO-API-103` | `GET /qualifier/queue` | `SA, OPS`; `AM[A] (R)` | - | - | 47 | Ordered by versioned Qualifier field weights (never gates brands, `PRN-03`). |
| `BKO-API-104` | `POST /qualifier/:id/review` | `SA, OPS` | - | - | 47 | Saves staff notes & `next_step` (`N-BRD-13`). |
| `BKO-API-105` | `PUT /qualifier/rules` | `SA, OPS` | - | - | 47 | Saves new `qualifier_rule_sets` version. |
| `BKO-API-106` | `GET /config` | `SA, FIN` | - | - | 49 | Current config map, key schemas, `config_versions` history, `config_releases`. |
| `BKO-API-107` | `POST /config/releases/:id/rollback` | `SA` | `config_content` | - | 63 | Creates new `config_releases` snapshot restoring target release; publishes `dyna-config-events` (`N-STF-19`). |
| `BKO-API-108` | `GET /feature-flags`, `PUT /feature-flags/:key` | `SA` | `config_content` (`PUT`) | - | 50 | Updates `feature_flags`, publishes `dyna-config-events`, sends `N-STF-19`. |
| `BKO-API-109` | `GET /staff` | `SA` | - | - | 51 | Lists staff accounts, roles, `extra_permissions`, AM assignments, 2FA status, active sessions. |
| `BKO-API-110` | `POST /staff` | `SA` | `roles_security` | - | 51 | Provisions invited staff user + 24h activation link (`BKO-001b`). |
| `BKO-API-111` | `PATCH /staff/:id/roles` | `SA` | `roles_security` | - | 51 | Updates roles, `extra_permissions`, AM assignments; immediately revokes target's sessions (`N-STF-22`). |
| `BKO-API-112` | `POST /staff/:id/disable`, `/reactivate` | `SA` | `roles_security` | - | 51 | Enforces `actor != target` & last-`SA` guard; revokes sessions and returns tasks to role queue (`BKO-004a`). |
| `BKO-API-113` | `POST /staff/:id/mfa-reset` | `SA` | `roles_security` | - | 51 | Clears lost Identity Platform TOTP factor after video verification, sets `mfa_reenroll_required = true` (`N-STF-22`). |
| `BKO-API-114` | `GET /audit-events` | `SA`; `OPS, FIN, TS (R)` | - | - | 52 | Filtered search (`audit_request_meta` IP/UA included for `SA` only within 12m). |
| `BKO-API-115` | `POST /audit-events/exports` | `SA` | `reveals_exports` | - | 53 | Async CSV/NDJSON export (`<= 12m` span, watermarked, counted in `5/h` export rate limit). |
| `BKO-API-116` | `GET /audit-events/integrity` | `SA` | - | - | 53 | Verifies `?date=YYYY-MM-DD` SHA-256 chain & `audit_export_manifests` parity (`BKO-232`). |
| `BKO-API-117` | `GET /metrics` | `SA, OPS, FIN`; `SUP, TS, AM[A]` limited | - | - | 1 | Lists `metric_definitions` (510 metrics from `docs/dynamisia_metric_catalogue_510.xlsx`) filtered by `caller_role = ANY(visibility_roles)` (`BKO-250`). |
| `BKO-API-118` | `GET /metrics/:key/series` | `SA, OPS, FIN`; `SUP, TS, AM[A]` limited | - | - | 1 | Queries `dyna-pg-replica` (`v_kpi_<metric_key>`, `:key` = `metric_key`) with `allowed_filters` validation & `< 5` small-sample flag (`BKO-254`). |
| `BKO-API-119` | `POST /metrics/exports` | `SA, OPS, FIN`; `SUP, TS, AM[A]` limited | - | - | 1 | Async CSV/PDF analytics export (`202` + `job_id`, AM-scoped, zero PII). |
| `BKO-API-120` | `GET /ai-requests`, `GET /ai-requests/:id` | `SA`, `OPS + ai_review` | - | - | 54 | Lists 30d `ai_requests` metadata; opening encrypted prompt/output logs a `sensitive_reveals` row. |
| `BKO-API-121` | `DELETE /impersonations/:id` | Session owner, `SA` | - | - | 48 | Terminates `"View as"` preview session immediately and logs `impersonation.end`. |
| `BKO-API-122` | `GET /stream` | All staff | - | - | Session | Zero-SQL-connection SSE stream (`sla_pills`, `presence`, `job_progress`; `Section 6.4`). |
| `BKO-API-123` | `GET /search` | All staff (`AM[A]`) | - | - | Search | Omnibox 7-rule regex parser + trigram/FTS (`Section 6.3`). |
| `BKO-API-124` | `POST /shipping/tasks/:id/quote` | `SA, OPS` | - | - | 24 | Saves carrier quote (live FX conversion), transitions `quote_needed -> quote_ready`, triggers `N-PAY-02` (`FD-04`). |
| `BKO-API-125` | `GET /content/strings` | `SA, OPS, SUP` | - | - | 66 | Searches `content_strings` & per-locale `content_string_versions` (`missing\|ai_draft\|checked\|published`). |
| `BKO-API-126` | `PATCH /content/strings/:key` | `SA, OPS, SUP` | - | - | 66 | Saves locale draft (`SUP` drafts stored as suggestions; only `SA`/`OPS` publish). |
| `BKO-API-127` | `POST /content/translations/ai-draft` | `SA, OPS, SUP` | - | - | 66 | Enqueues `translation_jobs` (`202`) using Dyna + `glossary_terms` (`status = 'ai_draft'`). |
| `BKO-API-128` | `POST /content/releases` | `SA, OPS` | - | `2P-CMS` on `sensitive` | 68 | Runs `copy_lint` + placeholder check (`BKO-273`); publishes to GCS + `dyna-config-events` (`< 5m`, `N-STF-19`). |
| `BKO-API-129` | `POST /content/releases/:id/rollback` | `SA, OPS` | - | - | 68 | Publishes new `content_releases` restoring prior release versions (`N-STF-19`). |
| `BKO-API-130` | `GET /content/glossary`, `PUT /content/glossary/:term` | `SA` | - | - | 67 | Manages `glossary_terms` and `do_not_translate` flags. |
| `BKO-API-131` | `POST /content/term-renames` | `SA` | `config_content` | - | 67 | Dry-run preview (`dry_run: true`) or atomic multi-locale keyword rename release (`BKO-274`). |
| `BKO-API-132` | `POST /content/legal-versions` | `SA` | `config_content` | - | 67 | Publishes versioned legal document with optional `require_reacceptance` flag (`BKO-276`). |
| `BKO-API-133` | `GET /pilot/daily` | `SA, OPS, FIN`; `SUP, TS (R, own)`; `AM[A] (R)` | - | - | 1 | Today tab (`?date=`): 50 metrics in 8 groups, working/not-working segments, `"Stuck now"` blockers (`FD-23`). |
| `BKO-API-134` | `GET` / `POST` / `PATCH /pilot/review-entries` | `SA, OPS, FIN` | - | - | 69 | Founders' daily review notes, decisions, carry-over actions, idempotent `"Mark today reviewed"`. |
| `BKO-API-135` | `PUT /pilot/targets/:metric_key` | `SA` | `config_content` | - | 70 | Updates versioned `target`, `target_label`, `amber_threshold`, `red_threshold`, `direction` on `metric_definitions`. |
| `BKO-API-136` | `GET /content-results` | `SA, OPS, FIN (R)`; `SUP, TS (R, agg)`; `AM[A] (R)` | - | - | 1 | Read-only view of brand-submitted `asset_publications` and `asset_results` (`Part 12.3`). |
| `BKO-API-137` | `GET /pilot/report/export` | `SA, OPS, FIN` | - | - | 69 | Generates watermarked Pilot End Report PDF (`BKO-281`, counted in `5/h` export limit). |

---

## 11. Background Jobs & Cloud Scheduler Catalogue (`BKO-JOB-001..032`)

All scheduled jobs execute as `dyna-sa-worker` (PostgreSQL `worker` role, logged in `audit_events` as system actor `actor_user_id = NULL` with `process_name = <job_slug>`, `BKO-015`). Short-interval sweepers (`<= 15m`) run inside the always-on `worker` Cloud Run service triggered by Cloud Scheduler HTTP OIDC ticks + `scheduled_jobs` pull loop; heavy batch workloads (`reconcile-payments`, `audit-export`, `retention-purge`, `pilot-daily-snapshot`, `fx-rates-sync`, `metrics-refresh`) run as isolated Cloud Run Jobs (`dynamisia job <slug>`), guarded by Valkey distributed lock `lock:job:{slug}` + PostgreSQL `pg_try_advisory_lock` fallback and deduplicated in `outbox_messages(dedupe_key)`:

| Job ID | Job Slug (`process_name`) | Cron Schedule & Timezone | Target Runtime | Notifications Emitted | Engineering Responsibility & Guards |
|---|---|---|---|---|---|
| `BKO-JOB-001` | `review-sla-sweep` | `*/5 * * * *` (`UTC`) | `worker` | `N-BRD-05`, `N-STF-05` | Sends `-48h`/`-24h` reminders; at `review_due_at` (`72h`) runs `approval_expiry_action` (`escalate_to_admin` -> `staff_tasks` + `N-STF-05`). **Zero auto-approve; zero money movement** (`XC-30`). |
| `BKO-JOB-002` | `creator-confirm-expiry` | `*/15 * * * *` (`UTC`) | `worker` | `N-CRT-06R`, `N-BRD-03` | Sends `48h` reminder; at `72h` marks job `expired`, reopens slot, adds to `Replacement needed` tab (`M1` stays on slot, `JOB-006`). |
| `BKO-JOB-002b` | `replacement-window-sweep` | `*/15 * * * *` (`UTC`) | `worker` | `N-BRD-16`, `N-STF-15`, `N-PAY-08` | `CAN-005`: starts `48h` replacement window when campaign's sole remaining job ends before `In production`; at `48h` with no replacement, auto-refunds `2200 brand_fee_deferred` (`T-08`). |
| `BKO-JOB-003` | `support-sla-sweep` | `*/5 * * * *` (`UTC`) | `worker` | `N-STF-08` | Alerts all `support` users (both founders in pilot, `FD-08`) at `20h` elapsed (`4h` pre-breach); at `24h` breach alerts `support` + `super_admin`s and repeats hourly while un-replied. |
| `BKO-JOB-004` | `reconcile-payments` | `5 * * * *` (`UTC`) + `30 4 * * *` (`UTC` full Stripe cut-off) | Cloud Run Job | `N-STF-10` | Runs checks `R-01..R-09` per currency (`Section 8.4`); trips `circuit:reconciliation_blocked` + P0 alert on any discrepancy (`< 2 min` at 100x scale). |
| `BKO-JOB-005` | `recurring-cycle-check` | `0 6 * * *` (`UTC`) | Cloud Run Job | `N-PAY-06`, `N-STF-21`, `N-PAY-01` | At `cycle_start - 3d`: requests `2/3` cycle funding (`N-PAY-06`) or verifies `managed_fund_allocations` coverage (`N-STF-21` on shortfall); skips unfunded cycles at `+3d` (`2` skips pause campaign, `CYC-006`). |
| `BKO-JOB-006` | `usage-rights-expiry` | `0 8 * * *` (`UTC`) | `worker` | `N-BRD-09` | Sends `30d` pre-expiry warning on time-limited `usage_rights_agreements`; marks `Expired rights` on `end_date`. |
| `BKO-JOB-007` | `m2-funding-sla` | `*/15 * * * *` (`UTC`) | `worker` | `N-PAY-03`, `N-STF-04` | Starts only after creator confirm (and after `quote_ready` on shipping campaigns, `FD-04`); reminds at `24h`/`48h`, opens task at `72h`; extends deadline by `ceil(delay_days)` if funded `> 24h` late (`JOB-005`). |
| `BKO-JOB-008` | `delivery-deadline-sla` | `0 * * * *` (`UTC`) | `worker` | `N-CRT-09`, `N-STF-06` | Reminds creator at `-3d` and `-1d`; at `deadline + 1d` sets risk badge, creates `staff_tasks` row, sends `N-STF-06` (skips jobs with `deadline_paused_at IS NOT NULL`). |
| `BKO-JOB-009` | `revision-window-sla` | `0 * * * *` (`UTC`) | `worker` | `N-CRT-12` | Sends `-24h` reminder before `3-day` revision window ends; sets campaign risk badge when overdue. |
| `BKO-JOB-010` | `final-third-and-blocked-releases` | `*/15 * * * *` (`UTC`) | `worker` | `N-PAY-05`, `N-STF-09`, `N-CRT-11`, `N-CRT-13` | Sends `24h`/`48h` `N-PAY-05` if `3/3` (+ `R_addon`) unfunded after submission; at `48h` opens task + `N-STF-09`. Also auto-completes `'approved_payment_pending'` releases once holds/reconciliation clear (`FD-01`). |
| `BKO-JOB-011` | `managed-shortlist-sla` | `*/15 * * * *` (`UTC`) | `worker` | `N-STF-02` | Alerts `OPS` at `36h` without shortlist delivery; marks `48h` breach (red `Matching` pill + `SA` email). |
| `BKO-JOB-012` | `matching-queue-ageing` | `*/15 * * * *` (`UTC`) | `worker` | `N-STF-20` | Alerts `OPS` when `pending_staff_review` item exceeds `matching_queue_alert_hours` (`24h`), then daily. |
| `BKO-JOB-013` | `open-slots-deadline` | `0 9 * * *` (`UTC`) | `worker` | `N-PAY-08` | Prompts brand at `deadline - 2d`; on `deadline` auto-closes unfilled slots and refunds their `M1` (`T-08`, `SLT-003`). |
| `BKO-JOB-014` | `pending-creator-selection-sla` | `*/15 * * * *` (`UTC`) | `worker` | `N-STF-13` | Tracks post-pilot `JOB-001a` selections (`36h` reminder, `48h` breach). |
| `BKO-JOB-015` | `creator-review-backlog` | `30 6 * * *` (`UTC`) | `worker` | `N-STF-01` | Daily summary of `pending_review` creators waiting `> creator_review_target_days` (`7d`). |
| `BKO-JOB-016` | `shipping-sla-sweep` | `0 * * * *` (`UTC`) | `worker` | `N-STF-24` | Flags `ready_to_ship` `> 48h` post-funding (`N-STF-24`), `shipped` `> ETA + 5d`, and `shipping_adjustment` unpaid `> 7d` (`BKO-132a`). |
| `BKO-JOB-017` | `masking-case-aggregator` | `*/5 * * * *` (`UTC`) | `worker` | `N-STF-18` | Recomputes rolling `7d` event counts on open `safety_cases`; escalates to `high`/`critical` and sends `N-STF-18`. |
| `BKO-JOB-018` | `manual-payouts-ageing` | `0 8 * * *` (`UTC`) | `worker` | `N-STF-12` | Alerts `FIN` when `manual_payouts` in `'ready'` exceed `manual_payout_target_working_days` (`5` business days). |
| `BKO-JOB-019` | `chargeback-deadline-sla` | `0 * * * *` (`UTC`) | `worker` | `N-STF-07` | Sends `72h` and `24h` countdown alerts before `chargebacks.evidence_due_at`. |
| `BKO-JOB-020` | `staff-session-reaper` | `* * * * *` (`UTC`) | `worker` | - | Expires `45m` idle / `8h` max admin sessions in `user_sessions` and `30m` `impersonation_sessions`; writes `audit_events`. |
| `BKO-JOB-021` | `approval-request-reminders` | `0 */6 * * *` (`UTC`) | `worker` | `N-STF-17` | Sends `24h` recurring `N-STF-17` to distinct qualified approvers; expires `approval_requests` at `14 days`. |
| `BKO-JOB-022` | `audit-export` | `0 2 * * *` (`UTC`) | Cloud Run Job | `N-STF-22` (on error) | Verifies previous UTC day's `audit_events` SHA-256 chain; writes gzipped NDJSON + signed manifest to locked 10-year WORM `BUCKET_AUDIT_ARCHIVE` (`Section 5.3`). |
| `BKO-JOB-023` | `retention-purge` | `0 3 * * *` (`UTC`) | Cloud Run Job | - | Drops `> 12m` `audit_request_meta` monthly partitions; purges `> 30d` AI prompt/output blobs, `> 30d` unverified users, `> 90d` notifications, expired `under_18_blocklist` rows (`retain_until < CURRENT_DATE`), and locks `> 30d` post-Paid/Cancelled shipping reveals. |
| `BKO-JOB-024` | `dsr-sla-reminders` | `30 7 * * *` (`UTC`) | `worker` | Staff task alert | Sends `-7d` and `-2d` alerts before 30-day `data_subject_requests.due_at`. |
| `BKO-JOB-025` | `metrics-refresh` | `*/15 * * * *` (`UTC`) | Cloud Run Job | - | `REFRESH MATERIALIZED VIEW CONCURRENTLY` on `mv_overview_kpis`, `mv_campaign_risk_badges`, `mv_north_star_gates`; refreshes Valkey/Firestore topbar snapshots. |
| `BKO-JOB-026` | `outbox-dispatcher` | Continuous pull loop (`100ms` active / `1s` idle) | `worker` | All queued `N-*` | Claims `outbox_messages` via `FOR UPDATE SKIP LOCKED`, dispatches email, FCM, Stripe calls, Pub/Sub & Firestore updates with exponential backoff. |
| `BKO-JOB-027` | `support-daily-digest` | `0 9 * * *` (`UTC`) | `worker` | Founder digest | `FD-08`: sends both founders all open tickets ordered by `first_reply_due_at`. |
| `BKO-JOB-028` | `shipping-quote-sla` | `*/15 * * * *` (`UTC`) | `worker` | `N-STF-24` | Alerts `OPS` when `shipping_tasks` stays in `quote_needed` for `24h`; marks red on Overview at `36h`. |
| `BKO-JOB-029` | `fx-rates-sync` | `0 * * * *` (`UTC`, `fx_refresh_minutes=60`) | Cloud Run Job | Ops alert on 2x fail | `FD-18`: fetches live market FX rates into `fx_rates` (`rate_micros`, `fetched_at`); alerts `SA` if 2 consecutive runs fail. |
| `BKO-JOB-030` | `content-cache-verify` | `*/5 * * * *` (`UTC`) | `worker` | Ops alert on drift | Verifies GCS `/i18n/*` + Valkey `cms:release` parity and asserts every published `content_strings` key has an `en` value (`BKO-272`). |
| `BKO-JOB-031` | `pilot-daily-snapshot` | `5 6 * * *` (`UTC` compute) + `30 7 * * *` (`Europe/Lisbon` digest) | Cloud Run Job | `N-STF-25` | `FD-23`: computes 50 daily pilot metrics + 7d rolling backfill by `06:30 Europe/Lisbon`, builds working/stuck lists, inserts Monday `weekly_summary`, and sends `07:30 Europe/Lisbon` `N-STF-25` digest (`Section 9.2`). |
| `BKO-JOB-032` | `results-checkpoint-sweep` | `0 * * * *` (`UTC`, fires at `09:00` `workspaces.time_zone`) | `worker` | `N-BRD-20` | `RES-004`: requests `7d` and `30d` `asset_results` on published videos; flags checkpoints `> 3d` late into `"Stuck now"` & AM/OPS follow-up queue (`BKO-280`). |

---

## 12. PostgreSQL 16 Migrations, Constraints, Triggers & RLS (`B.9`)

### 12.1 Database Roles & Connection Architecture

| PostgreSQL Role | Used By | Privileges & RLS Behaviour |
|---|---|---|
| `migrator` | `dynamisia migrate` Job | Owns tables, indexes, views, triggers (`DDL` only via `database-url-migrator`; never used at runtime). |
| `app` | `api` (`dyna-sa-api`) | `SELECT, INSERT, UPDATE, DELETE` on customer tables (`database-url-api`); **subject to `FORCE ROW LEVEL SECURITY`** (`pol_app_*` policies in `20261126000005_cloudsql_role_grants.sql`); `INSERT, SELECT` only on `audit_events` & `ledger_entries`. |
| `worker` | `worker` & Jobs (`dyna-sa-worker`) | Background timer/outbox DML (`database-url-worker`); granted explicit `pol_worker_*` permissive RLS policies in `20261126000005_cloudsql_role_grants.sql` (because managed Cloud SQL `cloudsqlsuperuser` cannot grant `BYPASSRLS`), with every write accompanied by `audit_events` + `process_name`; `INSERT, SELECT` only on `audit_events` & `ledger_entries`. |
| `staff_admin` | `admin-api` (`dyna-sa-admin`, primary pool) | Dedicated Back Office DML role (`database-url-admin`). Requires `app.staff_user_id` GUC set per transaction; enforces AM-scope RLS when `current_setting('app.staff_am_scoped', true) = 'true'`; **`REVOKE UPDATE, DELETE, TRUNCATE ON audit_events, ledger_entries`**. |
| `readonly` | `admin-api` (`dyna-sa-admin`, replica pool -> `dyna-pg-replica`) | `SELECT` only on `metric_definitions`, `v_active_campaigns`, `v_kpi_*`, `mv_*`, `pilot_daily_snapshots`, `asset_publications`, `asset_results`, `product_events`, `ledger_entries` (provisioned by `infra/scripts/40-data-and-identity.sh` + `20261126000005_cloudsql_role_grants.sql`; explicit `REVOKE SELECT` on `creator_private_addresses`, `manual_payout_accounts`, `under_18_blocklist`, `under_18_blocklist_handles`, `auth_action_tokens`, `user_recovery_codes`, `local_user_credentials`). |

### 12.2 Core Back Office DDL, Triggers & Constraints (`backend/migrations/20261122000001..20261126000005`)

```sql
-- ============================================================================
-- 1. Parent Table Extensions (B.9.1) & Naming Parity View
-- ============================================================================
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS display_currency CHAR(3),
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS confirmed_offence_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS under_18_hold BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS messaging_restricted_until TIMESTAMPTZ;

ALTER TABLE staff_role_assignments
  DROP CONSTRAINT IF EXISTS staff_role_assignments_role_check,
  ADD CONSTRAINT staff_role_assignments_role_check
    CHECK (role IN ('super_admin','operations','finance','support','trust_safety','account_manager'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_role_active
  ON staff_role_assignments (user_id, role) WHERE revoked_at IS NULL;

ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS account_manager_id UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS budget_mode TEXT NOT NULL DEFAULT 'pay_per_campaign'
    CHECK (budget_mode IN ('pay_per_campaign','admin_managed_fund')),
  ADD COLUMN IF NOT EXISTS flagged BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE agencies
  ADD COLUMN IF NOT EXISTS account_manager_id UUID REFERENCES users(id);

-- Canonical SQL alias so queries referencing agency_organisations or agencies work identically
CREATE OR REPLACE VIEW agency_organisations AS SELECT * FROM agencies;

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS target_niche TEXT NOT NULL,
  ADD COLUMN IF NOT EXISTS production_window_days INT,
  ADD COLUMN IF NOT EXISTS brief_placeholder_detected BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS managed_fund_allocation_id UUID;

ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS fit_label TEXT,
  ADD COLUMN IF NOT EXISTS staff_decision_id UUID,
  ADD COLUMN IF NOT EXISTS usage_rights_fee_minor BIGINT,
  ADD COLUMN IF NOT EXISTS usage_rights_fee_currency CHAR(3),
  ADD COLUMN IF NOT EXISTS usage_rights_mode TEXT CHECK (usage_rights_mode IN ('included','add_on')),
  ADD COLUMN IF NOT EXISTS usage_rights_fee_locked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS usage_rights_fee_brand_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS usage_rights_fee_creator_confirmed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_applications_pending_staff
  ON applications (created_at) WHERE status = 'pending_staff_review';
CREATE INDEX IF NOT EXISTS idx_invitations_pending_staff
  ON campaign_invitations (created_at) WHERE status = 'pending_staff_review';

ALTER TABLE milestones
  DROP CONSTRAINT IF EXISTS milestones_kind_check,
  ADD CONSTRAINT milestones_kind_check
    CHECK (kind IN ('m1','m2','m3','brand_fee','extra_round','rights_extension','cycle','usage_rights','shipping_adjustment'));

-- ============================================================================
-- 2. Append-Only Audit Log + Daily SHA-256 Chain + 12-Month IP Split (BKO-006a)
-- ============================================================================
ALTER TABLE audit_events
  ADD COLUMN IF NOT EXISTS chain_date DATE NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  ADD COLUMN IF NOT EXISTS chain_seq BIGINT NOT NULL,
  ADD COLUMN IF NOT EXISTS actor_roles_snapshot TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS actor_extra_permissions_snapshot TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS process_name TEXT,
  ADD COLUMN IF NOT EXISTS reason_code TEXT,
  ADD COLUMN IF NOT EXISTS impersonation_session_id UUID,
  ADD COLUMN IF NOT EXISTS approval_request_id UUID,
  ADD COLUMN IF NOT EXISTS prev_hash CHAR(64) NOT NULL,
  ADD COLUMN IF NOT EXISTS row_hash CHAR(64) NOT NULL,
  ADD COLUMN IF NOT EXISTS entry_hash CHAR(64) GENERATED ALWAYS AS (row_hash) STORED;

CREATE UNIQUE INDEX IF NOT EXISTS uq_audit_events_daily_seq ON audit_events (chain_date, chain_seq);

CREATE OR REPLACE FUNCTION fn_forbid_mutation_append_only()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Table % is strictly append-only (BKO-006a / TEC-SCH-5)', TG_TABLE_NAME
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER trg_audit_events_immutable
  BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_events
  FOR EACH STATEMENT EXECUTE FUNCTION fn_forbid_mutation_append_only();

CREATE TABLE IF NOT EXISTS audit_export_manifests (
  id UUID PRIMARY KEY,
  export_date DATE NOT NULL UNIQUE,
  object_path TEXT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  row_count BIGINT NOT NULL CHECK (row_count >= 0),
  chain_head_hash CHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. Double-Entry Ledger (16 Accounts 1100..5300 + Deferred Zero-Sum Trigger)
-- ============================================================================
ALTER TABLE ledger_entries
  ADD COLUMN IF NOT EXISTS account_code SMALLINT NOT NULL,
  ADD COLUMN IF NOT EXISTS template TEXT NOT NULL
    CHECK (template IN (
      'T-01','T-02','T-03','T-04','T-05','T-06','T-07','T-08','T-09',
      'T-10','T-11','T-11b','T-12','T-13','T-14','T-15','T-16','T-17','T-18','T-99'
    )),
  ADD COLUMN IF NOT EXISTS managed_fund_deposit_id UUID,
  ADD COLUMN IF NOT EXISTS allocation_id UUID,
  ADD COLUMN IF NOT EXISTS shipping_line_id UUID,
  ADD COLUMN IF NOT EXISTS approval_request_id UUID,
  ADD COLUMN IF NOT EXISTS correction_of_group_id UUID,
  DROP CONSTRAINT IF EXISTS ledger_entries_account_check,
  ADD CONSTRAINT ledger_entries_account_check CHECK (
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
    (account_code = 5300 AND account = 'fx_difference')
  );

CREATE TRIGGER trg_ledger_entries_immutable
  BEFORE UPDATE OR DELETE OR TRUNCATE ON ledger_entries
  FOR EACH STATEMENT EXECUTE FUNCTION fn_forbid_mutation_append_only();

CREATE OR REPLACE FUNCTION fn_verify_ledger_group_balanced()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_imbalance BIGINT;
  v_line_count INT;
BEGIN
  SELECT COALESCE(SUM(CASE WHEN direction = 'debit' THEN amount_minor ELSE -amount_minor END), 0),
         COUNT(*)
    INTO v_imbalance, v_line_count
    FROM ledger_entries
   WHERE entry_group_id = NEW.entry_group_id
     AND currency = NEW.currency;

  IF v_line_count < 2 OR v_imbalance <> 0 THEN
    RAISE EXCEPTION 'Unbalanced ledger entry_group_id=% currency=% (imbalance=%, lines=%)',
      NEW.entry_group_id, NEW.currency, v_imbalance, v_line_count
      USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_ledger_group_balanced
  AFTER INSERT ON ledger_entries
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_verify_ledger_group_balanced();

-- ============================================================================
-- 4. Matching, Shipping, T&S, Under-18 HMAC, Reveals, Impersonation & 2P Tables
-- ============================================================================
CREATE TABLE IF NOT EXISTS creator_usage_rights_rates (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  right_code TEXT NOT NULL CHECK (right_code IN ('organic_social','paid_social','website','email','raw_footage','exclusivity')),
  offered BOOLEAN NOT NULL DEFAULT false,
  max_term TEXT CHECK (max_term IN ('3m','6m','12m','perpetual')),
  term TEXT NOT NULL CHECK (term IN ('3m','6m','12m','perpetual')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  currency CHAR(3) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (creator_id, right_code, term)
);

CREATE TABLE IF NOT EXISTS matching_decisions (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  campaign_id UUID NOT NULL REFERENCES campaigns(id),
  slot_id UUID,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  application_id UUID REFERENCES applications(id),
  invitation_id UUID REFERENCES campaign_invitations(id),
  origin TEXT NOT NULL CHECK (origin IN ('applied','invited','managed','replacement')),
  decision TEXT NOT NULL CHECK (decision IN ('approved','declined')),
  reason_code TEXT NOT NULL,
  reason_text TEXT NOT NULL,
  fit_label_snapshot TEXT,
  match_breakdown JSONB NOT NULL,
  creator_status_snapshot TEXT NOT NULL,
  hard_filters_snapshot JSONB NOT NULL,
  cross_niche_recommendation_id UUID,
  decided_by UUID NOT NULL REFERENCES users(id),
  undone_at TIMESTAMPTZ,
  undone_by UUID REFERENCES users(id),
  learning_record_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_matching_decisions_campaign ON matching_decisions (campaign_id, created_at);

CREATE TABLE IF NOT EXISTS shipping_tasks (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  job_id UUID NOT NULL REFERENCES jobs(id),
  campaign_id UUID NOT NULL REFERENCES campaigns(id),
  creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  type TEXT NOT NULL CHECK (type IN ('outbound','return')),
  status TEXT NOT NULL CHECK (status IN (
    'quote_needed','quote_ready','ready_to_ship','shipped','delivered','incident','cancelled','requested','received'
  )),
  source_notes TEXT,
  product_description TEXT NOT NULL,
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
  declared_value_minor BIGINT,
  currency CHAR(3) NOT NULL,
  quote_carrier TEXT,
  quote_service TEXT,
  quote_minor BIGINT CHECK (quote_minor >= 0),
  quote_currency CHAR(3),
  quote_fx_rate_micros BIGINT,
  quote_transit_days INT,
  quoted_by UUID REFERENCES users(id),
  quoted_at TIMESTAMPTZ,
  funded_at TIMESTAMPTZ,
  funding_payment_id UUID REFERENCES payments(id),
  carrier TEXT,
  tracking_number TEXT,
  tracking_url TEXT,
  estimated_delivery_date DATE,
  label_file_id UUID REFERENCES files(id),
  actual_cost_minor BIGINT CHECK (actual_cost_minor >= 0),
  actual_cost_currency CHAR(3),
  difference_minor BIGINT,
  difference_handling TEXT CHECK (difference_handling IN (
    'charged_with_final_third','credited','separate_request','refunded','absorbed_dynamisia_error'
  )),
  adjustment_payment_id UUID REFERENCES payments(id),
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  delivered_confirmed_by TEXT CHECK (delivered_confirmed_by IN ('staff','creator')),
  incident_type TEXT CHECK (incident_type IN ('lost','damaged','returned_to_sender','customs_hold','wrong_item','other')),
  incident_notes TEXT,
  cancelled_at TIMESTAMPTZ,
  updated_by UUID REFERENCES users(id),
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Zero-override shipping invariant (FD-04 / BKO-132): shipped requires funded_at!
  CONSTRAINT chk_shipped_requires_funded CHECK (
    type = 'return' OR status NOT IN ('ready_to_ship','shipped','delivered') OR funded_at IS NOT NULL
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_shipping_tasks_active
  ON shipping_tasks (job_id, type) WHERE status <> 'cancelled';
CREATE INDEX IF NOT EXISTS idx_shipping_tasks_tracking ON shipping_tasks (upper(tracking_number)) WHERE tracking_number IS NOT NULL;

CREATE TABLE IF NOT EXISTS creator_private_addresses (
  creator_id UUID PRIMARY KEY REFERENCES creator_profiles(id) ON DELETE CASCADE,
  address_ciphertext BYTEA NOT NULL, -- AES-256-GCM encrypted JSON {line1,line2,city,region,postal_code,country,delivery_notes}
  phone_e164_ciphertext BYTEA NOT NULL,
  phone_hmac BYTEA NOT NULL,
  dek_wrapped BYTEA NOT NULL,
  kms_key_version TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS safety_cases (
  id UUID PRIMARY KEY,
  subject_user_id UUID NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN (
    'open','in_review','closed_dismissed','closed_warned','closed_restricted','closed_suspended','ban_proposed','closed_banned'
  )),
  severity TEXT NOT NULL CHECK (severity IN ('low','medium','high','critical')),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_event_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  events_count INT NOT NULL DEFAULT 1,
  assignee UUID REFERENCES users(id),
  resolution_action TEXT,
  resolution_reason TEXT,
  restriction_days INT,
  resolved_by UUID REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  linked_case_id UUID REFERENCES safety_cases(id),
  version BIGINT NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_safety_case_open_per_user
  ON safety_cases (subject_user_id) WHERE status IN ('open','in_review','ban_proposed');

CREATE TABLE IF NOT EXISTS under_18_reviews (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  source TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('suspected','on_hold','cleared','confirmed')),
  opened_by UUID REFERENCES users(id),
  decided_by UUID REFERENCES users(id),
  decided_at TIMESTAMPTZ,
  notes_ciphertext BYTEA,
  dek_wrapped BYTEA,
  kms_key_version TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_18_blocklist (
  id UUID PRIMARY KEY,
  email_hmac BYTEA,
  phone_hmac BYTEA,
  retain_until DATE NOT NULL,
  source_review_id UUID NOT NULL REFERENCES under_18_reviews(id),
  blocked_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_u18_email_hmac ON under_18_blocklist (email_hmac) WHERE email_hmac IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_u18_phone_hmac ON under_18_blocklist (phone_hmac) WHERE phone_hmac IS NOT NULL;

CREATE TABLE IF NOT EXISTS under_18_blocklist_handles (
  id UUID PRIMARY KEY,
  blocklist_id UUID NOT NULL REFERENCES under_18_blocklist(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  handle_hmac BYTEA NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_u18_handle_hmac ON under_18_blocklist_handles (platform, handle_hmac);

CREATE TABLE IF NOT EXISTS sensitive_reveals (
  id UUID PRIMARY KEY,
  staff_user_id UUID NOT NULL REFERENCES users(id),
  subject_creator_id UUID REFERENCES creator_profiles(id),
  target_type TEXT NOT NULL,
  target_id UUID NOT NULL,
  field_group TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  reason TEXT NOT NULL,
  suppress_subject_notice BOOLEAN NOT NULL DEFAULT false,
  audit_event_id UUID NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sensitive_reveals_creator ON sensitive_reveals (subject_creator_id, created_at DESC)
  WHERE subject_creator_id IS NOT NULL AND suppress_subject_notice = false;

CREATE TABLE IF NOT EXISTS impersonation_sessions (
  id UUID PRIMARY KEY,
  staff_user_id UUID NOT NULL REFERENCES users(id),
  target_user_id UUID NOT NULL REFERENCES users(id),
  reason_code TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','ended','expired','terminated')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT chk_impersonation_not_self CHECK (staff_user_id <> target_user_id)
);

CREATE TABLE IF NOT EXISTS impersonation_page_views (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES impersonation_sessions(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS approval_requests (
  id UUID PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN (
    'manual_payout','settlement','dispute_outcome','staff_refund',
    'release_on_instruction','fund_deposit','fund_refund','ledger_correction'
  )),
  target_type TEXT NOT NULL,
  target_id UUID NOT NULL,
  workspace_id UUID REFERENCES workspaces(id),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency CHAR(3) NOT NULL CHECK (currency IN ('EUR','USD','GBP')),
  payload JSONB NOT NULL,
  status TEXT NOT NULL CHECK (status IN (
    'awaiting_second_approval','approved','executed','execution_failed','rejected','cancelled','expired'
  )),
  created_by UUID NOT NULL REFERENCES users(id),
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  rejected_by UUID REFERENCES users(id),
  rejection_reason TEXT,
  executed_at TIMESTAMPTZ,
  execution_error TEXT,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_approval_requests_no_self_approval CHECK (approved_by IS NULL OR approved_by <> created_by)
);
CREATE INDEX IF NOT EXISTS idx_approval_requests_open ON approval_requests (status, created_at)
  WHERE status = 'awaiting_second_approval';

-- ============================================================================
-- 5. Editable Product Text CMS, 510-Metric Registry & Daily Pilot Review (FD-20..23)
-- ============================================================================
CREATE TABLE IF NOT EXISTS content_strings (
  key TEXT PRIMARY KEY,
  surface TEXT NOT NULL CHECK (surface IN ('screen','email','notification','option_list','legal','dyna')),
  description TEXT NOT NULL,
  max_length INT NOT NULL CHECK (max_length > 0),
  placeholders TEXT[] NOT NULL DEFAULT '{}',
  sensitive BOOLEAN NOT NULL DEFAULT false,
  glossary_terms TEXT[] NOT NULL DEFAULT '{}',
  screenshot_file_id UUID REFERENCES files(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content_releases (
  id UUID PRIMARY KEY,
  number BIGINT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('awaiting_second_approval','published')),
  author UUID NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  approver UUID REFERENCES users(id),
  rolled_back_from_id UUID REFERENCES content_releases(id),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_content_releases_2p CHECK (approver IS NULL OR approver <> author)
);

CREATE TABLE IF NOT EXISTS content_string_versions (
  id UUID PRIMARY KEY,
  key TEXT NOT NULL REFERENCES content_strings(key) ON DELETE CASCADE,
  locale TEXT NOT NULL,
  value TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','ai_draft','checked','published','retired')),
  source TEXT NOT NULL CHECK (source IN ('staff','dyna')),
  author UUID NOT NULL REFERENCES users(id),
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
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (term, locale)
);

CREATE TABLE IF NOT EXISTS translation_jobs (
  id UUID PRIMARY KEY,
  scope TEXT NOT NULL CHECK (scope IN ('key','screen','locale')),
  target_locale TEXT NOT NULL,
  model TEXT NOT NULL,
  template_version TEXT NOT NULL,
  keys_total INT NOT NULL,
  keys_done INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('queued','running','completed','failed')),
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Master seed source: docs/dynamisia_metric_catalogue_510.xlsx (510 rows)
CREATE TABLE IF NOT EXISTS metric_definitions (
  metric_key TEXT PRIMARY KEY, -- Excel Col B ('Key', e.g. 'published_campaigns', '60_day_repeat_rate')
  catalogue_id TEXT NOT NULL UNIQUE CHECK (catalogue_id ~ '^M-[0-9]{3}$'), -- Excel Col A ('ID': 'M-001'..'M-510')
  name TEXT NOT NULL, -- Excel Col C ('Metric')
  domain TEXT NOT NULL CHECK (domain IN (
    'liquidity','creative_results','retention_and_economics','matching','brands',
    'creators','production_and_review_sla','money','content_performance',
    'funnel_drop_offs','community_ai_safety_and_support'
  )), -- Excel Col D ('Domain', 11 domains)
  definition TEXT NOT NULL, -- Excel Col E ('Definition')
  formula_text TEXT, -- Optional structured formula annotation (NULL on Excel seed)
  sql_view_name TEXT NOT NULL UNIQUE CHECK (sql_view_name = 'v_kpi_' || metric_key), -- Excel Col L ('SQL view'; v_kpi_active_campaigns aliases v_active_campaigns)
  unit TEXT NOT NULL CHECK (unit IN ('%','count','money','hours','ratio','days','score','seconds')), -- Excel Col F ('Unit')
  grain TEXT NOT NULL CHECK (grain IN ('live','day','week','month')), -- Excel Col G ('Grain'; 'month' reserved by BKO-250)
  phase TEXT NOT NULL CHECK (phase IN ('pilot','after_pilot','when_the_feature_exists')), -- Excel Col H ('Phase': 382 / 108 / 20)
  source TEXT NOT NULL CHECK (source IN ('north_star','main_kpi','catalogue')), -- Excel Col M ('Source': 7 / 20 / 483)
  daily_review_group TEXT CHECK (daily_review_group IN (
    '1_brands','2_creators','3_matching','4_production',
    '5_quality','6_content_performance','7_money','8_trust_support'
  )), -- Excel Col O ('Daily pilot review group', 50 metrics; NULL on 460)
  target NUMERIC(18,4), -- Parsed numeric from Excel Col P ('Target'; NULL for 'Set by founders'/'Monitor...' or blank)
  target_label TEXT, -- Verbatim Excel Col P label (e.g. '> 80%', '100% (MNG-002)', 'Set by founders')
  amber_threshold NUMERIC(18,4), -- Not in Excel; NULL on seed, edited via BKO-API-135 (BKO-279)
  red_threshold NUMERIC(18,4), -- Not in Excel; NULL on seed, edited via BKO-API-135 (BKO-279)
  direction TEXT NOT NULL CHECK (direction IN ('higher','lower','monitor')), -- Excel Col Q ('Better when': 291 / 164 / 55)
  customer_audience TEXT NOT NULL CHECK (customer_audience IN ('staff_only','brand','creator','both')), -- Excel Col R ('Also shown to customers': 470 / 19 / 13 / 8)
  allowed_filters TEXT[] NOT NULL DEFAULT '{}' CHECK (allowed_filters <@ ARRAY[
    'date_range','country','currency','niche','objective',
    'campaign_type','payer_type','budget_mode','workspace_size'
  ]), -- Excel Col K normalized snake_case tokens
  owner_role TEXT NOT NULL CHECK (owner_role IN ('super_admin','operations','finance','support','trust_safety','account_manager')), -- Excel Col I ('Owner role')
  visibility_roles TEXT[] NOT NULL CHECK (visibility_roles <@ ARRAY[
    'super_admin','operations','finance','support','trust_safety','account_manager'
  ]), -- Excel Col J base roles (AM workspace scope enforced by RLS)
  version INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('draft','live','retired')), -- Excel Col N ('Status at launch': 382 live, 128 draft)
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Single source of truth bridge between B.6.2 (v_active_campaigns) and M-048 (v_kpi_active_campaigns)
CREATE OR REPLACE VIEW v_kpi_active_campaigns AS SELECT * FROM v_active_campaigns;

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
  created_by UUID REFERENCES users(id), -- NULL for system-generated Monday weekly_summary (BKO-JOB-031)
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pilot_review_singleton
  ON pilot_review_entries (entry_date, kind) WHERE kind IN ('reviewed','weekly_summary');
CREATE INDEX IF NOT EXISTS idx_pilot_review_open_actions
  ON pilot_review_entries (status, due_date) WHERE kind = 'action' AND status = 'open';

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
-- 6. Account Manager RLS Defence-in-Depth on staff_admin Role (Section 4.2)
-- ============================================================================
CREATE POLICY pol_staff_admin_workspaces ON workspaces
  FOR ALL TO staff_admin
  USING (
    COALESCE(current_setting('app.staff_am_scoped', true), 'false') <> 'true'
    OR id IN (SELECT app_am_allowed_workspace_ids(NULLIF(current_setting('app.staff_user_id', true), '')::uuid))
  );
```

---

## 13. CI RBAC Matrix Generator, Copy Hygiene & Staging Acceptance Gates (`BKO-E2E-01..34`)

### 13.1 Infrastructure Variables Contract (`infra/env/common.env`)

`infra/env/common.env` and `infra/scripts/{10,30,40,50,55,60,70}-*.sh` provision and verify the Back Office resources using the exact naming convention of `portal-dyna-dev-technical-spec.md` (`v1.1`):

```bash
# Back Office Dedicated Service Account, Cloud Run, ALB & Cloud Armor
SA_ADMIN="dyna-sa-admin"
ADMIN_SERVICE_NAME="admin-api"
NEG_ADMIN_NAME="dyna-neg-admin"
BACKEND_SERVICE_ADMIN="dyna-bs-admin"
ARMOR_ADMIN_POLICY="dyna-armor-admin"

# Cryptography, WORM Archive & Pub/Sub Buses
KMS_KEY_HMAC="dyna-under18-hmac"
BUCKET_AUDIT_ARCHIVE="${PROJECT_ID}-audit-archive" # eur4, CMEK, 10-year locked retention
PUBSUB_CONFIG_EVENTS="dyna-config-events"
PUBSUB_ADMIN_TOPBAR="dyna-admin-topbar"
```

### 13.2 Automated CI RBAC Matrix Test Generator (`BKO-E2E-29`, `TEC-TST-2`)

To guarantee `Appendix F` parity (`FD-05`: **137 endpoints, 0 mismatches**) never regresses across releases:
1. `backend/crates/admin_auth/rbac_manifest.toml` declares every `BKO-API-001`..`137` entry alongside its HTTP method, route template, `B.1.3` row number, allowed role modes (`Write`, `ReadRedacted`, `Masked`, `Propose`, `AmScoped`, `Forbidden`), `StepUpFamily`, `TwoPersonRule`, and required `RedactionGroup` assertions.
2. `cargo test -p admin_api --test rbac_matrix_generated` runs a build-time macro / table-driven `nextest` suite against a real Testcontainers PostgreSQL 16 + Valkey instance:
   - **Completeness gate:** Reflects over the compiled `utoipa` OpenAPI router (`docs/openapi/openapi-admin.json`). If any mounted `/admin/api/*` route lacks a `rbac_manifest.toml` entry, the test panics immediately.
   - **Cartesian role verification (`136 active endpoints x 8 actor profiles` = `1,088+` cases):**
     1. Unauthenticated (no cookie) -> asserts `401`.
     2. Staff without enrolled TOTP -> asserts `403 mfa_enrollment_required`.
     3. Each of the 6 pure roles (`super_admin`, `operations`, `finance`, `support`, `trust_safety`, `account_manager` on assigned workspace `W1` AND unassigned workspace `W2`) + `operations + dispute_lead` + `operations + ai_review`.
     4. For every `Forbidden` cell (and `AM` on `W2`): asserts HTTP `403 forbidden` with zero entity fields in body and `1` new `security.access_denied` row in `audit_events`.
     5. For every `ReadRedacted` / `Masked` cell: asserts HTTP `200`, asserts restricted fields are `null` (or masked `"[contact hidden]"` / `last4`), and asserts exact membership in response `"redacted": [...]`.
     6. For every `SU` endpoint: asserts `401 step_up_required` without step-up or with a *different* `StepUpFamily` granted, and `200`/`202` once the matching family is granted.
     7. For every mutating endpoint: asserts `403 csrf_validation_failed` without `X-CSRF-Token`, and `400`/`422 audit_reason_required` with missing or `< 8`-char reason.

### 13.3 CI Copy Hygiene, Bundle Isolation & Live-Stack Gates (`BKO-004`, `BKO-270`, `BKO-273`)

Every pull request executes static gates in `< 10 seconds`, paired with live-stack and post-deploy posture checks:
1. `scripts/ci/check-admin-bundle-isolation.mjs`: Parses Vite's `frontend/dist/app/.vite/manifest.json` and fails if any customer chunk imports `frontend/src/admin/*`, references `/admin/api` or `openapi-admin`, or contains bypass strings (`2FA=000000`, `skipMfa`, `DEMO_ADMIN`, `bypassStepUp`).
2. `scripts/ci/check-hardcoded-copy.mjs`: Parses `frontend/src/app/**/*.{ts,tsx}` ASTs and fails on unkeyed customer display strings (`BKO-270`).
3. `scripts/ci/check-copy-hygiene.py`: Scans customer/staff seed strings, email templates, Help Center seed markdown, and specifications for `U+2014` em dashes, the banned third-party holding term (`BR-02`), the banned ease adverbs (`CPY-002`), and the retired pre-v2.2 post-approval holding phrase (`CPY-004`).
4. `scripts/ci/verify-live-stack.py`: End-to-end live integration verifier exercising both Vite proxies (`9010` & `9011`) -> Rust APIs (`9000` & `9001`) -> PostgreSQL with real HTTP cookie jars, RFC 6238 TOTP staff auth, CSRF tokens, 510 metrics, 50 daily review metrics, Copy CMS, reconciliation, double-entry ledger, and SHA-256 audit chain.
5. `infra/scripts/70-verify-posture.sh`: Read-only GCP security posture audit verifying all 6 private buckets (`PAP=enforced`, `UBLA=True`, `audit-archive` retention/lock), zero user-managed SA keys, Cloud SQL private-IP + `ENCRYPTED_ONLY` + deletion protection, active versions on all 13 core Secret Manager secrets, Cloud Run ingress locks, and every required WAF + rate-limit rule priority on both `dyna-armor-api` and `dyna-armor-admin`.

### 13.4 Complete Staging Acceptance Gate Suite (`BKO-E2E-01`..`34`, `B.12`)

Every gate below is automated in Playwright + Rust integration tests on `portal-dyna-stg` (Stripe test mode) and **MUST** pass before production cut-over (`B.12` `01..30` plus `v2.4`/`v2.6` additions `31..34`):

| Gate ID | Scenario & Pass Criteria |
|---|---|
| **`BKO-E2E-01`** | **RBAC & Mandatory TOTP.** New `support` staff signs in without TOTP -> forced to enrolment, all `/admin/api/*` return `403 mfa_enrollment_required`. After TOTP: `GET /safety/cases` returns `original_body: null` in `redacted[]`; `PUT /config` & `POST /matching/decisions` return `403`. `finance` `PUT /config` on `creator_commission_bps` (with `config_content` step-up) returns `200`; on `brand_approval_window_hours` returns `403`. |
| **`BKO-E2E-02`** | **Audit Trail & WORM Integrity.** `POST /matching/decisions` with empty `audit_reason` returns `422 audit_reason_required` (missing header without body returns `400 audit_reason_required`). Valid reason writes `matching_decisions` + `audit_events` (`actor_roles_snapshot`, `before`, `after`, `row_hash`) + `audit_request_meta`; `UPDATE audit_events` by `staff_admin`/`app` fails with `SQLSTATE 55000`; `audit-export` manifest SHA-256 matches WORM object in `BUCKET_AUDIT_ARCHIVE`. |
| **`BKO-E2E-03`** | **Manual Matching & Fit Label.** Creator applies -> hidden from brand (`pending_staff_review`); `OPS` approves -> brand sees `"80%+ Fit"` snapshot, **zero numeric score** in DOM or JSON across brand/creator/admin APIs, job thread stays `is_locked = true` until brand selects + creator confirms, and `"Median time to staff match"` updates. |
| **`BKO-E2E-04`** | **Dynamisia-Managed Shipping (`FD-03`, `FD-04`).** Creator confirms shipping job -> `quote_needed` task + `N-STF-16`; zero `2/3` request yet; `OPS` saves `EUR 12.90` quote -> `N-PAY-02` sent with `2/3` + shipping lines; before payment, `PATCH /shipping/tasks/:id` (`shipped`) returns `409 shipping_not_funded` even for `super_admin`; after `2/3 + S` payment, task becomes `ready_to_ship`; `OPS` reveals address (`audit_events` + `sensitive_reveals`), marks shipped -> brand sees tracking link and **zero** address/phone keys in any brand/agency DTO; creator marks `"Received"` -> `deadline_from_receipt` shifts deadline (`N-CRT-27`, `N-BRD-17`). |
| **`BKO-E2E-05`** | **Contact Masking & Case Escalation.** Creator sends `"Ping me on WhatsApp +351 912 345 678"` -> brand sees `"[contact hidden]"`, `masking_events` + `safety_cases` (`low`) created; `TS` reveals highlighted original (`OPS` sees masked only); 2 more events in 7d escalate case to `high` (`N-STF-18`); `warn` sends `N-TS-03` and increments `confirmed_offence_count`. |
| **`BKO-E2E-06`** | **Two-Founder Rule & Ledger Balance.** `FIN` founder A records `EUR 1,250.00` manual payout -> `202 awaiting_second_approval`; founder A calling `POST /approval-requests/:id/approve` gets `403 self_approval_forbidden`; `SA` founder B approves with `money` step-up -> status `sent`, `T-14` balances, `GET /finance/reconciliation` returns `discrepancy_count: 0`. `USD 1,050.00` (`< USD 1,100`) executes without 2P. |
| **`BKO-E2E-07`** | **Read-Only `"View as"` Sandbox.** `SUP` starts `"View as"` on brand Owner -> `ACL-007` banner shown; `POST /api/v1/workspaces/:id/campaigns` returns `403 impersonation_read_only`; `GET /api/content/:id?variant=original` returns `403`; messages viewed stay unread for Owner; `impersonation_page_views` records every route; session auto-expires at `30m`; targeting a `staff` user returns `403`. |
| **`BKO-E2E-08`** | **Approve Releases Payment; Timeout Never Approves (`FD-01`).** (a) Creator submits -> `N-PAY-04` sent, `Approve` button disabled (`"Waiting for the final 1/3"`); payer funds `3/3` -> Manager approves all assets -> single transaction posts `T-05`, initiates Stripe transfer `T-06`, sends `"Approved and paid"` (`N-CRT-11` + `N-CRT-13`), check `R-09` passes. (b) `72h` review expiry on second job creates `staff_tasks` + `N-STF-05` with **zero** approval and **zero** money movement; setting `approval_expiry_action = "auto_approve"` returns `422`. |
| **`BKO-E2E-09`** | **Pre-Approval Dispute Freeze (`FD-02`).** Brand disputes job with `2/3` held (`EUR 200` of `300`) -> all milestones immediately `on_hold`, customer money/approve actions locked, staff join thread; `OPS` proposes `EUR 100` settlement (`comm 15, net 85, refund 100`); both accept; `FIN` confirms -> `T-07` + `T-08` balance, brand fee untouched. Disputing an already approved job returns `409 invalid_transition`. |
| **`BKO-E2E-10`** | **Contested Dispute Separation (`BKO-014`).** Brand contests proposal -> first handler and Finance confirmer receive `403` on `POST /disputes/:id/second-review`; distinct `SA` or `OPS + dispute_lead` issues final decision (`N-DSP-04`). |
| **`BKO-E2E-11`** | **Niche Gate & Apply-Only Dyna Cross-Niche (`FD-07`).** SaaS creator excluded from restaurant campaign (`409 hard_filter_failed` on `target_niche`). Dyna recommends campaign in `"For you"` from food-video portfolio tags -> creator applies -> `"Dyna cross-niche"` badge shown and `OPS` approves with `dyna_cross_niche` (while brand/staff invitations without creator application still fail niche gate). `SA` adding `niche_equivalences` unlocks equivalent niches. |
| **`BKO-E2E-12`** | **Pending-Review Creator Gate (`FD-21`).** Application from `pending_review` creator returns `409 creator_not_reviewed`; inline `"Review profile now"` approves profile -> application approval succeeds. |
| **`BKO-E2E-13`** | **Managed Match Shortlist (`MNG-002`).** `"Deliver shortlist"` disabled until `>= 3` creators with brand reasons added (`R` locked on add); `36h` alert (`N-STF-02`); delivery shows `"Recommended by Dynamisia (80%+ Fit)"` (`N-BRD-07`, `N-CRT-05`) and writes `learning_records`. |
| **`BKO-E2E-14`** | **48h Replacement Window & Brand Fee (`CAN-005`).** Sole creator declines pre-production -> `N-BRD-16` & `N-STF-15`; after `48h` with no replacement, `EUR 20` `brand_fee_deferred` auto-refunds (`T-08`, `N-PAY-08`); if replaced and enters `In production`, `T-04` recognises revenue. |
| **`BKO-E2E-15`** | **Reconciliation Payout Circuit-Breaker (`BKO-152`).** Injected milestone/ledger mismatch causes `BKO-JOB-004` to report `discrepancy_count: 1` (`R-02`), send `N-STF-10`, turn `Ledger` pill red, and reject transfer retries, manual payouts, and staff refunds with `409 reconciliation_blocked` until resolved. |
| **`BKO-E2E-16`** | **Account Manager Isolation (`BKO-016..018`).** `AM` assigned only `W1` sees zero `W2` rows in `/workspaces`, `/campaigns`, Omnibox, SLA pills, exports, and North-Star (`"Your accounts"`); `GET /workspaces/W2` returns `403` with empty detail; `AM` can allocate funds on `W1` (flag on) but receives `403` on `fund-deposits`. |
| **`BKO-E2E-17`** | **Under-18 Cloud KMS HMAC Blocklist (`BKO-127..129`).** `TS` confirms suspected minor (`destructive_moderation` step-up) -> active jobs cancelled (`CAN-004`), account closed, `under_18_blocklist` stores only `dyna-under18-hmac` digests; new sign-up with Gmail dot/plus variation (`a.n.a+2@gmail.com`) returns neutral `403` and sends `N-STF-23`. |
| **`BKO-E2E-18`** | **Config Release & One-Click Rollback.** `FIN` changes `creator_commission_bps` `1500 -> 1600` -> existing campaigns retain `1500` snapshot, new ones snapshot `1600`; `SA` rolls back release -> `1500` restored via `dyna-config-events` (`N-STF-19` each time). |
| **`BKO-E2E-19`** | **Session Timeouts & Instant Revocation.** Warning modal at `40m` idle; `45m` idle expires session (`401`); `8h` active session expires at `8h`; `PATCH /staff/:id/roles` revokes target's Valkey/DB session immediately on next call. |
| **`BKO-E2E-20`** | **Support 24h SLA.** Sunday `23:00` ticket fires `20h` `N-STF-08` to both founders and `24h` breach + hourly alerts; internal whisper note leaves clock running; first `public: true` reply stops clock. |
| **`BKO-E2E-21`** | **Segmented Broadcasts & Copy Gate.** Preview expires after `5m` (`409 preview_expired`); email-off users get in-app only; `email_suppressions` skipped; editor/API rejects em dash (`422 copy_validation_failed`). |
| **`BKO-E2E-22`** | **Recurring 10-Cycle Cap & Managed Funds (`FD-13`, `FD-21`).** 12-cycle pay-per-campaign rejected (`422`); accepted with `admin_managed_fund` + allocation; `-3d` cycle check prompts payer click (or applies `standing_instructions`) and fires `N-STF-21` on low allocation. |
| **`BKO-E2E-23`** | **Optimistic Concurrency (`If-Match`).** Two `OPS` staff open same application; A approves (`version 1 -> 2`); B's decline (`If-Match: 1`) returns `409 version_conflict` and reloads UI. |
| **`BKO-E2E-24`** | **Cross-Tenant Staff Content Isolation.** Staff thread reply in `W1` and targeted broadcast never leak to `W2` or out-of-audience creators in SQL, GCS `/api/content/{uuid}`, or Firestore paths. |
| **`BKO-E2E-25`** | **Usage-Rights Fee: Add-On Mode (`FD-10`, `BR-15`).** `B = EUR 300`, `R = EUR 100` (`add_on`), shipping `EUR 12.90`: locked at match approval, accepted at selection, `3/3` request is `EUR 200`, approval releases `EUR 355` (`0%` commission on `R`), payer total `EUR 432.90` (`Section 8.1`). |
| **`BKO-E2E-26`** | **Usage-Rights Fee: Included Mode & Ceiling (`FD-10`, `I-04.2`).** `B = EUR 300`, `R = EUR 100` (`included`): payer pays `EUR 320`, `15%` commission on `P = EUR 200` (`EUR 30`), approval releases `EUR 270`. Missing right rate blocks approval (`"Rights fee to agree"`); `included` `R >= B` returns `409 usage_rights_exceeds_budget`. |
| **`BKO-E2E-27`** | **User Locale & Live Display Currency (`FD-09`, `FD-18`).** Creator with `pt` + `BRL` receives Portuguese notifications and `"EUR 255 (about BRL ..., rate at HH:MM)"` from `fx_rates`; console stays in English/`EUR` displaying `pt · BRL` badge; stale rate `> 24h` hides `BRL` approximation. |
| **`BKO-E2E-28`** | **Pilot Support Without Rota (`FD-08`).** Rota UI hidden, zero rota-gap alerts, `09:00 UTC` founder digest (`BKO-JOB-027`) and `20h` `N-STF-08` operate cleanly. |
| **`BKO-E2E-29`** | **Automated Full RBAC Matrix (`FD-05`).** CI test suite (`Section 13.2`) executes all `136` active endpoints across all 6 roles, extra permissions, AM scopes, step-up families, CSRF, and redaction groups with `100%` pass rate. |
| **`BKO-E2E-30`** | **Editable Product Text CMS (`FD-20`).** `OPS` edits wizard step 5 hint and publishes -> live in `< 5m` via `dyna-config-events` (`N-STF-19`), one-click rollback restores prior text; `sensitive = true` fee text requires 2nd distinct approver; draft containing an em dash, the banned third-party holding term (`BR-02`), the banned ease adverbs (`CPY-002`), or missing `{amount}` is rejected (`422`); `SA` glossary rename updates all locales in one release. |
| **`BKO-E2E-31`** | **Adding a New Language (`FD-15`).** `SA` triggers `"Draft with Dyna"` for `ja` -> `ai_draft` versions generated using glossary -> staff verifies key screens, 2P approves `sensitive` strings, Japanese masking patterns pass unit tests -> `SA` adds `ja` to `supported_ui_languages` -> creator uses Japanese UI and brand uses `"Translate to English"` with `"Show original"`. |
| **`BKO-E2E-32`** | **Creator Usage-Rights Terms Filter (`FD-16`).** Creator offering paid social up to `6m` and `raw_footage: false` is excluded from `12m` or raw-footage campaigns; on `6m` campaign, exact per-right breakdown matches across staff card, brand profile, and selection dialog with `0%` commission on `R`. |
| **`BKO-E2E-33`** | **Real Carrier Shipping Cost (`FD-17`).** Quote `EUR 12.90` paid at `2/3`; actual carrier cost `EUR 15.40` adds `EUR 2.50` adjustment on `3/3` (or standalone `shipping_adjustment` `T-18` post-`3/3` without blocking approval); lost-parcel replacement charged to brand; `R-08` passes. |
| **`BKO-E2E-34`** | **Founders' Daily Pilot Review (`FD-23`).** `06:05 UTC` `pilot-daily-snapshot` populates all 50 daily metrics; `/admin` **Today** tab renders `"Results reporting rate (7 days)"` `100%` (`green`), `"Median CPA"` (`monitor`), and `"Stuck now"` unpaid `3/3 > 72h`; `07:30 Europe/Lisbon` sends `N-STF-25` to both `SA` founders; carry-over action persists until marked `done`; `SUP` sees only its 2 support metrics in group `8_trust_support` (`visibility_roles` from `docs/dynamisia_metric_catalogue_510.xlsx`). |

---

*End of Back Office Technical Specification.*
