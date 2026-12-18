#!/usr/bin/env bash
# Step 10: Service Accounts, Workload Identity Federation, Cloud KMS, Secret Manager, and IAM.
# Reference: portal-dyna-dev-technical-spec.md Sections 7.3, 11.0 (TEC-SEC-3), 11.3 (TEC-DAT-3..4), 11.4 (TEC-INF-2).

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

require_vars PROJECT_ID REGION DR_REGION KMS_LOCATION KMS_KEYRING \
  KMS_KEY_STORAGE KMS_KEY_SQL KMS_KEY_FIELD KMS_KEY_HMAC KMS_ROTATION_PERIOD \
  PUBSUB_CONFIG_TOPIC SA_API SA_ADMIN SA_WORKER SA_SCAN SA_CI \
  WIF_POOL_ID WIF_PROVIDER_ID WIF_ISSUER_URI WIF_ATTRIBUTE_CONDITION GITHUB_REPO

log_step "10-iam-and-kms: Provisioning IAM identities, WIF, Cloud KMS, and Secret Manager in ${PROJECT_ID}"

PROJECT_NUM="$(get_project_number)"

SA_API_EMAIL="${SA_API}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_ADMIN_EMAIL="${SA_ADMIN}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_WORKER_EMAIL="${SA_WORKER}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_SCAN_EMAIL="${SA_SCAN}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_CI_EMAIL="${SA_CI}@${PROJECT_ID}.iam.gserviceaccount.com"

ensure_sa() {
  local sa_id="$1"
  local display_name="$2"
  local sa_email="${sa_id}@${PROJECT_ID}.iam.gserviceaccount.com"

  if resource_exists gcloud iam service-accounts describe "${sa_email}" --project="${PROJECT_ID}" --quiet; then
    log_info "Service account ${sa_email} already exists"
  else
    log_info "Creating service account ${sa_email}"
    run_cmd gcloud iam service-accounts create "${sa_id}" \
      --display-name="${display_name}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi
}

ensure_sa "${SA_API}" "Dynamisia Customer API Service"
ensure_sa "${SA_ADMIN}" "Dynamisia Back Office Admin API Service"
ensure_sa "${SA_WORKER}" "Dynamisia Worker Service"
ensure_sa "${SA_SCAN}" "Dynamisia Malware Scan Job"
ensure_sa "${SA_CI}" "Dynamisia CI Deployer (WIF)"

# Workload Identity Federation for keyless CI/CD (TEC-P4, TEC-OPS-2)
if resource_exists gcloud iam workload-identity-pools describe "${WIF_POOL_ID}" \
  --location=global --project="${PROJECT_ID}" --quiet; then
  log_info "Workload Identity Pool ${WIF_POOL_ID} already exists"
else
  log_info "Creating Workload Identity Pool ${WIF_POOL_ID}"
  run_cmd gcloud iam workload-identity-pools create "${WIF_POOL_ID}" \
    --location=global \
    --display-name="Dynamisia CI Pool" \
    --description="Keyless CI/CD federation pool for Dynamisia" \
    --project="${PROJECT_ID}" \
    --quiet
fi

if resource_exists gcloud iam workload-identity-pools providers describe "${WIF_PROVIDER_ID}" \
  --workload-identity-pool="${WIF_POOL_ID}" --location=global --project="${PROJECT_ID}" --quiet; then
  log_info "OIDC provider ${WIF_PROVIDER_ID} already exists"
else
  log_info "Creating OIDC provider ${WIF_PROVIDER_ID}"
  run_cmd gcloud iam workload-identity-pools providers create-oidc "${WIF_PROVIDER_ID}" \
    --workload-identity-pool="${WIF_POOL_ID}" \
    --location=global \
    --issuer-uri="${WIF_ISSUER_URI}" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref,attribute.ref_type=assertion.ref_type" \
    --attribute-condition="${WIF_ATTRIBUTE_CONDITION}" \
    --project="${PROJECT_ID}" \
    --quiet
fi

WIF_PRINCIPAL_SET="principalSet://iam.googleapis.com/projects/${PROJECT_NUM}/locations/global/workloadIdentityPools/${WIF_POOL_ID}/attribute.repository/${GITHUB_REPO}"
run_cmd gcloud iam service-accounts add-iam-policy-binding "${SA_CI_EMAIL}" \
  --member="${WIF_PRINCIPAL_SET}" \
  --role="roles/iam.workloadIdentityUser" \
  --project="${PROJECT_ID}" \
  --quiet

# Allow sa-ci to attach runtime service accounts on Cloud Run deploy
for runtime_sa in "${SA_API_EMAIL}" "${SA_ADMIN_EMAIL}" "${SA_WORKER_EMAIL}" "${SA_SCAN_EMAIL}"; do
  run_cmd gcloud iam service-accounts add-iam-policy-binding "${runtime_sa}" \
    --member="serviceAccount:${SA_CI_EMAIL}" \
    --role="roles/iam.serviceAccountUser" \
    --project="${PROJECT_ID}" \
    --quiet
done

# Cloud KMS EU dual-region keyring & keys (TEC-REG-2, TEC-DAT-3..4, BKO-128)
if resource_exists gcloud kms keyrings describe "${KMS_KEYRING}" \
  --location="${KMS_LOCATION}" --project="${PROJECT_ID}" --quiet; then
  log_info "KMS keyring ${KMS_KEYRING} (${KMS_LOCATION}) already exists"
else
  log_info "Creating KMS keyring ${KMS_KEYRING} in ${KMS_LOCATION}"
  run_cmd gcloud kms keyrings create "${KMS_KEYRING}" \
    --location="${KMS_LOCATION}" \
    --project="${PROJECT_ID}" \
    --quiet
fi

NEXT_ROTATION="$(python3 -c 'import datetime; print((datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=90)).strftime("%Y-%m-%dT00:00:00Z"))')"

ensure_kms_key() {
  local key_name="$1"
  if resource_exists gcloud kms keys describe "${key_name}" \
    --keyring="${KMS_KEYRING}" --location="${KMS_LOCATION}" --project="${PROJECT_ID}" --quiet; then
    log_info "KMS key ${key_name} already exists"
  else
    log_info "Creating KMS symmetric encryption key ${key_name} (90d rotation)"
    run_cmd gcloud kms keys create "${key_name}" \
      --keyring="${KMS_KEYRING}" \
      --location="${KMS_LOCATION}" \
      --purpose=encryption \
      --rotation-period="${KMS_ROTATION_PERIOD}" \
      --next-rotation-time="${NEXT_ROTATION}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi
}

ensure_kms_mac_key() {
  local key_name="$1"
  if resource_exists gcloud kms keys describe "${key_name}" \
    --keyring="${KMS_KEYRING}" --location="${KMS_LOCATION}" --project="${PROJECT_ID}" --quiet; then
    log_info "KMS MAC key ${key_name} already exists"
  else
    log_info "Creating KMS HMAC-SHA256 key ${key_name} (under-18 blocklist pepper)"
    run_cmd gcloud kms keys create "${key_name}" \
      --keyring="${KMS_KEYRING}" \
      --location="${KMS_LOCATION}" \
      --purpose=mac \
      --default-algorithm=hmac-sha256 \
      --project="${PROJECT_ID}" \
      --quiet
  fi
}

ensure_kms_key "${KMS_KEY_STORAGE}"
ensure_kms_key "${KMS_KEY_SQL}"
ensure_kms_key "${KMS_KEY_FIELD}"
ensure_kms_mac_key "${KMS_KEY_HMAC}"

# KMS key-level bindings: field encryption key (sa-api, sa-admin, sa-worker) & under-18 HMAC key (signerVerifier)
for field_sa in "${SA_API_EMAIL}" "${SA_ADMIN_EMAIL}" "${SA_WORKER_EMAIL}"; do
  run_cmd gcloud kms keys add-iam-policy-binding "${KMS_KEY_FIELD}" \
    --keyring="${KMS_KEYRING}" \
    --location="${KMS_LOCATION}" \
    --member="serviceAccount:${field_sa}" \
    --role="roles/cloudkms.cryptoKeyEncrypterDecrypter" \
    --project="${PROJECT_ID}" \
    --quiet

  run_cmd gcloud kms keys add-iam-policy-binding "${KMS_KEY_HMAC}" \
    --keyring="${KMS_KEYRING}" \
    --location="${KMS_LOCATION}" \
    --member="serviceAccount:${field_sa}" \
    --role="roles/cloudkms.signerVerifier" \
    --project="${PROJECT_ID}" \
    --quiet
done

GCS_SERVICE_AGENT="service-${PROJECT_NUM}@gs-project-accounts.iam.gserviceaccount.com"
SQL_SERVICE_AGENT="service-${PROJECT_NUM}@gcp-sa-cloud-sql.iam.gserviceaccount.com"

run_cmd gcloud kms keys add-iam-policy-binding "${KMS_KEY_STORAGE}" \
  --keyring="${KMS_KEYRING}" \
  --location="${KMS_LOCATION}" \
  --member="serviceAccount:${GCS_SERVICE_AGENT}" \
  --role="roles/cloudkms.cryptoKeyEncrypterDecrypter" \
  --project="${PROJECT_ID}" \
  --quiet

run_cmd gcloud kms keys add-iam-policy-binding "${KMS_KEY_SQL}" \
  --keyring="${KMS_KEYRING}" \
  --location="${KMS_LOCATION}" \
  --member="serviceAccount:${SQL_SERVICE_AGENT}" \
  --role="roles/cloudkms.cryptoKeyEncrypterDecrypter" \
  --project="${PROJECT_ID}" \
  --quiet

# Cloud SQL CMEK requires a single-region KMS key in the exact same region as the Cloud SQL instance
ensure_regional_sql_kms_key() {
  local sql_loc="$1"
  if resource_exists gcloud kms keyrings describe "${KMS_KEYRING}" \
    --location="${sql_loc}" --project="${PROJECT_ID}" --quiet; then
    log_info "Regional KMS keyring ${KMS_KEYRING} (${sql_loc}) already exists"
  else
    log_info "Creating regional KMS keyring ${KMS_KEYRING} in ${sql_loc} for Cloud SQL CMEK"
    run_cmd gcloud kms keyrings create "${KMS_KEYRING}" \
      --location="${sql_loc}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi

  if resource_exists gcloud kms keys describe "${KMS_KEY_SQL}" \
    --keyring="${KMS_KEYRING}" --location="${sql_loc}" --project="${PROJECT_ID}" --quiet; then
    log_info "Regional KMS key ${KMS_KEY_SQL} (${sql_loc}) already exists"
  else
    log_info "Creating regional KMS symmetric key ${KMS_KEY_SQL} in ${sql_loc} (90d rotation)"
    run_cmd gcloud kms keys create "${KMS_KEY_SQL}" \
      --keyring="${KMS_KEYRING}" \
      --location="${sql_loc}" \
      --purpose=encryption \
      --rotation-period="${KMS_ROTATION_PERIOD}" \
      --next-rotation-time="${NEXT_ROTATION}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi

  run_cmd gcloud kms keys add-iam-policy-binding "${KMS_KEY_SQL}" \
    --keyring="${KMS_KEYRING}" \
    --location="${sql_loc}" \
    --member="serviceAccount:${SQL_SERVICE_AGENT}" \
    --role="roles/cloudkms.cryptoKeyEncrypterDecrypter" \
    --project="${PROJECT_ID}" \
    --quiet
}

ensure_regional_sql_kms_key "${REGION}"
if [[ "${SQL_ENABLE_DR_REPLICA:-false}" == "true" && "${DR_REGION}" != "${REGION}" ]]; then
  ensure_regional_sql_kms_key "${DR_REGION}"
fi

# Secret Manager empty secret containers (Appendix B; secret values populated out-of-band)
ensure_secret() {
  local secret_name="$1"
  shift
  local accessors=("$@")

  if resource_exists gcloud secrets describe "${secret_name}" --project="${PROJECT_ID}" --quiet; then
    log_info "Secret container ${secret_name} already exists"
  else
    log_info "Creating EU-replicated secret container ${secret_name}"
    run_cmd gcloud secrets create "${secret_name}" \
      --replication-policy=user-managed \
      --locations="${REGION},${DR_REGION}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi

  local sa_email
  for sa_email in "${accessors[@]}"; do
    run_cmd gcloud secrets add-iam-policy-binding "${secret_name}" \
      --member="serviceAccount:${sa_email}" \
      --role="roles/secretmanager.secretAccessor" \
      --project="${PROJECT_ID}" \
      --quiet
  done
}

ensure_secret "content-token-hmac-key" "${SA_API_EMAIL}" "${SA_ADMIN_EMAIL}"
ensure_secret "inbound-email-hmac-key" "${SA_API_EMAIL}" "${SA_WORKER_EMAIL}"
ensure_secret "admin-session-hmac-key" "${SA_ADMIN_EMAIL}"
ensure_secret "admin-csrf-hmac-key" "${SA_ADMIN_EMAIL}"
ensure_secret "audit-sign-hmac-key" "${SA_WORKER_EMAIL}" "${SA_ADMIN_EMAIL}" "${SA_SCAN_EMAIL}"
ensure_secret "stripe-secret-key" "${SA_API_EMAIL}" "${SA_ADMIN_EMAIL}" "${SA_WORKER_EMAIL}"
ensure_secret "stripe-webhook-secret" "${SA_API_EMAIL}" "${SA_WORKER_EMAIL}"
ensure_secret "anthropic-api-key" "${SA_API_EMAIL}" "${SA_ADMIN_EMAIL}" "${SA_WORKER_EMAIL}"
ensure_secret "email-provider-api-key" "${SA_WORKER_EMAIL}"
ensure_secret "email-inbound-webhook-secret" "${SA_API_EMAIL}"
ensure_secret "db-app-password" "${SA_API_EMAIL}"
ensure_secret "db-staff-admin-password" "${SA_ADMIN_EMAIL}"
ensure_secret "db-worker-password" "${SA_WORKER_EMAIL}" "${SA_SCAN_EMAIL}"
ensure_secret "db-migrator-password" "${SA_CI_EMAIL}" "${SA_WORKER_EMAIL}"
ensure_secret "database-url-api" "${SA_API_EMAIL}"
ensure_secret "database-url-admin" "${SA_ADMIN_EMAIL}"
ensure_secret "database-url-worker" "${SA_WORKER_EMAIL}" "${SA_SCAN_EMAIL}"
ensure_secret "database-url-migrator" "${SA_CI_EMAIL}" "${SA_WORKER_EMAIL}"

# Populate initial secret versions idempotently when zero versions exist (never overwrites existing versions)
SECRET_TMP_DIR="$(mktemp -d)"
chmod 700 "${SECRET_TMP_DIR}"
trap 'rm -rf "${SECRET_TMP_DIR}"' EXIT

ensure_secret_initial_value() {
  local secret_name="$1"
  local initial_val="$2"
  local label_desc="$3"

  if [[ "${DRY_RUN}" == "1" ]]; then
    printf '[DRY-RUN] gcloud secrets versions add %q --data-file=<redacted:%s> --project=%q --quiet\n' \
      "${secret_name}" "${label_desc}" "${PROJECT_ID}"
    return 0
  fi

  local existing_ver
  existing_ver="$(gcloud secrets versions list "${secret_name}" \
    --filter="state=ENABLED" \
    --limit=1 \
    --format="value(name)" \
    --project="${PROJECT_ID}" \
    --quiet || true)"

  if [[ -n "${existing_ver}" ]]; then
    log_info "Secret ${secret_name} already has active version (${existing_ver}); keeping existing value"
  else
    log_info "Seeding initial secret version for ${secret_name} (${label_desc})"
    local data_file="${SECRET_TMP_DIR}/${secret_name}.secret"
    umask 077
    printf '%s' "${initial_val}" > "${data_file}"
    gcloud secrets versions add "${secret_name}" \
      --data-file="${data_file}" \
      --project="${PROJECT_ID}" \
      --quiet
    rm -f "${data_file}"
  fi
}

gen_hmac_hex() {
  python3 -c 'import secrets; print(secrets.token_hex(32), end="")'
}

ensure_secret_initial_value "content-token-hmac-key" "$(gen_hmac_hex)" "csprng-32b-hmac"
ensure_secret_initial_value "inbound-email-hmac-key" "$(gen_hmac_hex)" "csprng-32b-hmac"
ensure_secret_initial_value "admin-session-hmac-key" "$(gen_hmac_hex)" "csprng-32b-hmac"
ensure_secret_initial_value "admin-csrf-hmac-key" "$(gen_hmac_hex)" "csprng-32b-hmac"
ensure_secret_initial_value "audit-sign-hmac-key" "$(gen_hmac_hex)" "csprng-32b-hmac"

if [[ "${ENV_NAME:-}" == "dev" ]]; then
  ensure_secret_initial_value "stripe-secret-key" "${STRIPE_SECRET_KEY:-sk_test_dev_placeholder_rotate_before_live_calls}" "dev-stripe-secret"
  ensure_secret_initial_value "stripe-webhook-secret" "${STRIPE_WEBHOOK_SECRET:-whsec_dev_placeholder_rotate_before_webhooks}" "dev-stripe-webhook"
  ensure_secret_initial_value "anthropic-api-key" "${ANTHROPIC_API_KEY:-sk-ant-dev-placeholder-deterministic-fallback}" "dev-anthropic-key"
  ensure_secret_initial_value "email-provider-api-key" "${EMAIL_PROVIDER_API_KEY:-dev-email-provider-placeholder}" "dev-email-key"
  ensure_secret_initial_value "email-inbound-webhook-secret" "${EMAIL_INBOUND_WEBHOOK_SECRET:-$(gen_hmac_hex)}" "dev-inbound-email-webhook"
fi

# Project-level least-privilege bindings (Section 7.3; includes Pub/Sub config invalidation roles for PUBSUB_CONFIG_TOPIC)
bind_project_role() {
  local sa_email="$1"
  local role="$2"
  run_cmd gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${sa_email}" \
    --role="${role}" \
    --condition=None \
    --project="${PROJECT_ID}" \
    --quiet
}

API_ROLES=(
  "roles/cloudsql.client"
  "roles/cloudsql.instanceUser"
  "roles/datastore.user"
  "roles/firebaseauth.admin"
  "roles/recaptchaenterprise.agent"
  "roles/memorystore.dbConnectionUser"
  "roles/pubsub.publisher"
  "roles/pubsub.subscriber"
  "roles/cloudtrace.agent"
  "roles/monitoring.metricWriter"
  "roles/logging.logWriter"
)
for r in "${API_ROLES[@]}"; do
  bind_project_role "${SA_API_EMAIL}" "${r}"
done

ADMIN_ROLES=(
  "roles/cloudsql.client"
  "roles/cloudsql.instanceUser"
  "roles/datastore.user"
  "roles/firebaseauth.admin"
  "roles/memorystore.dbConnectionUser"
  "roles/pubsub.publisher"
  "roles/pubsub.subscriber"
  "roles/cloudtrace.agent"
  "roles/monitoring.metricWriter"
  "roles/logging.logWriter"
)
for r in "${ADMIN_ROLES[@]}"; do
  bind_project_role "${SA_ADMIN_EMAIL}" "${r}"
done

WORKER_ROLES=(
  "roles/cloudsql.client"
  "roles/cloudsql.instanceUser"
  "roles/datastore.user"
  "roles/firebasecloudmessaging.admin"
  "roles/transcoder.admin"
  "roles/memorystore.dbConnectionUser"
  "roles/pubsub.publisher"
  "roles/pubsub.subscriber"
  "roles/cloudtrace.agent"
  "roles/monitoring.metricWriter"
  "roles/logging.logWriter"
)
for r in "${WORKER_ROLES[@]}"; do
  bind_project_role "${SA_WORKER_EMAIL}" "${r}"
done

SCAN_ROLES=(
  "roles/cloudsql.client"
  "roles/cloudsql.instanceUser"
  "roles/transcoder.admin"
  "roles/monitoring.metricWriter"
  "roles/logging.logWriter"
)
for r in "${SCAN_ROLES[@]}"; do
  bind_project_role "${SA_SCAN_EMAIL}" "${r}"
done

CI_ROLES=(
  "roles/run.developer"
  "roles/firebaserules.admin"
  "roles/compute.loadBalancerAdmin"
  "roles/storage.admin"
  "roles/logging.logWriter"
)
for r in "${CI_ROLES[@]}"; do
  bind_project_role "${SA_CI_EMAIL}" "${r}"
done
