#!/usr/bin/env bash
# Step 70: Read-only security posture audit against live GCP state.
# Reference: portal-dyna-dev-technical-spec.md Sections 11.4 (TEC-INF-8) and 11.10; Back Office BKO-006a.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

require_vars PROJECT_ID ENV_NAME REGION SQL_INSTANCE_NAME \
  API_SERVICE_NAME ADMIN_SERVICE_NAME WORKER_SERVICE_NAME \
  ARMOR_EDGE_POLICY ARMOR_BACKEND_POLICY ARMOR_ADMIN_POLICY \
  BACKEND_BUCKET_STATIC BACKEND_BUCKET_MEDIA BACKEND_SERVICE_API BACKEND_SERVICE_ADMIN \
  WAF_HIGH_SENSITIVITY_PREVIEW TARGET_HTTPS_PROXY \
  BUCKET_STATIC BUCKET_PUBLIC_MEDIA BUCKET_QUARANTINE BUCKET_FILES BUCKET_EXPORTS BUCKET_AUDIT_ARCHIVE \
  AUDIT_RETENTION_SECONDS LOCK_AUDIT_BUCKET

log_step "70-verify-posture: Auditing security posture for ${PROJECT_ID} (${ENV_NAME})"

if [[ "${DRY_RUN}" == "1" ]]; then
  log_info "[DRY-RUN] Skipping live GCP posture queries in dry-run mode"
  exit 0
fi

FAILURES=0

check_pass() {
  printf '  [PASS] %s\n' "$*"
}

check_fail() {
  printf '  [FAIL] %s\n' "$*" >&2
  FAILURES=$((FAILURES + 1))
}

# 1. Verify all 6 GCS buckets enforce public access prevention and uniform bucket-level access
BUCKETS=(
  "${BUCKET_STATIC}"
  "${BUCKET_PUBLIC_MEDIA}"
  "${BUCKET_QUARANTINE}"
  "${BUCKET_FILES}"
  "${BUCKET_EXPORTS}"
  "${BUCKET_AUDIT_ARCHIVE}"
)

for b in "${BUCKETS[@]}"; do
  BUCKET_JSON="$(gcloud storage buckets list "gs://${b}" \
    --limit=1 \
    --format="json(name,public_access_prevention,uniform_bucket_level_access,retention_policy)" \
    --project="${PROJECT_ID}" \
    --quiet)"
  if python3 -c '
import json, sys
items = json.loads(sys.argv[1])
assert len(items) == 1
item = items[0]
assert item.get("public_access_prevention") == "enforced"
assert item.get("uniform_bucket_level_access") is True
' "${BUCKET_JSON}" 2>/dev/null; then
    check_pass "Bucket gs://${b}: PAP=enforced and UBLA=True"
  else
    check_fail "Bucket gs://${b}: missing PAP=enforced or UBLA=True"
  fi

  if [[ "${b}" == "${BUCKET_AUDIT_ARCHIVE}" ]]; then
    if python3 -c '
import json, sys
items = json.loads(sys.argv[1])
min_sec = int(sys.argv[2])
expect_locked = sys.argv[3] == "true"
rp = items[0].get("retention_policy") or {}
period = int(rp.get("retentionPeriod", 0))
assert period >= min_sec
if expect_locked:
    assert rp.get("isLocked") is True
' "${BUCKET_JSON}" "${AUDIT_RETENTION_SECONDS}" "${LOCK_AUDIT_BUCKET}" 2>/dev/null; then
      check_pass "Bucket gs://${BUCKET_AUDIT_ARCHIVE}: retentionPeriod>=${AUDIT_RETENTION_SECONDS}s (locked=${LOCK_AUDIT_BUCKET})"
    else
      check_fail "Bucket gs://${BUCKET_AUDIT_ARCHIVE}: missing retentionPeriod>=${AUDIT_RETENTION_SECONDS}s or lock=${LOCK_AUDIT_BUCKET}"
    fi
  fi
done

# 2. Verify zero user-managed service account keys exist (TEC-SEC-5, TEC-INF-1)
SA_EMAILS="$(gcloud iam service-accounts list \
  --limit=100 \
  --format="value(email)" \
  --project="${PROJECT_ID}" \
  --quiet)"

while IFS= read -r sa_email; do
  [[ -z "${sa_email}" ]] && continue
  USER_KEYS="$(gcloud iam service-accounts keys list \
    --iam-account="${sa_email}" \
    --managed-by=user \
    --limit=10 \
    --format="value(name)" \
    --project="${PROJECT_ID}" \
    --quiet)"
  if [[ -z "${USER_KEYS}" ]]; then
    check_pass "Service account ${sa_email}: zero user-managed keys"
  else
    check_fail "Service account ${sa_email} has user-managed keys: ${USER_KEYS}"
  fi
done <<<"${SA_EMAILS}"

# 3. Verify Cloud SQL has no public IPv4, SSL ENCRYPTED_ONLY, and deletion protection enabled (TEC-DB-1, TEC-INF-6)
SQL_JSON="$(gcloud sql instances describe "${SQL_INSTANCE_NAME}" \
  --format="json(settings.ipConfiguration.ipv4Enabled,settings.ipConfiguration.sslMode,settings.deletionProtectionEnabled)" \
  --project="${PROJECT_ID}" \
  --quiet)"

if python3 -c '
import json, sys
s = json.loads(sys.argv[1]).get("settings", {})
ip = s.get("ipConfiguration", {})
assert ip.get("ipv4Enabled") is not True
assert ip.get("sslMode") == "ENCRYPTED_ONLY"
assert s.get("deletionProtectionEnabled") is True
' "${SQL_JSON}" 2>/dev/null; then
  check_pass "Cloud SQL ${SQL_INSTANCE_NAME}: private IP only, ENCRYPTED_ONLY, deletionProtection=True"
else
  check_fail "Cloud SQL ${SQL_INSTANCE_NAME}: violates private-IP, SSL ENCRYPTED_ONLY, or deletionProtection"
fi

# 3b. Verify Secret Manager containers have active secret versions
REQUIRED_SECRETS=(
  "content-token-hmac-key"
  "inbound-email-hmac-key"
  "admin-session-hmac-key"
  "admin-csrf-hmac-key"
  "audit-sign-hmac-key"
  "db-app-password"
  "db-staff-admin-password"
  "db-worker-password"
  "db-migrator-password"
  "database-url-api"
  "database-url-admin"
  "database-url-worker"
  "database-url-migrator"
)
for sec_name in "${REQUIRED_SECRETS[@]}"; do
  SEC_VER="$(gcloud secrets versions list "${sec_name}" \
    --filter="state=ENABLED" \
    --limit=1 \
    --format="value(name)" \
    --project="${PROJECT_ID}" \
    --quiet || true)"
  if [[ -n "${SEC_VER}" ]]; then
    check_pass "Secret Manager ${sec_name}: active version present (${SEC_VER})"
  else
    check_fail "Secret Manager ${sec_name}: missing active version"
  fi
done

# 4. Verify Cloud Run ingress settings for api, admin-api, and worker (TEC-LB-4, TEC-INF-3)
for lb_svc in "${API_SERVICE_NAME}" "${ADMIN_SERVICE_NAME}"; do
  SVC_INGRESS="$(gcloud run services describe "${lb_svc}" \
    --region="${REGION}" \
    --format="value(metadata.annotations['run.googleapis.com/ingress'])" \
    --project="${PROJECT_ID}" \
    --quiet)"
  if [[ "${SVC_INGRESS}" == "internal-and-cloud-load-balancing" ]]; then
    check_pass "Cloud Run ${lb_svc}: ingress=internal-and-cloud-load-balancing"
  else
    check_fail "Cloud Run ${lb_svc}: unexpected ingress='${SVC_INGRESS}'"
  fi
done

WORKER_INGRESS="$(gcloud run services describe "${WORKER_SERVICE_NAME}" \
  --region="${REGION}" \
  --format="value(metadata.annotations['run.googleapis.com/ingress'])" \
  --project="${PROJECT_ID}" \
  --quiet)"
if [[ "${WORKER_INGRESS}" == "internal" ]]; then
  check_pass "Cloud Run ${WORKER_SERVICE_NAME}: ingress=internal"
else
  check_fail "Cloud Run ${WORKER_SERVICE_NAME}: unexpected ingress='${WORKER_INGRESS}'"
fi

# 5. Verify Cloud Armor customer backend policy contains all consolidated WAF, Adaptive Protection & rate-limit priorities
ARMOR_JSON="$(gcloud compute security-policies describe "${ARMOR_BACKEND_POLICY}" \
  --global \
  --format="json(rules,advancedOptionsConfig,adaptiveProtectionConfig)" \
  --project="${PROJECT_ID}" \
  --quiet)"

if python3 - "${ENV_NAME}" "${WAF_HIGH_SENSITIVITY_PREVIEW}" "${ARMOR_JSON}" <<'PY'; then
import json
import sys

env_name = sys.argv[1]
expect_preview = sys.argv[2] == "true"
doc = json.loads(sys.argv[3])
if isinstance(doc, list):
    doc = doc[0] if doc else {}
rules = doc.get("rules", [])
present = {int(r["priority"]): r for r in rules}
expected_rate_priorities = {
    150, 210, 300, 320, 350, 365, 375, 1010, 1050, 1100, 1200,
}
missing = sorted(expected_rate_priorities - set(present.keys()))
if missing:
    sys.stderr.write(f"Missing Cloud Armor customer priorities: {missing}\n")
    sys.exit(1)

if (doc.get("advancedOptionsConfig") or {}).get("jsonParsing") != "STANDARD":
    sys.stderr.write("Cloud Armor customer policy missing advancedOptionsConfig.jsonParsing=STANDARD\n")
    sys.exit(1)

l7 = ((doc.get("adaptiveProtectionConfig") or {}).get("layer7DdosDefenseConfig") or {})
if l7.get("enable") is not True:
    sys.stderr.write("Cloud Armor customer policy missing adaptiveProtectionConfig.layer7DdosDefenseConfig.enable=True\n")
    sys.exit(1)

if env_name == "prod" or not expect_preview:
    preview_rules = [p for p, r in present.items() if r.get("preview") is True]
    if preview_rules:
        sys.stderr.write(f"Preview-mode Cloud Armor rules active when enforcement expected: {sorted(preview_rules)}\n")
        sys.exit(1)
PY
  check_pass "Cloud Armor ${ARMOR_BACKEND_POLICY}: all 13 WAF sets, L7 Adaptive Protection, JSON parsing & rate-limit rules enforced"
else
  check_fail "Cloud Armor ${ARMOR_BACKEND_POLICY}: missing required rules, Adaptive Protection, JSON parsing, or unexpected preview mode"
fi

# 6. Verify dedicated Cloud Armor Back Office policy exists with WAF, Adaptive Protection, JSON parsing & admin rate-limit rules
ARMOR_ADMIN_JSON="$(gcloud compute security-policies describe "${ARMOR_ADMIN_POLICY}" \
  --global \
  --format="json(rules,advancedOptionsConfig,adaptiveProtectionConfig)" \
  --project="${PROJECT_ID}" \
  --quiet)"

if python3 - "${ENV_NAME}" "${WAF_HIGH_SENSITIVITY_PREVIEW}" "${ARMOR_ADMIN_JSON}" <<'PY'; then
import json
import sys

env_name = sys.argv[1]
expect_preview = sys.argv[2] == "true"
doc = json.loads(sys.argv[3])
if isinstance(doc, list):
    doc = doc[0] if doc else {}
rules = doc.get("rules", [])
present = {int(r["priority"]): r for r in rules}
expected_admin_priorities = {
    210, 300, 320, 350, 375, 1010, 1100, 1200,
}
missing = sorted(expected_admin_priorities - set(present.keys()))
if missing:
    sys.stderr.write(f"Missing Cloud Armor admin priorities: {missing}\n")
    sys.exit(1)

if (doc.get("advancedOptionsConfig") or {}).get("jsonParsing") != "STANDARD":
    sys.stderr.write("Cloud Armor admin policy missing advancedOptionsConfig.jsonParsing=STANDARD\n")
    sys.exit(1)

l7 = ((doc.get("adaptiveProtectionConfig") or {}).get("layer7DdosDefenseConfig") or {})
if l7.get("enable") is not True:
    sys.stderr.write("Cloud Armor admin policy missing adaptiveProtectionConfig.layer7DdosDefenseConfig.enable=True\n")
    sys.exit(1)

if env_name == "prod" or not expect_preview:
    preview_rules = [p for p, r in present.items() if r.get("preview") is True]
    if preview_rules:
        sys.stderr.write(f"Preview-mode Cloud Armor admin rules active when enforcement expected: {sorted(preview_rules)}\n")
        sys.exit(1)
PY
  check_pass "Cloud Armor ${ARMOR_ADMIN_POLICY}: Back Office WAF, L7 Adaptive Protection, JSON parsing & rate-limit rules enforced"
else
  check_fail "Cloud Armor ${ARMOR_ADMIN_POLICY}: missing required Back Office rules, Adaptive Protection, JSON parsing, or unexpected preview mode"
fi

# 6b. Verify Cloud Armor Edge policy & verify all 4 LB backends/buckets have their policies attached
ARMOR_EDGE_JSON="$(gcloud compute security-policies describe "${ARMOR_EDGE_POLICY}" \
  --global \
  --format="json(rules)" \
  --project="${PROJECT_ID}" \
  --quiet)"
if python3 -c '
import json, sys
doc = json.loads(sys.argv[1])
if isinstance(doc, list): doc = doc[0]
prios = {int(r["priority"]) for r in doc.get("rules", []) if not r.get("preview")}
assert {210, 211}.issubset(prios)
' "${ARMOR_EDGE_JSON}" 2>/dev/null; then
  check_pass "Cloud Armor Edge ${ARMOR_EDGE_POLICY}: sanctioned-region blocks (210, 211) enforced"
else
  check_fail "Cloud Armor Edge ${ARMOR_EDGE_POLICY}: missing enforced 210/211 edge rules"
fi

for pair in "${BACKEND_SERVICE_API}:${ARMOR_BACKEND_POLICY}" "${BACKEND_SERVICE_ADMIN}:${ARMOR_ADMIN_POLICY}"; do
  bs="${pair%%:*}"
  pol="${pair#*:}"
  ATTACHED_POL="$(gcloud compute backend-services describe "${bs}" --global --format="value(securityPolicy)" --project="${PROJECT_ID}" --quiet || true)"
  if [[ "${ATTACHED_POL}" == *"/${pol}" ]]; then
    check_pass "Backend Service ${bs}: attached to ${pol}"
  else
    check_fail "Backend Service ${bs}: expected ${pol}, found '${ATTACHED_POL}'"
  fi
done

for pair in "${BACKEND_BUCKET_STATIC}:${ARMOR_EDGE_POLICY}" "${BACKEND_BUCKET_MEDIA}:${ARMOR_EDGE_POLICY}"; do
  bb="${pair%%:*}"
  pol="${pair#*:}"
  ATTACHED_EDGE="$(gcloud compute backend-buckets describe "${bb}" --format="value(edgeSecurityPolicy)" --project="${PROJECT_ID}" --quiet || true)"
  if [[ "${ATTACHED_EDGE}" == *"/${pol}" ]]; then
    check_pass "Backend Bucket ${bb}: attached to ${pol}"
  else
    check_fail "Backend Bucket ${bb}: expected ${pol}, found '${ATTACHED_EDGE}'"
  fi
done

# 7. Verify Target HTTPS Proxy has active SSL certificates attached
PROXY_CERTS="$(gcloud compute target-https-proxies describe "${TARGET_HTTPS_PROXY}" \
  --global \
  --format="value(sslCertificates)" \
  --project="${PROJECT_ID}" \
  --quiet || true)"
if [[ -n "${PROXY_CERTS}" ]]; then
  check_pass "Target HTTPS Proxy ${TARGET_HTTPS_PROXY}: SSL certificates attached (${PROXY_CERTS})"
else
  check_fail "Target HTTPS Proxy ${TARGET_HTTPS_PROXY}: no SSL certificates attached"
fi

if [[ "${FAILURES}" -gt 0 ]]; then
  log_error "Posture verification failed with ${FAILURES} issue(s)."
  exit 1
fi

log_info "All security posture checks passed for ${PROJECT_ID}."
