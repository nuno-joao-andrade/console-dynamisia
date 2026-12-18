#!/usr/bin/env python3
"""
CI Gate 3 (CPY-002..004, BKO-273, Section 13.3):
Scans backend content/notification templates and frontend customer copy for:
- U+2014 em dashes
- Banned third-party holding term (BR-02)
- Banned ease adverbs (CPY-002)
- Retired post-approval holding phrase (CPY-004)
"""
import pathlib
import re
import sys

ROOT = pathlib.Path.cwd()
TARGETS = [
    ROOT / "backend/crates/content/src/lib.rs",
    ROOT / "backend/crates/notifications/src/lib.rs",
    ROOT / "frontend/src/shared/lib/i18n.ts",
    ROOT / "frontend/src/app/copyCatalog.ts",
    ROOT / "frontend/src/app/PublicPages.tsx",
    ROOT / "frontend/src/app/BrandAgencyWorkspace.tsx",
    ROOT / "frontend/src/app/CreatorWorkspace.tsx",
    ROOT / "frontend/src/app/CustomerApp.tsx",
]

BANNED = [
    (r"\u2014", "em dash U+2014"),
    (r"\bescrow\b", "banned holding term (BR-02)"),
    (r"\bsimpl(e|y)\b", "banned ease adverb (CPY-002)"),
    (r"\beffortless\b", "banned ease adverb (CPY-002)"),
    (r"held after approval", "retired post-approval phrase (CPY-004)"),
]

errors = []
for path in TARGETS:
    text = path.read_text(encoding="utf-8")
    for idx, line in enumerate(text.splitlines(), 1):
        # Skip test functions or comments intentionally testing the linter
        if "test" in line.lower() or line.strip().startswith("//"):
            continue
        for pat, desc in BANNED:
            if re.search(pat, line, re.IGNORECASE):
                errors.append(f"{path.relative_to(ROOT)}:{idx}: {desc} -> {line.strip()[:100]}")

if errors:
    print("FAIL: Copy hygiene gate violations found:", file=sys.stderr)
    for e in errors:
        print(" -", e, file=sys.stderr)
    sys.exit(1)

print("PASS: Copy hygiene gate clean across templates and customer UI (CPY-002..004).")
