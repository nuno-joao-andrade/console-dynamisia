#!/usr/bin/env bash
# Step 40: Cloud SQL PostgreSQL 16, Memorystore for Valkey, Cloud Firestore (EU), and Identity Platform.
# Reference: portal-dyna-dev-technical-spec.md Sections 5.1, 7.10, 9.1..9.3.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

require_vars PROJECT_ID REGION DR_REGION VPC_NAME KMS_LOCATION KMS_KEYRING KMS_KEY_SQL \
  SQL_INSTANCE_NAME SQL_DATABASE_NAME SQL_EDITION SQL_DATABASE_VERSION \
  SQL_AVAILABILITY_TYPE SQL_STORAGE_SIZE_GB SQL_RETAINED_BACKUPS SQL_ENABLE_PITR SQL_ENABLE_DR_REPLICA \
  ENABLE_VALKEY VALKEY_INSTANCE_NAME VALKEY_ENGINE_VERSION VALKEY_NODE_TYPE VALKEY_REPLICA_COUNT \
  FIRESTORE_LOCATION FIRESTORE_DATABASE_ID

if [[ -z "${SQL_TIER:-}" && ( -z "${SQL_CPU:-}" || -z "${SQL_MEMORY:-}" ) ]]; then
  log_error "Either SQL_TIER (Sandbox shared-core) or both SQL_CPU and SQL_MEMORY (dedicated Enterprise) must be set."
  exit 1
fi

log_step "40-data-and-identity: Provisioning Cloud SQL, Valkey, Firestore, and Identity Platform in ${PROJECT_ID}"

SQL_KMS_KEY="projects/${PROJECT_ID}/locations/${REGION}/keyRings/${KMS_KEYRING}/cryptoKeys/${KMS_KEY_SQL}"
DR_SQL_KMS_KEY="projects/${PROJECT_ID}/locations/${DR_REGION}/keyRings/${KMS_KEYRING}/cryptoKeys/${KMS_KEY_SQL}"

SQL_SIZING_FLAGS=()
if [[ -n "${SQL_TIER:-}" ]]; then
  SQL_SIZING_FLAGS+=(--tier="${SQL_TIER}")
else
  SQL_SIZING_FLAGS+=(--cpu="${SQL_CPU}" --memory="${SQL_MEMORY}")
fi

SQL_PITR_FLAGS=()
if [[ "${SQL_ENABLE_PITR}" == "true" ]]; then
  SQL_PITR_FLAGS+=(--enable-point-in-time-recovery --retained-transaction-log-days=7)
else
  SQL_PITR_FLAGS+=(--no-enable-point-in-time-recovery)
fi

# 1. Cloud SQL for PostgreSQL 16 (private IP only, ENCRYPTED_ONLY, regional CMEK; Sandbox db-f1-micro in dev, REGIONAL HA + PITR in stg/prod)
if resource_exists gcloud sql instances describe "${SQL_INSTANCE_NAME}" --project="${PROJECT_ID}" --quiet; then
  log_info "Cloud SQL instance ${SQL_INSTANCE_NAME} already exists"
  if [[ "${DRY_RUN}" != "1" && -n "${SQL_TIER:-}" ]]; then
    CURRENT_SQL_TIER="$(gcloud sql instances describe "${SQL_INSTANCE_NAME}" \
      --format="value(settings.tier)" \
      --project="${PROJECT_ID}" \
      --quiet || true)"
    if [[ "${CURRENT_SQL_TIER}" != "${SQL_TIER}" ]]; then
      log_info "Updating Cloud SQL ${SQL_INSTANCE_NAME} tier (${CURRENT_SQL_TIER} -> ${SQL_TIER})"
      AVAIL_LOWER="$(printf '%s' "${SQL_AVAILABILITY_TYPE}" | tr '[:upper:]' '[:lower:]')"
      run_cmd gcloud sql instances patch "${SQL_INSTANCE_NAME}" \
        --tier="${SQL_TIER}" \
        --availability-type="${AVAIL_LOWER}" \
        --retained-backups-count="${SQL_RETAINED_BACKUPS}" \
        "${SQL_PITR_FLAGS[@]}" \
        --project="${PROJECT_ID}" \
        --quiet
    fi
  fi
else
  log_info "Creating private Cloud SQL PostgreSQL instance ${SQL_INSTANCE_NAME} (${SQL_AVAILABILITY_TYPE})"
  run_cmd gcloud sql instances create "${SQL_INSTANCE_NAME}" \
    --database-version="${SQL_DATABASE_VERSION}" \
    --edition="${SQL_EDITION}" \
    "${SQL_SIZING_FLAGS[@]}" \
    --region="${REGION}" \
    --availability-type="${SQL_AVAILABILITY_TYPE}" \
    --network="projects/${PROJECT_ID}/global/networks/${VPC_NAME}" \
    --no-assign-ip \
    --ssl-mode=ENCRYPTED_ONLY \
    --storage-type=SSD \
    --storage-size="${SQL_STORAGE_SIZE_GB}" \
    --storage-auto-increase \
    --backup-start-time=02:00 \
    --retained-backups-count="${SQL_RETAINED_BACKUPS}" \
    "${SQL_PITR_FLAGS[@]}" \
    --deletion-protection \
    --insights-config-query-insights-enabled \
    --database-flags="cloudsql.iam_authentication=on,log_connections=on,log_disconnections=on,log_min_duration_statement=500,cloudsql.enable_pgaudit=on" \
    --disk-encryption-key="${SQL_KMS_KEY}" \
    --project="${PROJECT_ID}" \
    --quiet
fi

if resource_exists gcloud sql databases describe "${SQL_DATABASE_NAME}" \
  --instance="${SQL_INSTANCE_NAME}" --project="${PROJECT_ID}" --quiet; then
  log_info "Database ${SQL_DATABASE_NAME} already exists"
else
  log_info "Creating database ${SQL_DATABASE_NAME}"
  run_cmd gcloud sql databases create "${SQL_DATABASE_NAME}" \
    --instance="${SQL_INSTANCE_NAME}" \
    --charset=UTF8 \
    --project="${PROJECT_ID}" \
    --quiet
fi

# Application database roles (TEC-DB-3; passwords synced to Secret Manager + database-url-* secrets)
SQL_TMP_DIR="$(mktemp -d)"
chmod 700 "${SQL_TMP_DIR}"
trap 'rm -rf "${SQL_TMP_DIR}"' EXIT

SQL_PRIVATE_IP="10.0.0.2"
if [[ "${DRY_RUN}" != "1" ]]; then
  SQL_DESC_JSON="$(gcloud sql instances describe "${SQL_INSTANCE_NAME}" \
    --format="json(ipAddresses)" \
    --project="${PROJECT_ID}" \
    --quiet)"
  SQL_PRIVATE_IP="$(python3 -c '
import json, sys
ips = json.loads(sys.argv[1]).get("ipAddresses", [])
priv = [x["ipAddress"] for x in ips if x.get("type") == "PRIVATE"]
if not priv:
    sys.exit("Cloud SQL instance has no PRIVATE IP address")
print(priv[0], end="")
' "${SQL_DESC_JSON}")"
  log_info "Resolved Cloud SQL ${SQL_INSTANCE_NAME} private IP: ${SQL_PRIVATE_IP}"
fi

sync_db_role_and_secrets() {
  local db_user="$1"
  local pw_secret="${2:-}"
  local url_secret="${3:-}"

  if [[ "${DRY_RUN}" == "1" ]]; then
    printf '[DRY-RUN] gcloud sql users create %q --instance=%q --password=<redacted-random> --project=%q --quiet\n' \
      "${db_user}" "${SQL_INSTANCE_NAME}" "${PROJECT_ID}"
    if [[ -n "${pw_secret}" ]]; then
      printf '[DRY-RUN] gcloud secrets versions add %q --data-file=<redacted> --project=%q --quiet\n' \
        "${pw_secret}" "${PROJECT_ID}"
    fi
    if [[ -n "${url_secret}" ]]; then
      printf '[DRY-RUN] gcloud secrets versions add %q --data-file=<redacted-postgres-url> --project=%q --quiet\n' \
        "${url_secret}" "${PROJECT_ID}"
    fi
    return 0
  fi

  local role_pw=""
  if [[ -n "${pw_secret}" ]]; then
    local existing_ver
    existing_ver="$(gcloud secrets versions list "${pw_secret}" \
      --filter="state=ENABLED" \
      --limit=1 \
      --format="value(name)" \
      --project="${PROJECT_ID}" \
      --quiet || true)"
    if [[ -n "${existing_ver}" ]]; then
      role_pw="$(gcloud secrets versions access latest \
        --secret="${pw_secret}" \
        --project="${PROJECT_ID}" \
        --quiet)"
    fi
  fi

  local need_pw_secret_write=0
  if [[ -z "${role_pw}" ]]; then
    role_pw="$(python3 -c 'import secrets; print(secrets.token_hex(24), end="")')"
    need_pw_secret_write=1
  fi

  local existing_user
  existing_user="$(gcloud sql users list \
    --instance="${SQL_INSTANCE_NAME}" \
    --filter="name=${db_user}" \
    --limit=1 \
    --format="value(name)" \
    --project="${PROJECT_ID}" \
    --quiet || true)"

  if [[ -z "${existing_user}" ]]; then
    log_info "Creating Cloud SQL user ${db_user}"
    gcloud sql users create "${db_user}" \
      --instance="${SQL_INSTANCE_NAME}" \
      --password="${role_pw}" \
      --project="${PROJECT_ID}" \
      --quiet
  elif [[ "${need_pw_secret_write}" -eq 1 && -n "${pw_secret}" ]]; then
    log_info "Syncing Cloud SQL user ${db_user} password with Secret Manager (${pw_secret})"
    gcloud sql users set-password "${db_user}" \
      --instance="${SQL_INSTANCE_NAME}" \
      --password="${role_pw}" \
      --project="${PROJECT_ID}" \
      --quiet
  else
    log_info "Cloud SQL user ${db_user} already exists and matches Secret Manager (${pw_secret:-untracked})"
  fi

  if [[ -n "${pw_secret}" && "${need_pw_secret_write}" -eq 1 ]]; then
    local pw_file="${SQL_TMP_DIR}/${pw_secret}.secret"
    umask 077
    printf '%s' "${role_pw}" > "${pw_file}"
    gcloud secrets versions add "${pw_secret}" \
      --data-file="${pw_file}" \
      --project="${PROJECT_ID}" \
      --quiet
    rm -f "${pw_file}"
  fi

  if [[ -n "${url_secret}" ]]; then
    local desired_url="postgres://${db_user}:${role_pw}@${SQL_PRIVATE_IP}:5432/${SQL_DATABASE_NAME}?sslmode=require"
    local current_url=""
    local existing_url_ver
    existing_url_ver="$(gcloud secrets versions list "${url_secret}" \
      --filter="state=ENABLED" \
      --limit=1 \
      --format="value(name)" \
      --project="${PROJECT_ID}" \
      --quiet || true)"
    if [[ -n "${existing_url_ver}" ]]; then
      current_url="$(gcloud secrets versions access latest \
        --secret="${url_secret}" \
        --project="${PROJECT_ID}" \
        --quiet || true)"
    fi
    if [[ "${current_url}" != "${desired_url}" ]]; then
      log_info "Updating Secret Manager connection string ${url_secret}"
      local url_file="${SQL_TMP_DIR}/${url_secret}.secret"
      umask 077
      printf '%s' "${desired_url}" > "${url_file}"
      gcloud secrets versions add "${url_secret}" \
        --data-file="${url_file}" \
        --project="${PROJECT_ID}" \
        --quiet
      rm -f "${url_file}"
    else
      log_info "Secret Manager connection string ${url_secret} is already up to date"
    fi
  fi
}

sync_db_role_and_secrets "migrator" "db-migrator-password" "database-url-migrator"
sync_db_role_and_secrets "app" "db-app-password" "database-url-api"
sync_db_role_and_secrets "worker" "db-worker-password" "database-url-worker"
sync_db_role_and_secrets "staff_admin" "db-staff-admin-password" "database-url-admin"
sync_db_role_and_secrets "readonly" "" ""
sync_db_role_and_secrets "staff_bypass" "" ""

# Optional cross-region read replica in DR_REGION (TEC-REG-2)
if [[ "${SQL_ENABLE_DR_REPLICA}" == "true" ]]; then
  DR_REPLICA_NAME="${SQL_INSTANCE_NAME}-dr-${DR_REGION}"
  if resource_exists gcloud sql instances describe "${DR_REPLICA_NAME}" --project="${PROJECT_ID}" --quiet; then
    log_info "Cloud SQL DR replica ${DR_REPLICA_NAME} already exists"
  else
    log_info "Creating cross-region Cloud SQL DR replica ${DR_REPLICA_NAME} in ${DR_REGION}"
    run_cmd gcloud sql instances create "${DR_REPLICA_NAME}" \
      --master-instance-name="${SQL_INSTANCE_NAME}" \
      --edition="${SQL_EDITION}" \
      --cpu="${SQL_CPU}" \
      --memory="${SQL_MEMORY}" \
      --region="${DR_REGION}" \
      --network="projects/${PROJECT_ID}/global/networks/${VPC_NAME}" \
      --no-assign-ip \
      --ssl-mode=ENCRYPTED_ONLY \
      --storage-type=SSD \
      --storage-auto-increase \
      --deletion-protection \
      --disk-encryption-key="${DR_SQL_KMS_KEY}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi
fi

# 2. Memorystore for Valkey (Section 9.3; TLS + IAM auth over PSC)
if [[ "${ENABLE_VALKEY}" == "true" ]]; then
  if resource_exists gcloud memorystore instances describe "${VALKEY_INSTANCE_NAME}" \
    --location="${REGION}" --project="${PROJECT_ID}" --quiet; then
    log_info "Memorystore for Valkey instance ${VALKEY_INSTANCE_NAME} already exists"
  else
    log_info "Creating Memorystore for Valkey instance ${VALKEY_INSTANCE_NAME} in ${REGION}"
    run_cmd gcloud memorystore instances create "${VALKEY_INSTANCE_NAME}" \
      --location="${REGION}" \
      --engine-version="${VALKEY_ENGINE_VERSION}" \
      --node-type="${VALKEY_NODE_TYPE}" \
      --shard-count=1 \
      --replica-count="${VALKEY_REPLICA_COUNT}" \
      --transit-encryption-mode=server-authentication \
      --authorization-mode=iam-auth \
      --engine-configs="maxmemory-policy=volatile-lru" \
      --psc-auto-connections="network=projects/${PROJECT_ID}/global/networks/${VPC_NAME},projectId=${PROJECT_ID}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi
else
  log_info "ENABLE_VALKEY=false for ${ENV_NAME}; skipping Memorystore for Valkey (Postgres fallback active)"
fi

# 3. Cloud Firestore Native Mode in EU (Section 7.10: TEC-RT-1..5; SSE is disabled)
if resource_exists gcloud firestore databases describe \
  --database="${FIRESTORE_DATABASE_ID}" --project="${PROJECT_ID}" --quiet; then
  log_info "Firestore database ${FIRESTORE_DATABASE_ID} already exists"
else
  log_info "Creating Firestore Native database ${FIRESTORE_DATABASE_ID} in ${FIRESTORE_LOCATION}"
  run_cmd gcloud firestore databases create \
    --database="${FIRESTORE_DATABASE_ID}" \
    --location="${FIRESTORE_LOCATION}" \
    --type=firestore-native \
    --delete-protection \
    --project="${PROJECT_ID}" \
    --quiet
fi

# 4. Deploy Firestore Security Rules (TEC-RT-4) & Identity Platform hardening (TEC-AUTH-1..3, 5.5)
RULES_FILE="${SCRIPT_DIR}/../configs/firestore.rules"
if [[ "${DRY_RUN}" == "1" ]]; then
  log_info "[DRY-RUN] Would publish Firestore Security Rules from ${RULES_FILE} via firebaserules.googleapis.com"
  log_info "[DRY-RUN] Would PATCH Identity Platform Admin v2 config (disabledUserSignup=true, TOTP MFA, requestLogging=true)"
else
  ACCESS_TOKEN="$(gcloud auth print-access-token --project="${PROJECT_ID}" --quiet)"
  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "${SQL_TMP_DIR}" "${TMP_DIR}"' EXIT

  RULESET_PAYLOAD="${TMP_DIR}/ruleset.json"
  python3 - "${RULES_FILE}" "${RULESET_PAYLOAD}" <<'PY'
import json
import sys

rules_path, out_path = sys.argv[1], sys.argv[2]
with open(rules_path, "r", encoding="utf-8") as fh:
    content = fh.read()

payload = {
    "source": {
        "files": [
            {
                "name": "firestore.rules",
                "content": content,
            }
        ]
    }
}
with open(out_path, "w", encoding="utf-8") as out:
    json.dump(payload, out)
PY

  log_info "Creating Firestore Security Rules ruleset from ${RULES_FILE}"
  RULESET_RESP="$(curl -fsSL -X POST \
    "https://firebaserules.googleapis.com/v1/projects/${PROJECT_ID}/rulesets" \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "X-Goog-User-Project: ${PROJECT_ID}" \
    -H "Content-Type: application/json" \
    --data-binary "@${RULESET_PAYLOAD}")"

  RULESET_NAME="$(python3 -c 'import json, sys; print(json.loads(sys.argv[1])["name"])' "${RULESET_RESP}")"
  RELEASE_NAME="projects/${PROJECT_ID}/releases/cloud.firestore"
  RELEASE_PAYLOAD="${TMP_DIR}/release.json"
  python3 - "${RELEASE_NAME}" "${RULESET_NAME}" "${RELEASE_PAYLOAD}" <<'PY'
import json
import sys

release_name, ruleset_name, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
with open(out_path, "w", encoding="utf-8") as out:
    json.dump({"release": {"name": release_name, "rulesetName": ruleset_name}}, out)
PY

  log_info "Binding ruleset ${RULESET_NAME} to ${RELEASE_NAME}"
  if ! curl -fsSL -X PATCH \
    "https://firebaserules.googleapis.com/v1/${RELEASE_NAME}" \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "X-Goog-User-Project: ${PROJECT_ID}" \
    -H "Content-Type: application/json" \
    --data-binary "@${RELEASE_PAYLOAD}" >/dev/null 2>&1; then
    CREATE_RELEASE_PAYLOAD="${TMP_DIR}/create-release.json"
    python3 - "${RELEASE_NAME}" "${RULESET_NAME}" "${CREATE_RELEASE_PAYLOAD}" <<'PY'
import json
import sys

release_name, ruleset_name, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
with open(out_path, "w", encoding="utf-8") as out:
    json.dump({"name": release_name, "rulesetName": ruleset_name}, out)
PY
    curl -fsSL -X POST \
      "https://firebaserules.googleapis.com/v1/projects/${PROJECT_ID}/releases" \
      -H "Authorization: Bearer ${ACCESS_TOKEN}" \
      -H "X-Goog-User-Project: ${PROJECT_ID}" \
      -H "Content-Type: application/json" \
      --data-binary "@${CREATE_RELEASE_PAYLOAD}" >/dev/null
  fi

  log_info "Configuring Identity Platform (disable direct client signUp, enable TOTP MFA & request logging)"
  IDP_PAYLOAD="${TMP_DIR}/idp-config.json"
  cat >"${IDP_PAYLOAD}" <<'JSON'
{
  "signIn": {
    "email": {
      "enabled": true,
      "passwordRequired": true
    }
  },
  "client": {
    "permissions": {
      "disabledUserSignup": true,
      "disabledUserDeletion": true
    }
  },
  "mfa": {
    "state": "ENABLED",
    "providerConfigs": [
      {
        "state": "ENABLED",
        "totpProviderConfig": {
          "adjacentIntervals": 1
        }
      }
    ]
  },
  "monitoring": {
    "requestLogging": {
      "enabled": true
    }
  }
}
JSON

  log_info "Initializing Identity Platform if not yet initialized"
  curl -fsSL -X POST \
    "https://identitytoolkit.googleapis.com/v2/projects/${PROJECT_ID}/identityPlatform:initializeAuth" \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "X-Goog-User-Project: ${PROJECT_ID}" \
    -H "Content-Type: application/json" \
    -d '{}' >/dev/null 2>&1 || true

  if ! curl -fsSL -X PATCH \
    "https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT_ID}/config?updateMask=signIn.email,client.permissions,mfa,monitoring.requestLogging" \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "X-Goog-User-Project: ${PROJECT_ID}" \
    -H "Content-Type: application/json" \
    --data-binary "@${IDP_PAYLOAD}" >/dev/null; then
    log_warn "Identity Platform Admin v2 PATCH returned an error (verify Identity Platform is enabled in GCP Console for ${PROJECT_ID})"
  fi
fi
