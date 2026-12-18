#!/usr/bin/env bash
# Shared shell utilities for Dynamisia GCP provisioning scripts.

set -euo pipefail

DRY_RUN="${DRY_RUN:-0}"

log_info() {
  printf '[INFO]  %s\n' "$*"
}

log_step() {
  printf '\n==> %s\n' "$*"
}

log_warn() {
  printf '[WARN]  %s\n' "$*" >&2
}

log_error() {
  printf '[ERROR] %s\n' "$*" >&2
}

require_vars() {
  local missing=0
  local var_name
  for var_name in "$@"; do
    if [[ -z "${!var_name:-}" ]]; then
      log_error "Required environment variable '${var_name}' is not set."
      missing=1
    fi
  done
  if [[ "${missing}" -ne 0 ]]; then
    exit 1
  fi
}

# Execute a mutating command, or print it safely when DRY_RUN=1.
run_cmd() {
  if [[ "${DRY_RUN}" == "1" ]]; then
    printf '[DRY-RUN] '
    printf '%q ' "$@"
    printf '\n'
    return 0
  fi
  "$@"
}

# Check whether a GCP resource already exists using a read-only describe command.
# In DRY_RUN=1 mode, returns 1 (absent) without making network calls so all
# planned create/configure commands are previewed deterministically.
resource_exists() {
  if [[ "${DRY_RUN}" == "1" ]]; then
    return 1
  fi
  "$@" >/dev/null 2>&1
}

# Resolve GCP numeric project number (needed for managed service agent emails).
get_project_number() {
  if [[ -n "${PROJECT_NUMBER:-}" ]]; then
    printf '%s' "${PROJECT_NUMBER}"
    return 0
  fi
  if [[ "${DRY_RUN}" == "1" ]]; then
    printf '000000000000'
    return 0
  fi
  gcloud projects describe "${PROJECT_ID}" \
    --format="value(projectNumber)" \
    --quiet
}

# Render {{VAR_NAME}} placeholders in a template file using exported env vars.
render_template() {
  local src="$1"
  local dst="$2"
  python3 - "$src" "$dst" <<'PY'
import os
import re
import sys

src_path, dst_path = sys.argv[1], sys.argv[2]
with open(src_path, "r", encoding="utf-8") as fh:
    content = fh.read()

missing = []
def replace_token(match: re.Match[str]) -> str:
    key = match.group(1)
    if key not in os.environ:
        missing.append(key)
        return match.group(0)
    return os.environ[key]

rendered = re.sub(r"\{\{([A-Z0-9_]+)\}\}", replace_token, content)
if missing:
    sys.stderr.write(f"Missing template variables in {src_path}: {', '.join(sorted(set(missing)))}\n")
    sys.exit(1)

with open(dst_path, "w", encoding="utf-8") as fh:
    fh.write(rendered)
PY
}
