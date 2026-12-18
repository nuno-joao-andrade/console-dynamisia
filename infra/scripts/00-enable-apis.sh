#!/usr/bin/env bash
# Step 00: Enable required Google Cloud APIs and provision Google-managed service identities.
# Reference: portal-dyna-dev-technical-spec.md Appendix A.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

require_vars PROJECT_ID ENV_NAME

log_step "00-enable-apis: Enabling required Google Cloud APIs in ${PROJECT_ID}"

APIS=(
  "compute.googleapis.com"
  "run.googleapis.com"
  "sqladmin.googleapis.com"
  "memorystore.googleapis.com"
  "networkconnectivity.googleapis.com"
  "servicenetworking.googleapis.com"
  "storage.googleapis.com"
  "firestore.googleapis.com"
  "firebaserules.googleapis.com"
  "firebase.googleapis.com"
  "identitytoolkit.googleapis.com"
  "fcm.googleapis.com"
  "fcmregistrations.googleapis.com"
  "firebaseappcheck.googleapis.com"
  "recaptchaenterprise.googleapis.com"
  "eventarc.googleapis.com"
  "pubsub.googleapis.com"
  "cloudscheduler.googleapis.com"
  "secretmanager.googleapis.com"
  "cloudkms.googleapis.com"
  "artifactregistry.googleapis.com"
  "cloudbuild.googleapis.com"
  "containerscanning.googleapis.com"
  "transcoder.googleapis.com"
  "dns.googleapis.com"
  "logging.googleapis.com"
  "monitoring.googleapis.com"
  "cloudtrace.googleapis.com"
  "clouderrorreporting.googleapis.com"
  "iam.googleapis.com"
  "iamcredentials.googleapis.com"
  "sts.googleapis.com"
)

if [[ "${ENV_NAME}" == "prod" || "${ENV_NAME}" == "stg" ]]; then
  APIS+=("binaryauthorization.googleapis.com")
fi

# Service Usage batchEnable enforces a hard maximum of 20 services per call
BATCH_SIZE=20
for ((i = 0; i < ${#APIS[@]}; i += BATCH_SIZE)); do
  API_BATCH=("${APIS[@]:i:BATCH_SIZE}")
  run_cmd gcloud services enable "${API_BATCH[@]}" \
    --project="${PROJECT_ID}" \
    --quiet
done

log_info "Ensuring Google-managed service identities exist for CMEK and Private Bucket Access"
run_cmd gcloud storage service-agent \
  --project="${PROJECT_ID}" \
  --quiet

SERVICE_AGENTS=(
  "sqladmin.googleapis.com"
  "eventarc.googleapis.com"
  "pubsub.googleapis.com"
)

for svc in "${SERVICE_AGENTS[@]}"; do
  run_cmd gcloud beta services identity create \
    --service="${svc}" \
    --project="${PROJECT_ID}" \
    --quiet
done
