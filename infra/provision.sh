#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# Top-level entrypoint for provisioning Dynamisia GCP infrastructure with gcloud CLI scripts.
# Usage:
#   ./infra/provision.sh --env dev [--dry-run] [--only <step>] [--apply-org-policies]

set -euo pipefail

INFRA_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "${INFRA_DIR}/lib/common.sh"

ENV_ARG=""
ONLY_STEP=""
APPLY_ORG_POLICIES=0

usage() {
  cat <<'EOF'
Usage: ./infra/provision.sh --env <dev|stg|prod> [options]

Options:
  --env <dev|stg|prod>    Target environment (loads infra/env/common.env + infra/env/<env>.env)
  --dry-run               Print every planned gcloud command without modifying GCP
  --only <step-prefix>    Run a single step (e.g. 00, 10, 20, 30, 40, 50, 55, 60, 70)
  --apply-org-policies    Also run 05-org-policies.sh (requires Org Policy Admin)
  -h, --help              Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --env)
      ENV_ARG="${2:-}"
      shift 2
      ;;
    --dry-run)
      DRY_RUN="1"
      shift
      ;;
    --only)
      ONLY_STEP="${2:-}"
      shift 2
      ;;
    --apply-org-policies)
      APPLY_ORG_POLICIES=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      log_error "Unknown argument: $1"
      usage
      exit 1
      ;;
  esac
done

if [[ "${ENV_ARG}" != "dev" && "${ENV_ARG}" != "stg" && "${ENV_ARG}" != "prod" ]]; then
  log_error "--env must be one of: dev, stg, prod"
  usage
  exit 1
fi

ENV_FILE="${INFRA_DIR}/env/${ENV_ARG}.env"
if [[ ! -f "${ENV_FILE}" ]]; then
  log_error "Environment file not found: ${ENV_FILE}"
  exit 1
fi

set -a
# shellcheck source=env/common.env
source "${INFRA_DIR}/env/common.env"
# shellcheck disable=SC1090
source "${ENV_FILE}"
export DRY_RUN
set +a

log_info "Target environment: ${ENV_NAME} (project=${PROJECT_ID}, region=${REGION}, dry_run=${DRY_RUN})"

STEPS=(
  "00-enable-apis.sh"
)
if [[ "${APPLY_ORG_POLICIES}" -eq 1 || "${ONLY_STEP}" == "05"* ]]; then
  STEPS+=("05-org-policies.sh")
fi
STEPS+=(
  "10-iam-and-kms.sh"
  "20-network.sh"
  "30-storage.sh"
  "40-data-and-identity.sh"
  "50-compute-and-jobs.sh"
  "55-deploy-app.sh"
  "60-edge-lb-and-armor.sh"
  "70-verify-posture.sh"
)

RAN_ANY=0
for script_name in "${STEPS[@]}"; do
  if [[ -n "${ONLY_STEP}" && "${script_name}" != "${ONLY_STEP}"* ]]; then
    continue
  fi
  RAN_ANY=1
  "${INFRA_DIR}/scripts/${script_name}"
done

if [[ "${RAN_ANY}" -eq 0 ]]; then
  log_error "No script matched --only '${ONLY_STEP}'"
  exit 1
fi

log_info "Completed provisioning run for ${PROJECT_ID} (${ENV_NAME})."
