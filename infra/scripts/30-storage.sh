#!/usr/bin/env bash
# Step 30: Private Cloud Storage buckets (6 total), CMEK, retention, versioning, lifecycle, CORS, and bucket IAM.
# Reference: portal-dyna-dev-technical-spec.md Sections 3.4 (TEC-STA-1..4), 8.1..8.2, 11.4 (TEC-INF-5), BKO-006a.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

require_vars PROJECT_ID REGION STORAGE_DUAL_REGION KMS_LOCATION KMS_KEYRING KMS_KEY_STORAGE \
  BUCKET_STATIC BUCKET_PUBLIC_MEDIA BUCKET_QUARANTINE BUCKET_FILES BUCKET_EXPORTS BUCKET_AUDIT_ARCHIVE \
  SOFT_DELETE_DURATION AUDIT_RETENTION_SECONDS LOCK_AUDIT_BUCKET CORS_ORIGINS_JSON \
  SA_API SA_ADMIN SA_WORKER SA_SCAN SA_CI

log_step "30-storage: Provisioning 6 private GCS buckets and bucket-scoped IAM in ${PROJECT_ID}"

STORAGE_KMS_KEY="projects/${PROJECT_ID}/locations/${KMS_LOCATION}/keyRings/${KMS_KEYRING}/cryptoKeys/${KMS_KEY_STORAGE}"
LIFECYCLE_7D_FILE="${SCRIPT_DIR}/../configs/lifecycle-7d.json"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_DIR}"' EXIT

export CORS_ORIGINS_JSON
CORS_FILE="${TMP_DIR}/cors-quarantine.json"
render_template "${SCRIPT_DIR}/../configs/cors-quarantine.json.tpl" "${CORS_FILE}"

ensure_bucket() {
  local bucket_name="$1"
  local location="$2"
  local soft_delete="$3"
  local cmek_key="${4:-}"
  local retention_sec="${5:-}"

  if resource_exists gcloud storage buckets describe "gs://${bucket_name}" --project="${PROJECT_ID}" --quiet; then
    log_info "Bucket gs://${bucket_name} already exists"
  else
    log_info "Creating private bucket gs://${bucket_name} in ${location}"
    local create_args=(
      "gs://${bucket_name}"
      "--location=${location}"
      "--uniform-bucket-level-access"
      "--public-access-prevention"
      "--soft-delete-duration=${soft_delete}"
      "--project=${PROJECT_ID}"
      "--quiet"
    )
    if [[ -n "${cmek_key}" ]]; then
      create_args+=("--default-encryption-key=${cmek_key}")
    fi
    if [[ -n "${retention_sec}" ]]; then
      create_args+=("--retention-period=${retention_sec}s")
    fi
    run_cmd gcloud storage buckets create "${create_args[@]}"
  fi
}

# 1 & 2. static & public-media (EU dual-region, private LB backend buckets; web-main-page-suffix=index.html prevents XML bucket listing on GET /)
ensure_bucket "${BUCKET_STATIC}" "${STORAGE_DUAL_REGION}" "${SOFT_DELETE_DURATION}"
run_cmd gcloud storage buckets update "gs://${BUCKET_STATIC}" \
  --web-main-page-suffix=index.html \
  --clear-cors \
  --public-access-prevention \
  --uniform-bucket-level-access \
  --project="${PROJECT_ID}" \
  --quiet
ensure_bucket "${BUCKET_PUBLIC_MEDIA}" "${STORAGE_DUAL_REGION}" "${SOFT_DELETE_DURATION}"

# 3. uploads-quarantine (primary EU region, 7-day lifecycle delete, strict app-origin CORS)
ensure_bucket "${BUCKET_QUARANTINE}" "${REGION}" "0s"
run_cmd gcloud storage buckets update "gs://${BUCKET_QUARANTINE}" \
  --lifecycle-file="${LIFECYCLE_7D_FILE}" \
  --cors-file="${CORS_FILE}" \
  --public-access-prevention \
  --uniform-bucket-level-access \
  --project="${PROJECT_ID}" \
  --quiet

# 4. files (EU dual-region, CMEK, object versioning + soft delete; served only via GET /api/content/{uuid})
ensure_bucket "${BUCKET_FILES}" "${STORAGE_DUAL_REGION}" "${SOFT_DELETE_DURATION}" "${STORAGE_KMS_KEY}"
run_cmd gcloud storage buckets update "gs://${BUCKET_FILES}" \
  --versioning \
  --clear-cors \
  --public-access-prevention \
  --uniform-bucket-level-access \
  --default-encryption-key="${STORAGE_KMS_KEY}" \
  --project="${PROJECT_ID}" \
  --quiet

# 5. exports (EU dual-region, CMEK, 7-day lifecycle delete; served only via GET /api/content/{uuid})
ensure_bucket "${BUCKET_EXPORTS}" "${STORAGE_DUAL_REGION}" "7d" "${STORAGE_KMS_KEY}"
run_cmd gcloud storage buckets update "gs://${BUCKET_EXPORTS}" \
  --lifecycle-file="${LIFECYCLE_7D_FILE}" \
  --clear-cors \
  --public-access-prevention \
  --uniform-bucket-level-access \
  --default-encryption-key="${STORAGE_KMS_KEY}" \
  --project="${PROJECT_ID}" \
  --quiet

# 6. audit-archive (EU dual-region, CMEK, 10-year prod retention policy for nightly hash-chained audit_export_manifests; BKO-006a)
ensure_bucket "${BUCKET_AUDIT_ARCHIVE}" "${STORAGE_DUAL_REGION}" "${SOFT_DELETE_DURATION}" "${STORAGE_KMS_KEY}" "${AUDIT_RETENTION_SECONDS}"
run_cmd gcloud storage buckets update "gs://${BUCKET_AUDIT_ARCHIVE}" \
  --retention-period="${AUDIT_RETENTION_SECONDS}s" \
  --clear-cors \
  --public-access-prevention \
  --uniform-bucket-level-access \
  --default-encryption-key="${STORAGE_KMS_KEY}" \
  --project="${PROJECT_ID}" \
  --quiet

# 7. email-templates (EU dual-region, strictly private behind backend for SMTPS HTML templates)
BUCKET_EMAIL_TEMPLATES="${BUCKET_EMAIL_TEMPLATES:-${PROJECT_ID}-email-templates}"
ensure_bucket "${BUCKET_EMAIL_TEMPLATES}" "${STORAGE_DUAL_REGION}" "${SOFT_DELETE_DURATION}"
run_cmd gcloud storage buckets update "gs://${BUCKET_EMAIL_TEMPLATES}" \
  --clear-cors \
  --public-access-prevention \
  --uniform-bucket-level-access \
  --project="${PROJECT_ID}" \
  --quiet

if [[ -d "${SCRIPT_DIR}/../email-templates" ]]; then
  log_info "Syncing HTML email templates to gs://${BUCKET_EMAIL_TEMPLATES}/"
  run_cmd gcloud storage cp \
    "${SCRIPT_DIR}/../email-templates/"*.html \
    "gs://${BUCKET_EMAIL_TEMPLATES}/" \
    --cache-control="no-cache" \
    --project="${PROJECT_ID}" \
    --quiet
fi

if [[ "${LOCK_AUDIT_BUCKET}" == "true" ]]; then
  ALREADY_LOCKED="False"
  if [[ "${DRY_RUN}" != "1" ]]; then
    ALREADY_LOCKED="$(gcloud storage buckets list "gs://${BUCKET_AUDIT_ARCHIVE}" \
      --limit=1 \
      --format="value(retention_policy.isLocked)" \
      --project="${PROJECT_ID}" \
      --quiet || true)"
  fi
  if [[ "${ALREADY_LOCKED}" == "True" || "${ALREADY_LOCKED}" == "true" ]]; then
    log_info "Bucket gs://${BUCKET_AUDIT_ARCHIVE} retention policy is already irreversibly locked"
  else
    log_warn "Locking retention policy on gs://${BUCKET_AUDIT_ARCHIVE} (${AUDIT_RETENTION_SECONDS}s, irreversible)"
    run_cmd gcloud storage buckets update "gs://${BUCKET_AUDIT_ARCHIVE}" \
      --lock-retention-period \
      --project="${PROJECT_ID}" \
      --quiet
  fi
fi

# Bucket-scoped IAM (Section 7.3; zero allUsers / allAuthenticatedUsers bindings)
SA_API_EMAIL="${SA_API}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_ADMIN_EMAIL="${SA_ADMIN}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_WORKER_EMAIL="${SA_WORKER}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_SCAN_EMAIL="${SA_SCAN}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_CI_EMAIL="${SA_CI}@${PROJECT_ID}.iam.gserviceaccount.com"

bind_bucket_role() {
  local bucket_name="$1"
  local member="$2"
  local role="$3"
  run_cmd gcloud storage buckets add-iam-policy-binding "gs://${bucket_name}" \
    --member="${member}" \
    --role="${role}" \
    --project="${PROJECT_ID}" \
    --quiet
}

# static: CI uploads customer & admin SPA releases; worker writes dynamic public help HTML (STF-17)
bind_bucket_role "${BUCKET_STATIC}" "serviceAccount:${SA_CI_EMAIL}" "roles/storage.objectAdmin"
bind_bucket_role "${BUCKET_STATIC}" "serviceAccount:${SA_WORKER_EMAIL}" "roles/storage.objectAdmin"

# public-media: api & worker upload/stream/delete user media behind /api/v1/media/* (never publicly exposed)
bind_bucket_role "${BUCKET_PUBLIC_MEDIA}" "serviceAccount:${SA_API_EMAIL}" "roles/storage.objectAdmin"
bind_bucket_role "${BUCKET_PUBLIC_MEDIA}" "serviceAccount:${SA_WORKER_EMAIL}" "roles/storage.objectAdmin"

# email-templates: strictly private behind backend; api & worker read templates, CI updates templates
bind_bucket_role "${BUCKET_EMAIL_TEMPLATES}" "serviceAccount:${SA_API_EMAIL}" "roles/storage.objectViewer"
bind_bucket_role "${BUCKET_EMAIL_TEMPLATES}" "serviceAccount:${SA_WORKER_EMAIL}" "roles/storage.objectViewer"
bind_bucket_role "${BUCKET_EMAIL_TEMPLATES}" "serviceAccount:${SA_CI_EMAIL}" "roles/storage.objectAdmin"

# uploads-quarantine: api creates resumable upload sessions; worker writes inbound email attachments; scan reads/deletes
bind_bucket_role "${BUCKET_QUARANTINE}" "serviceAccount:${SA_API_EMAIL}" "roles/storage.objectCreator"
bind_bucket_role "${BUCKET_QUARANTINE}" "serviceAccount:${SA_WORKER_EMAIL}" "roles/storage.objectCreator"
bind_bucket_role "${BUCKET_QUARANTINE}" "serviceAccount:${SA_SCAN_EMAIL}" "roles/storage.objectAdmin"

# files: scan writes clean files; worker manages proxies/invoices/purges; api & admin-api read only
bind_bucket_role "${BUCKET_FILES}" "serviceAccount:${SA_API_EMAIL}" "roles/storage.objectViewer"
bind_bucket_role "${BUCKET_FILES}" "serviceAccount:${SA_ADMIN_EMAIL}" "roles/storage.objectViewer"
bind_bucket_role "${BUCKET_FILES}" "serviceAccount:${SA_SCAN_EMAIL}" "roles/storage.objectCreator"
bind_bucket_role "${BUCKET_FILES}" "serviceAccount:${SA_WORKER_EMAIL}" "roles/storage.objectAdmin"

# exports: worker & admin-api build/manage exports; api & admin-api read downloads
bind_bucket_role "${BUCKET_EXPORTS}" "serviceAccount:${SA_API_EMAIL}" "roles/storage.objectViewer"
bind_bucket_role "${BUCKET_EXPORTS}" "serviceAccount:${SA_ADMIN_EMAIL}" "roles/storage.objectViewer"
bind_bucket_role "${BUCKET_EXPORTS}" "serviceAccount:${SA_ADMIN_EMAIL}" "roles/storage.objectAdmin"
bind_bucket_role "${BUCKET_EXPORTS}" "serviceAccount:${SA_WORKER_EMAIL}" "roles/storage.objectAdmin"

# audit-archive: worker writes nightly hash-chained NDJSON manifests; admin-api reads for Super admin audit verification (BKO-006a)
bind_bucket_role "${BUCKET_AUDIT_ARCHIVE}" "serviceAccount:${SA_WORKER_EMAIL}" "roles/storage.objectCreator"
bind_bucket_role "${BUCKET_AUDIT_ARCHIVE}" "serviceAccount:${SA_ADMIN_EMAIL}" "roles/storage.objectViewer"
