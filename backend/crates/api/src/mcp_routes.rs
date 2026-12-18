use crate::{
    ApiState, CustomerSessionView, brand_agency_routes, resolve_customer_session, v3_routes,
    v4_routes, v8_integrations_routes,
};
use axum::{
    Json,
    extract::State,
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, NaiveDate, Utc};
use common::new_uuid_v7;
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::Row;
use uuid::Uuid;

pub(crate) const MCP_PROTOCOL_VERSION: &str = "2024-11-05";
pub(crate) const MCP_SERVER_NAME: &str = "dynamisia-mcp";
pub(crate) const MCP_SERVER_VERSION: &str = "1.6.0";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum ToolRoleScope {
    BrandOrAgency,
    Creator,
    AnyAuthenticated,
}

#[derive(Debug, Clone)]
pub(crate) struct McpToolSpec {
    pub name: &'static str,
    pub scope: ToolRoleScope,
    pub description: &'static str,
    pub input_schema: Value,
}

pub(crate) fn all_mcp_tools() -> Vec<McpToolSpec> {
    vec![
        McpToolSpec {
            name: "dynamisia_list_campaigns",
            scope: ToolRoleScope::BrandOrAgency,
            description: "List campaigns in an accessible Brand or Agency workspace with objectives, slots, and multi-creator fee.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "workspace_id": { "type": "string", "description": "Optional workspace UUID (defaults to active workspace)." }
                },
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_get_campaign_brief",
            scope: ToolRoleScope::BrandOrAgency,
            description: "Read the complete campaign brief sections for a campaign in an accessible Brand or Agency workspace.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "campaign_id": { "type": "string", "description": "Campaign UUID." },
                    "workspace_id": { "type": "string", "description": "Optional workspace UUID." }
                },
                "required": ["campaign_id"],
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_list_brand_brain",
            scope: ToolRoleScope::BrandOrAgency,
            description: "List structured Brand Brain items (ideas, concepts, guidelines, links, metrics) for a workspace.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "workspace_id": { "type": "string", "description": "Optional workspace UUID." },
                    "status": { "type": "string", "description": "Optional status filter: pending, in_review, accepted, ready_for_campaign, archived." }
                },
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_create_brand_brain_item",
            scope: ToolRoleScope::BrandOrAgency,
            description: "Create a new Brand Brain idea, concept, note, guideline, or link inside an authorized workspace.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "workspace_id": { "type": "string" },
                    "item_kind": { "type": "string", "enum": ["document","link","note","guideline","contact","image","idea","campaign_concept","metric"] },
                    "title": { "type": "string" },
                    "content_or_url": { "type": "string" },
                    "category_niche": { "type": "string" },
                    "status": { "type": "string", "enum": ["pending","in_review","accepted","ready_for_campaign","archived"] },
                    "metrics_summary": { "type": "string" },
                    "notes_next_steps": { "type": "string" }
                },
                "required": ["title"],
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_accept_brand_brain_item",
            scope: ToolRoleScope::BrandOrAgency,
            description: "Persist a real Brand Brain workflow transition (pending or in_review -> accepted -> ready_for_campaign).",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "item_id": { "type": "string", "description": "Brand Brain item UUID." },
                    "workspace_id": { "type": "string" },
                    "target_status": { "type": "string", "enum": ["accepted","ready_for_campaign"] }
                },
                "required": ["item_id"],
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_list_brand_kpis",
            scope: ToolRoleScope::BrandOrAgency,
            description: "List Brand workspace KPIs, goals, current values, and interactive checklist progress.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "workspace_id": { "type": "string" }
                },
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_list_diary_items",
            scope: ToolRoleScope::Creator,
            description: "List items from the authenticated Creator's strictly private Diary (The Creator Brain). Never accessible to brands or other creators.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "item_kind": { "type": "string" }
                },
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_create_diary_item",
            scope: ToolRoleScope::Creator,
            description: "Create a strictly private note, post-it, idea, link, or media reference in the authenticated Creator's Diary.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "item_kind": { "type": "string", "enum": ["note","post_it","idea","link","image","pdf","video","audio","media"] },
                    "title": { "type": "string" },
                    "body": { "type": "string" },
                    "color_hex": { "type": "string" },
                    "media_url": { "type": "string" },
                    "file_name": { "type": "string" },
                    "mime_type": { "type": "string" }
                },
                "required": ["title"],
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_create_diary_calendar_alert",
            scope: ToolRoleScope::Creator,
            description: "Create or update a private Creator Diary alert synced directly into the Dynamisia Calendar.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "item_id": { "type": "string", "description": "Optional existing diary item UUID to attach the alert to." },
                    "title": { "type": "string", "description": "Alert title (required when creating a new item)." },
                    "body": { "type": "string" },
                    "calendar_alert_at": { "type": "string", "description": "ISO-8601 timestamp or YYYY-MM-DD date." },
                    "calendar_category": { "type": "string", "description": "Calendar filter category such as deadline, onboarding, custom, or diary_alert." }
                },
                "required": ["calendar_alert_at"],
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_list_creator_kpis",
            scope: ToolRoleScope::Creator,
            description: "List the authenticated Creator's personal goals, KPI progress history, and checklists.",
            input_schema: json!({
                "type": "object",
                "properties": {},
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_list_opportunities",
            scope: ToolRoleScope::Creator,
            description: "List open UGC campaign opportunities with complete brief sections and rounded net payout.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "niche": { "type": "string", "description": "Optional niche filter." }
                },
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_list_community_posts",
            scope: ToolRoleScope::Creator,
            description: "List approved Dynamisia Creator Community posts, polls, and discussions.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "niche_topic": { "type": "string" },
                    "query": { "type": "string" }
                },
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "dynamisia_import_canva_asset",
            scope: ToolRoleScope::AnyAuthenticated,
            description: "Import a Canva design URL, title, and export note into either an authorized Brand's Brand Brain or the authenticated Creator's strictly private Diary.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "title": { "type": "string" },
                    "canva_url": { "type": "string", "description": "HTTPS Canva design or export URL." },
                    "design_id": { "type": "string" },
                    "export_format": { "type": "string", "description": "e.g. png, jpg, mp4, pdf, link." },
                    "notes": { "type": "string" },
                    "category_niche": { "type": "string" },
                    "target_space": { "type": "string", "enum": ["brand_brain","creator_diary"] },
                    "workspace_id": { "type": "string" }
                },
                "required": ["title", "canva_url"],
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "get_brand_brain",
            scope: ToolRoleScope::BrandOrAgency,
            description: "Read the complete Brand Brain context for an authorized workspace, including positioning statement, public link enrichments, and structured items.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "workspace_id": { "type": "string", "description": "Optional workspace UUID (defaults to active workspace)." }
                },
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "update_brand_brain",
            scope: ToolRoleScope::BrandOrAgency,
            description: "Update Brand Brain positioning statement, product summary, target audience, or append a reporting note in an authorized workspace.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "workspace_id": { "type": "string" },
                    "positioning_statement": { "type": "string" },
                    "product_summary": { "type": "string" },
                    "target_audience": { "type": "string" },
                    "note_title": { "type": "string" },
                    "note_content": { "type": "string" }
                },
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "get_creator_diary",
            scope: ToolRoleScope::Creator,
            description: "Read the authenticated Creator's strictly private Creator Diary entries, synced social handles, and public link enrichments.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "item_kind": { "type": "string" }
                },
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "add_creator_diary_entry",
            scope: ToolRoleScope::Creator,
            description: "Add a new strictly private entry (note, post_it, idea, link, or screenshot) into the authenticated Creator's Diary.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "item_kind": { "type": "string", "enum": ["note","post_it","idea","link","screenshot","image","pdf","video","audio","media"] },
                    "title": { "type": "string" },
                    "body": { "type": "string" },
                    "color_hex": { "type": "string" }
                },
                "required": ["title"],
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "generate_review_packet",
            scope: ToolRoleScope::AnyAuthenticated,
            description: "Generate a downloadable Markdown or CSV review packet summarizing authorized workspace/creator video metrics (Views, 1st Hook, 2nd Hook), campaigns, and Brand Brain / Creator Diary context.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "format": { "type": "string", "enum": ["md", "csv"], "description": "Output format: 'md' (Markdown) or 'csv' (CSV)." },
                    "workspace_id": { "type": "string", "description": "Optional workspace UUID for Brand/Agency sessions." }
                },
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "prepare_google_calendar_event",
            scope: ToolRoleScope::AnyAuthenticated,
            description: "Prepare a Google Calendar event confirmation preview (never creates the event until the user explicitly confirms via the confirmation modal).",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "title": { "type": "string" },
                    "start_iso": { "type": "string", "description": "ISO-8601 start timestamp or YYYY-MM-DD date." },
                    "end_iso": { "type": "string", "description": "Optional ISO-8601 end timestamp." },
                    "attendees": { "type": "array", "items": { "type": "string" } },
                    "notes": { "type": "string" }
                },
                "required": ["title", "start_iso"],
                "additionalProperties": false
            }),
        },
        McpToolSpec {
            name: "prepare_gmail_draft",
            scope: ToolRoleScope::AnyAuthenticated,
            description: "Prepare a Gmail outreach, summary, or follow-up confirmation preview (never sends the email until the user explicitly confirms via the confirmation modal).",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "to": { "type": "string" },
                    "subject": { "type": "string" },
                    "body": { "type": "string" }
                },
                "required": ["to", "subject", "body"],
                "additionalProperties": false
            }),
        },
    ]
}

pub(crate) fn tool_allowed_for_session(scope: ToolRoleScope, account_type: &str, has_creator: bool) -> Result<(), (&'static str, &'static str)> {
    match scope {
        ToolRoleScope::BrandOrAgency => {
            if account_type == "brand_user" {
                Ok(())
            } else {
                Err(("role_not_permitted", "brand_or_agency"))
            }
        }
        ToolRoleScope::Creator => {
            if has_creator && account_type == "creator" {
                Ok(())
            } else {
                Err(("role_not_permitted", "creator"))
            }
        }
        ToolRoleScope::AnyAuthenticated => {
            if account_type == "brand_user" || (has_creator && account_type == "creator") {
                Ok(())
            } else {
                Err(("role_not_permitted", "brand_agency_or_creator"))
            }
        }
    }
}

pub(crate) fn tools_for_session(account_type: &str, has_creator: bool) -> Vec<Value> {
    all_mcp_tools()
        .into_iter()
        .filter(|t| tool_allowed_for_session(t.scope, account_type, has_creator).is_ok())
        .map(|t| {
            json!({
                "name": t.name,
                "description": t.description,
                "inputSchema": t.input_schema,
            })
        })
        .collect()
}

pub(crate) fn jsonrpc_ok(id: Value, result: Value) -> Value {
    json!({
        "jsonrpc": "2.0",
        "id": id,
        "result": result,
    })
}

pub(crate) fn jsonrpc_err(
    id: Value,
    code: i64,
    message: &str,
    error_code: &str,
    role_required: Option<&str>,
) -> Value {
    let mut data = json!({
        "error_code": error_code,
    });
    if let Some(role) = role_required {
        data["role_required"] = json!(role);
    }
    json!({
        "jsonrpc": "2.0",
        "id": id,
        "error": {
            "code": code,
            "message": message,
            "data": data,
        }
    })
}

pub(crate) fn mcp_tool_ok(payload: Value) -> Value {
    let text = serde_json::to_string_pretty(&payload).unwrap_or_else(|_| "{}".to_string());
    json!({
        "content": [
            {
                "type": "text",
                "text": text
            }
        ],
        "structuredContent": payload,
        "isError": false
    })
}

pub(crate) fn mcp_tool_err(error_code: &str, message: &str, role_required: Option<&str>) -> Value {
    let mut payload = json!({
        "error_code": error_code,
        "message": message,
    });
    if let Some(role) = role_required {
        payload["role_required"] = json!(role);
    }
    json!({
        "content": [
            {
                "type": "text",
                "text": serde_json::to_string(&payload).unwrap_or_else(|_| message.to_string())
            }
        ],
        "structuredContent": payload,
        "isError": true
    })
}

pub(crate) fn build_mcp_manifest() -> Value {
    let tools: Vec<Value> = all_mcp_tools()
        .into_iter()
        .map(|t| {
            let role_scope = match t.scope {
                ToolRoleScope::BrandOrAgency => "brand_or_agency",
                ToolRoleScope::Creator => "creator",
                ToolRoleScope::AnyAuthenticated => "brand_agency_or_creator",
            };
            json!({
                "name": t.name,
                "role_scope": role_scope,
                "description": t.description,
                "inputSchema": t.input_schema,
            })
        })
        .collect();

    json!({
        "protocolVersion": MCP_PROTOCOL_VERSION,
        "serverInfo": {
            "name": MCP_SERVER_NAME,
            "version": MCP_SERVER_VERSION
        },
        "transport": {
            "streamable_http": "/api/v1/mcp",
            "stdio_bridge": "mcp-server/dynamisia-mcp.mjs"
        },
        "authentication": {
            "required": true,
            "methods": [
                "Authorization: Bearer <session_token>",
                "Cookie: dyna_sid=<session_token>"
            ],
            "scoped_per_user": true
        },
        "privacy_model": {
            "creator_diary_strictly_private": true,
            "diary_submission_attachment_blocked": true,
            "brand_workspace_isolation": true,
            "structured_jsonrpc_errors_only": true
        },
        "capabilities": {
            "tools": { "listChanged": false },
            "resources": { "subscribe": false, "listChanged": false }
        },
        "external_connectors": ["canva"],
        "tools": tools
    })
}

/// Public MCP discovery manifest (`GET /api/v1/mcp/manifest`).
pub async fn get_mcp_manifest() -> impl IntoResponse {
    Json(build_mcp_manifest())
}

#[derive(Deserialize)]
struct JsonRpcRequest {
    #[allow(dead_code)]
    #[serde(default)]
    jsonrpc: Option<String>,
    #[serde(default)]
    id: Option<Value>,
    method: String,
    #[serde(default)]
    params: Value,
}

/// Streamable HTTP JSON-RPC 2.0 MCP endpoint (`POST /api/v1/mcp`).
/// Always returns structured JSON-RPC 2.0 responses or MCP tool error payloads,
/// never raw HTTP 403 stack traces or unauthorized resource ID leaks.
pub async fn handle_mcp_rpc(
    State(st): State<ApiState>,
    headers: HeaderMap,
    body: String,
) -> Response {
    let req: JsonRpcRequest = match serde_json::from_str(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::OK,
                Json(jsonrpc_err(
                    Value::Null,
                    -32700,
                    "Invalid JSON-RPC 2.0 payload",
                    "parse_error",
                    None,
                )),
            )
                .into_response();
        }
    };

    let is_notification = req.id.is_none();
    let rpc_id = req.id.unwrap_or(Value::Null);

    // Protocol lifecycle methods that work prior to user-scoped tool invocation
    match req.method.as_str() {
        "initialize" => {
            return (
                StatusCode::OK,
                Json(jsonrpc_ok(
                    rpc_id,
                    json!({
                        "protocolVersion": MCP_PROTOCOL_VERSION,
                        "capabilities": {
                            "tools": { "listChanged": false },
                            "resources": { "subscribe": false, "listChanged": false }
                        },
                        "serverInfo": {
                            "name": MCP_SERVER_NAME,
                            "version": MCP_SERVER_VERSION
                        }
                    }),
                )),
            )
                .into_response();
        }
        "notifications/initialized" => {
            if is_notification {
                return StatusCode::ACCEPTED.into_response();
            }
            return (StatusCode::OK, Json(jsonrpc_ok(rpc_id, json!({})))).into_response();
        }
        "ping" => {
            return (StatusCode::OK, Json(jsonrpc_ok(rpc_id, json!({})))).into_response();
        }
        _ => {}
    }

    // Authenticate caller using existing session cookie OR Authorization: Bearer <session_token>
    let session = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(_) => {
            return (
                StatusCode::OK,
                Json(jsonrpc_err(
                    rpc_id,
                    -32001,
                    "Authentication required. Provide an active Dynamisia session via Authorization: Bearer <token> or dyna_sid cookie.",
                    "authentication_required",
                    None,
                )),
            )
                .into_response();
        }
    };

    match req.method.as_str() {
        "tools/list" => {
            let tools = tools_for_session(&session.account_type, session.creator_id.is_some());
            (StatusCode::OK, Json(jsonrpc_ok(rpc_id, json!({ "tools": tools })))).into_response()
        }
        "resources/list" => {
            let resources = list_resources_for_session(&session);
            (
                StatusCode::OK,
                Json(jsonrpc_ok(rpc_id, json!({ "resources": resources }))),
            )
                .into_response()
        }
        "resources/read" => {
            let uri = req
                .params
                .get("uri")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim();
            if uri.is_empty() {
                return (
                    StatusCode::OK,
                    Json(jsonrpc_err(
                        rpc_id,
                        -32602,
                        "Missing resource URI",
                        "invalid_params",
                        None,
                    )),
                )
                    .into_response();
            }
            let resp = read_resource_for_session(&st, &session, uri, rpc_id).await;
            (StatusCode::OK, Json(resp)).into_response()
        }
        "tools/call" => {
            let name = req
                .params
                .get("name")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim();
            let args = req
                .params
                .get("arguments")
                .cloned()
                .unwrap_or_else(|| json!({}));
            if name.is_empty() {
                return (
                    StatusCode::OK,
                    Json(jsonrpc_err(
                        rpc_id,
                        -32602,
                        "Missing tool name",
                        "invalid_params",
                        None,
                    )),
                )
                    .into_response();
            }
            let tool_result = dispatch_mcp_tool(&st, &headers, &session, name, &args).await;
            (StatusCode::OK, Json(jsonrpc_ok(rpc_id, tool_result))).into_response()
        }
        other => (
            StatusCode::OK,
            Json(jsonrpc_err(
                rpc_id,
                -32601,
                &format!("Unsupported MCP method '{}'", other),
                "method_not_found",
                None,
            )),
        )
            .into_response(),
    }
}

fn list_resources_for_session(session: &CustomerSessionView) -> Vec<Value> {
    if session.account_type == "brand_user" {
        vec![
            json!({
                "uri": "dynamisia://brand/campaigns",
                "name": "Brand Workspace Campaigns",
                "description": "Campaigns in your active Brand or Agency workspace",
                "mimeType": "application/json"
            }),
            json!({
                "uri": "dynamisia://brand/brain",
                "name": "Brand Brain Items",
                "description": "Structured Brand Brain items in your active workspace",
                "mimeType": "application/json"
            }),
            json!({
                "uri": "dynamisia://brand/kpis",
                "name": "Brand Goals and KPIs",
                "description": "Active SMART goals and checklist progress",
                "mimeType": "application/json"
            }),
        ]
    } else if session.creator_id.is_some() {
        vec![
            json!({
                "uri": "dynamisia://creator/diary",
                "name": "Private Creator Diary",
                "description": "Strictly private notes, ideas, media, and calendar alerts owned exclusively by you",
                "mimeType": "application/json"
            }),
            json!({
                "uri": "dynamisia://creator/opportunities",
                "name": "Open UGC Opportunities",
                "description": "Open campaign briefs available for application",
                "mimeType": "application/json"
            }),
            json!({
                "uri": "dynamisia://creator/kpis",
                "name": "Creator Goals and KPIs",
                "description": "Your KPI goals and progress history",
                "mimeType": "application/json"
            }),
        ]
    } else {
        Vec::new()
    }
}

async fn read_resource_for_session(
    st: &ApiState,
    session: &CustomerSessionView,
    uri: &str,
    rpc_id: Value,
) -> Value {
    let empty_headers = HeaderMap::new();
    let empty_args = json!({});
    let tool_name = match uri {
        "dynamisia://brand/campaigns" => "dynamisia_list_campaigns",
        "dynamisia://brand/brain" => "dynamisia_list_brand_brain",
        "dynamisia://brand/kpis" => "dynamisia_list_brand_kpis",
        "dynamisia://creator/diary" => "dynamisia_list_diary_items",
        "dynamisia://creator/opportunities" => "dynamisia_list_opportunities",
        "dynamisia://creator/kpis" => "dynamisia_list_creator_kpis",
        _ => {
            return jsonrpc_err(
                rpc_id,
                -32004,
                "Resource URI not found",
                "resource_not_found",
                None,
            );
        }
    };

    let result = dispatch_mcp_tool(st, &empty_headers, session, tool_name, &empty_args).await;
    if result
        .get("isError")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
    {
        let err_code = result
            .pointer("/structuredContent/error_code")
            .and_then(|v| v.as_str())
            .unwrap_or("access_denied");
        let role_req = result
            .pointer("/structuredContent/role_required")
            .and_then(|v| v.as_str());
        let msg = result
            .pointer("/structuredContent/message")
            .and_then(|v| v.as_str())
            .unwrap_or("Access denied for requested resource");
        return jsonrpc_err(rpc_id, -32003, msg, err_code, role_req);
    }

    let text = result
        .pointer("/content/0/text")
        .and_then(|v| v.as_str())
        .unwrap_or("{}")
        .to_string();
    jsonrpc_ok(
        rpc_id,
        json!({
            "contents": [
                {
                    "uri": uri,
                    "mimeType": "application/json",
                    "text": text
                }
            ]
        }),
    )
}

fn arg_str<'a>(args: &'a Value, key: &str) -> Option<&'a str> {
    args.get(key)
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

fn arg_uuid(args: &Value, key: &str) -> Option<Uuid> {
    arg_str(args, key).and_then(|s| Uuid::parse_str(s).ok())
}

fn is_write_blocked(headers: &HeaderMap, session: &CustomerSessionView) -> bool {
    session.impersonation.is_some()
        || headers
            .get("x-impersonation-id")
            .and_then(|v| v.to_str().ok())
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false)
}

async fn resolve_brand_workspace_for_mcp(
    st: &ApiState,
    session: &CustomerSessionView,
    args: &Value,
) -> Result<(Uuid, String), Value> {
    let pool = &st.services.db.primary;
    let requested = arg_uuid(args, "workspace_id");
    match brand_agency_routes::resolve_accessible_workspace(pool, session, requested).await {
        Ok(pair) => Ok(pair),
        Err(_) => Err(mcp_tool_err(
            "workspace_access_required",
            "No authorized Brand or Agency workspace is available for this session.",
            Some("brand_or_agency"),
        )),
    }
}

async fn dispatch_mcp_tool(
    st: &ApiState,
    headers: &HeaderMap,
    session: &CustomerSessionView,
    name: &str,
    args: &Value,
) -> Value {
    let Some(spec) = all_mcp_tools().into_iter().find(|t| t.name == name) else {
        return mcp_tool_err("unknown_tool", &format!("Tool '{}' is not registered", name), None);
    };

    if let Err((err_code, role_req)) =
        tool_allowed_for_session(spec.scope, &session.account_type, session.creator_id.is_some())
    {
        return mcp_tool_err(
            err_code,
            "Your account role is not authorized to invoke this tool.",
            Some(role_req),
        );
    }

    let pool = &st.services.db.primary;

    match name {
        "dynamisia_list_campaigns" => {
            let (wid, role) = match resolve_brand_workspace_for_mcp(st, session, args).await {
                Ok(v) => v,
                Err(err_val) => return err_val,
            };
            let rows = match sqlx::query(
                "SELECT id, title, objective, objectives, target_niche, budget_per_creator_minor, \
                 currency, creator_slots, brand_fee_minor, status, published_at, created_at \
                 FROM campaigns WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 50",
            )
            .bind(wid)
            .fetch_all(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => {
                    return mcp_tool_err("query_failed", "Could not load workspace campaigns.", None);
                }
            };
            let items: Vec<Value> = rows
                .into_iter()
                .map(|r| {
                    let obj: String = r.get("objective");
                    let objs_raw: Vec<String> = r.get("objectives");
                    let (_, objectives) =
                        v4_routes::normalize_campaign_objectives(&obj, Some(objs_raw));
                    let slots: i32 = r.get("creator_slots");
                    let stored_fee: i64 = r.get("brand_fee_minor");
                    let fee = stored_fee.max(v4_routes::calculate_brand_fee_minor(slots));
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "title": r.get::<String, _>("title"),
                        "objective": obj,
                        "objectives": objectives,
                        "target_niche": r.get::<String, _>("target_niche"),
                        "budget_per_creator_minor": r.get::<i64, _>("budget_per_creator_minor"),
                        "currency": r.get::<String, _>("currency").trim(),
                        "creator_slots": slots,
                        "brand_fee_minor": fee,
                        "status": r.get::<String, _>("status"),
                        "published_at": r.get::<Option<DateTime<Utc>>, _>("published_at"),
                    })
                })
                .collect();
            mcp_tool_ok(json!({
                "workspace_id": wid,
                "effective_role": role,
                "campaigns": items,
            }))
        }

        "dynamisia_get_campaign_brief" => {
            let Some(camp_id) = arg_uuid(args, "campaign_id") else {
                return mcp_tool_err("invalid_params", "Valid campaign_id UUID is required.", None);
            };
            let (wid, _) = match resolve_brand_workspace_for_mcp(st, session, args).await {
                Ok(v) => v,
                Err(err_val) => return err_val,
            };
            let row = match sqlx::query(
                "SELECT c.id, c.title, c.objective, c.objectives, c.target_niche, c.creator_slots, \
                 c.revisions_included, c.usage_rights, c.usage_rights_term, c.formats, c.delivery_type, \
                 c.languages, c.countries, c.brand_fee_minor, c.status, \
                 bv.sections AS brief_sections, bv.version_no AS brief_version_no \
                 FROM campaigns c \
                 LEFT JOIN LATERAL (SELECT sections, version_no FROM brief_versions b WHERE b.campaign_id = c.id ORDER BY b.version_no DESC LIMIT 1) bv ON true \
                 WHERE c.id = $1 AND c.workspace_id = $2",
            )
            .bind(camp_id)
            .bind(wid)
            .fetch_optional(pool)
            .await
            {
                Ok(Some(r)) => r,
                Ok(None) => {
                    return mcp_tool_err(
                        "campaign_not_found",
                        "Campaign was not found in your authorized workspace.",
                        None,
                    );
                }
                Err(_) => {
                    return mcp_tool_err("query_failed", "Could not load campaign brief.", None);
                }
            };
            let title: String = row.get("title");
            let obj: String = row.get("objective");
            let objs_raw: Vec<String> = row.get("objectives");
            let (_, objectives) = v4_routes::normalize_campaign_objectives(&obj, Some(objs_raw));
            let niche: String = row.get("target_niche");
            let slots: i32 = row.get("creator_slots");
            let revs: i32 = row.get("revisions_included");
            let rights: Vec<String> = row.get("usage_rights");
            let term: String = row.get("usage_rights_term");
            let formats: Vec<String> = row.get("formats");
            let delivery_type: String = row.get("delivery_type");
            let languages: Vec<String> = row.get("languages");
            let countries: Vec<String> = row.get("countries");
            let raw_brief: Option<Value> = row.get("brief_sections");
            let synth_input = v4_routes::BriefSynthInput {
                title: &title,
                objective: &obj,
                objectives: &objectives,
                target_niche: &niche,
                creator_slots: slots,
                revisions_included: revs,
                usage_rights: &rights,
                usage_rights_term: &term,
                formats: &formats,
                delivery_type: &delivery_type,
                languages: &languages,
                countries: &countries,
            };
            let brief_sections = if v4_routes::is_empty_brief_sections(&raw_brief) {
                v4_routes::synthesize_brief_sections(&synth_input, None)
            } else {
                v4_routes::synthesize_brief_sections(&synth_input, raw_brief.as_ref())
            };
            mcp_tool_ok(json!({
                "campaign_id": camp_id,
                "workspace_id": wid,
                "title": title,
                "objective": obj,
                "objectives": objectives,
                "target_niche": niche,
                "creator_slots": slots,
                "brand_fee_minor": row.get::<i64, _>("brand_fee_minor").max(v4_routes::calculate_brand_fee_minor(slots)),
                "status": row.get::<String, _>("status"),
                "brief_version_no": row.get::<Option<i32>, _>("brief_version_no").unwrap_or(1),
                "brief_sections": brief_sections,
            }))
        }

        "dynamisia_list_brand_brain" => {
            let (wid, _) = match resolve_brand_workspace_for_mcp(st, session, args).await {
                Ok(v) => v,
                Err(err_val) => return err_val,
            };
            let status_filter = arg_str(args, "status").map(|s| s.to_ascii_lowercase());
            let rows = match sqlx::query(
                "SELECT id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, \
                 uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at \
                 FROM dynabrain_items WHERE workspace_id = $1 AND owner_type = 'brand' \
                 ORDER BY updated_at DESC, created_at DESC LIMIT 100",
            )
            .bind(wid)
            .fetch_all(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => {
                    return mcp_tool_err("query_failed", "Could not load Brand Brain items.", None);
                }
            };
            let items: Vec<Value> = rows
                .iter()
                .map(v3_routes::dynabrain_row_to_json)
                .filter(|item| match &status_filter {
                    Some(sf) => item.get("status").and_then(|v| v.as_str()) == Some(sf.as_str()),
                    None => true,
                })
                .collect();
            mcp_tool_ok(json!({
                "workspace_id": wid,
                "items": items,
            }))
        }

        "dynamisia_create_brand_brain_item" => {
            if is_write_blocked(headers, session) {
                return mcp_tool_err(
                    "impersonation_read_only",
                    "View-as preview sessions are read-only and cannot create Brand Brain items.",
                    None,
                );
            }
            let (wid, role) = match resolve_brand_workspace_for_mcp(st, session, args).await {
                Ok(v) => v,
                Err(err_val) => return err_val,
            };
            if !v3_routes::can_upload_brand_files(&role) {
                return mcp_tool_err(
                    "insufficient_workspace_role",
                    "Your workspace role cannot create Brand Brain items.",
                    Some("owner_admin_or_manager"),
                );
            }
            let Some(title) = arg_str(args, "title") else {
                return mcp_tool_err("invalid_params", "title is required.", None);
            };
            let kind = arg_str(args, "item_kind")
                .map(|s| s.to_ascii_lowercase())
                .unwrap_or_else(|| "idea".into());
            if !matches!(
                kind.as_str(),
                "document"
                    | "link"
                    | "note"
                    | "guideline"
                    | "contact"
                    | "image"
                    | "idea"
                    | "campaign_concept"
                    | "metric"
            ) {
                return mcp_tool_err("invalid_params", "Unsupported item_kind.", None);
            }
            let status = arg_str(args, "status")
                .map(|s| s.to_ascii_lowercase())
                .filter(|s| {
                    matches!(
                        s.as_str(),
                        "pending" | "in_review" | "accepted" | "ready_for_campaign" | "archived"
                    )
                })
                .unwrap_or_else(|| "pending".into());
            let category = arg_str(args, "category_niche").unwrap_or("General");
            let content = arg_str(args, "content_or_url").unwrap_or("");
            let metrics = arg_str(args, "metrics_summary").unwrap_or("");
            let notes = arg_str(args, "notes_next_steps").unwrap_or("");

            let row = match sqlx::query(
                "INSERT INTO dynabrain_items \
                 (id, workspace_id, creator_id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, uploaded_by, category_niche, status, metrics_summary, notes_next_steps) \
                 VALUES ($1,$2,NULL,'brand',$3,$4,$5,'','',0,$6,$7,$8,$9,$10) \
                 RETURNING id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at",
            )
            .bind(new_uuid_v7())
            .bind(wid)
            .bind(&kind)
            .bind(title)
            .bind(content)
            .bind(session.user_id)
            .bind(category)
            .bind(&status)
            .bind(metrics)
            .bind(notes)
            .fetch_one(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => {
                    return mcp_tool_err("write_failed", "Could not create Brand Brain item.", None);
                }
            };
            mcp_tool_ok(v3_routes::dynabrain_row_to_json(&row))
        }

        "dynamisia_accept_brand_brain_item" => {
            if is_write_blocked(headers, session) {
                return mcp_tool_err(
                    "impersonation_read_only",
                    "View-as preview sessions are read-only.",
                    None,
                );
            }
            let Some(item_id) = arg_uuid(args, "item_id") else {
                return mcp_tool_err("invalid_params", "Valid item_id UUID is required.", None);
            };
            let (wid, role) = match resolve_brand_workspace_for_mcp(st, session, args).await {
                Ok(v) => v,
                Err(err_val) => return err_val,
            };
            if !v3_routes::can_upload_brand_files(&role) {
                return mcp_tool_err(
                    "insufficient_workspace_role",
                    "Your workspace role cannot accept Brand Brain items.",
                    Some("owner_admin_or_manager"),
                );
            }
            let cur_status: Option<String> = sqlx::query_scalar(
                "SELECT status FROM dynabrain_items WHERE id = $1 AND workspace_id = $2 AND owner_type = 'brand'",
            )
            .bind(item_id)
            .bind(wid)
            .fetch_optional(pool)
            .await
            .unwrap_or(None);

            let Some(cur) = cur_status else {
                return mcp_tool_err(
                    "item_not_found",
                    "Brand Brain item was not found in your authorized workspace.",
                    None,
                );
            };
            let next = match arg_str(args, "target_status") {
                Some(s) if matches!(s, "accepted" | "ready_for_campaign") => s.to_string(),
                _ => v4_routes::next_dynabrain_accept_status(&cur).to_string(),
            };
            let row = match sqlx::query(
                "UPDATE dynabrain_items SET status = $1, updated_at = now() \
                 WHERE id = $2 AND workspace_id = $3 AND owner_type = 'brand' \
                 RETURNING id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at",
            )
            .bind(&next)
            .bind(item_id)
            .bind(wid)
            .fetch_one(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => {
                    return mcp_tool_err("write_failed", "Could not update Brand Brain item status.", None);
                }
            };
            mcp_tool_ok(v3_routes::dynabrain_row_to_json(&row))
        }

        "dynamisia_list_brand_kpis" => {
            let (wid, _) = match resolve_brand_workspace_for_mcp(st, session, args).await {
                Ok(v) => v,
                Err(err_val) => return err_val,
            };
            let rows = match sqlx::query(
                "SELECT id, title, kpi_name, baseline_value::float8 AS baseline_value, \
                 target_value::float8 AS target_value, current_value::float8 AS current_value, \
                 checklist, deadline, status \
                 FROM goals WHERE workspace_id = $1 ORDER BY deadline ASC LIMIT 50",
            )
            .bind(wid)
            .fetch_all(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => return mcp_tool_err("query_failed", "Could not load Brand KPIs.", None),
            };
            let kpis: Vec<Value> = rows
                .into_iter()
                .map(|r| {
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "title": r.get::<String, _>("title"),
                        "kpi_name": r.get::<String, _>("kpi_name"),
                        "baseline_value": r.get::<f64, _>("baseline_value"),
                        "current_value": r.get::<f64, _>("current_value"),
                        "target_value": r.get::<f64, _>("target_value"),
                        "checklist": r.get::<Value, _>("checklist"),
                        "deadline": r.get::<NaiveDate, _>("deadline"),
                        "status": r.get::<String, _>("status"),
                    })
                })
                .collect();
            mcp_tool_ok(json!({
                "workspace_id": wid,
                "kpis": kpis,
            }))
        }

        "dynamisia_list_diary_items" => {
            let Some(creator_id) = session.creator_id else {
                return mcp_tool_err("role_not_permitted", "Creator session required.", Some("creator"));
            };
            let kind_filter = arg_str(args, "item_kind").map(|s| s.to_ascii_lowercase());
            let rows = match sqlx::query(
                "SELECT id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
                 file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, alert_completed, \
                 is_private, created_at, updated_at \
                 FROM creator_diary_items WHERE creator_id = $1 \
                 ORDER BY position_order ASC, created_at DESC LIMIT 200",
            )
            .bind(creator_id)
            .fetch_all(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => return mcp_tool_err("query_failed", "Could not load private Creator Diary.", None),
            };
            let items: Vec<Value> = rows
                .iter()
                .map(v4_routes::diary_row_to_json)
                .filter(|item| match &kind_filter {
                    Some(kf) => item.get("item_kind").and_then(|v| v.as_str()) == Some(kf.as_str()),
                    None => true,
                })
                .collect();
            mcp_tool_ok(json!({
                "privacy": "strictly_private_to_authenticated_creator",
                "items": items,
            }))
        }

        "dynamisia_create_diary_item" => {
            if is_write_blocked(headers, session) {
                return mcp_tool_err(
                    "impersonation_read_only",
                    "View-as preview sessions cannot modify private Creator Diary items.",
                    None,
                );
            }
            let Some(creator_id) = session.creator_id else {
                return mcp_tool_err("role_not_permitted", "Creator session required.", Some("creator"));
            };
            let Some(title) = arg_str(args, "title") else {
                return mcp_tool_err("invalid_params", "title is required.", None);
            };
            let kind = arg_str(args, "item_kind")
                .map(|s| s.to_ascii_lowercase())
                .unwrap_or_else(|| "note".into());
            if !matches!(
                kind.as_str(),
                "note" | "post_it" | "idea" | "link" | "image" | "pdf" | "video" | "audio" | "media"
            ) {
                return mcp_tool_err("invalid_params", "Unsupported diary item_kind.", None);
            }
            let file_name = arg_str(args, "file_name").unwrap_or("");
            let lower_f = file_name.to_ascii_lowercase();
            if lower_f.ends_with(".svg") || lower_f.ends_with(".html") || lower_f.ends_with(".htm") {
                return mcp_tool_err("forbidden_file_type", "SVG and HTML files are forbidden.", None);
            }
            let row = match sqlx::query(
                "INSERT INTO creator_diary_items \
                 (id, creator_id, item_kind, title, body, color_hex, media_url, file_name, mime_type, is_private) \
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true) \
                 RETURNING id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
                           file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, \
                           alert_completed, is_private, created_at, updated_at",
            )
            .bind(new_uuid_v7())
            .bind(creator_id)
            .bind(&kind)
            .bind(title)
            .bind(arg_str(args, "body").unwrap_or(""))
            .bind(arg_str(args, "color_hex").unwrap_or("#FEF3C7"))
            .bind(arg_str(args, "media_url").unwrap_or(""))
            .bind(file_name)
            .bind(arg_str(args, "mime_type").unwrap_or(""))
            .fetch_one(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => return mcp_tool_err("write_failed", "Could not create Diary item.", None),
            };
            mcp_tool_ok(v4_routes::diary_row_to_json(&row))
        }

        "dynamisia_create_diary_calendar_alert" => {
            if is_write_blocked(headers, session) {
                return mcp_tool_err(
                    "impersonation_read_only",
                    "View-as preview sessions cannot create Diary calendar alerts.",
                    None,
                );
            }
            let Some(creator_id) = session.creator_id else {
                return mcp_tool_err("role_not_permitted", "Creator session required.", Some("creator"));
            };
            let Some(alert_raw) = arg_str(args, "calendar_alert_at") else {
                return mcp_tool_err("invalid_params", "calendar_alert_at is required.", None);
            };
            let Some(alert_dt) = v4_routes::parse_flexible_datetime(alert_raw) else {
                return mcp_tool_err(
                    "invalid_params",
                    "calendar_alert_at must be an ISO-8601 timestamp or YYYY-MM-DD date.",
                    None,
                );
            };
            let cat = arg_str(args, "calendar_category")
                .map(|s| s.to_ascii_lowercase())
                .unwrap_or_else(|| "diary_alert".into());

            if let Some(existing_id) = arg_uuid(args, "item_id") {
                let row = match sqlx::query(
                    "UPDATE creator_diary_items \
                     SET calendar_alert_at = $1, calendar_category = $2, alert_completed = false, updated_at = now() \
                     WHERE id = $3 AND creator_id = $4 \
                     RETURNING id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
                               file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, \
                               alert_completed, is_private, created_at, updated_at",
                )
                .bind(alert_dt)
                .bind(&cat)
                .bind(existing_id)
                .bind(creator_id)
                .fetch_optional(pool)
                .await
                {
                    Ok(Some(r)) => r,
                    Ok(None) => {
                        return mcp_tool_err(
                            "diary_item_not_found",
                            "Diary item was not found in your private Diary.",
                            None,
                        );
                    }
                    Err(_) => {
                        return mcp_tool_err("write_failed", "Could not update calendar alert.", None);
                    }
                };
                return mcp_tool_ok(v4_routes::diary_row_to_json(&row));
            }

            let Some(title) = arg_str(args, "title") else {
                return mcp_tool_err(
                    "invalid_params",
                    "title is required when creating a new calendar alert.",
                    None,
                );
            };
            let row = match sqlx::query(
                "INSERT INTO creator_diary_items \
                 (id, creator_id, item_kind, title, body, color_hex, calendar_alert_at, calendar_category, alert_completed, is_private) \
                 VALUES ($1,$2,'note',$3,$4,'#DBEAFE',$5,$6,false,true) \
                 RETURNING id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
                           file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, \
                           alert_completed, is_private, created_at, updated_at",
            )
            .bind(new_uuid_v7())
            .bind(creator_id)
            .bind(title)
            .bind(arg_str(args, "body").unwrap_or(""))
            .bind(alert_dt)
            .bind(&cat)
            .fetch_one(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => return mcp_tool_err("write_failed", "Could not create calendar alert.", None),
            };
            mcp_tool_ok(v4_routes::diary_row_to_json(&row))
        }

        "dynamisia_list_creator_kpis" => {
            let Some(creator_id) = session.creator_id else {
                return mcp_tool_err("role_not_permitted", "Creator session required.", Some("creator"));
            };
            let rows = match sqlx::query(
                "SELECT id, title, metric_label, current_value, target_value, deadline, status, checklist, history \
                 FROM creator_goals WHERE creator_id = $1 ORDER BY deadline ASC LIMIT 50",
            )
            .bind(creator_id)
            .fetch_all(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => return mcp_tool_err("query_failed", "Could not load Creator KPIs.", None),
            };
            let goals: Vec<Value> = rows
                .into_iter()
                .map(|r| {
                    json!({
                        "goal_id": r.get::<Uuid, _>("id"),
                        "title": r.get::<String, _>("title"),
                        "metric_label": r.get::<String, _>("metric_label"),
                        "current_value": r.get::<i32, _>("current_value"),
                        "target_value": r.get::<i32, _>("target_value"),
                        "deadline": r.get::<NaiveDate, _>("deadline"),
                        "status": r.get::<String, _>("status"),
                        "checklist": r.get::<Value, _>("checklist"),
                        "history": r.get::<Value, _>("history"),
                    })
                })
                .collect();
            mcp_tool_ok(json!({ "kpis": goals }))
        }

        "dynamisia_list_opportunities" => {
            let niche_filter = arg_str(args, "niche").map(|s| s.to_ascii_lowercase());
            let rows = match sqlx::query(
                "SELECT c.id, c.title, c.objective, c.objectives, c.target_niche, \
                 c.budget_per_creator_minor, c.currency, c.creator_slots, c.revisions_included, \
                 c.usage_rights, c.usage_rights_term, c.formats, c.delivery_type, c.languages, c.countries, \
                 w.name AS workspace_name, bv.sections AS brief_sections \
                 FROM campaigns c \
                 JOIN workspaces w ON w.id = c.workspace_id \
                 LEFT JOIN LATERAL (SELECT sections FROM brief_versions b WHERE b.campaign_id = c.id ORDER BY b.version_no DESC LIMIT 1) bv ON true \
                 WHERE c.status = 'open_for_applications' ORDER BY c.published_at DESC LIMIT 30",
            )
            .fetch_all(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => return mcp_tool_err("query_failed", "Could not load open opportunities.", None),
            };
            let items: Vec<Value> = rows
                .into_iter()
                .filter(|r| match &niche_filter {
                    Some(nf) => r
                        .get::<String, _>("target_niche")
                        .to_ascii_lowercase()
                        .contains(nf),
                    None => true,
                })
                .map(|r| {
                    let title: String = r.get("title");
                    let obj: String = r.get("objective");
                    let objs_raw: Vec<String> = r.get("objectives");
                    let (_, objectives) =
                        v4_routes::normalize_campaign_objectives(&obj, Some(objs_raw));
                    let niche: String = r.get("target_niche");
                    let budget: i64 = r.get("budget_per_creator_minor");
                    let slots: i32 = r.get("creator_slots");
                    let revs: i32 = r.get("revisions_included");
                    let rights: Vec<String> = r.get("usage_rights");
                    let term: String = r.get("usage_rights_term");
                    let formats: Vec<String> = r.get("formats");
                    let delivery_type: String = r.get("delivery_type");
                    let languages: Vec<String> = r.get("languages");
                    let countries: Vec<String> = r.get("countries");
                    let raw_brief: Option<Value> = r.get("brief_sections");
                    let synth_input = v4_routes::BriefSynthInput {
                        title: &title,
                        objective: &obj,
                        objectives: &objectives,
                        target_niche: &niche,
                        creator_slots: slots,
                        revisions_included: revs,
                        usage_rights: &rights,
                        usage_rights_term: &term,
                        formats: &formats,
                        delivery_type: &delivery_type,
                        languages: &languages,
                        countries: &countries,
                    };
                    let brief_sections = if v4_routes::is_empty_brief_sections(&raw_brief) {
                        v4_routes::synthesize_brief_sections(&synth_input, None)
                    } else {
                        v4_routes::synthesize_brief_sections(&synth_input, raw_brief.as_ref())
                    };
                    json!({
                        "campaign_id": r.get::<Uuid, _>("id"),
                        "workspace_name": r.get::<String, _>("workspace_name"),
                        "title": title,
                        "objective": obj,
                        "objectives": objectives,
                        "target_niche": niche,
                        "creator_net_rounded_major": v3_routes::net_whole_major_from_gross_minor(budget),
                        "currency": r.get::<String, _>("currency").trim(),
                        "creator_slots": slots,
                        "brief_sections": brief_sections,
                    })
                })
                .collect();
            mcp_tool_ok(json!({ "opportunities": items }))
        }

        "dynamisia_list_community_posts" => {
            let niche_filter = arg_str(args, "niche_topic").map(|s| s.to_ascii_lowercase());
            let q_filter = arg_str(args, "query").map(|s| s.to_ascii_lowercase());
            let rows = match sqlx::query(
                "SELECT p.id, p.category, p.post_kind, p.niche_topic, p.hashtags, p.title, \
                 p.body_masked, cp.short_name AS author_name, p.created_at \
                 FROM community_posts p \
                 JOIN creator_profiles cp ON cp.id = p.author_creator_id \
                 WHERE p.link_moderation_status = 'approved' \
                 ORDER BY p.created_at DESC LIMIT 40",
            )
            .fetch_all(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => return mcp_tool_err("query_failed", "Could not load community posts.", None),
            };
            let posts: Vec<Value> = rows
                .into_iter()
                .filter(|r| {
                    let niche_ok = match &niche_filter {
                        Some(nf) => r
                            .get::<String, _>("niche_topic")
                            .to_ascii_lowercase()
                            .contains(nf),
                        None => true,
                    };
                    let q_ok = match &q_filter {
                        Some(qf) => {
                            let hay = format!(
                                "{} {} {}",
                                r.get::<String, _>("title"),
                                r.get::<String, _>("body_masked"),
                                r.get::<Vec<String>, _>("hashtags").join(" ")
                            )
                            .to_ascii_lowercase();
                            hay.contains(qf)
                        }
                        None => true,
                    };
                    niche_ok && q_ok
                })
                .map(|r| {
                    json!({
                        "post_id": r.get::<Uuid, _>("id"),
                        "category": r.get::<String, _>("category"),
                        "post_kind": r.get::<String, _>("post_kind"),
                        "niche_topic": r.get::<String, _>("niche_topic"),
                        "hashtags": r.get::<Vec<String>, _>("hashtags"),
                        "title": r.get::<String, _>("title"),
                        "body": r.get::<String, _>("body_masked"),
                        "author_name": r.get::<String, _>("author_name"),
                        "created_at": r.get::<DateTime<Utc>, _>("created_at"),
                    })
                })
                .collect();
            mcp_tool_ok(json!({ "posts": posts }))
        }

        "dynamisia_import_canva_asset" => {
            if is_write_blocked(headers, session) {
                return mcp_tool_err(
                    "impersonation_read_only",
                    "View-as preview sessions cannot import Canva assets.",
                    None,
                );
            }
            let Some(title) = arg_str(args, "title") else {
                return mcp_tool_err("invalid_params", "title is required.", None);
            };
            let Some(canva_url) = arg_str(args, "canva_url") else {
                return mcp_tool_err("invalid_params", "canva_url is required.", None);
            };
            if !validate_canva_import_url(canva_url) {
                return mcp_tool_err(
                    "invalid_canva_url",
                    "canva_url must be a valid https:// URL and cannot reference SVG or HTML assets.",
                    None,
                );
            }
            let target_space = arg_str(args, "target_space").map(|s| s.to_ascii_lowercase());
            let export_fmt = arg_str(args, "export_format")
                .map(|s| s.to_ascii_lowercase())
                .unwrap_or_else(|| "link".into());
            let design_id = arg_str(args, "design_id").unwrap_or("");
            let notes = arg_str(args, "notes").unwrap_or("");
            let combined_notes = if design_id.is_empty() {
                notes.to_string()
            } else if notes.is_empty() {
                format!("Canva design ID: {}", design_id)
            } else {
                format!("Canva design ID: {} | {}", design_id, notes)
            };

            if session.account_type == "brand_user" {
                if target_space.as_deref() == Some("creator_diary") {
                    return mcp_tool_err(
                        "diary_private_to_creator",
                        "Creator Diary is strictly private to individual creators and cannot be accessed by Brand or Agency sessions.",
                        Some("creator"),
                    );
                }
                let (wid, role) = match resolve_brand_workspace_for_mcp(st, session, args).await {
                    Ok(v) => v,
                    Err(err_val) => return err_val,
                };
                if !v3_routes::can_upload_brand_files(&role) {
                    return mcp_tool_err(
                        "insufficient_workspace_role",
                        "Your workspace role cannot import assets into Brand Brain.",
                        Some("owner_admin_or_manager"),
                    );
                }
                let item_kind = match export_fmt.as_str() {
                    "png" | "jpg" | "jpeg" | "webp" | "image" => "image",
                    "pdf" | "document" => "document",
                    _ => "link",
                };
                let category = arg_str(args, "category_niche").unwrap_or("Canva Creative");
                let row = match sqlx::query(
                    "INSERT INTO dynabrain_items \
                     (id, workspace_id, creator_id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, uploaded_by, category_niche, status, notes_next_steps) \
                     VALUES ($1,$2,NULL,'brand',$3,$4,$5,$6,$7,0,$8,$9,'in_review',$10) \
                     RETURNING id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at",
                )
                .bind(new_uuid_v7())
                .bind(wid)
                .bind(item_kind)
                .bind(title)
                .bind(canva_url)
                .bind(if design_id.is_empty() { "" } else { design_id })
                .bind(format!("canva/{}", export_fmt))
                .bind(session.user_id)
                .bind(category)
                .bind(&combined_notes)
                .fetch_one(pool)
                .await
                {
                    Ok(r) => r,
                    Err(_) => {
                        return mcp_tool_err(
                            "write_failed",
                            "Could not save Canva asset to Brand Brain.",
                            None,
                        );
                    }
                };
                return mcp_tool_ok(json!({
                    "imported_to": "brand_brain",
                    "workspace_id": wid,
                    "item": v3_routes::dynabrain_row_to_json(&row),
                }));
            }

            if let Some(creator_id) = session.creator_id {
                if target_space.as_deref() == Some("brand_brain") {
                    return mcp_tool_err(
                        "role_not_permitted",
                        "Creator sessions cannot write into Brand Brain workspaces.",
                        Some("brand_or_agency"),
                    );
                }
                let item_kind = match export_fmt.as_str() {
                    "png" | "jpg" | "jpeg" | "webp" | "image" => "image",
                    "pdf" => "pdf",
                    "mp4" | "mov" | "video" => "video",
                    "mp3" | "wav" | "audio" => "audio",
                    _ => "link",
                };
                let row = match sqlx::query(
                    "INSERT INTO creator_diary_items \
                     (id, creator_id, item_kind, title, body, color_hex, media_url, file_name, mime_type, is_private) \
                     VALUES ($1,$2,$3,$4,$5,'#E0E7FF',$6,$7,$8,true) \
                     RETURNING id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
                               file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, \
                               alert_completed, is_private, created_at, updated_at",
                )
                .bind(new_uuid_v7())
                .bind(creator_id)
                .bind(item_kind)
                .bind(title)
                .bind(&combined_notes)
                .bind(canva_url)
                .bind(if design_id.is_empty() { "" } else { design_id })
                .bind(format!("canva/{}", export_fmt))
                .fetch_one(pool)
                .await
                {
                    Ok(r) => r,
                    Err(_) => {
                        return mcp_tool_err(
                            "write_failed",
                            "Could not save Canva asset to Creator Diary.",
                            None,
                        );
                    }
                };
                return mcp_tool_ok(json!({
                    "imported_to": "creator_diary",
                    "privacy": "strictly_private_to_authenticated_creator",
                    "item": v4_routes::diary_row_to_json(&row),
                }));
            }

            mcp_tool_err(
                "role_not_permitted",
                "Authenticated Brand, Agency, or Creator session required.",
                Some("brand_agency_or_creator"),
            )
        }

        "get_brand_brain" => {
            let (wid, role) = match resolve_brand_workspace_for_mcp(st, session, args).await {
                Ok(v) => v,
                Err(err_val) => return err_val,
            };
            let pos_row = sqlx::query(
                "SELECT positioning_statement, product_summary, target_audience \
                 FROM brand_monthly_budgets WHERE workspace_id = $1",
            )
            .bind(wid)
            .fetch_optional(pool)
            .await
            .ok()
            .flatten();

            let (positioning, product_summary, target_audience) = match pos_row {
                Some(r) => (
                    r.get::<String, _>("positioning_statement"),
                    r.get::<String, _>("product_summary"),
                    r.get::<String, _>("target_audience"),
                ),
                None => (String::new(), String::new(), String::new()),
            };

            let item_rows = sqlx::query(
                "SELECT id, owner_type, item_kind, title, content_or_url, file_name, mime_type, size_bytes, \
                 uploaded_by, category_niche, status, metrics_summary, notes_next_steps, created_at, updated_at \
                 FROM dynabrain_items WHERE workspace_id = $1 AND owner_type = 'brand' \
                 ORDER BY updated_at DESC, created_at DESC LIMIT 100",
            )
            .bind(wid)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let items: Vec<Value> = item_rows
                .iter()
                .map(v3_routes::dynabrain_row_to_json)
                .collect();

            let enrich_rows = sqlx::query(
                "SELECT id, platform, handle_or_url, resolved_url, title, summary, positioning_draft, fetched_at \
                 FROM public_link_enrichments WHERE entity_type = 'brand' AND entity_id = $1 \
                 ORDER BY updated_at DESC LIMIT 30",
            )
            .bind(wid)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let enrichments: Vec<Value> = enrich_rows
                .into_iter()
                .map(|r| {
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "platform": r.get::<String, _>("platform"),
                        "handle_or_url": r.get::<String, _>("handle_or_url"),
                        "resolved_url": r.get::<String, _>("resolved_url"),
                        "title": r.get::<Option<String>, _>("title"),
                        "summary": r.get::<String, _>("summary"),
                        "positioning_draft": r.get::<Option<String>, _>("positioning_draft"),
                        "fetched_at": r.get::<DateTime<Utc>, _>("fetched_at"),
                    })
                })
                .collect();

            mcp_tool_ok(json!({
                "workspace_id": wid,
                "effective_role": role,
                "positioning_statement": positioning,
                "product_summary": product_summary,
                "target_audience": target_audience,
                "enrichments": enrichments,
                "items": items,
            }))
        }

        "update_brand_brain" => {
            if is_write_blocked(headers, session) {
                return mcp_tool_err(
                    "impersonation_read_only",
                    "View-as preview sessions cannot modify Brand Brain.",
                    None,
                );
            }
            let (wid, role) = match resolve_brand_workspace_for_mcp(st, session, args).await {
                Ok(v) => v,
                Err(err_val) => return err_val,
            };
            if !v3_routes::can_upload_brand_files(&role) {
                return mcp_tool_err(
                    "insufficient_workspace_role",
                    "Your workspace role cannot update Brand Brain.",
                    Some("owner_admin_or_manager"),
                );
            }
            let pos = arg_str(args, "positioning_statement");
            let prod = arg_str(args, "product_summary");
            let aud = arg_str(args, "target_audience");

            if pos.is_some() || prod.is_some() || aud.is_some() {
                let ws_name: String = sqlx::query_scalar("SELECT name FROM workspaces WHERE id = $1")
                    .bind(wid)
                    .fetch_optional(pool)
                    .await
                    .ok()
                    .flatten()
                    .unwrap_or_else(|| "Brand".to_string());
                let _ = sqlx::query(
                    "INSERT INTO brand_monthly_budgets \
                     (workspace_id, legal_entity_name, positioning_statement, product_summary, target_audience, updated_at) \
                     VALUES ($1,$2,$3,$4,$5,now()) \
                     ON CONFLICT (workspace_id) DO UPDATE \
                     SET positioning_statement = COALESCE($6, brand_monthly_budgets.positioning_statement), \
                         product_summary = COALESCE($7, brand_monthly_budgets.product_summary), \
                         target_audience = COALESCE($8, brand_monthly_budgets.target_audience), \
                         updated_at = now()",
                )
                .bind(wid)
                .bind(&ws_name)
                .bind(pos.unwrap_or(""))
                .bind(prod.unwrap_or(""))
                .bind(aud.unwrap_or(""))
                .bind(pos)
                .bind(prod)
                .bind(aud)
                .execute(pool)
                .await;
            }

            let mut created_note_id: Option<Uuid> = None;
            if let Some(note_content) = arg_str(args, "note_content") {
                let note_id = new_uuid_v7();
                let note_title = arg_str(args, "note_title").unwrap_or("MCP Brand Brain Note");
                let _ = sqlx::query(
                    "INSERT INTO dynabrain_items \
                     (id, workspace_id, owner_type, item_kind, title, content_or_url, category_niche, status, uploaded_by) \
                     VALUES ($1,$2,'brand','note',$3,$4,'Brand Intelligence','accepted',$5)",
                )
                .bind(note_id)
                .bind(wid)
                .bind(note_title)
                .bind(note_content)
                .bind(session.user_id)
                .execute(pool)
                .await;
                created_note_id = Some(note_id);
            }

            mcp_tool_ok(json!({
                "workspace_id": wid,
                "updated": true,
                "positioning_statement": pos,
                "product_summary": prod,
                "target_audience": aud,
                "created_note_id": created_note_id,
            }))
        }

        "get_creator_diary" => {
            let Some(creator_id) = session.creator_id else {
                return mcp_tool_err("role_not_permitted", "Creator session required.", Some("creator"));
            };
            let kind_filter = arg_str(args, "item_kind");
            let rows = sqlx::query(
                "SELECT id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
                 file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, \
                 alert_completed, is_private, created_at, updated_at \
                 FROM creator_diary_items \
                 WHERE creator_id = $1 AND ($2::text IS NULL OR item_kind = $2) \
                 ORDER BY position_order ASC, created_at DESC LIMIT 100",
            )
            .bind(creator_id)
            .bind(kind_filter)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let entries: Vec<Value> = rows.iter().map(v4_routes::diary_row_to_json).collect();

            let enrich_rows = sqlx::query(
                "SELECT id, platform, handle_or_url, resolved_url, title, summary, fetched_at \
                 FROM public_link_enrichments WHERE entity_type = 'creator' AND entity_id = $1 \
                 ORDER BY updated_at DESC LIMIT 30",
            )
            .bind(creator_id)
            .fetch_all(pool)
            .await
            .unwrap_or_default();
            let enrichments: Vec<Value> = enrich_rows
                .into_iter()
                .map(|r| {
                    json!({
                        "id": r.get::<Uuid, _>("id"),
                        "platform": r.get::<String, _>("platform"),
                        "handle_or_url": r.get::<String, _>("handle_or_url"),
                        "resolved_url": r.get::<String, _>("resolved_url"),
                        "title": r.get::<Option<String>, _>("title"),
                        "summary": r.get::<String, _>("summary"),
                        "fetched_at": r.get::<DateTime<Utc>, _>("fetched_at"),
                    })
                })
                .collect();

            mcp_tool_ok(json!({
                "creator_id": creator_id,
                "privacy": "strictly_private_to_authenticated_creator",
                "entries": entries,
                "enrichments": enrichments,
            }))
        }

        "add_creator_diary_entry" => {
            if is_write_blocked(headers, session) {
                return mcp_tool_err(
                    "impersonation_read_only",
                    "View-as preview sessions cannot add Creator Diary entries.",
                    None,
                );
            }
            let Some(creator_id) = session.creator_id else {
                return mcp_tool_err("role_not_permitted", "Creator session required.", Some("creator"));
            };
            let Some(title) = arg_str(args, "title") else {
                return mcp_tool_err("invalid_params", "title is required.", None);
            };
            let item_kind = arg_str(args, "item_kind").unwrap_or("note");
            let body = arg_str(args, "body").unwrap_or("");
            let color_hex = arg_str(args, "color_hex").unwrap_or("#FEF3C7");

            let row = match sqlx::query(
                "INSERT INTO creator_diary_items \
                 (id, creator_id, item_kind, title, body, color_hex, is_private) \
                 VALUES ($1,$2,$3,$4,$5,$6,true) \
                 RETURNING id, creator_id, item_kind, title, body, color_hex, position_order, media_url, \
                           file_name, mime_type, size_bytes, calendar_alert_at, calendar_category, \
                           alert_completed, is_private, created_at, updated_at",
            )
            .bind(new_uuid_v7())
            .bind(creator_id)
            .bind(item_kind)
            .bind(title)
            .bind(body)
            .bind(color_hex)
            .fetch_one(pool)
            .await
            {
                Ok(r) => r,
                Err(_) => {
                    return mcp_tool_err(
                        "write_failed",
                        "Could not add Creator Diary entry.",
                        None,
                    );
                }
            };
            mcp_tool_ok(json!({
                "creator_id": creator_id,
                "privacy": "strictly_private_to_authenticated_creator",
                "entry": v4_routes::diary_row_to_json(&row),
            }))
        }

        "generate_review_packet" => {
            let fmt = arg_str(args, "format").unwrap_or("md");
            let wid_opt = arg_str(args, "workspace_id").and_then(|s| Uuid::parse_str(s).ok());
            match v8_integrations_routes::build_review_packet_for_session(
                pool,
                session,
                wid_opt,
                Some(fmt),
            )
            .await
            {
                Ok(packet) => {
                    let mut download_url =
                        format!("/api/v1/mcp/review-packet?format={}", packet.format);
                    if let Some(wid) = wid_opt.or(session.workspace_id) {
                        download_url.push_str(&format!("&workspace_id={}", wid));
                    }
                    mcp_tool_ok(json!({
                        "format": packet.format,
                        "filename": packet.filename,
                        "content_type": packet.content_type,
                        "download_url": download_url,
                        "summary": packet.summary,
                        "content": packet.content,
                    }))
                }
                Err(e) => mcp_tool_err(e.code(), &e.to_string(), None),
            }
        }

        "prepare_google_calendar_event" => {
            let Some(title) = arg_str(args, "title") else {
                return mcp_tool_err("invalid_params", "title is required.", None);
            };
            let Some(start_iso) = arg_str(args, "start_iso") else {
                return mcp_tool_err("invalid_params", "start_iso is required.", None);
            };
            let end_iso = arg_str(args, "end_iso");
            let notes = arg_str(args, "notes").unwrap_or("");
            let attendees: Vec<String> = args
                .get("attendees")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|x| x.as_str().map(str::trim))
                        .filter(|s| !s.is_empty())
                        .map(str::to_string)
                        .collect()
                })
                .unwrap_or_default();

            let (gcal_url, ics_preview, norm_start, norm_end) =
                v8_integrations_routes::build_google_calendar_artifacts(
                    new_uuid_v7(),
                    title,
                    start_iso,
                    end_iso,
                    &attendees,
                    notes,
                );

            mcp_tool_ok(json!({
                "requires_user_confirmation": true,
                "action_endpoint": "/api/v1/integrations/google-calendar/events",
                "preview": {
                    "title": title,
                    "start_iso": norm_start,
                    "end_iso": norm_end,
                    "attendees": attendees,
                    "notes": notes,
                    "confirmed": false,
                },
                "google_calendar_url": gcal_url,
                "ics_preview": ics_preview,
            }))
        }

        "prepare_gmail_draft" => {
            let Some(to) = arg_str(args, "to") else {
                return mcp_tool_err("invalid_params", "to is required.", None);
            };
            let Some(subject) = arg_str(args, "subject") else {
                return mcp_tool_err("invalid_params", "subject is required.", None);
            };
            let Some(body) = arg_str(args, "body") else {
                return mcp_tool_err("invalid_params", "body is required.", None);
            };

            mcp_tool_ok(json!({
                "requires_user_confirmation": true,
                "action_endpoint": "/api/v1/integrations/gmail/send",
                "preview": {
                    "to": to,
                    "subject": subject,
                    "body": body,
                    "confirmed": false,
                }
            }))
        }

        _ => mcp_tool_err("unknown_tool", "Requested tool is not available.", None),
    }
}

pub(crate) fn validate_canva_import_url(url: &str) -> bool {
    let trimmed = url.trim();
    let lower = trimmed.to_ascii_lowercase();
    if !lower.starts_with("https://") {
        return false;
    }
    if lower.ends_with(".svg") || lower.ends_with(".html") || lower.ends_with(".htm") {
        return false;
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mcp_manifest_has_expected_protocol_server_info_and_privacy_model() {
        let manifest = build_mcp_manifest();
        assert_eq!(manifest["protocolVersion"].as_str(), Some("2024-11-05"));
        assert_eq!(manifest["serverInfo"]["name"].as_str(), Some("dynamisia-mcp"));
        assert_eq!(manifest["serverInfo"]["version"].as_str(), Some("1.6.0"));
        assert_eq!(
            manifest["privacy_model"]["creator_diary_strictly_private"].as_bool(),
            Some(true)
        );
        assert_eq!(
            manifest["privacy_model"]["diary_submission_attachment_blocked"].as_bool(),
            Some(true)
        );
        let tools = manifest["tools"].as_array().unwrap();
        assert!(tools.len() >= 13);
    }

    #[test]
    fn mcp_role_scoping_strictly_isolates_brand_and_creator_diary_tools() {
        let brand_tools = tools_for_session("brand_user", false);
        let brand_names: Vec<&str> = brand_tools
            .iter()
            .filter_map(|t| t["name"].as_str())
            .collect();
        assert!(brand_names.contains(&"dynamisia_list_campaigns"));
        assert!(brand_names.contains(&"dynamisia_list_brand_brain"));
        assert!(brand_names.contains(&"dynamisia_accept_brand_brain_item"));
        assert!(brand_names.contains(&"dynamisia_import_canva_asset"));
        assert!(brand_names.contains(&"generate_review_packet"));
        assert!(brand_names.contains(&"prepare_google_calendar_event"));
        assert!(brand_names.contains(&"prepare_gmail_draft"));
        assert!(!brand_names.contains(&"dynamisia_list_diary_items"));
        assert!(!brand_names.contains(&"dynamisia_create_diary_item"));
        assert!(!brand_names.contains(&"dynamisia_create_diary_calendar_alert"));

        let creator_tools = tools_for_session("creator", true);
        let creator_names: Vec<&str> = creator_tools
            .iter()
            .filter_map(|t| t["name"].as_str())
            .collect();
        assert!(creator_names.contains(&"dynamisia_list_diary_items"));
        assert!(creator_names.contains(&"dynamisia_create_diary_item"));
        assert!(creator_names.contains(&"dynamisia_create_diary_calendar_alert"));
        assert!(creator_names.contains(&"dynamisia_import_canva_asset"));
        assert!(creator_names.contains(&"generate_review_packet"));
        assert!(creator_names.contains(&"prepare_google_calendar_event"));
        assert!(creator_names.contains(&"prepare_gmail_draft"));
        assert!(!creator_names.contains(&"dynamisia_list_brand_brain"));
        assert!(!creator_names.contains(&"dynamisia_accept_brand_brain_item"));
        assert!(!creator_names.contains(&"dynamisia_list_campaigns"));

        // Explicit cross-role tool check returns structured error tuple (no raw 403s)
        assert_eq!(
            tool_allowed_for_session(ToolRoleScope::Creator, "brand_user", false),
            Err(("role_not_permitted", "creator"))
        );
        assert_eq!(
            tool_allowed_for_session(ToolRoleScope::BrandOrAgency, "creator", true),
            Err(("role_not_permitted", "brand_or_agency"))
        );
    }

    #[test]
    fn mcp_structured_errors_and_canva_url_validation() {
        let rpc_err = jsonrpc_err(
            json!(42),
            -32003,
            "Access restricted",
            "role_not_permitted",
            Some("creator"),
        );
        assert_eq!(rpc_err["jsonrpc"], "2.0");
        assert_eq!(rpc_err["id"], 42);
        assert_eq!(rpc_err["error"]["data"]["error_code"], "role_not_permitted");
        assert_eq!(rpc_err["error"]["data"]["role_required"], "creator");

        let tool_err = mcp_tool_err(
            "diary_private_to_creator",
            "Creator Diary is private.",
            Some("creator"),
        );
        assert_eq!(tool_err["isError"], true);
        assert_eq!(
            tool_err["structuredContent"]["error_code"],
            "diary_private_to_creator"
        );

        assert!(validate_canva_import_url("https://www.canva.com/design/DAG123/view"));
        assert!(!validate_canva_import_url("http://insecure.example.com/design"));
        assert!(!validate_canva_import_url("https://cdn.canva.com/export/banner.svg"));
        assert!(!validate_canva_import_url("https://cdn.canva.com/export/page.html"));
    }
}
