# Dynamisia Infrastructure (`gcloud` CLI Scripts)

Idempotent, non-interactive `gcloud` CLI scripts and declarative YAML/JSON configurations implementing [portal-dyna-dev-technical-spec.md](file:///home/nja/projects/laura/project/portal-dyna-dev-technical-spec.md) `v1.7` (aligned with [20261207part2.md](file:///home/nja/projects/laura/project/correction_v5/20261207part2.md) `correction_v5`, [20261207_review_brands_creators.md](file:///home/nja/projects/laura/project/correction_v4/20261207_review_brands_creators.md) `correction_v4`, [portal-dyna-dev-backoffice-technical-spec.md](file:///home/nja/projects/laura/project/portal-dyna-dev-backoffice-technical-spec.md) `v1.5`, and [portal-dyna-dev-data-structures.md](file:///home/nja/projects/laura/project/portal-dyna-dev-data-structures.md) `v1.7`).

## Why Structured `gcloud` Scripts
- **Zero state-file risk:** `gcloud` queries live Google Cloud APIs directly (`describe`-before-`create`/`update`), so there is no remote state file to lock, drift, or leak plaintext secrets (`TEC-SEC-3`, `TEC-OPS-1`).
- **Deterministic & non-interactive:** every command passes `--project="${PROJECT_ID}"`, explicit `--region` / `--location` / `--global`, and `--quiet`.
- **Safe preview:** `--dry-run` (`DRY_RUN=1`) renders templates and prints every planned `gcloud` invocation (`337` planned commands on `dev`) without making network mutations, and URL maps are validated against Google Compute Engine `UrlMap` schemas (`gcloud compute url-maps validate`) prior to import.

## Directory Layout

```text
infra/
  provision.sh                       Entrypoint (--env dev|stg|prod [--dry-run] [--only <step>] [--apply-org-policies])
  env/
    common.env                       Shared names, EU regions, 9000+ ports, SAs, KMS, Pub/Sub, ALB & Armor names
    dev.env                          portal-dyna-dev overrides (dev.dynamisia.com, admin.dev.dynamisia.com, ADMIN_MAX_INSTANCES=1)
    stg.env                          portal-dyna-stg overrides (stg.dynamisia.com, admin.stg.dynamisia.com)
    prod.env                         portal-dyna-prod overrides (HA SQL, DR replica, 10y locked audit archive, enforce WAF)
  lib/
    common.sh                        Strict Bash mode, logging, DRY_RUN wrapper, template renderer
  configs/
    firestore.rules                  Deny-all-writes Firestore Security Rules (/users/{uid}/** + /staff/{uid}/**)
    cors-quarantine.json.tpl         Strict app-origin CORS for uploads-quarantine (Section 8.2, ports >= 9000 in dev)
    lifecycle-7d.json                7-day auto-delete rule for quarantine and exports (Section 8.1)
    url-map-https.yaml.tpl           Global ALB routing (/api/*, /healthz, /admin/api/*, /admin/healthz, /a/*->301 /admin/*, /app & /admin bundles)
    url-map-http-redirect.yaml.tpl   Port 80 -> 301 HTTPS redirect map
    org-policies/                    Organization Policy YAML templates (Section 11.4)
  scripts/
    00-enable-apis.sh                Enable Appendix A APIs (incl. Cloud Build & Pub/Sub) and GCP service agents
    05-org-policies.sh               Optional org-policy enforcement (--apply-org-policies)
    10-iam-and-kms.sh                5 service accounts (incl. dyna-sa-admin), WIF, KMS (CMEK + HMAC), 18 Secret Manager secrets
    20-network.sh                    Custom VPC, subnets, Cloud NAT static IP, PSA (SQL), PSC (Valkey)
    30-storage.sh                    6 private GCS buckets (incl. 10y retention audit-archive), CMEK, CORS, IAM
    40-data-and-identity.sh          Cloud SQL PG 16, DB role + database-url-* secrets sync, Valkey, Firestore EU, Identity Platform
    50-compute-and-jobs.sh           Artifact Registry, Pub/Sub, Cloud Run bootstrap (api, admin-api, worker), Jobs, Scheduler
    55-deploy-app.sh                 Cloud Build Rust image, PG migrations (000001..000016) & 530-metric seed, Run rollout, isolated SPA + self-hosted Plus Jakarta Sans upload
    60-edge-lb-and-armor.sh          Global ALB, SSL cert/policy, CDN, dyna-armor-edge, dyna-armor-api + dyna-armor-admin
    70-verify-posture.sh             Read-only post-run security posture verification (6 buckets, SAs, SQL, 13 secrets, Run, Armor)
```

## Key Architecture & Security Highlights (`v1.2`)
- **Single-entry Global External ALB (`EXTERNAL_MANAGED`):** every public surface sits behind `dyna-lb-ip` (`34.149.118.34` in `portal-dyna-dev`) with TLS (`MODERN` in `dev`/`stg`, `RESTRICTED` in `prod`; `SELF_MANAGED_CERT_BUNDLES` in `dev.env` uploads expiry-versioned Let's Encrypt certificates `dyna-cert-dev-YYYYMMDD` and `dyna-cert-admin-dev-YYYYMMDD` from gitignored `certificates/*.pem` onto `dyna-https-proxy`, while `stg`/`prod` use Google-managed `dyna-managed-cert`), QUIC (HTTP/3), HTTP `80 -> 301` HTTPS redirect, and ALB response security headers (`Strict-Transport-Security`, `Content-Security-Policy` with zero external font/form domains, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Permissions-Policy`).
- **Private Cloud Storage static & media hosting (`TEC-STA-1..4`, `BKO-004`):** `gs://<project>-static` and `gs://<project>-public-media` enforce `public_access_prevention=enforced` and `uniform_bucket_level_access=True`. Only GCP's Load Balancer and Cloud CDN service agents (`service-<PROJECT_NUM>@https-lb.iam.gserviceaccount.com` and `service-<PROJECT_NUM>@cloud-cdn-fill.iam.gserviceaccount.com`) hold `roles/storage.objectViewer`. `55-deploy-app.sh` uploads immutable hashed chunks (`/app/assets/*`, `/admin/assets/*`) and `no-cache` entrypoints (`/index.html`, `/app/index.html`, `/admin/index.html`, `/firebase-messaging-sw.js`) plus `/robots.txt`.
- **Comprehensive Cloud Armor WAF & L7 Adaptive DDoS/rate protection (`60-edge-lb-and-armor.sh`):**
  - Imported atomically via `gcloud compute security-policies import --file-format=json` with `advancedOptionsConfig.jsonParsing = "STANDARD"` (`jsonCustomContentTypes = ["application/problem+json", "application/vnd.api+json"]`) and Layer 7 DDoS Adaptive Protection (`--enable-layer7-ddos-defense`, `ruleVisibility = STANDARD`) enabled on both backend policies, packing up to 5 CEL subexpressions per rule (and `SRC_IPS_V1` `['*']` on priority `1200` catch-alls) so all 13 preconfigured OWASP/Canary WAF sets fit inside **19 total custom CEL rules** (`<= 20.0` default global `SECURITY_POLICY_CEVAL_RULES` quota).
  - `dyna-armor-edge` (`CLOUD_ARMOR_EDGE`): Google L3/L4 DDoS shield + priorities `210`/`211` sanctioned-jurisdiction block (`CU, IR, KP, SY, RU, BY`) on global backend buckets `dyna-bb-static` and `dyna-bb-public-media`.
  - `dyna-armor-api` & `dyna-armor-admin` (`CLOUD_ARMOR`): sanctioned-geo + HTTP method allowlist blocking `TRACE/TRACK/CONNECT/WebDAV` + null-byte/CRLF/double-encoded-traversal guard (`210`), optional Back Office VPN/CIDR lock (`220`, `ADMIN_ALLOWED_CIDRS`), consolidated OWASP CRS v3.3 + `cve-canary` + `json-sqli-canary` rules (`300`, `320`, `350`, `365`, and `375` JSON/NL-tuned sensitivity-2 SQLi + full sensitivity-2 XSS all actively enforced `deny(403)`), and IP `throttle` / `rate_based_ban` schedules (`150` strict POST Stripe/email webhooks, `1010` auth/register/login/reset/verify/2FA/tickets/leads ban, `1050` funding/approval/payouts/MCP/translation/AI throttle, `1100` writes throttle, `1200` global L7 flood ban).
- **Cloud Run & Cloud SQL isolation (`dev` Sandbox vs `stg`/`prod` HA):** `api` (`port 9000`) and `admin-api` (`port 9001`, `ADMIN_MAX_INSTANCES=1` in `dev` while `ENABLE_VALKEY=false`) enforce `--ingress=internal-and-cloud-load-balancing` (`900 s` stream/SSE timeout on Cloud Run); `worker` (`port 9002`) enforces `--ingress=internal`. Cloud SQL PostgreSQL 16 (`dyna-pg`) runs private-IP only (`sslMode=ENCRYPTED_ONLY`, regional CMEK `locations/${REGION}/keyRings/dyna-keyring/cryptoKeys/dyna-sql-cmek`), sized to the Enterprise **Sandbox** preset in `dev` (`SQL_TIER="db-f1-micro"` shared-core, `ZONAL`, `10 GB` SSD default, PITR off, 7 backups) and dedicated `2 vCPU / 8 GiB` `REGIONAL` HA + 7-day PITR + 30 backups in `stg`/`prod`, with forward-only SQL migrations (`20261122000001`..`20261202000011`) granting least-privilege runtime access and Cloud SQL-compatible RLS policies across `app`, `staff_admin`, `worker`, and `readonly`.
- **10-year WORM audit archive (`audit-archive`) & KMS MAC pepper (`dyna-under18-hmac`):** EU dual-region (`eur4`) CMEK bucket with retention policy (`86400s` in `dev`, `604800s` in `stg`, `315576000s` locked in `prod`, `BKO-006a`) and `HMAC_SHA256` KMS key for `under_18_blocklist` (`BKO-128`).

## Prerequisites
1. Google Cloud SDK (`gcloud` >= 500.0.0) and Python 3 installed locally or in CI (`pnpm` and Node.js 22+ if rebuilding `frontend/dist/{app,admin}` locally; Rust container builds run remotely via Cloud Build so local Docker is not required).
2. Target GCP project created and linked to an active billing account (e.g. `portal-dyna-dev`). Step `40` automatically initializes Identity Platform (`identityPlatform:initializeAuth`) when enabled.
3. Authenticated session (`gcloud auth login` locally, or Workload Identity Federation via `dyna-sa-ci` in CI).

## Usage

### 1. Preview all commands for `portal-dyna-dev` (no GCP changes)
```bash
./infra/provision.sh --env dev --dry-run
```

### 2. Provision the full `dev` environment (`portal-dyna-dev`)
```bash
./infra/provision.sh --env dev
```
*(Include `--apply-org-policies` if your principal holds `roles/orgpolicy.policyAdmin`.)*

### 3. Run or re-run individual steps (`--only <step>`)
```bash
# Build/push backend image via Cloud Build, run PG migrations + 510-metric seed, deploy Run services/jobs & upload SPAs
./infra/provision.sh --env dev --only 55

# Re-deploy Cloud Run & static SPAs reusing an existing Artifact Registry image
SKIP_IMAGE_BUILD=1 ./infra/provision.sh --env dev --only 55

# Re-apply Cloud Armor rules (dyna-armor-edge, dyna-armor-api, dyna-armor-admin) & Global Load Balancer config only
./infra/provision.sh --env dev --only 60

# Run read-only security posture checks across all 6 buckets, SAs, Cloud SQL, 13 core secrets, Cloud Run, and Cloud Armor
./infra/provision.sh --env dev --only 70
```
*(Step `55` also honours `SKIP_APP_DEPLOY=1` to provision pure infrastructure without deploying application code, and `APP_IMAGE=<uri>` to pin a specific container digest.)*

### 4. Secret Manager Inventory (18 EU-Replicated Secrets)
`10-iam-and-kms.sh` creates 18 EU-replicated (`europe-west1,europe-west4`) Secret Manager containers with per-workload `roles/secretmanager.secretAccessor` bindings:
- **Internal HMAC signing keys (5):** `content-token-hmac-key`, `inbound-email-hmac-key`, `admin-session-hmac-key`, `admin-csrf-hmac-key`, `audit-sign-hmac-key` (automatically seeded idempotently with 32-byte CSPRNG hex values when zero enabled versions exist; never overwritten on re-runs).
- **Cloud SQL credentials & connection URLs (8):** `db-app-password`, `db-staff-admin-password`, `db-worker-password`, `db-migrator-password`, plus `database-url-api`, `database-url-admin`, `database-url-worker`, `database-url-migrator` (automatically generated and kept synchronized with `dyna-pg`'s private IPv4 and `sslmode=require` by `40-data-and-identity.sh`).
- **External provider secrets (5):** `stripe-secret-key`, `stripe-webhook-secret`, `anthropic-api-key`, `email-provider-api-key`, `email-inbound-webhook-secret` (seeded with safe non-live placeholders in `dev` when empty so Cloud Run boots cleanly; rotate out-of-band with real provider keys before live provider testing):
```bash
printf '%s' "${STRIPE_SECRET}" | gcloud secrets versions add stripe-secret-key \
  --data-file=- \
  --project=portal-dyna-dev \
  --quiet
```

### 5. Production Audit Archive Retention Lock (`BKO-006a`)
In `infra/env/prod.env`, `AUDIT_RETENTION_SECONDS="315576000"` (10 years) and `LOCK_AUDIT_BUCKET="true"` lock `gs://portal-dyna-prod-audit-archive` via `gcloud storage buckets update --lock-retention-period`. Locking a bucket retention policy is **irreversible** (the bucket cannot be deleted until every object has satisfied its 10-year retention window, and the retention duration can never be shortened). Keep `LOCK_AUDIT_BUCKET="false"` in `dev` and `stg`.

## Disaster Recovery (`europe-west4`)
Per Section `14.3`, durable GCS buckets (`eur4`) and KMS keys (`eur4`) are already EU dual-region, and `prod` maintains a cross-region Cloud SQL read replica in `europe-west4`. During a primary-region (`europe-west1`) outage, promote the `europe-west4` SQL replica and run:
```bash
REGION=europe-west4 ./infra/provision.sh --env prod --only 20
REGION=europe-west4 ./infra/provision.sh --env prod --only 50
REGION=europe-west4 ./infra/provision.sh --env prod --only 55
REGION=europe-west4 ./infra/provision.sh --env prod --only 60
```
