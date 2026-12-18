#!/usr/bin/env python3
"""
End-to-end live verification of BOTH Vite Frontend Proxies (9010 & 9011) ->
Rust APIs (9000 & 9001) -> Host PostgreSQL (localhost:5432/dynamisia),
using real HTTP cookie jars, Argon2id customer auth, RFC 6238 TOTP staff auth,
CSRF tokens, 510 metrics, 50 daily review metrics, SQL view series, matching,
shipping, Copy CMS, reconciliation, double-entry ledger, and SHA-256 audit chain.
"""
import http.cookiejar
import json
import urllib.error
import urllib.request


def make_client(base_url: str):
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

    def req(method: str, path: str, body=None, headers=None):
        data = json.dumps(body).encode() if body is not None else None
        h = {"accept": "*/*"}
        if body is not None:
            h["content-type"] = "application/json"
        if headers:
            h.update(headers)
        r = urllib.request.Request(base_url + path, data=data, headers=h, method=method)
        try:
            with opener.open(r, timeout=5) as resp:
                raw = resp.read().decode()
                ct = resp.headers.get("content-type", "")
                parsed = json.loads(raw) if raw and "json" in ct else raw
                return resp.status, parsed, dict(resp.headers)
        except urllib.error.HTTPError as e:
            raw = e.read().decode()
            return e.code, (json.loads(raw) if raw else {}), dict(e.headers)

    return req, jar


def main():
    # 1. Customer Frontend (9010) -> Customer API (9000) -> PostgreSQL
    app_req, app_jar = make_client("http://127.0.0.1:9010")

    st, html, _ = app_req("GET", "/app/", headers={"accept": "text/html,*/*"})
    assert st == 200 and "/app/entry.tsx" in html, f"Expected /app/ HTML, got {st}"

    st, _, _ = app_req("GET", "/api/v1/auth/me")
    assert st == 401, f"Expected 401 before login, got {st}"

    st, me, _ = app_req(
        "POST",
        "/api/v1/auth/login",
        {"email": "marta@loopwise.io", "password": "dynamisia2026!"},
    )
    assert st == 200 and me["account_type"] == "brand_user", f"Brand login failed: {st} {me}"
    assert any(c.name == "dyna_sid" for c in app_jar), "dyna_sid cookie not stored!"
    wid = me["workspace_id"]

    st, me2, _ = app_req("GET", "/api/v1/auth/me")
    assert st == 200 and me2["email"] == "marta@loopwise.io", f"auth/me failed: {st} {me2}"

    st, ov, _ = app_req("GET", f"/api/v1/workspaces/{wid}/overview")
    assert st == 200 and ov["active_campaigns"] >= 2 and ov["approved_assets"] >= 1 and len(ov["jobs"]) >= 1

    st, camps, _ = app_req("GET", f"/api/v1/workspaces/{wid}/campaigns")
    assert st == 200 and len(camps["items"]) >= 2

    st, ins, _ = app_req("GET", f"/api/v1/workspaces/{wid}/insights")
    assert st == 200 and ins["total_metrics"] == 27 and ins["live_in_pilot"] == 26

    st, res, _ = app_req("GET", f"/api/v1/workspaces/{wid}/results")
    assert st == 200 and len(res["publications"]) >= 1 and res["publications"][0]["views"] == 42000

    st, ship, _ = app_req("GET", f"/api/v1/workspaces/{wid}/shipping")
    assert st == 200 and len(ship["items"]) >= 1 and "address" not in json.dumps(ship)

    st, brief, _ = app_req(
        "POST",
        f"/api/v1/workspaces/{wid}/dyna/brief",
        {"brand_name": "Loopwise", "objective": "conversions", "target_niche": "SaaS"},
    )
    assert st == 200 and len(brief["hooks"]) >= 3

    st, csvp, _ = app_req(
        "POST",
        f"/api/v1/workspaces/{wid}/results/import/preview",
        {
            "template": "dynamisia",
            "csv_text": "external_id,as_of_date,views,likes,comments,shares,saves,three_second_views,complete_views\next_loopwise_9001,2026-11-23,54000,3100,240,410,620,21600,12400",
        },
    )
    assert st == 200 and csvp["rows_matched"] == 1

    st, _, _ = app_req("POST", "/api/v1/auth/logout")
    assert st == 200

    st, cme, _ = app_req(
        "POST",
        "/api/v1/auth/login",
        {"email": "ines@example.com", "password": "dynamisia2026!"},
    )
    assert st == 200 and cme["account_type"] == "creator"

    st, opps, _ = app_req("GET", "/api/v1/creator/opportunities")
    assert st == 200 and len(opps["items"]) >= 1

    st, cstats, _ = app_req("GET", "/api/v1/creator/stats")
    assert st == 200 and cstats["total_metrics"] == 21

    print("PASS [9010 -> 9000 -> PostgreSQL]: Customer UI, Cookie Session, Brand & Creator Flows VERIFIED.")

    # 2. Back Office Frontend (9011) -> Admin API (9001) -> PostgreSQL
    adm_req, adm_jar = make_client("http://127.0.0.1:9011")

    st, adm_html, _ = adm_req("GET", "/admin/", headers={"accept": "text/html,*/*"})
    assert st == 200 and "/admin/entry.tsx" in adm_html

    st, hz, _ = adm_req("GET", "/admin/healthz")
    assert st == 200 and "dev_totp_code" in hz
    totp = hz["dev_totp_code"]

    st, login_body, _ = adm_req(
        "POST",
        "/admin/api/auth/login",
        {"email": "hello@dynamisia.com", "totp_code": totp, "roles": ["super_admin"]},
    )
    assert st == 200, f"admin login failed: {st} {login_body}"
    assert any(c.name == "dyna_admin_sid" for c in adm_jar), "Admin cookie not stored over HTTP!"
    csrf = login_body["csrf_token"]

    st, ame, _ = adm_req("GET", "/admin/api/me")
    assert st == 200 and ame["email"] == "hello@dynamisia.com"

    st, daily, _ = adm_req("GET", "/admin/api/pilot/daily")
    assert st == 200 and daily["visible_daily_metrics"] == 50

    st, metrics, _ = adm_req("GET", "/admin/api/metrics")
    assert st == 200 and metrics["count"] == 510

    st, series, _ = adm_req("GET", "/admin/api/metrics/active_campaigns/series")
    assert st == 200 and series["catalogue_id"] == "M-048" and len(series["points"]) >= 1

    st, mq, _ = adm_req("GET", "/admin/api/matching/queue")
    assert st == 200 and len(mq["items"]) >= 1

    st, stasks, _ = adm_req("GET", "/admin/api/shipping/tasks")
    assert st == 200 and len(stasks["items"]) >= 1

    st, cstrings, _ = adm_req("GET", "/admin/api/content/strings")
    assert st == 200 and cstrings["count"] >= 50

    # Without config_content step-up -> MUST return 401 step_up_required
    st, blocked_rename, _ = adm_req(
        "POST",
        "/admin/api/content/term-renames",
        {"old_term": "Dynamisia", "new_term": "Dynamisia Studio", "dry_run": True},
        headers={"x-csrf-token": csrf, "x-audit-reason": "E2E test glossary preview"},
    )
    assert st == 401 and blocked_rename.get("code") == "step_up_required", f"Expected step_up_required, got {st} {blocked_rename}"

    # Grant 10m config_content TOTP step-up -> glossary preview succeeds with 200 OK
    st, su, _ = adm_req(
        "POST",
        "/admin/api/auth/step-up",
        {"totp_code": totp, "family": "config_content"},
    )
    assert st == 200, f"step-up failed: {st} {su}"

    st, rename_prev, _ = adm_req(
        "POST",
        "/admin/api/content/term-renames",
        {"old_term": "Dynamisia", "new_term": "Dynamisia Studio", "dry_run": True},
        headers={"x-csrf-token": csrf, "x-audit-reason": "E2E test glossary preview"},
    )
    assert st == 200 and rename_prev["affected_count"] >= 5, f"rename preview: {st} {rename_prev}"

    # Verify daily review note creation over HTTP + CSRF
    st, note_res, _ = adm_req(
        "POST",
        "/admin/api/pilot/review-entries",
        {"entry_date": daily["date"], "kind": "note", "body": "Verified live stack end-to-end"},
        headers={"x-csrf-token": csrf, "x-audit-reason": "E2E test review entry"},
    )
    assert st == 201, f"review entry failed: {st} {note_res}"

    st, recon, _ = adm_req("GET", "/admin/api/finance/reconciliation")
    assert st == 200 and recon["balanced"] is True and recon["discrepancy_count"] == 0

    st, ledger, _ = adm_req("GET", "/admin/api/finance/ledger")
    assert st == 200 and len(ledger["items"]) >= 4

    st, integ, _ = adm_req("GET", "/admin/api/audit-events/integrity")
    assert st == 200 and integ["valid"] is True and integ["row_count"] >= 1

    st, omni, _ = adm_req("GET", "/admin/api/search?q=reconciliation")
    assert st == 200 and len(omni["results"]) >= 1

    print("PASS [9011 -> 9001 -> PostgreSQL]: Back Office UI, HTTP Cookie Jar, CSRF, 510 Metrics, SQL Series, Matching, Shipping, CMS, Ledger & Audit VERIFIED.")


if __name__ == "__main__":
    main()
