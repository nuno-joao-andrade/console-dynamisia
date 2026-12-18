# Dynamisia Manual Deployment Guide (`dev`, `stg`, `prod`)

All deployments are **manual** via `./infra/provision.sh` (there are no GitHub Actions deployment workflows). Every environment loads shared defaults from `infra/env/common.env` followed by its environment override file (`infra/env/<env>.env`).

---

## 1. Environment Matrix

| Setting | Development (`dev`) | Staging (`stg`) | Production (`prod`) |
| --- | --- | --- | --- |
| **Env file** | `infra/env/dev.env` | `infra/env/stg.env` | `infra/env/prod.env` |
| **GCP Project ID** | `portal-dyna-dev` | `portal-dyna-stg` | `portal-dyna-prd` |
| **Primary Customer Domain** | `https://dev.dynamisia.com` | `https://stg.dynamisia.com` | `https://console.dynamisia.com` |
| **Admin Back Office Domain** | `https://admin.dev.dynamisia.com` | `https://admin.stg.dynamisia.com` | `https://admin.dynamisia.com` |
| **Primary Region / DR Region** | `europe-west1` / `europe-west4` | `europe-west1` / `europe-west4` | `europe-west1` / `europe-west4` |
| **Storage / KMS / Firestore** | `eur4` / `eur4` / `eur3` | `eur4` / `eur4` / `eur3` | `eur4` / `eur4` / `eur3` |
| **Cloud SQL (PostgreSQL 16)** | Zonal `db-f1-micro`, 10 GB, 7 backups, no PITR | Regional HA, 2 vCPU / 8 GiB, 50 GB, 30 backups, PITR | Regional HA, 2 vCPU / 8 GiB, 100 GB, 30 backups, PITR + DR replica (`europe-west4`) |
| **Memorystore for Valkey 8.0** | Disabled (`ENABLE_VALKEY=false`) | Enabled (`standard-small`, 1 replica) | Enabled (`standard-small`, 1 replica) |
| **Cloud Run `api` (port 9000)** | 0–10 inst, 1 vCPU / 512 Mi | 0–20 inst, 1 vCPU / 1 Gi | 1–50 inst, 2 vCPU / 1 Gi |
| **Cloud Run `admin-api` (port 9001)** | 0–1 inst, 1 vCPU / 512 Mi | 0–10 inst, 1 vCPU / 1 Gi | 1–10 inst, 1 vCPU / 1 Gi |
| **Cloud Run `worker` (port 9002)** | 0–3 inst, 1 vCPU / 512 Mi | 0–5 inst, 1 vCPU / 1 Gi | 1–10 inst, 2 vCPU / 1 Gi |
| **Scan Job** | 4 vCPU / 8 Gi | 4 vCPU / 8 Gi | 4 vCPU / 16 Gi |
| **TLS Policy / Min TLS** | `MODERN` / TLS 1.2 | `MODERN` / TLS 1.2 | `RESTRICTED` / TLS 1.2 |
| **Cloud Armor WAF Mode** | Enforced (`WAF_HIGH_SENSITIVITY_PREVIEW=false`) | Preview (`WAF_HIGH_SENSITIVITY_PREVIEW=true`) | Enforced (`WAF_HIGH_SENSITIVITY_PREVIEW=false`) |
| **SSL Certificates** | Self-managed Let's Encrypt (`dyna-cert-*-20270224`) or Google-managed (`dyna-managed-cert`) | Google-managed (`dyna-managed-cert`) | Google-managed (`dyna-managed-cert`, auto-renewed) |
| **Audit Bucket Retention** | 1 day (`LOCK_AUDIT_BUCKET=false`) | 7 days (`LOCK_AUDIT_BUCKET=false`) | 10 years (`LOCK_AUDIT_BUCKET=true`, irreversible) |

---

## 2. Prerequisites

1. **Local tools installed:**
   - Google Cloud SDK (`gcloud`) authenticated with an account that has deploy permissions on the target project:
     ```bash
     gcloud auth login
     gcloud config set project portal-dyna-prd   # or portal-dyna-dev / portal-dyna-stg
     ```
   - Node.js 22+ and `pnpm` (for building the Customer and Admin SPAs)
   - Rust toolchain (`cargo`) for local typecheck/unit tests (Docker image builds run remotely in regional Cloud Build `europe-west1`)
2. **Pre-deploy local checks (always run before deploying):**
   ```bash
   pnpm --dir frontend exec tsc --noEmit
   pnpm --dir frontend run build
   node scripts/ci/check-admin-bundle-isolation.mjs
   cargo check --manifest-path backend/Cargo.toml
   ```

---

## 3. Provisioning Steps Reference (`./infra/provision.sh`)

```bash
./infra/provision.sh --env <dev|stg|prod> [--dry-run] [--only <step>] [--apply-org-policies]
```

| Step | Script | Purpose |
| --- | --- | --- |
| `00` | `00-enable-apis.sh` | Enable required GCP APIs on the target project |
| `05` | `05-org-policies.sh` | Apply GCP Org Policies (opt-in via `--apply-org-policies`) |
| `10` | `10-iam-and-kms.sh` | Service accounts, IAM bindings, KMS keyring/keys, Secret Manager shells |
| `20` | `20-network.sh` | VPC (`dyna-vpc`), subnet, Private Service Access, PSC, Cloud NAT |
| `30` | `30-storage.sh` | GCS buckets (`-static`, `-public-media`, `-uploads-quarantine`, `-files`, `-exports`, `-audit-archive`) |
| `40` | `40-data-and-identity.sh` | Cloud SQL PostgreSQL 16 (+ DR replica in prod), Valkey, Firestore |
| `50` | `50-compute-and-jobs.sh` | Artifact Registry, Cloud Run services (`api`, `admin-api`, `worker`), `migrate` & `scan` jobs |
| `55` | `55-deploy-app.sh` | Cloud Build Docker image → run `migrate` job → deploy Cloud Run services → upload SPAs to GCS |
| `60` | `60-edge-lb-and-armor.sh` | Global External ALB, SSL certificates, Cloud Armor WAF policies, URL maps, CDN invalidation |
| `70` | `70-verify-posture.sh` | Automated 39-check live security & infrastructure posture audit |

---

## 4. First-Time Provisioning (New Environment, e.g. `portal-dyna-prd`)

### Step 1: Dry-run validation
```bash
./infra/provision.sh --env prod --dry-run
```

### Step 2: Provision base infrastructure (`00` through `50`)
```bash
./infra/provision.sh --env prod --only 00
./infra/provision.sh --env prod --only 10
./infra/provision.sh --env prod --only 20
./infra/provision.sh --env prod --only 30
./infra/provision.sh --env prod --only 40
./infra/provision.sh --env prod --only 50
```

### Step 3: Populate real secrets in Secret Manager (`portal-dyna-prd`)
Never commit secrets to git. Populate production secrets directly in GCP Secret Manager before deploying step `55`:
- `stripe-secret-key` — Stripe **live** secret key (`sk_live_...`)
- `stripe-webhook-secret` — Stripe **live** webhook signing secret (`whsec_...`)
- Transactional email provider env vars on the `api` Cloud Run service (one of):
  - `RESEND_API_KEY` (recommended)
  - `SENDGRID_API_KEY`
  - `POSTMARK_SERVER_TOKEN`
  - Plus `EMAIL_FROM="Dynamisia <no-reply@dynamisia.com>"`

### Step 4: Build SPAs & deploy application (`55`)
```bash
pnpm --dir frontend run build
node scripts/ci/check-admin-bundle-isolation.mjs
./infra/provision.sh --env prod --only 55
```

### Step 5: Provision Global External ALB, Cloud Armor & Google-managed SSL (`60`)
```bash
./infra/provision.sh --env prod --only 60
```

### Step 6: Point DNS A records to the static Global LB IP
Look up the provisioned IP:
```bash
gcloud compute addresses describe dyna-lb-ip --global --project=portal-dyna-prd --format='value(address)'
```
Create **DNS-only** (unproxied) `A` records pointing to that IP:
- `console.dynamisia.com` → `<dyna-lb-ip>`
- `admin.dynamisia.com` → `<dyna-lb-ip>`

Wait 10–30 minutes for Google-managed SSL (`dyna-managed-cert`) to transition from `PROVISIONING` to `ACTIVE`:
```bash
gcloud compute ssl-certificates describe dyna-managed-cert --global --project=portal-dyna-prd --format='yaml(managed)'
```
Once `ACTIVE`, Google Cloud automatically renews `dyna-managed-cert` with zero manual intervention.

### Step 7: Run posture verification (`70`)
```bash
./infra/provision.sh --env prod --only 70
```

---

## 5. Day-to-Day Manual Deployment Commands

### Development (`portal-dyna-dev` — `https://dev.dynamisia.com`)
- **Frontend-only fast deploy (~2.5 min, reuses existing Docker image):**
  ```bash
  pnpm --dir frontend run build && node scripts/ci/check-admin-bundle-isolation.mjs
  SKIP_IMAGE_BUILD=1 ./infra/provision.sh --env dev --only 55
  ```
- **Full backend + DB migrations + frontend deploy (~6–7 min):**
  ```bash
  pnpm --dir frontend run build && node scripts/ci/check-admin-bundle-isolation.mjs
  ./infra/provision.sh --env dev --only 55
  ```
- **Edge LB / Cloud Armor WAF / CDN invalidation:**
  ```bash
  ./infra/provision.sh --env dev --only 60
  ```

### Staging (`portal-dyna-stg` — `https://stg.dynamisia.com`)
- **Full deploy:**
  ```bash
  pnpm --dir frontend run build && node scripts/ci/check-admin-bundle-isolation.mjs
  ./infra/provision.sh --env stg --only 55
  ```
- **Frontend-only fast deploy:**
  ```bash
  pnpm --dir frontend run build && node scripts/ci/check-admin-bundle-isolation.mjs
  SKIP_IMAGE_BUILD=1 ./infra/provision.sh --env stg --only 55
  ```

### Production (`portal-dyna-prd` — `https://console.dynamisia.com`)
- **Full deploy (recommended for releases):**
  ```bash
  pnpm --dir frontend exec tsc --noEmit
  pnpm --dir frontend run build
  node scripts/ci/check-admin-bundle-isolation.mjs
  ./infra/provision.sh --env prod --only 55
  ```
- **Frontend-only hotfix deploy:**
  ```bash
  pnpm --dir frontend exec tsc --noEmit
  pnpm --dir frontend run build
  node scripts/ci/check-admin-bundle-isolation.mjs
  SKIP_IMAGE_BUILD=1 ./infra/provision.sh --env prod --only 55
  ```
- **Edge LB / Cloud Armor WAF update:**
  ```bash
  ./infra/provision.sh --env prod --only 60
  ```
- **Post-deploy posture audit:**
  ```bash
  ./infra/provision.sh --env prod --only 70
  ```

---

## 6. Feature Flags & Runtime Environment Variables

All v2 features default to `false` in `backend/crates/common/src/lib.rs`:
- `FEATURE_SOCIAL_LOGIN=false` (email + password + mandatory email verification for v1)
- `FEATURE_MOODBOARD=false` (labeled "Coming soon" for v2)
- `FEATURE_GCAL_SYNC=false` (labeled "Coming soon" for v2)
- `FEATURE_NOTION_SYNC=false` (labeled "Coming soon" for v2)
- `FEATURE_GMAIL_FOLLOWUP=false` (removed for v1)

---

## 7. Production Go-Live Verification Checklist (`portal-dyna-prd`)

1. `https://console.dynamisia.com` loads directly into the Login screen with zero console errors and zero CSP violations (`font-src 'self'`).
2. Clicking **Back to public site** navigates to `https://dynamisia.com`.
3. `dyna-managed-cert` reports `managed.status: ACTIVE` for `console.dynamisia.com` and `admin.dynamisia.com`.
4. Transactional email verification delivers real 6-digit codes on sign-up and resend (`EMAIL_FROM` + `RESEND_API_KEY` / `SENDGRID_API_KEY` / `POSTMARK_SERVER_TOKEN` configured).
5. Stripe **live** SetupIntent, Milestone 1/2/3 payments, webhooks, and Creator Stripe Connect onboarding are verified end-to-end.
6. `./infra/provision.sh --env prod --only 70` passes all security & posture checks.
