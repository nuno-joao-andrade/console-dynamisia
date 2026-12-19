#!/usr/bin/env bash
# Step 55: Build & push Dynamisia backend image, run Cloud SQL migrations & seeds,
# roll out Cloud Run services/jobs with Secret Manager bindings, and upload isolated Vite SPAs.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

require_vars PROJECT_ID ENV_NAME REGION DR_REGION VPC_NAME SUBNET_NAME AR_REPO_NAME \
  PUBSUB_CONFIG_TOPIC PUBSUB_ADMIN_TOPBAR_TOPIC \
  API_SERVICE_NAME ADMIN_SERVICE_NAME WORKER_SERVICE_NAME API_PORT ADMIN_API_PORT WORKER_PORT API_TIMEOUT_SEC ADMIN_TIMEOUT_SEC \
  API_MIN_INSTANCES API_MAX_INSTANCES API_CPU API_MEMORY \
  ADMIN_MIN_INSTANCES ADMIN_MAX_INSTANCES ADMIN_CPU ADMIN_MEMORY \
  WORKER_MIN_INSTANCES WORKER_MAX_INSTANCES WORKER_CPU WORKER_MEMORY \
  SCAN_JOB_CPU SCAN_JOB_MEMORY \
  SA_API SA_ADMIN SA_WORKER SA_SCAN SA_CI \
  KMS_LOCATION KMS_KEYRING KMS_KEY_FIELD KMS_KEY_HMAC FIRESTORE_DATABASE_ID \
  BUCKET_STATIC BUCKET_PUBLIC_MEDIA BUCKET_QUARANTINE BUCKET_FILES BUCKET_EXPORTS BUCKET_AUDIT_ARCHIVE

if [[ "${SKIP_APP_DEPLOY:-0}" == "1" ]]; then
  log_info "SKIP_APP_DEPLOY=1; skipping Step 55 application build, DB migrations, and static upload"
  exit 0
fi

log_step "55-deploy-app: Building image, migrating PostgreSQL, deploying Cloud Run & uploading SPAs in ${PROJECT_ID}"

SA_API_EMAIL="${SA_API}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_ADMIN_EMAIL="${SA_ADMIN}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_WORKER_EMAIL="${SA_WORKER}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_SCAN_EMAIL="${SA_SCAN}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_CI_EMAIL="${SA_CI}@${PROJECT_ID}.iam.gserviceaccount.com"

FIELD_KMS_KEY="projects/${PROJECT_ID}/locations/${KMS_LOCATION}/keyRings/${KMS_KEYRING}/cryptoKeys/${KMS_KEY_FIELD}"
HMAC_KMS_KEY="projects/${PROJECT_ID}/locations/${KMS_LOCATION}/keyRings/${KMS_KEYRING}/cryptoKeys/${KMS_KEY_HMAC}"
APP_IMAGE="${APP_IMAGE:-${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO_NAME}/dynamisia:latest}"

BUCKET_EMAIL_TEMPLATES="${BUCKET_EMAIL_TEMPLATES:-${PROJECT_ID}-email-templates}"
COMMON_ENV_VARS="ENV=${ENV_NAME},FIREBASE_PROJECT_ID=${PROJECT_ID},FIRESTORE_DATABASE_ID=${FIRESTORE_DATABASE_ID},PUBSUB_CONFIG_TOPIC=${PUBSUB_CONFIG_TOPIC},PUBSUB_ADMIN_TOPBAR_TOPIC=${PUBSUB_ADMIN_TOPBAR_TOPIC},GCS_BUCKET_STATIC=${BUCKET_STATIC},GCS_BUCKET_PUBLIC_MEDIA=${BUCKET_PUBLIC_MEDIA},GCS_BUCKET_QUARANTINE=${BUCKET_QUARANTINE},GCS_BUCKET_FILES=${BUCKET_FILES},GCS_BUCKET_EXPORTS=${BUCKET_EXPORTS},GCS_BUCKET_AUDIT_ARCHIVE=${BUCKET_AUDIT_ARCHIVE},GCS_BUCKET_EMAIL_TEMPLATES=${BUCKET_EMAIL_TEMPLATES},SMTP_HOST=mail.dynamisia.com,SMTP_PORT=465,SMTP_USERNAME=tech@dynamisia.com,EMAIL_FROM=Dynamisia <tech@dynamisia.com>,KMS_FIELD_KEY=${FIELD_KMS_KEY},KMS_UNDER18_HMAC_KEY=${HMAC_KMS_KEY}"

# 1. Build and push the multi-stage Rust container image via regional Cloud Build
if [[ "${SKIP_IMAGE_BUILD:-0}" == "1" ]]; then
  log_info "SKIP_IMAGE_BUILD=1; reusing existing image ${APP_IMAGE}"
else
  log_info "Building and pushing ${APP_IMAGE} via regional Cloud Build (${REGION})"
  run_cmd gcloud builds submit "${REPO_ROOT}/backend" \
    --region="${REGION}" \
    --tag="${APP_IMAGE}" \
    --service-account="projects/${PROJECT_ID}/serviceAccounts/${SA_CI_EMAIL}" \
    --default-buckets-behavior=regional-user-owned-bucket \
    --machine-type=e2-highcpu-8 \
    --timeout=2400s \
    --project="${PROJECT_ID}" \
    --quiet
fi

# 2. Deploy and execute Cloud SQL PostgreSQL migrations (incl. 510-metric catalogue & views)
log_info "Deploying Cloud Run Job migrate -> ${APP_IMAGE}"
run_cmd gcloud run jobs deploy "migrate" \
  --image="${APP_IMAGE}" \
  --args="migrate" \
  --region="${REGION}" \
  --service-account="${SA_WORKER_EMAIL}" \
  --network="${VPC_NAME}" \
  --subnet="${SUBNET_NAME}" \
  --vpc-egress=all-traffic \
  --cpu=1 \
  --memory=512Mi \
  --max-retries=1 \
  --task-timeout=600s \
  --set-env-vars="${COMMON_ENV_VARS},RUN_MODE=migrate" \
  --set-secrets="DATABASE_URL=database-url-migrator:latest" \
  --project="${PROJECT_ID}" \
  --quiet

log_info "Executing Cloud Run Job migrate against Cloud SQL PostgreSQL"
run_cmd gcloud run jobs execute "migrate" \
  --region="${REGION}" \
  --wait \
  --project="${PROJECT_ID}" \
  --quiet

# 3. Deploy all operational Cloud Run Jobs with real image and Secret Manager bindings
deploy_worker_job() {
  local job_name="$1"
  local job_sa="$2"
  local cpu="$3"
  local mem="$4"
  local timeout="$5"
  local mode_arg="$6"

  log_info "Updating Cloud Run Job ${job_name} -> ${APP_IMAGE}"
  run_cmd gcloud run jobs deploy "${job_name}" \
    --image="${APP_IMAGE}" \
    --args="${mode_arg}" \
    --region="${REGION}" \
    --service-account="${job_sa}" \
    --network="${VPC_NAME}" \
    --subnet="${SUBNET_NAME}" \
    --vpc-egress=all-traffic \
    --cpu="${cpu}" \
    --memory="${mem}" \
    --max-retries=1 \
    --task-timeout="${timeout}" \
    --set-env-vars="${COMMON_ENV_VARS},RUN_MODE=job,JOB_NAME=${job_name}" \
    --set-secrets="DATABASE_URL=database-url-worker:latest,AUDIT_SIGN_HMAC_KEY=audit-sign-hmac-key:latest" \
    --project="${PROJECT_ID}" \
    --quiet
}

deploy_worker_job "scan-file" "${SA_SCAN_EMAIL}" "${SCAN_JOB_CPU}" "${SCAN_JOB_MEMORY}" "3600s" "job,scan-file"
deploy_worker_job "reconcile-payments" "${SA_WORKER_EMAIL}" "1" "512Mi" "1800s" "job,reconcile-payments"
deploy_worker_job "fx-rates-sync" "${SA_WORKER_EMAIL}" "1" "512Mi" "300s" "job,fx-rates-sync"
deploy_worker_job "audit-export" "${SA_WORKER_EMAIL}" "1" "1Gi" "1800s" "job,audit-export"
deploy_worker_job "pilot-daily-snapshot" "${SA_WORKER_EMAIL}" "1" "1Gi" "1800s" "job,pilot-daily-snapshot"
deploy_worker_job "metrics-refresh" "${SA_WORKER_EMAIL}" "1" "1Gi" "900s" "job,metrics-refresh"
deploy_worker_job "retention-purge" "${SA_WORKER_EMAIL}" "1" "1Gi" "3600s" "job,retention-purge"
deploy_worker_job "shop-releases" "${SA_WORKER_EMAIL}" "1" "512Mi" "900s" "job,shop-releases"
deploy_worker_job "digests" "${SA_WORKER_EMAIL}" "1" "1Gi" "1800s" "job,digests"
deploy_worker_job "monthly-statements" "${SA_WORKER_EMAIL}" "2" "2Gi" "3600s" "job,monthly-statements"

if [[ "${ENV_NAME}" != "prod" ]]; then
  deploy_worker_job "seed" "${SA_WORKER_EMAIL}" "1" "512Mi" "600s" "seed"
  log_info "Executing synthetic seed and initial 50-metric pilot snapshot for ${ENV_NAME}"
  run_cmd gcloud run jobs execute "seed" \
    --region="${REGION}" \
    --wait \
    --project="${PROJECT_ID}" \
    --quiet
  run_cmd gcloud run jobs execute "pilot-daily-snapshot" \
    --region="${REGION}" \
    --wait \
    --project="${PROJECT_ID}" \
    --quiet
fi

# 4. Roll out Cloud Run Services: api, admin-api, worker
log_info "Deploying Cloud Run service ${API_SERVICE_NAME} (RUN_MODE=serve, port=${API_PORT})"
run_cmd gcloud run deploy "${API_SERVICE_NAME}" \
  --image="${APP_IMAGE}" \
  --region="${REGION}" \
  --port="${API_PORT}" \
  --service-account="${SA_API_EMAIL}" \
  --ingress=internal-and-cloud-load-balancing \
  --allow-unauthenticated \
  --network="${VPC_NAME}" \
  --subnet="${SUBNET_NAME}" \
  --vpc-egress=all-traffic \
  --cpu="${API_CPU}" \
  --memory="${API_MEMORY}" \
  --concurrency=80 \
  --min-instances="${API_MIN_INSTANCES}" \
  --max-instances="${API_MAX_INSTANCES}" \
  --timeout="${API_TIMEOUT_SEC}" \
  --cpu-boost \
  --set-env-vars="${COMMON_ENV_VARS},RUN_MODE=serve,API_PORT=${API_PORT}" \
  --set-secrets="DATABASE_URL=database-url-api:latest,CONTENT_TOKEN_HMAC_KEY=content-token-hmac-key:latest,STRIPE_SECRET_KEY=stripe-secret-key:latest,STRIPE_WEBHOOK_SECRET=stripe-webhook-secret:latest,ANTHROPIC_API_KEY=anthropic-api-key:latest,INBOUND_EMAIL_HMAC_KEY=inbound-email-hmac-key:latest,EMAIL_INBOUND_WEBHOOK_SECRET=email-inbound-webhook-secret:latest,SMTP_PASSWORD=smtp-password:latest" \
  --project="${PROJECT_ID}" \
  --quiet

log_info "Deploying Cloud Run service ${ADMIN_SERVICE_NAME} (RUN_MODE=serve-admin, port=${ADMIN_API_PORT})"
run_cmd gcloud run deploy "${ADMIN_SERVICE_NAME}" \
  --image="${APP_IMAGE}" \
  --region="${REGION}" \
  --port="${ADMIN_API_PORT}" \
  --service-account="${SA_ADMIN_EMAIL}" \
  --ingress=internal-and-cloud-load-balancing \
  --allow-unauthenticated \
  --network="${VPC_NAME}" \
  --subnet="${SUBNET_NAME}" \
  --vpc-egress=all-traffic \
  --cpu="${ADMIN_CPU}" \
  --memory="${ADMIN_MEMORY}" \
  --concurrency=80 \
  --min-instances="${ADMIN_MIN_INSTANCES}" \
  --max-instances="${ADMIN_MAX_INSTANCES}" \
  --timeout="${ADMIN_TIMEOUT_SEC}" \
  --cpu-boost \
  --set-env-vars="${COMMON_ENV_VARS},RUN_MODE=serve-admin,ADMIN_API_PORT=${ADMIN_API_PORT}" \
  --set-secrets="DATABASE_URL=database-url-admin:latest,ADMIN_SESSION_HMAC_KEY=admin-session-hmac-key:latest,ADMIN_CSRF_HMAC_KEY=admin-csrf-hmac-key:latest,CONTENT_TOKEN_HMAC_KEY=content-token-hmac-key:latest,AUDIT_SIGN_HMAC_KEY=audit-sign-hmac-key:latest,STRIPE_SECRET_KEY=stripe-secret-key:latest,ANTHROPIC_API_KEY=anthropic-api-key:latest" \
  --project="${PROJECT_ID}" \
  --quiet

log_info "Deploying Cloud Run service ${WORKER_SERVICE_NAME} (RUN_MODE=worker, port=${WORKER_PORT})"
run_cmd gcloud run deploy "${WORKER_SERVICE_NAME}" \
  --image="${APP_IMAGE}" \
  --region="${REGION}" \
  --port="${WORKER_PORT}" \
  --service-account="${SA_WORKER_EMAIL}" \
  --ingress=internal \
  --no-allow-unauthenticated \
  --no-cpu-throttling \
  --network="${VPC_NAME}" \
  --subnet="${SUBNET_NAME}" \
  --vpc-egress=all-traffic \
  --cpu="${WORKER_CPU}" \
  --memory="${WORKER_MEMORY}" \
  --concurrency=10 \
  --min-instances="${WORKER_MIN_INSTANCES}" \
  --max-instances="${WORKER_MAX_INSTANCES}" \
  --timeout=900 \
  --set-env-vars="${COMMON_ENV_VARS},RUN_MODE=worker,WORKER_PORT=${WORKER_PORT}" \
  --set-secrets="DATABASE_URL=database-url-worker:latest,AUDIT_SIGN_HMAC_KEY=audit-sign-hmac-key:latest,INBOUND_EMAIL_HMAC_KEY=inbound-email-hmac-key:latest,STRIPE_SECRET_KEY=stripe-secret-key:latest,STRIPE_WEBHOOK_SECRET=stripe-webhook-secret:latest,ANTHROPIC_API_KEY=anthropic-api-key:latest,EMAIL_PROVIDER_API_KEY=email-provider-api-key:latest,SMTP_PASSWORD=smtp-password:latest" \
  --project="${PROJECT_ID}" \
  --quiet

# 5. Build and upload isolated Vite SPA bundles to private static bucket (TEC-STA-2, BKO-004)
if [[ "${SKIP_FRONTEND_BUILD:-0}" != "1" ]]; then
  log_info "Building isolated customer (/app) and Back Office (/admin) Vite bundles"
  if [[ "${DRY_RUN}" != "1" ]]; then
    pnpm --dir "${REPO_ROOT}/frontend" run build
  fi
fi

log_info "Uploading immutable hashed assets to gs://${BUCKET_STATIC}/{app,admin}/assets/"
run_cmd gcloud storage cp --recursive \
  "${REPO_ROOT}/frontend/dist/app/assets" \
  "gs://${BUCKET_STATIC}/app/" \
  --cache-control="public, max-age=31536000, immutable" \
  --project="${PROJECT_ID}" \
  --quiet

run_cmd gcloud storage cp --recursive \
  "${REPO_ROOT}/frontend/dist/admin/assets" \
  "gs://${BUCKET_STATIC}/admin/" \
  --cache-control="public, max-age=31536000, immutable" \
  --project="${PROJECT_ID}" \
  --quiet

log_info "Uploading HTML entrypoints and FCM service worker (Cache-Control: no-cache)"
run_cmd gcloud storage cp \
  "${REPO_ROOT}/frontend/dist/app/index.html" \
  "gs://${BUCKET_STATIC}/app/index.html" \
  --cache-control="no-cache" \
  --project="${PROJECT_ID}" \
  --quiet

run_cmd gcloud storage cp \
  "${REPO_ROOT}/frontend/dist/app/index.html" \
  "gs://${BUCKET_STATIC}/index.html" \
  --cache-control="no-cache" \
  --project="${PROJECT_ID}" \
  --quiet

run_cmd gcloud storage cp \
  "${REPO_ROOT}/frontend/dist/admin/index.html" \
  "gs://${BUCKET_STATIC}/admin/index.html" \
  --cache-control="no-cache" \
  --project="${PROJECT_ID}" \
  --quiet

run_cmd gcloud storage cp \
  "${REPO_ROOT}/frontend/dist/app/firebase-messaging-sw.js" \
  "gs://${BUCKET_STATIC}/firebase-messaging-sw.js" \
  --cache-control="no-cache" \
  --project="${PROJECT_ID}" \
  --quiet

if [[ -f "${REPO_ROOT}/frontend/dist/app/robots.txt" ]]; then
  run_cmd gcloud storage cp \
    "${REPO_ROOT}/frontend/dist/app/robots.txt" \
    "gs://${BUCKET_STATIC}/robots.txt" \
    --cache-control="public, max-age=3600" \
    --project="${PROJECT_ID}" \
    --quiet
fi
