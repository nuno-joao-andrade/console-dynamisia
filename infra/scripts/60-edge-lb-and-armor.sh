#!/usr/bin/env bash
# Step 60: Global External Application Load Balancer, Cloud CDN, and Cloud Armor WAF + Rate Limits (api & admin-api).
# Reference: portal-dyna-dev-technical-spec.md Sections 3.3, 3.4, 4.1, 4.2, and 4.2.1; Back Office B.1.1 (BKO-003c) & B.2.3.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

require_vars PROJECT_ID REGION PRIMARY_DOMAIN ADMIN_DOMAIN CERT_DOMAINS \
  BUCKET_STATIC BUCKET_PUBLIC_MEDIA API_SERVICE_NAME ADMIN_SERVICE_NAME API_TIMEOUT_SEC ADMIN_TIMEOUT_SEC \
  LB_IP_NAME SSL_CERT_NAME SSL_POLICY_NAME SSL_PROFILE SSL_MIN_TLS \
  BACKEND_BUCKET_STATIC BACKEND_BUCKET_MEDIA NEG_API_NAME NEG_ADMIN_NAME BACKEND_SERVICE_API BACKEND_SERVICE_ADMIN \
  ARMOR_EDGE_POLICY ARMOR_BACKEND_POLICY ARMOR_ADMIN_POLICY ADMIN_ALLOWED_CIDRS SANCTIONED_REGION_CODES \
  WAF_HIGH_SENSITIVITY_PREVIEW LB_LOGGING_SAMPLE_RATE \
  URL_MAP_HTTPS URL_MAP_HTTP_REDIRECT TARGET_HTTPS_PROXY TARGET_HTTP_PROXY \
  FWD_RULE_HTTPS FWD_RULE_HTTP SA_WORKER

log_step "60-edge-lb-and-armor: Provisioning Global External ALB and Cloud Armor policies in ${PROJECT_ID}"

PROJECT_NUM="$(get_project_number)"
LB_SERVICE_AGENT="service-${PROJECT_NUM}@https-lb.iam.gserviceaccount.com"
CDN_SERVICE_AGENT="service-${PROJECT_NUM}@cloud-cdn-fill.iam.gserviceaccount.com"

# 1. Global anycast IP, TLS SSL Policy, and Google-managed SSL Certificate (TEC-LB-1, BKO-003c)
if resource_exists gcloud compute addresses describe "${LB_IP_NAME}" --global --project="${PROJECT_ID}" --quiet; then
  log_info "Global LB IP ${LB_IP_NAME} already exists"
else
  log_info "Reserving Global LB anycast IPv4 ${LB_IP_NAME}"
  run_cmd gcloud compute addresses create "${LB_IP_NAME}" \
    --global \
    --ip-version=IPV4 \
    --network-tier=PREMIUM \
    --project="${PROJECT_ID}" \
    --quiet
fi

if resource_exists gcloud compute ssl-policies describe "${SSL_POLICY_NAME}" --global --project="${PROJECT_ID}" --quiet; then
  log_info "SSL policy ${SSL_POLICY_NAME} already exists"
else
  log_info "Creating SSL policy ${SSL_POLICY_NAME} (profile=${SSL_PROFILE}, minTLS=${SSL_MIN_TLS})"
  run_cmd gcloud compute ssl-policies create "${SSL_POLICY_NAME}" \
    --profile="${SSL_PROFILE}" \
    --min-tls-version="${SSL_MIN_TLS}" \
    --global \
    --project="${PROJECT_ID}" \
    --quiet
fi

TMP_DIR="$(mktemp -d)"
chmod 700 "${TMP_DIR}"
trap 'rm -rf "${TMP_DIR}"' EXIT

ACTIVE_SSL_CERTS=""
if [[ -n "${SELF_MANAGED_CERT_BUNDLES:-}" ]]; then
  IFS=',' read -r -a CERT_BUNDLE_ITEMS <<< "${SELF_MANAGED_CERT_BUNDLES}"
  ACTIVE_CERTS_ARR=()
  for bundle_spec in "${CERT_BUNDLE_ITEMS[@]}"; do
    [[ -z "${bundle_spec}" ]] && continue
    base_cert_name="${bundle_spec%%:*}"
    rel_pem_path="${bundle_spec#*:}"
    full_pem_path="${REPO_ROOT}/${rel_pem_path}"

    if [[ ! -f "${full_pem_path}" ]]; then
      if [[ "${DRY_RUN}" == "1" ]]; then
        printf '[DRY-RUN] gcloud compute ssl-certificates create %q --certificate=<extracted:%s> --private-key=<redacted-key> --global --project=%q --quiet\n' \
          "${base_cert_name}" "${rel_pem_path}" "${PROJECT_ID}"
        ACTIVE_CERTS_ARR+=("${base_cert_name}")
        continue
      fi
      log_error "Self-managed TLS bundle not found: ${full_pem_path}"
      exit 1
    fi

    crt_out="${TMP_DIR}/${base_cert_name}.crt"
    key_out="${TMP_DIR}/${base_cert_name}.key"
    EXPIRY_TAG="$(python3 - "${full_pem_path}" "${crt_out}" "${key_out}" <<'PY'
import datetime
import os
import re
import subprocess
import sys

pem_path, crt_path, key_path = sys.argv[1:4]
with open(pem_path, "r", encoding="utf-8") as fh:
    raw = fh.read()

certs = re.findall(r"(-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----)", raw, re.S)
if not (1 <= len(certs) <= 5):
    sys.exit(f"Expected 1..5 CERTIFICATE blocks in {pem_path}, found {len(certs)}")

pk_match = re.search(r"(-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----.*?-----END [A-Z0-9 ]*PRIVATE KEY-----)", raw, re.S)
if not pk_match:
    sys.exit(f"No PRIVATE KEY block found in {pem_path}")

os.umask(0o077)
with open(crt_path, "w", encoding="utf-8") as cf:
    cf.write("\n".join(c.strip() for c in certs) + "\n")

# Normalize private key into traditional RSA/EC PEM format required by Compute Engine SslCertificates
trad_key = subprocess.check_output(
    ["openssl", "pkey", "-traditional"],
    input=pk_match.group(1).encode("utf-8"),
)
with open(key_path, "wb") as kf:
    kf.write(trad_key)
os.chmod(key_path, 0o600)

# Verify leaf certificate public key matches private key public key
cert_pub = subprocess.check_output(["openssl", "x509", "-noout", "-pubkey"], input=certs[0].encode("utf-8")).strip()
key_pub = subprocess.check_output(["openssl", "pkey", "-pubout"], input=trad_key).strip()
if cert_pub != key_pub:
    sys.exit(f"Public key mismatch between leaf certificate and private key in {pem_path}")

enddate_raw = subprocess.check_output(
    ["openssl", "x509", "-noout", "-enddate"],
    input=certs[0].encode("utf-8"),
).decode("utf-8").strip()
# Format: notAfter=Feb 24 17:29:02 2027 GMT
dt_str = enddate_raw.split("=", 1)[1].strip()
dt = datetime.datetime.strptime(dt_str, "%b %d %H:%M:%S %Y %Z")
print(dt.strftime("%Y%m%d"), end="")
PY
)"
    versioned_cert_name="${base_cert_name}-${EXPIRY_TAG}"
    if resource_exists gcloud compute ssl-certificates describe "${versioned_cert_name}" --global --project="${PROJECT_ID}" --quiet; then
      log_info "Self-managed SSL certificate ${versioned_cert_name} already exists"
    else
      log_info "Uploading self-managed SSL certificate ${versioned_cert_name} from ${rel_pem_path}"
      run_cmd gcloud compute ssl-certificates create "${versioned_cert_name}" \
        --certificate="${crt_out}" \
        --private-key="${key_out}" \
        --description="Self-managed TLS certificate (${base_cert_name}, expires ${EXPIRY_TAG})" \
        --global \
        --project="${PROJECT_ID}" \
        --quiet
    fi
    rm -f "${crt_out}" "${key_out}"
    ACTIVE_CERTS_ARR+=("${versioned_cert_name}")
  done
  ACTIVE_SSL_CERTS="$(IFS=','; printf '%s' "${ACTIVE_CERTS_ARR[*]}")"
else
  if resource_exists gcloud compute ssl-certificates describe "${SSL_CERT_NAME}" --global --project="${PROJECT_ID}" --quiet; then
    log_info "Google-managed SSL certificate ${SSL_CERT_NAME} already exists"
  else
    log_info "Creating Google-managed SSL certificate ${SSL_CERT_NAME} (${CERT_DOMAINS})"
    run_cmd gcloud compute ssl-certificates create "${SSL_CERT_NAME}" \
      --domains="${CERT_DOMAINS}" \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
  fi
  ACTIVE_SSL_CERTS="${SSL_CERT_NAME}"
fi

import_armor_policy_json() {
  local policy_name="$1"
  local policy_type="$2"
  local policy_desc="$3"
  local rules_json_file="$4"
  local enable_json_parsing="$5"

  if resource_exists gcloud compute security-policies describe "${policy_name}" --global --project="${PROJECT_ID}" --quiet; then
    log_info "Cloud Armor policy ${policy_name} already exists"
  else
    log_info "Creating Cloud Armor policy ${policy_name} (${policy_type})"
    run_cmd gcloud compute security-policies create "${policy_name}" \
      --type="${policy_type}" \
      --description="${policy_desc}" \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
  fi

  if [[ "${DRY_RUN}" == "1" ]]; then
    run_cmd gcloud compute security-policies import "${policy_name}" \
      --file-name="${rules_json_file}" \
      --file-format=json \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
    return 0
  fi

  local cur_file="${TMP_DIR}/${policy_name}-current.json"
  local out_file="${TMP_DIR}/${policy_name}-import.json"
  gcloud compute security-policies export "${policy_name}" \
    --file-name="${cur_file}" \
    --file-format=json \
    --global \
    --project="${PROJECT_ID}" \
    --quiet

  python3 - "${cur_file}" "${rules_json_file}" "${out_file}" "${policy_desc}" "${policy_type}" "${enable_json_parsing}" <<'PY'
import json
import sys

cur_path, rules_path, out_path, desc, ptype, enable_json = sys.argv[1:7]
with open(cur_path, "r", encoding="utf-8") as fh:
    cur = json.load(fh)
with open(rules_path, "r", encoding="utf-8") as fh:
    rules = json.load(fh)

doc = {
    "description": desc,
    "fingerprint": cur["fingerprint"],
    "type": ptype,
    "rules": rules,
}
if "adaptiveProtectionConfig" in cur:
    doc["adaptiveProtectionConfig"] = cur["adaptiveProtectionConfig"]
if enable_json == "true":
    doc["advancedOptionsConfig"] = {
        "jsonParsing": "STANDARD",
        "jsonCustomContentTypes": [
            "application/problem+json",
            "application/vnd.api+json",
        ],
    }

with open(out_path, "w", encoding="utf-8") as fh:
    json.dump(doc, fh, indent=2)
PY

  run_cmd gcloud compute security-policies import "${policy_name}" \
    --file-name="${out_file}" \
    --file-format=json \
    --global \
    --project="${PROJECT_ID}" \
    --quiet

  if [[ "${enable_json_parsing}" == "true" ]]; then
    run_cmd gcloud compute security-policies update "${policy_name}" \
      --enable-layer7-ddos-defense \
      --layer7-ddos-defense-rule-visibility=STANDARD \
      --json-parsing=STANDARD \
      --json-custom-content-types="application/problem+json,application/vnd.api+json" \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
  fi
}

# Build declarative Cloud Armor rule sets (19 total CEVAL rules across all 3 policies, <= 5 subexprs/rule,
# fitting within the default 20.0 global SECURITY_POLICY_CEVAL_RULES quota while enforcing all 13 OWASP/Canary WAF sets)
EDGE_RULES_JSON="${TMP_DIR}/armor-edge-rules.json"
API_RULES_JSON="${TMP_DIR}/armor-api-rules.json"
ADMIN_RULES_JSON="${TMP_DIR}/armor-admin-rules.json"

python3 - "${EDGE_RULES_JSON}" "${API_RULES_JSON}" "${ADMIN_RULES_JSON}" "${WAF_HIGH_SENSITIVITY_PREVIEW}" "${ADMIN_ALLOWED_CIDRS}" <<'PY'
import json
import sys

edge_out, api_out, admin_out, preview_str, admin_cidrs = sys.argv[1:6]
preview = preview_str == "true"

default_allow = {
    "priority": 2147483647,
    "action": "allow",
    "description": "Default allow rule",
    "match": {
        "versionedExpr": "SRC_IPS_V1",
        "config": {"srcIpRanges": ["*"]},
    },
}

def expr_rule(prio, action, expr, desc, rate_opts=None, is_preview=False):
    r = {
        "priority": prio,
        "action": action,
        "description": desc,
        "match": {"expr": {"expression": expr}},
    }
    if is_preview:
        r["preview"] = True
    if rate_opts is not None:
        r["rateLimitOptions"] = rate_opts
    return r

def throttle_opts(count, interval_sec):
    return {
        "rateLimitThreshold": {"count": count, "intervalSec": interval_sec},
        "conformAction": "allow",
        "exceedAction": "deny(429)",
        "enforceOnKey": "IP",
    }

def ban_opts(count, interval_sec, ban_count, ban_interval_sec, ban_duration_sec):
    opts = throttle_opts(count, interval_sec)
    opts["banThreshold"] = {"count": ban_count, "intervalSec": ban_interval_sec}
    opts["banDurationSec"] = ban_duration_sec
    return opts

# 1. Edge Security Policy (2 CEVAL rules: sanctioned regions on static & public-media buckets)
edge_rules = [
    expr_rule(
        210,
        "deny(403)",
        "origin.region_code == 'CU' || origin.region_code == 'IR' || origin.region_code == 'KP'",
        "Block sanctioned regions CU/IR/KP on static/media edge (GLB-005)",
    ),
    expr_rule(
        211,
        "deny(403)",
        "origin.region_code == 'SY' || origin.region_code == 'RU' || origin.region_code == 'BY'",
        "Block sanctioned regions SY/RU/BY on static/media edge (GLB-005)",
    ),
    default_allow,
]

# 2. Customer API Backend Policy (10 CEVAL rules + 1 SRC_IPS_V1 catch-all rate-based ban)
# Note: Priority 150 throttles valid POST Stripe/email webhooks (conformAction=allow stops lower rules per TEC-ARM-2),
# so non-POST or forged /api/v1/webhooks/* paths fall through into 210..375 geo/method/WAF enforcement.
sqli_s2_opt_outs = [
    "owasp-crs-v030301-id942110-sqli",
    "owasp-crs-v030301-id942180-sqli",
    "owasp-crs-v030301-id942190-sqli",
    "owasp-crs-v030301-id942200-sqli",
    "owasp-crs-v030301-id942260-sqli",
    "owasp-crs-v030301-id942300-sqli",
    "owasp-crs-v030301-id942330-sqli",
    "owasp-crs-v030301-id942340-sqli",
    "owasp-crs-v030301-id942370-sqli",
    "owasp-crs-v030301-id942410-sqli",
    "owasp-crs-v030301-id942430-sqli",
    "owasp-crs-v030301-id942440-sqli",
]
sqli_s2_expr = (
    "evaluatePreconfiguredWaf('sqli-v33-stable', {'sensitivity': 2, 'opt_out_rule_ids': ["
    + ", ".join(f"'{rid}'" for rid in sqli_s2_opt_outs)
    + "]}) || evaluatePreconfiguredWaf('xss-v33-stable', {'sensitivity': 2})"
)

api_rules = [
    expr_rule(
        150,
        "throttle",
        "request.method == 'POST' && request.path.matches('^/api/v1/webhooks/(?:stripe|email/.*)$')",
        "4.2.1-150: Stripe and inbound email webhooks throttle (600/60s)",
        rate_opts=throttle_opts(600, 60),
    ),
    expr_rule(
        210,
        "deny(403)",
        "origin.region_code.matches('^(?:CU|IR|KP|SY|RU|BY)$') || !request.method.matches('^(?:GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$') || request.path.matches('(?i).*(?:%00|%0d|%0a|\\\\.\\\\./|%2e%2e|%252e).*')",
        "TEC-ARM-4, method allowlist & null-byte/CRLF/traversal guard on API",
    ),
    expr_rule(
        300,
        "deny(403)",
        "evaluatePreconfiguredWaf('cve-canary') || evaluatePreconfiguredWaf('rce-v33-stable', {'sensitivity': 2, 'opt_out_rule_ids': ['owasp-crs-v030301-id932200-rce']}) || evaluatePreconfiguredWaf('lfi-v33-stable') || evaluatePreconfiguredWaf('rfi-v33-stable', {'sensitivity': 1})",
        "WAF: Critical CVEs (Log4Shell/Spring4Shell), OWASP RCE (s2), LFI, and RFI (s1, allowing legitimate JSON URLs)",
    ),
    expr_rule(
        320,
        "deny(403)",
        "evaluatePreconfiguredWaf('protocolattack-v33-stable', {'sensitivity': 2}) || evaluatePreconfiguredWaf('scannerdetection-v33-stable', {'sensitivity': 2}) || evaluatePreconfiguredWaf('sessionfixation-v33-stable') || evaluatePreconfiguredWaf('php-v33-stable', {'sensitivity': 1, 'opt_out_rule_ids': ['owasp-crs-v030301-id933160-php']})",
        "WAF: OWASP HTTP smuggling (s2), scanner detection (s2), session fixation, and PHP webshell probes (s1)",
    ),
    expr_rule(
        350,
        "deny(403)",
        "evaluatePreconfiguredWaf('nodejs-v33-stable') || evaluatePreconfiguredWaf('java-v33-stable', {'sensitivity': 2}) || evaluatePreconfiguredWaf('sqli-v33-stable', {'sensitivity': 1, 'opt_out_rule_ids': ['owasp-crs-v030301-id942190-sqli']}) || evaluatePreconfiguredWaf('json-sqli-canary')",
        "WAF: Node.js prototype/RCE, Java SSTI/deser (s2), SQLi (s1, password/JSON-safe), and JSON-SQLi protection",
    ),
    expr_rule(
        365,
        "deny(403)",
        "evaluatePreconfiguredWaf('xss-v33-stable', {'sensitivity': 1})",
        "WAF: OWASP XSS protection (high-confidence sensitivity 1)",
    ),
    expr_rule(
        375,
        "deny(403)",
        sqli_s2_expr,
        "WAF: OWASP SQLi (s2 JSON/NL-tuned) and XSS (s2) protection",
        is_preview=preview,
    ),
    expr_rule(
        1010,
        "rate_based_ban",
        "request.method == 'POST' && request.path.matches('^/api(?:/v1)?/(?:auth/(?:signup|register|login|social|password-reset(?:/.*)?|verify-email(?:/.*)?|resend-verification|2fa/recover)|(?:creator/)?support/tickets|public/leads|access-requests)$')",
        "4.2.1-1010: Auth, register, login, reset, verification, 2FA, tickets & leads ban (10/300s, ban 25/300s->900s)",
        rate_opts=ban_opts(10, 300, 25, 300, 900),
    ),
    expr_rule(
        1050,
        "throttle",
        "request.method == 'POST' && request.path.matches('^/api(?:/v1)?/(?:(?:messages/)?translate|mcp|dyna/.*|account/gdpr-export-request|creator/(?:wallet/payout-now|dyna/ask|social-accounts/[^/]+/enrich|shop/.*)|.*/(?:publish|qualifier|fund(?:-m[23])?|approve|refund|extend-rights|exports/.*|assets/zip|ai/.*))$')",
        "4.2.1-1050: Milestone funding, approval-release, payouts, MCP, translation & Dyna AI cap (30/60s)",
        rate_opts=throttle_opts(30, 60),
    ),
    expr_rule(
        1100,
        "throttle",
        "request.method.matches('^(?:POST|PUT|PATCH|DELETE)$') && request.path.startsWith('/api/')",
        "4.2.1-1100: General API state-changing writes (120/60s)",
        rate_opts=throttle_opts(120, 60),
    ),
    {
        "priority": 1200,
        "action": "rate_based_ban",
        "description": "4.2.1-1200: Global API reads, /api/content/{uuid} streaming & L7 flood ban (900/60s, ban 2400/60s->600s)",
        "match": {
            "versionedExpr": "SRC_IPS_V1",
            "config": {"srcIpRanges": ["*"]},
        },
        "rateLimitOptions": ban_opts(900, 60, 2400, 60, 600),
    },
    default_allow,
]

# 3. Dedicated Back Office Admin Policy (7 CEVAL rules [8 if ADMIN_ALLOWED_CIDRS set] + 1 SRC_IPS_V1 catch-all ban)
admin_rules = [
    expr_rule(
        210,
        "deny(403)",
        "origin.region_code.matches('^(?:CU|IR|KP|SY|RU|BY)$') || !request.method.matches('^(?:GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$') || request.path.matches('(?i).*(?:%00|%0d|%0a|\\\\.\\\\./|%2e%2e|%252e).*')",
        "TEC-ARM-4, method allowlist & null-byte/CRLF/traversal guard on admin-api",
    ),
]
if admin_cidrs != "*":
    cidrs = [c.strip() for c in admin_cidrs.split(",") if c.strip()]
    if cidrs:
        admin_rules.append(
            expr_rule(
                220,
                "deny(403)",
                " && ".join(f"!inIpRange(origin.ip, '{c}')" for c in cidrs[:5]),
                "TEC-ARM-7 / BKO-003c: Restrict Back Office API to ADMIN_ALLOWED_CIDRS",
            )
        )

admin_rules.extend([
    expr_rule(
        300,
        "deny(403)",
        "evaluatePreconfiguredWaf('cve-canary') || evaluatePreconfiguredWaf('rce-v33-stable', {'sensitivity': 2, 'opt_out_rule_ids': ['owasp-crs-v030301-id932200-rce']}) || evaluatePreconfiguredWaf('lfi-v33-stable') || evaluatePreconfiguredWaf('rfi-v33-stable', {'sensitivity': 1}) || evaluatePreconfiguredWaf('protocolattack-v33-stable', {'sensitivity': 2})",
        "WAF (admin-api): Critical CVEs, OWASP RCE (s2), LFI, RFI (s1), and HTTP smuggling (s2) protection",
    ),
    expr_rule(
        320,
        "deny(403)",
        "evaluatePreconfiguredWaf('scannerdetection-v33-stable', {'sensitivity': 2}) || evaluatePreconfiguredWaf('sessionfixation-v33-stable') || evaluatePreconfiguredWaf('nodejs-v33-stable') || evaluatePreconfiguredWaf('java-v33-stable', {'sensitivity': 2}) || evaluatePreconfiguredWaf('php-v33-stable', {'sensitivity': 1, 'opt_out_rule_ids': ['owasp-crs-v030301-id933160-php']})",
        "WAF (admin-api): Scanner detection (s2), session fixation, Node.js, Java SSTI (s2), and PHP webshell probes (s1)",
    ),
    expr_rule(
        350,
        "deny(403)",
        "evaluatePreconfiguredWaf('sqli-v33-stable', {'sensitivity': 1, 'opt_out_rule_ids': ['owasp-crs-v030301-id942190-sqli']}) || evaluatePreconfiguredWaf('json-sqli-canary') || evaluatePreconfiguredWaf('xss-v33-stable', {'sensitivity': 1})",
        "WAF (admin-api): Enforced SQLi (s1, password/JSON-safe), JSON-SQLi canary, and XSS (s1) protection",
    ),
    expr_rule(
        375,
        "deny(403)",
        sqli_s2_expr,
        "WAF (admin-api): OWASP SQLi (s2 JSON/NL-tuned) and XSS (s2) protection",
        is_preview=preview,
    ),
    expr_rule(
        1010,
        "rate_based_ban",
        "request.method == 'POST' && request.path.matches('^/admin/api/auth/(?:login|session|step-up)$')",
        "Admin auth login, session exchange & TOTP step-up protection (10/300s, ban 25/300s->900s)",
        rate_opts=ban_opts(10, 300, 25, 300, 900),
    ),
    expr_rule(
        1100,
        "throttle",
        "request.method.matches('^(?:POST|PUT|PATCH|DELETE)$')",
        "Admin API state-changing mutations, reveals & exports IP cap (120/60s; per-staff caps in Valkey)",
        rate_opts=throttle_opts(120, 60),
    ),
    {
        "priority": 1200,
        "action": "rate_based_ban",
        "description": "Admin API catch-all reads & SSE reconnect cap (600/60s, ban 1800/60s->600s)",
        "match": {
            "versionedExpr": "SRC_IPS_V1",
            "config": {"srcIpRanges": ["*"]},
        },
        "rateLimitOptions": ban_opts(600, 60, 1800, 60, 600),
    },
    default_allow,
])

for path, data in [(edge_out, edge_rules), (api_out, api_rules), (admin_out, admin_rules)]:
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2)
PY

# 2. Cloud Armor Edge Security Policy for private Backend Buckets (TEC-ARM-1, TEC-ARM-4)
import_armor_policy_json \
  "${ARMOR_EDGE_POLICY}" \
  "CLOUD_ARMOR_EDGE" \
  "Dynamisia edge security policy for static and public-media backend buckets" \
  "${EDGE_RULES_JSON}" \
  "false"

# 3. Cloud Armor Backend Security Policy for customer /api/* (reclaims stale rules & applies full WAF + rate schedule)
import_armor_policy_json \
  "${ARMOR_BACKEND_POLICY}" \
  "CLOUD_ARMOR" \
  "Dynamisia customer API WAF and Section 4.2.1 HTTP rate-limit policy" \
  "${API_RULES_JSON}" \
  "true"

# 4. Dedicated Cloud Armor Backend Security Policy for Back Office /admin/api/* (TEC-ARM-7, BKO-003c, B.7.1)
import_armor_policy_json \
  "${ARMOR_ADMIN_POLICY}" \
  "CLOUD_ARMOR" \
  "Dynamisia Back Office admin-api WAF, optional IP allowlist, and edge rate-limit policy" \
  "${ADMIN_RULES_JSON}" \
  "true"

# 5. Private Backend Buckets + Cloud CDN + Security Headers (Section 3.3 & 3.4)
CSP_VALUE="default-src 'self'; script-src 'self' https://js.stripe.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/; frame-src https://js.stripe.com https://hooks.stripe.com https://www.google.com/recaptcha/; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://fcmregistrations.googleapis.com https://firebaseinstallations.googleapis.com https://storage.googleapis.com https://api.stripe.com; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests"

ensure_backend_bucket() {
  local bb_name="$1"
  local gcs_bucket="$2"
  local corp_policy="$3"

  if resource_exists gcloud compute backend-buckets describe "${bb_name}" --global --project="${PROJECT_ID}" --quiet; then
    log_info "Backend Bucket ${bb_name} already exists; updating configuration"
  else
    log_info "Creating Backend Bucket ${bb_name} -> gs://${gcs_bucket}"
    run_cmd gcloud compute backend-buckets create "${bb_name}" \
      --gcs-bucket-name="${gcs_bucket}" \
      --enable-cdn \
      --cache-mode=CACHE_ALL_STATIC \
      --compression-mode=AUTOMATIC \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
  fi

  run_cmd gcloud compute backend-buckets update "${bb_name}" \
    --gcs-bucket-name="${gcs_bucket}" \
    --enable-cdn \
    --cache-mode=CACHE_ALL_STATIC \
    --compression-mode=AUTOMATIC \
    --edge-security-policy="${ARMOR_EDGE_POLICY}" \
    --custom-response-header="Strict-Transport-Security: max-age=31536000; includeSubDomains; preload" \
    --custom-response-header="X-Content-Type-Options: nosniff" \
    --custom-response-header="X-Frame-Options: DENY" \
    --custom-response-header="Referrer-Policy: strict-origin-when-cross-origin" \
    --custom-response-header="Cross-Origin-Opener-Policy: same-origin" \
    --custom-response-header="Cross-Origin-Resource-Policy: ${corp_policy}" \
    --custom-response-header="Permissions-Policy: camera=(), microphone=(self), geolocation=(), payment=(self \"https://js.stripe.com\")" \
    --custom-response-header="Content-Security-Policy: ${CSP_VALUE}" \
    --global \
    --project="${PROJECT_ID}" \
    --quiet

  # Grant GCP LB / Cloud CDN service agent read access on the private bucket (TEC-STA-1, TEC-STA-4)
  if [[ "${DRY_RUN}" == "1" ]]; then
    run_cmd gcloud storage buckets add-iam-policy-binding "gs://${gcs_bucket}" \
      --member="serviceAccount:${CDN_SERVICE_AGENT}" \
      --role="roles/storage.objectViewer" \
      --project="${PROJECT_ID}" \
      --quiet
  else
    gcloud storage buckets add-iam-policy-binding "gs://${gcs_bucket}" \
      --member="serviceAccount:${LB_SERVICE_AGENT}" \
      --role="roles/storage.objectViewer" \
      --project="${PROJECT_ID}" \
      --quiet >/dev/null || true
    gcloud storage buckets add-iam-policy-binding "gs://${gcs_bucket}" \
      --member="serviceAccount:${CDN_SERVICE_AGENT}" \
      --role="roles/storage.objectViewer" \
      --project="${PROJECT_ID}" \
      --quiet >/dev/null 2>&1 || true
  fi
}

ensure_backend_bucket "${BACKEND_BUCKET_STATIC}" "${BUCKET_STATIC}" "same-origin"
ensure_backend_bucket "${BACKEND_BUCKET_MEDIA}" "${BUCKET_PUBLIC_MEDIA}" "same-origin"

# 6. Serverless NEGs + Backend Services for customer api and Back Office admin-api (EXTERNAL_MANAGED)
# Note: GCE forbids custom timeoutSec on Serverless NEG backend services; the 900s stream timeout is enforced on Cloud Run.
ensure_run_backend_service() {
  local neg_name="$1"
  local run_svc="$2"
  local bs_name="$3"
  local armor_policy="$4"

  if resource_exists gcloud compute network-endpoint-groups describe "${neg_name}" \
    --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
    log_info "Serverless NEG ${neg_name} already exists"
  else
    log_info "Creating Serverless NEG ${neg_name} -> Cloud Run ${run_svc}"
    run_cmd gcloud compute network-endpoint-groups create "${neg_name}" \
      --region="${REGION}" \
      --network-endpoint-type=serverless \
      --cloud-run-service="${run_svc}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi

  if resource_exists gcloud compute backend-services describe "${bs_name}" \
    --global --project="${PROJECT_ID}" --quiet; then
    log_info "Backend Service ${bs_name} already exists; checking attached NEG and updating configuration"
    if [[ "${DRY_RUN}" != "1" ]]; then
      local existing_backends
      existing_backends="$(gcloud compute backend-services describe "${bs_name}" \
        --global --format="value(backends)" --project="${PROJECT_ID}" --quiet || true)"
      if [[ -z "${existing_backends}" ]]; then
        run_cmd gcloud compute backend-services update "${bs_name}" \
          --timeout=30s \
          --global \
          --project="${PROJECT_ID}" \
          --quiet
        run_cmd gcloud compute backend-services add-backend "${bs_name}" \
          --network-endpoint-group="${neg_name}" \
          --network-endpoint-group-region="${REGION}" \
          --global \
          --project="${PROJECT_ID}" \
          --quiet
      fi
    fi
  else
    log_info "Creating Backend Service ${bs_name} (EXTERNAL_MANAGED)"
    run_cmd gcloud compute backend-services create "${bs_name}" \
      --load-balancing-scheme=EXTERNAL_MANAGED \
      --protocol=HTTP \
      --enable-logging \
      --logging-sample-rate="${LB_LOGGING_SAMPLE_RATE}" \
      --global \
      --project="${PROJECT_ID}" \
      --quiet

    run_cmd gcloud compute backend-services add-backend "${bs_name}" \
      --network-endpoint-group="${neg_name}" \
      --network-endpoint-group-region="${REGION}" \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
  fi

  run_cmd gcloud compute backend-services update "${bs_name}" \
    --security-policy="${armor_policy}" \
    --enable-logging \
    --logging-sample-rate="${LB_LOGGING_SAMPLE_RATE}" \
    --custom-request-header="X-Client-Geo-Country: {client_region}" \
    --custom-request-header="X-Client-Geo-City: {client_city}" \
    --custom-response-header="Strict-Transport-Security: max-age=31536000; includeSubDomains; preload" \
    --custom-response-header="X-Content-Type-Options: nosniff" \
    --custom-response-header="X-Frame-Options: DENY" \
    --global \
    --project="${PROJECT_ID}" \
    --quiet
}

ensure_run_backend_service "${NEG_API_NAME}" "${API_SERVICE_NAME}" "${BACKEND_SERVICE_API}" "${ARMOR_BACKEND_POLICY}"
ensure_run_backend_service "${NEG_ADMIN_NAME}" "${ADMIN_SERVICE_NAME}" "${BACKEND_SERVICE_ADMIN}" "${ARMOR_ADMIN_POLICY}"

# 7. Validate and import HTTPS and HTTP-redirect URL maps (TEC-LB-2, TEC-FE-4, TEC-INF-8, BKO-030)
export PROJECT_ID PRIMARY_DOMAIN ADMIN_DOMAIN URL_MAP_HTTPS URL_MAP_HTTP_REDIRECT \
  BACKEND_BUCKET_STATIC BACKEND_BUCKET_MEDIA BACKEND_SERVICE_API BACKEND_SERVICE_ADMIN

HTTPS_MAP_FILE="${TMP_DIR}/url-map-https.yaml"
HTTP_MAP_FILE="${TMP_DIR}/url-map-http-redirect.yaml"
render_template "${SCRIPT_DIR}/../configs/url-map-https.yaml.tpl" "${HTTPS_MAP_FILE}"
render_template "${SCRIPT_DIR}/../configs/url-map-http-redirect.yaml.tpl" "${HTTP_MAP_FILE}"

validate_and_import_url_map() {
  local map_name="$1"
  local map_file="$2"

  if [[ "${DRY_RUN}" == "1" ]] || resource_exists gcloud compute url-maps describe "${map_name}" --global --project="${PROJECT_ID}" --quiet; then
    log_info "Validating URL map (${map_name}) before import"
    run_cmd gcloud compute url-maps validate \
      --source="${map_file}" \
      --load-balancing-scheme=EXTERNAL_MANAGED \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
    run_cmd gcloud compute url-maps import "${map_name}" \
      --source="${map_file}" \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
  else
    log_info "Importing initial URL map (${map_name}) and validating static route tests"
    run_cmd gcloud compute url-maps import "${map_name}" \
      --source="${map_file}" \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
    run_cmd gcloud compute url-maps validate \
      --source="${map_file}" \
      --load-balancing-scheme=EXTERNAL_MANAGED \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
  fi
}

validate_and_import_url_map "${URL_MAP_HTTPS}" "${HTTPS_MAP_FILE}"
validate_and_import_url_map "${URL_MAP_HTTP_REDIRECT}" "${HTTP_MAP_FILE}"

# 8. Target HTTPS/HTTP Proxies (QUIC / HTTP/3 enabled) and Global Forwarding Rules (ports 443 & 80)
if resource_exists gcloud compute target-https-proxies describe "${TARGET_HTTPS_PROXY}" \
  --global --project="${PROJECT_ID}" --quiet; then
  run_cmd gcloud compute target-https-proxies update "${TARGET_HTTPS_PROXY}" \
    --url-map="${URL_MAP_HTTPS}" \
    --global-url-map \
    --ssl-certificates="${ACTIVE_SSL_CERTS}" \
    --global-ssl-certificates \
    --ssl-policy="${SSL_POLICY_NAME}" \
    --global-ssl-policy \
    --quic-override=ENABLE \
    --global \
    --project="${PROJECT_ID}" \
    --quiet
else
  run_cmd gcloud compute target-https-proxies create "${TARGET_HTTPS_PROXY}" \
    --url-map="${URL_MAP_HTTPS}" \
    --global-url-map \
    --ssl-certificates="${ACTIVE_SSL_CERTS}" \
    --global-ssl-certificates \
    --ssl-policy="${SSL_POLICY_NAME}" \
    --global-ssl-policy \
    --quic-override=ENABLE \
    --global \
    --project="${PROJECT_ID}" \
    --quiet
fi

if resource_exists gcloud compute forwarding-rules describe "${FWD_RULE_HTTPS}" \
  --global --project="${PROJECT_ID}" --quiet; then
  log_info "Global HTTPS forwarding rule ${FWD_RULE_HTTPS} already exists"
else
  run_cmd gcloud compute forwarding-rules create "${FWD_RULE_HTTPS}" \
    --load-balancing-scheme=EXTERNAL_MANAGED \
    --network-tier=PREMIUM \
    --address="${LB_IP_NAME}" \
    --global-address \
    --target-https-proxy="${TARGET_HTTPS_PROXY}" \
    --global-target-https-proxy \
    --ports=443 \
    --global \
    --project="${PROJECT_ID}" \
    --quiet
fi

if resource_exists gcloud compute target-http-proxies describe "${TARGET_HTTP_PROXY}" \
  --global --project="${PROJECT_ID}" --quiet; then
  log_info "Target HTTP proxy ${TARGET_HTTP_PROXY} already exists"
else
  run_cmd gcloud compute target-http-proxies create "${TARGET_HTTP_PROXY}" \
    --url-map="${URL_MAP_HTTP_REDIRECT}" \
    --global-url-map \
    --global \
    --project="${PROJECT_ID}" \
    --quiet
fi

if resource_exists gcloud compute forwarding-rules describe "${FWD_RULE_HTTP}" \
  --global --project="${PROJECT_ID}" --quiet; then
  log_info "Global HTTP redirect forwarding rule ${FWD_RULE_HTTP} already exists"
else
  run_cmd gcloud compute forwarding-rules create "${FWD_RULE_HTTP}" \
    --load-balancing-scheme=EXTERNAL_MANAGED \
    --network-tier=PREMIUM \
    --address="${LB_IP_NAME}" \
    --global-address \
    --target-http-proxy="${TARGET_HTTP_PROXY}" \
    --global-target-http-proxy \
    --ports=80 \
    --global \
    --project="${PROJECT_ID}" \
    --quiet
fi

# Re-ensure Private Bucket Access IAM after EXTERNAL_MANAGED forwarding rules materialize GCP LB/CDN service agents
if [[ "${DRY_RUN}" != "1" ]]; then
  for pub_bkt in "${BUCKET_STATIC}" "${BUCKET_PUBLIC_MEDIA}"; do
    gcloud storage buckets add-iam-policy-binding "gs://${pub_bkt}" \
      --member="serviceAccount:${LB_SERVICE_AGENT}" \
      --role="roles/storage.objectViewer" \
      --project="${PROJECT_ID}" \
      --quiet >/dev/null || true
    gcloud storage buckets add-iam-policy-binding "gs://${pub_bkt}" \
      --member="serviceAccount:${CDN_SERVICE_AGENT}" \
      --role="roles/storage.objectViewer" \
      --project="${PROJECT_ID}" \
      --quiet >/dev/null 2>&1 || true
  done
fi

# Allow worker to invalidate Cloud CDN cache when public help articles, content_releases, or public_profile media change (TEC-STA-4)
SA_WORKER_EMAIL="${SA_WORKER}@${PROJECT_ID}.iam.gserviceaccount.com"
run_cmd gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SA_WORKER_EMAIL}" \
  --role="roles/compute.loadBalancerAdmin" \
  --condition=None \
  --project="${PROJECT_ID}" \
  --quiet

# Invalidate Cloud CDN cache across dyna-url-map-https so updated HTML entrypoints and response headers take effect immediately
run_cmd gcloud compute url-maps invalidate-cdn-cache "${URL_MAP_HTTPS}" \
  --path="/*" \
  --async \
  --global \
  --project="${PROJECT_ID}" \
  --quiet
