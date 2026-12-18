#!/usr/bin/env bash
# Step 05 (Optional): Apply project-level Organization Policies.
# Requires roles/orgpolicy.policyAdmin at the organization or folder level.
# Reference: portal-dyna-dev-technical-spec.md Section 11.4 (TEC-SEC-5, TEC-INF-1).

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

require_vars PROJECT_ID

log_step "05-org-policies: Applying Organization Policies to ${PROJECT_ID}"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_DIR}"' EXIT

export PROJECT_ID

for tpl in "${SCRIPT_DIR}/../configs/org-policies/"*.yaml.tpl; do
  base_name="$(basename "${tpl}" .tpl)"
  rendered="${TMP_DIR}/${base_name}"
  render_template "${tpl}" "${rendered}"

  log_info "Applying org policy from ${base_name}"
  run_cmd gcloud org-policies set-policy "${rendered}" \
    --project="${PROJECT_ID}" \
    --quiet
done
