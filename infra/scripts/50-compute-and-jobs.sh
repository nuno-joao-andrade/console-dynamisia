#!/usr/bin/env bash
# Step 50: Artifact Registry, Pub/Sub, Cloud Run services/jobs (api, admin-api, worker), Eventarc, and Cloud Scheduler.
# Reference: portal-dyna-dev-technical-spec.md Section 7.3, 8.2..8.3, 12 (TEC-NOT-5), Back Office B.8 & B.11.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

require_vars PROJECT_ID ENV_NAME REGION DR_REGION VPC_NAME SUBNET_NAME AR_REPO_NAME \
  PUBSUB_CONFIG_TOPIC BOOTSTRAP_IMAGE \
  API_SERVICE_NAME ADMIN_SERVICE_NAME WORKER_SERVICE_NAME API_PORT ADMIN_API_PORT WORKER_PORT API_TIMEOUT_SEC ADMIN_TIMEOUT_SEC \
  API_MIN_INSTANCES API_MAX_INSTANCES API_CPU API_MEMORY \
  ADMIN_MIN_INSTANCES ADMIN_MAX_INSTANCES ADMIN_CPU ADMIN_MEMORY \
  WORKER_MIN_INSTANCES WORKER_MAX_INSTANCES WORKER_CPU WORKER_MEMORY \
  SCAN_JOB_CPU SCAN_JOB_MEMORY \
  SA_API SA_ADMIN SA_WORKER SA_SCAN SA_CI \
  KMS_LOCATION KMS_KEYRING KMS_KEY_FIELD KMS_KEY_HMAC FIRESTORE_DATABASE_ID \
  BUCKET_STATIC BUCKET_PUBLIC_MEDIA BUCKET_QUARANTINE BUCKET_FILES BUCKET_EXPORTS BUCKET_AUDIT_ARCHIVE

log_step "50-compute-and-jobs: Provisioning Artifact Registry, Pub/Sub, Cloud Run, Eventarc, and Cloud Scheduler in ${PROJECT_ID}"

PROJECT_NUM="$(get_project_number)"
SA_API_EMAIL="${SA_API}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_ADMIN_EMAIL="${SA_ADMIN}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_WORKER_EMAIL="${SA_WORKER}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_SCAN_EMAIL="${SA_SCAN}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_CI_EMAIL="${SA_CI}@${PROJECT_ID}.iam.gserviceaccount.com"
FIELD_KMS_KEY="projects/${PROJECT_ID}/locations/${KMS_LOCATION}/keyRings/${KMS_KEYRING}/cryptoKeys/${KMS_KEY_FIELD}"
HMAC_KMS_KEY="projects/${PROJECT_ID}/locations/${KMS_LOCATION}/keyRings/${KMS_KEYRING}/cryptoKeys/${KMS_KEY_HMAC}"

# 1. Artifact Registry Docker repository (TEC-SUP-2)
if resource_exists gcloud artifacts repositories describe "${AR_REPO_NAME}" \
  --location="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "Artifact Registry repository ${AR_REPO_NAME} already exists"
else
  log_info "Creating Artifact Registry Docker repository ${AR_REPO_NAME} in ${REGION}"
  run_cmd gcloud artifacts repositories create "${AR_REPO_NAME}" \
    --repository-format=docker \
    --location="${REGION}" \
    --description="Dynamisia backend container images" \
    --project="${PROJECT_ID}" \
    --quiet
fi

run_cmd gcloud artifacts repositories add-iam-policy-binding "${AR_REPO_NAME}" \
  --location="${REGION}" \
  --member="serviceAccount:${SA_CI_EMAIL}" \
  --role="roles/artifactregistry.writer" \
  --project="${PROJECT_ID}" \
  --quiet

for reader_sa in "${SA_API_EMAIL}" "${SA_ADMIN_EMAIL}" "${SA_WORKER_EMAIL}" "${SA_SCAN_EMAIL}"; do
  run_cmd gcloud artifacts repositories add-iam-policy-binding "${AR_REPO_NAME}" \
    --location="${REGION}" \
    --member="serviceAccount:${reader_sa}" \
    --role="roles/artifactregistry.reader" \
    --project="${PROJECT_ID}" \
    --quiet
done

# 2. Cloud Pub/Sub topics for <5m config_releases / content_releases invalidation and admin SSE fan-out (CPY-026, BKO-JOB-030)
for ps_topic in "${PUBSUB_CONFIG_TOPIC}" "${PUBSUB_ADMIN_TOPBAR_TOPIC}"; do
  if resource_exists gcloud pubsub topics describe "${ps_topic}" \
    --project="${PROJECT_ID}" --quiet; then
    log_info "Pub/Sub topic ${ps_topic} already exists"
  else
    log_info "Creating EU-pinned Pub/Sub topic ${ps_topic}"
    run_cmd gcloud pubsub topics create "${ps_topic}" \
      --message-retention-duration=1h \
      --message-storage-policy-allowed-regions="${REGION},${DR_REGION}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi
done

COMMON_ENV_VARS="ENV=${ENV_NAME},FIREBASE_PROJECT_ID=${PROJECT_ID},FIRESTORE_DATABASE_ID=${FIRESTORE_DATABASE_ID},PUBSUB_CONFIG_TOPIC=${PUBSUB_CONFIG_TOPIC},PUBSUB_ADMIN_TOPBAR_TOPIC=${PUBSUB_ADMIN_TOPBAR_TOPIC},GCS_BUCKET_STATIC=${BUCKET_STATIC},GCS_BUCKET_PUBLIC_MEDIA=${BUCKET_PUBLIC_MEDIA},GCS_BUCKET_QUARANTINE=${BUCKET_QUARANTINE},GCS_BUCKET_FILES=${BUCKET_FILES},GCS_BUCKET_EXPORTS=${BUCKET_EXPORTS},GCS_BUCKET_AUDIT_ARCHIVE=${BUCKET_AUDIT_ARCHIVE},KMS_FIELD_KEY=${FIELD_KMS_KEY},KMS_UNDER18_HMAC_KEY=${HMAC_KMS_KEY}"

# 3. Cloud Run service: api (customer REST API & GET /api/content/{uuid}; SSE disabled)
if resource_exists gcloud run services describe "${API_SERVICE_NAME}" \
  --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "Cloud Run service ${API_SERVICE_NAME} already exists (subsequent image rollouts run via CI)"
else
  log_info "Deploying initial Cloud Run service ${API_SERVICE_NAME} (RUN_MODE=serve)"
  run_cmd gcloud run deploy "${API_SERVICE_NAME}" \
    --image="${BOOTSTRAP_IMAGE}" \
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
    --project="${PROJECT_ID}" \
    --quiet
fi

# 4. Cloud Run service: admin-api (dedicated Back Office /admin/api/* & GET /admin/api/stream SSE holding zero DB connections)
if resource_exists gcloud run services describe "${ADMIN_SERVICE_NAME}" \
  --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "Cloud Run service ${ADMIN_SERVICE_NAME} already exists (subsequent image rollouts run via CI)"
else
  log_info "Deploying initial Cloud Run service ${ADMIN_SERVICE_NAME} (RUN_MODE=serve-admin)"
  run_cmd gcloud run deploy "${ADMIN_SERVICE_NAME}" \
    --image="${BOOTSTRAP_IMAGE}" \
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
    --project="${PROJECT_ID}" \
    --quiet
fi

# 5. Cloud Run service: worker (internal only, authenticated, --no-cpu-throttling for outbox & SLA pull loops)
if resource_exists gcloud run services describe "${WORKER_SERVICE_NAME}" \
  --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "Cloud Run service ${WORKER_SERVICE_NAME} already exists"
else
  log_info "Deploying initial Cloud Run service ${WORKER_SERVICE_NAME} (--no-cpu-throttling)"
  run_cmd gcloud run deploy "${WORKER_SERVICE_NAME}" \
    --image="${BOOTSTRAP_IMAGE}" \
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
    --project="${PROJECT_ID}" \
    --quiet
fi

# Allow sa-worker (Eventarc & Scheduler invoker) to call internal worker endpoints
run_cmd gcloud run services add-iam-policy-binding "${WORKER_SERVICE_NAME}" \
  --region="${REGION}" \
  --member="serviceAccount:${SA_WORKER_EMAIL}" \
  --role="roles/run.invoker" \
  --project="${PROJECT_ID}" \
  --quiet

# 6. Cloud Run Jobs (Section 7.3 & Back Office B.8)
ensure_run_job() {
  local job_name="$1"
  local job_sa="$2"
  local cpu="$3"
  local mem="$4"
  local timeout="$5"

  if resource_exists gcloud run jobs describe "${job_name}" \
    --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
    log_info "Cloud Run Job ${job_name} already exists"
  else
    log_info "Creating Cloud Run Job ${job_name}"
    run_cmd gcloud run jobs deploy "${job_name}" \
      --image="${BOOTSTRAP_IMAGE}" \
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
      --project="${PROJECT_ID}" \
      --quiet
  fi

  # Grant sa-worker and sa-admin invoker access so Cloud Scheduler, worker enqueue, or on-demand admin jobs can run
  run_cmd gcloud run jobs add-iam-policy-binding "${job_name}" \
    --region="${REGION}" \
    --member="serviceAccount:${SA_WORKER_EMAIL}" \
    --role="roles/run.invoker" \
    --project="${PROJECT_ID}" \
    --quiet
}

ensure_run_job "migrate" "${SA_WORKER_EMAIL}" "1" "512Mi" "600s"
ensure_run_job "scan-file" "${SA_SCAN_EMAIL}" "${SCAN_JOB_CPU}" "${SCAN_JOB_MEMORY}" "3600s"
ensure_run_job "reconcile-payments" "${SA_WORKER_EMAIL}" "1" "512Mi" "1800s"
ensure_run_job "fx-rates-sync" "${SA_WORKER_EMAIL}" "1" "512Mi" "300s"
ensure_run_job "audit-export" "${SA_WORKER_EMAIL}" "1" "1Gi" "1800s"
ensure_run_job "pilot-daily-snapshot" "${SA_WORKER_EMAIL}" "1" "1Gi" "1800s"
ensure_run_job "metrics-refresh" "${SA_WORKER_EMAIL}" "1" "1Gi" "900s"
ensure_run_job "retention-purge" "${SA_WORKER_EMAIL}" "1" "1Gi" "3600s"
ensure_run_job "shop-releases" "${SA_WORKER_EMAIL}" "1" "512Mi" "900s"
ensure_run_job "digests" "${SA_WORKER_EMAIL}" "1" "1Gi" "1800s"
ensure_run_job "monthly-statements" "${SA_WORKER_EMAIL}" "2" "2Gi" "3600s"

if [[ "${ENV_NAME}" != "prod" ]]; then
  ensure_run_job "seed" "${SA_WORKER_EMAIL}" "1" "512Mi" "600s"
fi

# 7. Eventarc trigger for uploads-quarantine object finalized -> worker fast enqueue (Section 7.3 & 8.2)
GCS_SERVICE_AGENT="service-${PROJECT_NUM}@gs-project-accounts.iam.gserviceaccount.com"
PUBSUB_SERVICE_AGENT="service-${PROJECT_NUM}@gcp-sa-pubsub.iam.gserviceaccount.com"

run_cmd gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${GCS_SERVICE_AGENT}" \
  --role="roles/pubsub.publisher" \
  --condition=None \
  --project="${PROJECT_ID}" \
  --quiet

run_cmd gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${PUBSUB_SERVICE_AGENT}" \
  --role="roles/iam.serviceAccountTokenCreator" \
  --condition=None \
  --project="${PROJECT_ID}" \
  --quiet

run_cmd gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SA_WORKER_EMAIL}" \
  --role="roles/eventarc.eventReceiver" \
  --condition=None \
  --project="${PROJECT_ID}" \
  --quiet

TRIGGER_NAME="dyna-quarantine-finalized"
if resource_exists gcloud eventarc triggers describe "${TRIGGER_NAME}" \
  --location="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "Eventarc trigger ${TRIGGER_NAME} already exists"
else
  log_info "Creating Eventarc trigger ${TRIGGER_NAME} on gs://${BUCKET_QUARANTINE}"
  if [[ "${DRY_RUN}" == "1" ]]; then
    run_cmd gcloud eventarc triggers create "${TRIGGER_NAME}" \
      --location="${REGION}" \
      --destination-run-service="${WORKER_SERVICE_NAME}" \
      --destination-run-region="${REGION}" \
      --destination-run-path="/internal/events/quarantine-finalized" \
      --event-filters="type=google.cloud.storage.object.v1.finalized" \
      --event-filters="bucket=${BUCKET_QUARANTINE}" \
      --service-account="${SA_WORKER_EMAIL}" \
      --project="${PROJECT_ID}" \
      --quiet
  else
    for attempt in 1 2 3; do
      if gcloud eventarc triggers create "${TRIGGER_NAME}" \
        --location="${REGION}" \
        --destination-run-service="${WORKER_SERVICE_NAME}" \
        --destination-run-region="${REGION}" \
        --destination-run-path="/internal/events/quarantine-finalized" \
        --event-filters="type=google.cloud.storage.object.v1.finalized" \
        --event-filters="bucket=${BUCKET_QUARANTINE}" \
        --service-account="${SA_WORKER_EMAIL}" \
        --project="${PROJECT_ID}" \
        --quiet; then
        break
      fi
      if [[ "${attempt}" -eq 3 ]]; then
        log_error "Failed to create Eventarc trigger ${TRIGGER_NAME} after 3 attempts"
        exit 1
      fi
      log_warn "Waiting 15s for GCS/Eventarc IAM propagation before retry (${attempt}/3)..."
      sleep 15
    done
  fi
fi

# 8. Cloud Scheduler cron triggers for Cloud Run Jobs (Section 7.3, 12 & Back Office B.8)
ensure_scheduler_run_job() {
  local sched_name="$1"
  local cron_expr="$2"
  local run_job_name="$3"
  local desc="$4"
  local uri="https://${REGION}-run.googleapis.com/apis/run.googleapis.com/v1/namespaces/${PROJECT_ID}/jobs/${run_job_name}:run"

  if resource_exists gcloud scheduler jobs describe "${sched_name}" \
    --location="${REGION}" --project="${PROJECT_ID}" --quiet; then
    log_info "Updating Cloud Scheduler job ${sched_name} (${cron_expr})"
    run_cmd gcloud scheduler jobs update http "${sched_name}" \
      --location="${REGION}" \
      --schedule="${cron_expr}" \
      --time-zone="Etc/UTC" \
      --uri="${uri}" \
      --http-method=post \
      --oauth-service-account-email="${SA_WORKER_EMAIL}" \
      --description="${desc}" \
      --project="${PROJECT_ID}" \
      --quiet
  else
    log_info "Creating Cloud Scheduler job ${sched_name} (${cron_expr})"
    run_cmd gcloud scheduler jobs create http "${sched_name}" \
      --location="${REGION}" \
      --schedule="${cron_expr}" \
      --time-zone="Etc/UTC" \
      --uri="${uri}" \
      --http-method=post \
      --oauth-service-account-email="${SA_WORKER_EMAIL}" \
      --description="${desc}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi
}

ensure_scheduler_run_job "sched-reconcile-payments" "15 * * * *" "reconcile-payments" "Hourly webhook-delta and daily full Stripe vs 16-account ledger R-01..R-09 reconciliation (BKO-JOB-004)"
ensure_scheduler_run_job "sched-fx-rates-sync" "0 * * * *" "fx-rates-sync" "Hourly live market FX rates sync into fx_rates (CUR-004, BKO-JOB-029)"
ensure_scheduler_run_job "sched-audit-export" "0 2 * * *" "audit-export" "Nightly 02:00 UTC hash-chained NDJSON audit export to locked audit-archive bucket (BKO-JOB-022)"
ensure_scheduler_run_job "sched-pilot-daily-snapshot" "5 6 * * *" "pilot-daily-snapshot" "Daily 50-metric founders pilot snapshot and 07:30 N-STF-25 digest (BKO-JOB-031)"
ensure_scheduler_run_job "sched-metrics-refresh" "*/15 * * * *" "metrics-refresh" "15-min KPI and 510-metric materialized view refresh (BKO-JOB-025)"
ensure_scheduler_run_job "sched-retention-purge" "30 2 * * *" "retention-purge" "Daily retention, 30d post-paid shipping-address hide & under-18 expiry purge (BKO-JOB-023)"
ensure_scheduler_run_job "sched-shop-releases" "10 * * * *" "shop-releases" "Hourly 14-day Creator Shop hold releases (TEC-PAY-9)"
ensure_scheduler_run_job "sched-digests" "*/15 * * * *" "digests" "15-min unread message batches, 7d/30d results checkpoints & daily/weekly digests (TEC-NOT-5)"
ensure_scheduler_run_job "sched-monthly-statements" "0 4 1 * *" "monthly-statements" "1st-of-month creator earnings statements (MPO-011)"
