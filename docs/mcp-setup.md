# Dynamisia MCP Server Setup & Canva Connector Guide

Dynamisia exposes a Model Context Protocol (MCP) integration (`protocolVersion: "2024-11-05"`, server `dynamisia-mcp` v1.6.0) supporting both **Streamable HTTP JSON-RPC 2.0** and a zero-dependency **Node.js stdio bridge** for desktop MCP hosts such as Claude Desktop.

This enables authorized workflows across **Dynamisia** and external design tools such as **Canva** while enforcing strict per-user authentication, role boundaries, and Creator Diary privacy.

---

## 1. Architecture Overview

| Component | Path / Endpoint | Purpose |
| --- | --- | --- |
| Public Discovery Manifest | `GET /api/v1/mcp/manifest` | Publishes protocol version, server metadata, auth methods, privacy guarantees, and tool schemas. |
| Streamable HTTP MCP Server | `POST /api/v1/mcp` | Authenticated JSON-RPC 2.0 endpoint handling `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`, `resources/list`, and `resources/read`. |
| Stdio Bridge (Node.js >= 18) | `mcp-server/dynamisia-mcp.mjs` | Zero-dependency stdio transport forwarding MCP calls to `DYNAMISIA_API_URL/api/v1/mcp` with `DYNAMISIA_SESSION_TOKEN`. |

---

## 2. Obtaining a Scoped User Session Token

Every MCP call runs under the exact permissions of an authenticated Dynamisia customer session (`brand_user` or `creator`). Staff Back Office accounts are structurally isolated from the customer API.

1. Sign in via `POST /api/v1/auth/login` and extract the `dyna_sid` cookie value from the `Set-Cookie` header:

```bash
curl -i -s -X POST http://127.0.0.1:9000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"marta@loopwise.io","password":"dynamisia2026!"}'
```

2. Copy the signed token value after `dyna_sid=` (format: `<session_uuid>.<hmac_hex>`).
3. Pass that token either as:
   - `Authorization: Bearer <session_token>` (recommended for MCP stdio and Streamable HTTP clients)
   - `Cookie: dyna_sid=<session_token>`

---

## 3. Claude Desktop Configuration (Dynamisia + Canva MCP)

Paste the following into your `claude_desktop_config.json`:

- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`
- **Linux:** `~/.config/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "dynamisia": {
      "command": "node",
      "args": [
        "/home/nja/projects/laura/project/mcp-server/dynamisia-mcp.mjs"
      ],
      "env": {
        "DYNAMISIA_API_URL": "http://127.0.0.1:9000",
        "DYNAMISIA_SESSION_TOKEN": "<PASTE_SIGNED_DYNA_SID_TOKEN>"
      }
    },
    "canva": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote@latest",
        "https://mcp.canva.com/mcp"
      ]
    }
  }
}
```

Restart Claude Desktop after saving. Both **Dynamisia** and **Canva** tools will appear in the tool picker.

### Example Cross-Tool Workflow (Canva -> Dynamisia)

1. Generate or locate a creative storyboard, thumbnail, or visual brief inside Canva via the Canva MCP connector.
2. Call `dynamisia_import_canva_asset` with the Canva HTTPS URL, title, design ID, and export notes:
   - For an authenticated **Brand / Agency** session, the asset is stored in the workspace **Brand Brain** (`dynabrain_items`, status `in_review`) ready for team review and `dynamisia_accept_brand_brain_item`.
   - For an authenticated **Creator** session, the asset is saved inside the Creator's strictly private **Creator Diary** (`creator_diary_items`, `is_private = true`) and can never leak to brands or be attached directly to campaign submissions.

---

## 4. Authentication Scopes & Privacy Guarantees

- **Strict Role Isolation:** `tools/list` returns only tools permitted for the authenticated user's role. Calling a cross-role tool directly returns a structured JSON-RPC error or MCP `isError: true` result containing `{ error_code, role_required }` without raw HTTP 403 stack traces or unauthorized ID leaks.
- **Creator Diary Privacy ("The Creator Brain"):**
  - `creator_diary_items` queries are strictly bound to the authenticated session's `creator_id`.
  - Brand and agency sessions are rejected with `diary_private_to_creator` / `role_not_permitted` if they request Diary tools, Diary resources, or `target_space: "creator_diary"`.
  - Deliverable submissions (`POST /api/v1/creator/jobs/:job_id/submit`) reject any `diary://` URI or `creator_diary_items` UUID with HTTP 400 `diary_item_private`.
- **Read-Only Impersonation Protection:** Staff preview (`x-impersonation-id`) sessions are blocked from all MCP write tools (`impersonation_read_only`).
- **Asset Hygiene:** Non-HTTPS URLs, `.svg`, and `.html` / `.htm` asset imports are rejected.

---

## 5. Available MCP Tools

### Brand & Agency Tools (`brand_user`)

| Tool Name | Action |
| --- | --- |
| `dynamisia_list_campaigns` | List workspace campaigns with multi-objective arrays, creator slots, and multi-creator fee totals. |
| `dynamisia_get_campaign_brief` | Fetch full campaign brief sections (synthesizing structured sections whenever legacy rows are empty). |
| `dynamisia_list_brand_brain` | List workspace Brand Brain items with category/niche, status, metrics summary, and next steps. |
| `dynamisia_create_brand_brain_item` | Create a new Brand Brain idea, concept, guideline, link, or metric item. |
| `dynamisia_accept_brand_brain_item` | Persist real Brand Brain state transitions (`pending` / `in_review` -> `accepted` -> `ready_for_campaign`). |
| `dynamisia_list_brand_kpis` | List workspace SMART goals, current values, and interactive checklist items. |
| `dynamisia_import_canva_asset` | Import a Canva HTTPS asset into the authorized workspace Brand Brain. |

### Creator Tools (`creator`)

| Tool Name | Action |
| --- | --- |
| `dynamisia_list_diary_items` | List items from the authenticated creator's private Diary vault. |
| `dynamisia_create_diary_item` | Create a private note, post-it, idea, link, or media reference in the creator's Diary. |
| `dynamisia_create_diary_calendar_alert` | Create or attach a Diary calendar alert that syncs into Dynamisia Calendar. |
| `dynamisia_list_creator_kpis` | List the creator's personal KPI goals, checklists, and timestamped progress history. |
| `dynamisia_list_opportunities` | Browse open UGC campaigns with full brief sections and rounded net payout. |
| `dynamisia_list_community_posts` | Search approved Creator Community posts, polls, and discussions. |
| `dynamisia_import_canva_asset` | Import a Canva HTTPS asset into the authenticated creator's private Diary. |

### Resources

- Brand/Agency: `dynamisia://brand/campaigns`, `dynamisia://brand/brain`, `dynamisia://brand/kpis`
- Creator: `dynamisia://creator/diary`, `dynamisia://creator/opportunities`, `dynamisia://creator/kpis`

---

## 6. End-to-End Verification Commands

### 1. Check Public Manifest

```bash
curl -s http://127.0.0.1:9000/api/v1/mcp/manifest | jq '{protocolVersion, serverInfo, privacy_model, toolCount: (.tools | length)}'
```

### 2. Test Streamable HTTP JSON-RPC (`initialize` + `tools/list` + `tools/call`)

```bash
# Handshake
curl -s -X POST http://127.0.0.1:9000/api/v1/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' | jq

# Authenticated tools/list
curl -s -X POST http://127.0.0.1:9000/api/v1/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $DYNAMISIA_SESSION_TOKEN" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' | jq '.result.tools[].name'

# Verify cross-role privacy rejection (brand calling creator diary returns structured isError, no raw 403)
curl -s -X POST http://127.0.0.1:9000/api/v1/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $BRAND_SESSION_TOKEN" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"dynamisia_list_diary_items","arguments":{}}}' | jq
```

### 3. Test the Stdio Bridge Directly

```bash
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' \
  | DYNAMISIA_API_URL=http://127.0.0.1:9000 \
    DYNAMISIA_SESSION_TOKEN="$DYNAMISIA_SESSION_TOKEN" \
    node mcp-server/dynamisia-mcp.mjs
```
