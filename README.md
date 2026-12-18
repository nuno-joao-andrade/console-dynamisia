# Dynamisia (`portal-dyna-dev`) Monorepo

Production codebase, specifications, 530-metric colour-coded analytics catalogue, and Google Cloud infrastructure for **Dynamisia**: the UGC creator marketplace (public site, brand and agency workspaces, creator platform, and isolated `/admin/*` Back Office staff console).

---

## 1. Authoritative Specifications & Contracts

| Document | Version & Date | Scope |
|---|---|---|
| [20261207part2.md](file:///home/nja/projects/laura/project/correction_v5/20261207part2.md) | `correction_v5` (7 Dec 2026) | Final pre-launch polish & fixes: auto-scrolling message threads with dynamic composer clearance & `"Jump to latest"`, compact message attachment thumbnails/chips, message translation `HTTP 403` resolution (Cloud Armor `php-v33-stable` natural-language parens false-positive opt-out + unified translation payload handling + Brand Brief translation), Creator Growth Center `plant` icon, strict sub-tab order (`Overview`, `Goals`, `Diary`, `Challenges`, grouped `Academy` + `Studio`), top-nav `Diary` button & unified button state parity matching Notifications, explicit Creator KPI creation/notes/educational guide (replacing vague `"Update progress"` with timestamped metric readings & recent deltas) + **Creator Performance Data Ingestion** (`POST /api/v1/creator/performance/ingest` auto-syncing KPIs), **Virtual Notebook View** with 5 persisted aesthetic themes (`PUT /api/v1/creator/diary/theme`) & rich entry types (media, alerts, post-its, links, screenshots), reliable Instagram handle CRUD/direct profile links/public profile enrichment (`POST /api/v1/creator/social-accounts/:id/enrich`), unified `"Create a group"` flow + post-creation visibility toggle, interactive Canva/MCP v1 import cards, low-density **Brand Brain** redesign with visual pipeline/charts & collapsible side input drawer, high-contrast chart palette, dynamic Brand top-nav badge counts (deduplicating stale invitations so counts match live DB entities), and immediate end-to-end Brand campaign publishing to Creator Opportunities (`open_for_applications`). |
| [20261207_review_brands_creators.md](file:///home/nja/projects/laura/project/correction_v4/20261207_review_brands_creators.md) & [docs/mcp-setup.md](file:///home/nja/projects/laura/project/docs/mcp-setup.md) | `correction_v4` (7 Dec 2026) | Final product revision: guaranteed campaign brief persistence & synthesis backfill (`brief_versions`), multi-objective campaigns (`objectives[]`), multi-creator fee formula (`€20 + €15 × (N - 1)`), US-based deferred tax/EIN mode & flexible default direct payment (card or bank account), structured-column **Brand Brain** with real persisted state transitions (`Accept` -> `accepted` -> `ready_for_campaign`), interactive Brand Goal checklists, multi-platform Brand & Creator social handles (TikTok, Instagram, YouTube, LinkedIn, X, BlueSky, Pinterest, custom), clickable work-progress Creator Home cards (`Balance`, `Campaigns done`, `Expected`, `Active campaigns`), simplified Creator **Net Payout** view (Production Fee removed), strictly private **Creator Diary ("The Creator Brain")** with colorable post-its/media (up to 500 MB) and Dynamisia Calendar alert sync, Creator KPI progress logging + trend chart, Public & Private Creator Groups with invite links, optional screening questions, search/broad-niche primary filtering, and Post/Comment reporting, auto-dismissing action toasts, time-neutral greetings (`Hello, {name}` / `Hi {name}`), 6-language on-demand translation + `"Show original"`, explicit browser microphone permission handling, unified `<CanopyFileUploader />`, 8-category left-sidebar Calendar filters, HTTP 403 / cross-role / `view_as` session fixes, and the **Dynamisia MCP Server** (`POST /api/v1/mcp`, `GET /api/v1/mcp/manifest`, `mcp-server/dynamisia-mcp.mjs`) for Claude Desktop + Canva workflows. |
| [20261204_dynamisia_brand_creator.md](file:///home/nja/projects/laura/project/corrections_v3/20261204_dynamisia_brand_creator.md) & [20261204_dynamisia_technical_specification.md](file:///home/nja/projects/laura/project/corrections_v3/20261204_dynamisia_technical_specification.md) | `corrections_v3` (4 Dec 2026) | Pre-launch Brand, Creator, and Back Office markup specifications: multi-currency (`EUR`/`USD`/`GBP`), clickable decluttered Brand Home, interactive quiz Brief Qualifier & 2-stage DHL shipping, 2-3s preview paywall & timestamped Campaign Usage Agreement, DynaBrain knowledge vault, umbrella workspaces, Owner-only payout approval RBAC, 72h Creator Stripe Connect gate, whole-number rounded Net payouts & Net-only CSV export, 1-5 skill stars & `"Why it matches you"` match %, emoji/run-on contact redaction (`Contact hidden`) + server flag log, Community polls/groups/link moderation, Insights custom date ranges, blue Calendar notes/prep time, multi-column Notifications Center, styled Coming Soon gates, and 9 Back Office roles incl. `stars_admin`. |
| [portal-dyna-dev-technical-spec.md](file:///home/nja/projects/laura/project/portal-dyna-dev-technical-spec.md) | `v1.7` (7 Dec 2026) | Google Cloud Platform & Rust/TypeScript platform technical specification (ALB, Cloud Armor WAF/rate limits, private GCS + Cloud CDN, self-hosted Plus Jakarta Sans `.woff2`, Canopy `navv13` + `corrections_v3`/`v4`/`v5` Brand/Creator features, Dynamisia MCP Server `/api/v1/mcp`, Cloud Run, Cloud SQL PG 16 + RLS, Identity Platform, KMS CMEK + `HMAC_SHA256`, Pub/Sub, Valkey, and Step 55/60 deployment). |
| [portal-dyna-dev-backoffice-technical-spec.md](file:///home/nja/projects/laura/project/portal-dyna-dev-backoffice-technical-spec.md) | `v1.5` (7 Dec 2026) | Dedicated Back Office (`/admin/*`) engineering specification (`admin-api` isolation, `.bo-shell` console, 9 staff roles incl. `founder`/`moderation`/`stars_admin`, full Public/Private Creator Group management & join-request approval, Community Post & Comment Reporting moderation queue, fixed `view_as` impersonation URLs, Shipping & DHL Desk, Stars & Challenges delegation, Safety/Redaction Flags/Alert Routing, Matching Board `R1..R17`, 530-metric 11-group dashboards, `__Host-dyna_admin_sid`, TOTP step-up, `X-Audit-Reason`, and 10-year WORM audit archive). |
| [portal-dyna-dev-data-structures.md](file:///home/nja/projects/laura/project/portal-dyna-dev-data-structures.md) | `v1.7` (7 Dec 2026) | Complete PostgreSQL 16 relational schema, embedded SQL migrations (`000001..000015`), 530 `v_kpi_*` views, `creator_performance_uploads`, `creator_profiles.diary_theme`, `creator_goals.{notes,metric_unit,kpi_category}`, `creator_diary_items`, `creator_social_accounts`, `community_reports`, `dynabrain_items`, `campaigns.objectives`, `goals.checklist`, `community_groups` invite/screening fields, Firestore projections, Valkey keyspace, GCS object layout, and Rust/OpenAPI/MCP read models. |
| [dynamisia_metric_groups_530.csv](file:///home/nja/projects/laura/project/corrections/dynamisia_metric_groups_530.csv) | Master Seed (`FD-24`, `FD-34`) | Authoritative 530-metric mapping (`M-001..M-530`, including Group 11 `M-511..M-530`) across 11 colour-coded groups, sub-groups, chart types, Today flags, and North-Star flags (extending [dynamisia_metric_catalogue_510.xlsx](file:///home/nja/projects/laura/project/docs/dynamisia_metric_catalogue_510.xlsx)). |
| [openapi-customer.json](file:///home/nja/projects/laura/project/docs/openapi/openapi-customer.json) & [openapi-admin.json](file:///home/nja/projects/laura/project/docs/openapi/openapi-admin.json) | OpenAPI `3.1` | Isolated customer (`/api/v1/*`) and Back Office (`/admin/api/*`) API contracts (exported directly from Rust routers). |
| [infra/README.md](file:///home/nja/projects/laura/project/infra/README.md) | `v1.2` (2 Dec 2026) | Structured, idempotent `gcloud` CLI provisioning, Secret Manager inventory, Cloud Armor rules, posture verification, and disaster recovery runbook. |

---

## 2. Architecture Summary

- **Backend ([backend/](file:///home/nja/projects/laura/project/backend)):** Rust 2024 modular monolith (`#![forbid(unsafe_code)]`, 17 crates + single `dynamisia` binary compiled into `gcr.io/distroless/cc-debian12:nonroot`). Runs as physically isolated Cloud Run services (`api` in `RUN_MODE=serve`, `admin-api` in `RUN_MODE=serve-admin`, internal `worker` in `RUN_MODE=worker`) and Cloud Run Jobs (`migrate`, `scan-file`, `reconcile-payments`, `fx-rates-sync`, `audit-export`, `pilot-daily-snapshot`, `metrics-refresh`, `retention-purge`, `shop-releases`, `digests`, `monthly-statements`, `seed`).
- **Frontend ([frontend/](file:///home/nja/projects/laura/project/frontend)):** TypeScript + React + Vite dual-target workspace producing two strictly isolated SPA bundles (`dist/app` for `/app/*` and `dist/admin` for `/admin/*`, verified by [check-admin-bundle-isolation.mjs](file:///home/nja/projects/laura/project/scripts/ci/check-admin-bundle-isolation.mjs) per `BKO-004`) with self-hosted fonts (`TEC-FE-8`) and zero unkeyed customer copy ([check-hardcoded-copy.mjs](file:///home/nja/projects/laura/project/scripts/ci/check-hardcoded-copy.mjs)).
- **Edge, Storage & WAF ([infra/](file:///home/nja/projects/laura/project/infra)):** Global External Application Load Balancer (`EXTERNAL_MANAGED`) fronting private Cloud Storage backend buckets (`static` and `public-media` via Cloud CDN + `dyna-armor-edge`) and serverless NEGs (`api` via `dyna-armor-api` and `admin-api` via `dyna-armor-admin`), enforcing OWASP CRS v3.3 + `cve-canary` + `json-sqli-canary` WAF rules, HTTP method allowlists, sanctioned-region blocks, and L7 rate-based bans.

---

## 3. Canonical Port Registry (`TEC-PORT-1`: All Technical Ports >= 9000)

Only the public Global External ALB listens on `443` / `80`. Every internal service, dev server, database, cache, and emulator uses ports `9000`-`9099`:

| Port | Variable | Component |
|---|---|---|
| `9000` | `API_PORT` | Customer API (`RUN_MODE=serve`, `/api/v1/*`, `/api/content/{uuid}`, `/healthz`) |
| `9001` | `ADMIN_API_PORT` | Back Office API (`RUN_MODE=serve-admin`, `/admin/api/*`, `/admin/api/stream`, `/admin/healthz`) |
| `9002` | `WORKER_PORT` | Internal Worker (`RUN_MODE=worker`, `/internal/events/*`, `/healthz`) |
| `9010` | `FRONTEND_APP_PORT` | Customer SPA Vite dev/preview (`frontend/app/index.html`) |
| `9011` | `FRONTEND_ADMIN_PORT` | Back Office SPA Vite dev/preview (`frontend/admin/index.html`) |
| `9020` / `9021` | `PG_PORT` / `PG_REPLICA_PORT` | Local PostgreSQL 16 primary / analytics read replica |
| `9030` | `VALKEY_PORT` | Local Valkey cache, quotas, sessions & locks |
| `9040` / `9041` | `GCS_EMULATOR_PORT` / `CLAMAV_STUB_PORT` | `fake-gcs-server` (6 private buckets) / ClamAV scanner stub |
| `9050`–`9053` | `FIREBASE_*_PORT` / `PUBSUB_EMULATOR_PORT` | Auth (`9050`), Firestore (`9051`), Pub/Sub (`9052`), Emulator UI (`9053`) |
| `9060` | `STRIPE_MOCK_PORT` | Stripe CLI / local webhook forwarder |
| `9070` / `9071` | `MAILPIT_SMTP_PORT` / `MAILPIT_UI_PORT` | Local SMTP capture & inbox UI |
| `9090` | `METRICS_SCRAPE_PORT` | Local OpenTelemetry / diagnostics scrape endpoint |

---

## 4. Verification & CI Gates

```bash
# 1. Rust formatting, strict clippy, unit tests & 137-endpoint RBAC matrix
cargo fmt --manifest-path backend/Cargo.toml --check
cargo clippy --manifest-path backend/Cargo.toml --workspace --all-targets -- -D warnings
cargo test --manifest-path backend/Cargo.toml --workspace

# 2. Frontend typecheck, unit tests & isolated dual Vite builds (dist/app & dist/admin)
pnpm --dir frontend run typecheck
pnpm --dir frontend run test
pnpm --dir frontend run build

# 3. Fast static CI gates (bundle isolation, unkeyed copy AST check, copy hygiene & shell syntax)
node scripts/ci/check-admin-bundle-isolation.mjs
node scripts/ci/check-hardcoded-copy.mjs
python3 scripts/ci/check-copy-hygiene.py
bash -n infra/provision.sh infra/lib/common.sh infra/scripts/*.sh
shellcheck -x infra/provision.sh infra/lib/common.sh infra/scripts/*.sh

# 4. End-to-end live local stack verification (Vite 9010/9011 -> Rust 9000/9001 -> PostgreSQL)
python3 scripts/ci/verify-live-stack.py
```

---

## 5. Google Cloud Deployment (`portal-dyna-dev`)

```bash
# Preview all 337 planned gcloud commands without mutating GCP
./infra/provision.sh --env dev --dry-run

# Provision full dev infrastructure, Cloud SQL, 18 secrets, Cloud Build image, migrations, Cloud Run, static SPAs & ALB/Cloud Armor
./infra/provision.sh --env dev

# Run read-only security posture audit post-deploy
./infra/provision.sh --env dev --only 70
```

See [infra/README.md](file:///home/nja/projects/laura/project/infra/README.md) for single-step execution, Secret Manager rotation, 10-year audit-archive lock rules, and `europe-west4` disaster recovery.
