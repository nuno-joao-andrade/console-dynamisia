#![forbid(unsafe_code)]
#![recursion_limit = "512"]

mod account_onboarding_routes;
mod brand_agency_routes;
mod creator_routes;
mod email_sender;
mod mcp_routes;
mod media_routes;
mod totp_qr;
mod v3_routes;
mod v4_routes;
mod v6_routes;
mod v8_integrations_routes;

use ai::DynaBriefInput;
use app::AppServices;
use auth::{
    ContentCapabilityClaims, hash_password, sign_customer_cookie, verify_content_token,
    verify_customer_cookie, verify_password,
};
use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::{HeaderMap, HeaderName, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    routing::{delete, get, patch, post, put},
};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use common::{AppError, new_uuid_v7, sha256_hex, under18_email_hmac};
use content::{default_en_strings, resolve_locale_bundle};
use db::{AuditEventInput, append_audit_event, list_customer_metrics, post_ledger_journal};
use documents::parse_results_csv_preview;
use domain::{
    ContentResultInput, Currency, UsageRightsMode, calculate_job_pricing, is_small_sample,
    validate_recurring_cycles,
};
use payments::{journal_t02_m2_and_shipping, journal_t03_m3_and_rights};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use shipping::BrandShippingView;
use sqlx::Row;
use std::collections::{BTreeMap, BTreeSet};
use storage::content_security_headers;
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;
use uuid::Uuid;

#[derive(Clone)]
pub struct ApiState {
    pub services: AppServices,
}

pub(crate) fn error_response(err: AppError) -> Response {
    let status = err.status();
    let problem = err.to_problem(new_uuid_v7().to_string());
    let mut headers = HeaderMap::new();
    headers.insert(
        HeaderName::from_static("content-type"),
        HeaderValue::from_static("application/problem+json"),
    );
    (status, headers, Json(problem)).into_response()
}

pub(crate) fn ensure_not_impersonating(headers: &HeaderMap) -> Result<(), AppError> {
    if let Some(val) = headers.get("x-impersonation-id").and_then(|v| v.to_str().ok()) {
        if !val.trim().is_empty() {
            return Err(AppError::forbidden(
                "impersonation_read_only",
                "View-as preview mode is strictly read-only",
            ));
        }
    }
    Ok(())
}

/// Customer-only Axum router (`RUN_MODE=serve`, default port `9000`, `BKO-TEC-001`).
/// Structurally mounts ZERO `/admin/*` endpoints.
pub fn build_customer_router(state: ApiState) -> Router {
    Router::new()
        .route("/healthz", get(healthz))
        .route("/api/v1/auth/register", post(auth_register))
        .route("/api/v1/auth/login", post(auth_login))
        .route("/api/v1/auth/me", get(auth_me))
        .route("/api/v1/auth/view-as/:id", get(auth_view_as))
        .route("/api/v1/auth/logout", post(auth_logout))
        .route("/api/v1/auth/verify-email", post(account_onboarding_routes::verify_email))
        .route("/api/v1/auth/resend-verification", post(account_onboarding_routes::resend_verification))
        .route("/api/v1/auth/password-reset/request", post(account_onboarding_routes::request_password_reset))
        .route("/api/v1/auth/password-reset/confirm", post(account_onboarding_routes::confirm_password_reset))
        .route("/api/v1/auth/social", post(account_onboarding_routes::auth_social))
        .route("/api/v1/invitations/:token", get(account_onboarding_routes::get_invitation_preview))
        .route("/api/v1/invitations/accept", post(account_onboarding_routes::accept_invitation))
        .route("/api/v1/onboarding/brand", post(account_onboarding_routes::submit_brand_onboarding))
        .route("/api/v1/onboarding/agency", post(account_onboarding_routes::submit_agency_onboarding))
        .route("/api/v1/onboarding/creator", post(account_onboarding_routes::submit_creator_onboarding_profile))
        .route("/api/v1/account/password", post(account_onboarding_routes::change_account_password))
        .route("/api/v1/account/2fa/enroll", post(account_onboarding_routes::enroll_account_2fa))
        .route("/api/v1/account/2fa/verify", post(account_onboarding_routes::verify_account_2fa))
        .route("/api/v1/account/2fa/disable", post(account_onboarding_routes::disable_account_2fa))
        .route("/api/v1/account/sessions", get(account_onboarding_routes::list_account_sessions))
        .route("/api/v1/account/sessions/:id", delete(account_onboarding_routes::revoke_account_session))
        .route("/api/v1/account/export", get(account_onboarding_routes::export_account_data))
        .route("/api/v1/account/delete", post(account_onboarding_routes::delete_account))
        .route("/api/v1/account/notifications/push", post(account_onboarding_routes::toggle_push_notifications))
        .route("/api/v1/access-requests", post(account_onboarding_routes::create_access_request))
        .route("/api/v1/team-insights", get(account_onboarding_routes::list_team_insights))
        .route("/api/v1/team-insights/:id/ack", post(account_onboarding_routes::ack_team_insight))
        .route("/api/v1/agency/clients/:workspace_id/request-billing", post(account_onboarding_routes::request_agency_client_billing))
        // Compatibility aliases under /api/* for v2.1 handoff routes
        .route("/api/auth/verify-email", post(account_onboarding_routes::verify_email))
        .route("/api/auth/resend-verification", post(account_onboarding_routes::resend_verification))
        .route("/api/auth/password-reset/request", post(account_onboarding_routes::request_password_reset))
        .route("/api/auth/password-reset/confirm", post(account_onboarding_routes::confirm_password_reset))
        .route("/api/auth/social", post(account_onboarding_routes::auth_social))
        .route("/api/auth/me", get(auth_me))
        .route("/api/invitations/:token", get(account_onboarding_routes::get_invitation_preview))
        .route("/api/invitations/accept", post(account_onboarding_routes::accept_invitation))
        .route("/api/onboarding/brand", post(account_onboarding_routes::submit_brand_onboarding))
        .route("/api/onboarding/agency", post(account_onboarding_routes::submit_agency_onboarding))
        .route("/api/onboarding/creator", post(account_onboarding_routes::submit_creator_onboarding_profile))
        .route("/api/account/password", post(account_onboarding_routes::change_account_password))
        .route("/api/account/2fa/enroll", post(account_onboarding_routes::enroll_account_2fa))
        .route("/api/account/2fa/verify", post(account_onboarding_routes::verify_account_2fa))
        .route("/api/account/2fa/disable", post(account_onboarding_routes::disable_account_2fa))
        .route("/api/account/sessions", get(account_onboarding_routes::list_account_sessions))
        .route("/api/account/sessions/:id", delete(account_onboarding_routes::revoke_account_session))
        .route("/api/account/export", get(account_onboarding_routes::export_account_data))
        .route("/api/account/delete", post(account_onboarding_routes::delete_account))
        .route("/api/account/notifications/push", post(account_onboarding_routes::toggle_push_notifications))
        .route("/api/access-requests", post(account_onboarding_routes::create_access_request))
        .route("/api/team-insights", get(account_onboarding_routes::list_team_insights))
        .route("/api/team-insights/:id/ack", post(account_onboarding_routes::ack_team_insight))
        .route("/api/agency/clients/:workspace_id/request-billing", post(account_onboarding_routes::request_agency_client_billing))
        .route("/api/dyna/brief", post(draft_dyna_brief))
        .route("/api/dyna/brief/section", post(regenerate_dyna_brief_section))
        .route("/api/v1/dyna/brief", post(draft_dyna_brief))
        .route("/api/v1/dyna/brief/section", post(regenerate_dyna_brief_section))
        .route("/api/v1/public/leads", post(create_public_lead))
        .route("/api/v1/public/help", get(brand_agency_routes::list_public_help))
        .route("/api/v1/public/help/:slug/feedback", post(brand_agency_routes::vote_public_help_feedback))
        .route("/api/v1/content-bundle/:locale", get(get_content_bundle))
        .route("/api/v1/translate", post(translate_text))
        .route("/api/v1/messages/translate", post(v3_routes::translate_message))
        .route("/api/translate", post(translate_text))
        .route("/api/messages/translate", post(v3_routes::translate_message))
        .route("/api/v1/events", post(ingest_event))
        .route("/api/v1/workspaces", post(v3_routes::create_workspace))
        .route("/api/v1/validate-iban", post(v3_routes::validate_iban))
        .route("/api/v1/account/gdpr-export-request", post(v3_routes::request_gdpr_export))
        .route("/api/account/gdpr-export-request", post(v3_routes::request_gdpr_export))
        .route("/api/v1/calendar/notes", get(v3_routes::list_calendar_notes).post(v3_routes::create_calendar_note))
        .route("/api/v1/calendar/notes/:note_id", delete(v3_routes::delete_calendar_note))
        .route("/api/v1/brand/bootstrap", get(brand_agency_routes::get_brand_bootstrap))
        .route("/api/v1/workspaces/:workspace_id/overview", get(get_workspace_overview))
        .route("/api/v1/workspaces/:workspace_id/insights", get(get_brand_insights))
        .route("/api/v1/workspaces/:workspace_id/payment-methods", post(v3_routes::add_payment_method))
        .route("/api/v1/workspaces/:workspace_id/payment-methods/:pm_id", delete(v3_routes::delete_payment_method))
        .route("/api/v1/workspaces/:workspace_id/payment-methods/:pm_id/default", patch(v4_routes::set_default_payment_method))
        .route("/api/v1/workspaces/:workspace_id/validate-vat", post(v3_routes::validate_workspace_vat))
        .route("/api/v1/workspaces/:workspace_id/social-handles", put(v4_routes::save_brand_social_handles))
        .route("/api/v1/workspaces/:workspace_id/billing-prefs", put(v4_routes::save_brand_billing_prefs))
        .route("/api/v1/workspaces/:workspace_id/dynabrain", get(v3_routes::list_workspace_dynabrain).post(v3_routes::create_workspace_dynabrain))
        .route("/api/v1/workspaces/:workspace_id/dynabrain/:item_id", patch(v4_routes::update_workspace_dynabrain).delete(v3_routes::delete_workspace_dynabrain))
        .route("/api/v1/workspaces/:workspace_id/campaigns", get(list_campaigns).post(create_campaign))
        .route("/api/v1/workspaces/:workspace_id/campaigns/:campaign_id/publish", post(publish_campaign))
        .route("/api/v1/workspaces/:workspace_id/campaigns/:campaign_id/brief", put(brand_agency_routes::save_campaign_brief))
        .route("/api/v1/workspaces/:workspace_id/campaigns/:campaign_id/invite", post(brand_agency_routes::invite_creator_to_campaign))
        .route("/api/v1/workspaces/:workspace_id/campaigns/:campaign_id/shipping-pickup", post(v3_routes::submit_shipping_pickup))
        .route("/api/v1/workspaces/:workspace_id/campaigns/:campaign_id/usage-agreement", post(v3_routes::accept_brand_usage_agreement))
        .route("/api/v1/workspaces/:workspace_id/qualifier", post(brand_agency_routes::run_brief_qualifier))
        .route("/api/v1/workspaces/:workspace_id/creators/:creator_id/save", post(brand_agency_routes::toggle_save_creator))
        .route("/api/v1/workspaces/:workspace_id/applications/:app_id/select", post(brand_agency_routes::select_application_creator))
        .route("/api/v1/workspaces/:workspace_id/applications/:app_id/shortlist", post(brand_agency_routes::shortlist_application_creator))
        .route("/api/v1/workspaces/:workspace_id/applications/:app_id/decline", post(brand_agency_routes::decline_application_creator))
        .route("/api/v1/workspaces/:workspace_id/jobs/:job_id/fund-m2", post(brand_agency_routes::fund_job_m2))
        .route("/api/v1/workspaces/:workspace_id/jobs/:job_id/fund-m3", post(fund_job_m3))
        .route("/api/v1/workspaces/:workspace_id/jobs/:job_id/approve", post(approve_job))
        .route("/api/v1/workspaces/:workspace_id/jobs/:job_id/revision", post(brand_agency_routes::request_job_revision))
        .route("/api/v1/workspaces/:workspace_id/jobs/:job_id/dispute", post(brand_agency_routes::open_job_dispute))
        .route("/api/v1/workspaces/:workspace_id/jobs/:job_id/review-creator", post(v3_routes::review_creator_on_job))
        .route("/api/v1/workspaces/:workspace_id/results", get(list_workspace_results))
        .route("/api/v1/workspaces/:workspace_id/assets/:asset_id/publications", post(create_publication))
        .route("/api/v1/workspaces/:workspace_id/assets/:asset_id/extend-rights", post(brand_agency_routes::extend_asset_rights))
        .route("/api/v1/workspaces/:workspace_id/publications/:publication_id/results", post(record_result))
        .route("/api/v1/workspaces/:workspace_id/results/import/preview", post(preview_csv_import))
        .route("/api/v1/workspaces/:workspace_id/shipping", get(list_brand_shipping))
        .route("/api/v1/workspaces/:workspace_id/dyna/brief", post(draft_dyna_brief))
        .route("/api/v1/workspaces/:workspace_id/dyna/brief/section", post(regenerate_dyna_brief_section))
        .route("/api/v1/workspaces/:workspace_id/threads/ask-dynamisia", post(brand_agency_routes::open_brand_ask_dynamisia))
        .route("/api/v1/workspaces/:workspace_id/threads/:thread_id/messages", post(brand_agency_routes::send_brand_message))
        .route("/api/v1/workspaces/:workspace_id/brand-profile", put(brand_agency_routes::update_brand_profile))
        .route("/api/v1/workspaces/:workspace_id/goals", post(brand_agency_routes::create_brand_goal))
        .route("/api/v1/workspaces/:workspace_id/goals/:goal_id/checklist", patch(v4_routes::update_brand_goal_checklist))
        .route("/api/v1/workspaces/:workspace_id/members", post(brand_agency_routes::add_workspace_member))
        .route("/api/v1/workspaces/:workspace_id/agencies", post(brand_agency_routes::manage_workspace_agency))
        .route("/api/v1/agency/clients", post(brand_agency_routes::create_agency_client))
        .route("/api/v1/account", get(brand_agency_routes::get_customer_account).put(brand_agency_routes::update_customer_account))
        .route("/api/v1/support/tickets", post(brand_agency_routes::create_shared_support_ticket))
        .route("/api/v1/support/tickets/:id/reply", post(brand_agency_routes::reply_shared_support_ticket))
        .route("/api/v1/notifications/read-all", post(brand_agency_routes::mark_all_notifications_read))
        .route("/api/v1/creator/stats", get(get_creator_stats))
        .route("/api/v1/opportunities", get(list_creator_opportunities))
        .route("/api/v1/creator/opportunities", get(list_creator_opportunities))
        .route("/api/v1/creator/opportunities/:campaign_id/apply", post(apply_creator_opportunity))
        .route("/api/v1/creator/opportunities/:campaign_id/accept", post(creator_routes::accept_creator_opportunity))
        .route("/api/v1/creator/opportunities/:campaign_id/save", post(creator_routes::toggle_save_opportunity))
        .route("/api/v1/creator/applications/:id/withdraw", post(creator_routes::withdraw_creator_application))
        .route("/api/v1/briefs/:id/withdraw", post(creator_routes::withdraw_creator_application))
        .route("/api/briefs/:id/withdraw", post(creator_routes::withdraw_creator_application))
        .route("/api/v1/creator/wallet/payout-now", post(creator_routes::request_creator_payout_now))
        .route("/api/v1/creator/wallet/payout-schedule", patch(creator_routes::update_creator_payout_schedule))
        .route("/api/wallet/payout-schedule", patch(creator_routes::update_creator_payout_schedule))
        .route("/api/v1/creator/workspace", get(creator_routes::get_creator_workspace))
        .route("/api/v1/creator/invitations/:invitation_id/respond", post(creator_routes::respond_creator_invitation))
        .route("/api/v1/creator/jobs/:job_id/confirm", post(creator_routes::confirm_creator_job))
        .route("/api/v1/creator/jobs/:job_id/submit", post(creator_routes::submit_creator_deliverable))
        .route("/api/v1/creator/jobs/:job_id/shipping-received", post(creator_routes::confirm_creator_shipping_received))
        .route("/api/v1/creator/jobs/:job_id/shipping-consent", post(v3_routes::submit_creator_shipping_consent))
        .route("/api/v1/creator/jobs/:job_id/usage-agreement", post(v3_routes::accept_creator_usage_agreement))
        .route("/api/v1/creator/jobs/:job_id/dispute", post(creator_routes::open_creator_job_dispute))
        .route("/api/v1/creator/threads/ask-dynamisia", post(creator_routes::open_ask_dynamisia_relay))
        .route("/api/v1/creator/threads/:thread_id/messages", post(creator_routes::send_creator_message))
        .route("/api/v1/creator/academy/:track_id/progress", post(creator_routes::advance_academy_track))
        .route("/api/v1/creator/challenges/:challenge_id/submit", post(creator_routes::submit_challenge_entry))
        .route("/api/v1/creator/goals", post(creator_routes::create_creator_goal))
        .route("/api/v1/creator/goals/:goal_id", patch(v4_routes::update_creator_goal_progress).delete(v4_routes::delete_creator_goal))
        .route("/api/v1/creator/goals/:goal_id/checklist", patch(v3_routes::update_creator_goal_checklist))
        .route("/api/v1/creator/goals/:goal_id/progress", patch(v4_routes::update_creator_goal_progress))
        .route("/api/v1/creator/performance", get(v4_routes::get_creator_performance))
        .route("/api/v1/creator/performance/ingest", post(v4_routes::ingest_creator_performance))
        .route("/api/v1/creator/performance/:record_id", delete(v4_routes::delete_creator_performance_record))
        .route("/api/v1/creator/diary", get(v4_routes::list_creator_diary).post(v4_routes::create_creator_diary_item))
        .route("/api/v1/creator/diary/theme", put(v4_routes::update_creator_diary_theme))
        .route("/api/v1/creator/diary/:item_id", patch(v4_routes::update_creator_diary_item).delete(v4_routes::delete_creator_diary_item))
        .route("/api/v1/creator/social-accounts", get(v4_routes::list_creator_social_accounts).post(v4_routes::create_creator_social_account))
        .route("/api/v1/creator/social-accounts/:id", patch(v4_routes::update_creator_social_account).delete(v4_routes::delete_creator_social_account))
        .route("/api/v1/creator/social-accounts/:id/enrich", post(v4_routes::enrich_creator_social_account))
        .route("/api/v1/creator/documents", get(v3_routes::list_creator_documents).post(v3_routes::create_creator_document))
        .route("/api/v1/creator/documents/:item_id", delete(v3_routes::delete_creator_document))
        .route("/api/v1/creator/studio/projects", post(creator_routes::save_studio_project))
        .route("/api/v1/creator/dyna/ask", post(creator_routes::ask_dyna_creator))
        .route("/api/v1/creator/community/posts", post(creator_routes::create_community_post))
        .route("/api/v1/creator/community/posts/:post_id", patch(creator_routes::update_community_post).delete(creator_routes::delete_community_post))
        .route("/api/v1/creator/community/posts/:post_id/replies", post(creator_routes::create_community_reply))
        .route("/api/v1/creator/community/posts/:post_id/replies/:reply_id", delete(creator_routes::delete_community_reply))
        .route("/api/v1/creator/community/posts/:post_id/vote", post(v3_routes::vote_community_poll))
        .route("/api/v1/creator/community/groups", get(v3_routes::list_community_groups).post(v3_routes::create_community_group))
        .route("/api/v1/creator/community/groups/join-by-invite", post(v4_routes::join_community_group_by_invite))
        .route("/api/v1/creator/community/groups/:group_id", patch(v4_routes::update_community_group))
        .route("/api/v1/creator/community/groups/:group_id/join", post(v3_routes::join_community_group))
        .route("/api/v1/creator/community/groups/:group_id/members/:creator_id", post(v3_routes::decide_community_group_member))
        .route("/api/v1/creator/community/report", post(v4_routes::report_community_item))
        .route("/api/v1/mcp/manifest", get(mcp_routes::get_mcp_manifest))
        .route("/api/v1/mcp", post(mcp_routes::handle_mcp_rpc))
        .route("/api/v1/creator/shop/products", post(creator_routes::create_shop_product))
        .route("/api/v1/creator/shop/products/:product_id/buy", post(creator_routes::buy_shop_product))
        .route("/api/v1/creator/shop/purchases/:purchase_id/refund", post(creator_routes::request_shop_purchase_refund))
        .route("/api/v1/creator/profile", put(creator_routes::update_creator_profile))
        .route("/api/v1/creator/portfolio", post(creator_routes::add_creator_portfolio_item))
        .route("/api/v1/creator/portfolio/:id", delete(creator_routes::delete_creator_portfolio_item))
        .route("/api/v1/creator/onboarding", post(creator_routes::submit_creator_onboarding))
        .route("/api/v1/creator/support/tickets", post(creator_routes::create_creator_support_ticket))
        // Correction v6 routes (Dyna Stars Wallet, Diary Hub, Payment Methods, Reference Rate, Brand Brain Enrichment, Video Metrics, Pricing Preview, Telemetry)
        .route("/api/v1/creator/wallet/dyna-stars", get(v6_routes::get_creator_dyna_stars_wallet))
        .route("/api/v1/creator/wallet/dyna-stars/award", post(v6_routes::award_creator_dyna_stars))
        .route("/api/v1/creator/diary/hub", get(v6_routes::get_creator_diary_hub))
        .route("/api/v1/creator/diary/enrich-links", post(v6_routes::enrich_creator_diary_links))
        .route("/api/v1/payment-methods", get(v6_routes::list_entity_payment_methods).post(v6_routes::create_entity_payment_method))
        .route("/api/v1/payment-methods/:id", delete(v6_routes::delete_entity_payment_method))
        .route("/api/v1/creator/reference-rate", get(v6_routes::get_creator_reference_rate).put(v6_routes::update_creator_reference_rate))
        .route("/api/v1/workspaces/:workspace_id/brand-brain/enrich-links", post(v6_routes::enrich_brand_brain_links))
        .route("/api/v1/workspaces/:workspace_id/brand-brain/enrichments", get(v6_routes::list_brand_brain_enrichments))
        .route("/api/v1/workspaces/:workspace_id/brand-brain/reporting-note", post(v6_routes::create_brand_brain_reporting_note))
        .route("/api/v1/workspaces/:workspace_id/video-metrics", get(v6_routes::get_brand_video_metrics))
        .route("/api/v1/campaigns/pricing-preview", post(v6_routes::preview_campaign_pricing))
        .route("/api/v1/telemetry/events", post(v6_routes::ingest_telemetry_events))
        // Correction v8 Section 5.1 V1 Launch Integrations routes
        .route("/api/v1/stripe/setup-intent", post(v8_integrations_routes::create_stripe_setup_intent))
        .route("/api/v1/creator/stripe-connect/status", get(v8_integrations_routes::get_creator_stripe_connect_status))
        .route("/api/v1/creator/stripe-connect/onboard", post(v8_integrations_routes::onboard_creator_stripe_connect))
        .route("/api/v1/webhooks/stripe", post(v8_integrations_routes::handle_stripe_webhook))
        .route("/api/v1/integrations/status", get(v8_integrations_routes::get_integrations_status))
        .route("/api/v1/integrations/:provider/connect", post(v8_integrations_routes::connect_integration))
        .route("/api/v1/integrations/:provider/disconnect", post(v8_integrations_routes::disconnect_integration))
        .route("/api/v1/integrations/google-calendar/events", post(v8_integrations_routes::create_google_calendar_event))
        .route("/api/v1/integrations/gmail/send", post(v8_integrations_routes::send_gmail_message))
        .route("/api/v1/enrichments/manual-fallback", post(v8_integrations_routes::save_manual_enrichment_fallback))
        .route("/api/v1/creator/diary/moodboard", get(v8_integrations_routes::list_creator_diary_moodboard).post(v8_integrations_routes::create_creator_diary_moodboard_item))
        .route("/api/v1/creator/diary/moodboard/:id", delete(v8_integrations_routes::delete_creator_diary_moodboard_item))
        .route("/api/v1/creator/diary/notion-import", post(v8_integrations_routes::import_notion_to_creator_diary))
        .route("/api/v1/mcp/review-packet", get(v8_integrations_routes::download_mcp_review_packet))
        .route(
            "/api/v1/media/upload",
            post(media_routes::upload_media)
                .layer(axum::extract::DefaultBodyLimit::max(media_routes::MAX_SINGLE_UPLOAD_BYTES)),
        )
        .route("/api/v1/media/quota", get(media_routes::get_media_quota))
        .route("/api/v1/media/:id", get(media_routes::stream_media).delete(media_routes::delete_media))
        .route("/api/content/:uuid", get(stream_content))
        .layer(TraceLayer::new_for_http())
        .layer(CorsLayer::permissive())
        .with_state(state)
}

async fn healthz(State(st): State<ApiState>) -> impl IntoResponse {
    Json(json!({
        "status": "ok",
        "service": "api",
        "port": st.services.config.api_port,
        "env": st.services.config.env
    }))
}

#[derive(Debug, Clone, Serialize)]
pub struct CustomerSessionView {
    pub user_id: Uuid,
    pub email: String,
    pub first_name: String,
    pub display_name: String,
    pub account_type: String,
    pub email_verified: bool,
    pub onboarding_completed: bool,
    pub push_notifications_enabled: bool,
    pub is_agency: bool,
    pub workspace_id: Option<Uuid>,
    pub workspace_name: Option<String>,
    pub workspace_role: Option<String>,
    pub agency_id: Option<Uuid>,
    pub agency_name: Option<String>,
    pub workspaces: Vec<Value>,
    pub creator_id: Option<Uuid>,
    pub impersonation: Option<Value>,
    pub feature_flags: common::FeatureFlags,
}

pub(crate) async fn load_customer_session_view(
    db: &sqlx::PgPool,
    user_id: Uuid,
) -> Result<CustomerSessionView, AppError> {
    let row = sqlx::query(
        "SELECT id, email, first_name, display_name, account_type, email_verified, push_notifications_enabled \
         FROM users WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(user_id)
    .fetch_optional(db)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?
    .ok_or_else(|| AppError::unauthorized("unauthenticated", "user not found"))?;

    let account_type: String = row.get("account_type");
    let email_verified: bool = row.get("email_verified");
    let push_notifications_enabled: bool = row.get("push_notifications_enabled");

    let mut agency_id: Option<Uuid> = None;
    let mut agency_name: Option<String> = None;
    let mut agency_onboarded = false;
    let mut workspaces: Vec<Value> = Vec::new();
    let mut seen_ws = BTreeSet::new();
    let mut any_ws_onboarded = false;

    if account_type == "brand_user" {
        if let Some(ag_row) = sqlx::query(
            "SELECT a.id, a.name, (a.onboarding_completed_at IS NOT NULL) AS onboarded \
             FROM agency_members am JOIN agencies a ON a.id = am.agency_id \
             WHERE am.user_id = $1 AND am.status = 'active' AND a.status = 'active' \
             ORDER BY am.created_at ASC LIMIT 1",
        )
        .bind(user_id)
        .fetch_optional(db)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?
        {
            agency_id = Some(ag_row.get("id"));
            agency_name = Some(ag_row.get("name"));
            agency_onboarded = ag_row.get("onboarded");
        }

        let mem_rows = sqlx::query(
            "SELECT w.id, w.name, w.default_currency, m.role, (w.onboarding_completed_at IS NOT NULL) AS onboarded \
             FROM memberships m JOIN workspaces w ON w.id = m.workspace_id \
             WHERE m.user_id = $1 AND m.status = 'active' AND w.status = 'active' ORDER BY m.created_at ASC",
        )
        .bind(user_id)
        .fetch_all(db)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        for mr in mem_rows {
            let wid: Uuid = mr.get("id");
            if mr.get::<bool, _>("onboarded") {
                any_ws_onboarded = true;
            }
            if seen_ws.insert(wid) {
                workspaces.push(json!({
                    "workspace_id": wid,
                    "workspace_name": mr.get::<String, _>("name"),
                    "currency": mr.get::<String, _>("default_currency").trim(),
                    "role": mr.get::<String, _>("role"),
                    "source": "member",
                }));
            }
        }

        if let Some(aid) = agency_id {
            let del_rows = sqlx::query(
                "SELECT w.id, w.name, w.default_currency, d.role_ceiling FROM delegations d JOIN workspaces w ON w.id = d.workspace_id \
                 WHERE d.agency_id = $1 AND d.status = 'active' AND w.status = 'active' ORDER BY d.created_at ASC",
            )
            .bind(aid)
            .fetch_all(db)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

            for dr in del_rows {
                let wid: Uuid = dr.get("id");
                if seen_ws.insert(wid) {
                    workspaces.push(json!({
                        "workspace_id": wid,
                        "workspace_name": dr.get::<String, _>("name"),
                        "currency": dr.get::<String, _>("default_currency").trim(),
                        "role": format!("agency_{}", dr.get::<String, _>("role_ceiling")),
                        "source": "agency",
                    }));
                }
            }
        }
    }

    let workspace_id = workspaces
        .first()
        .and_then(|w| w.get("workspace_id"))
        .and_then(|v| v.as_str())
        .and_then(|s| Uuid::parse_str(s).ok());
    let workspace_name = workspaces
        .first()
        .and_then(|w| w.get("workspace_name"))
        .and_then(|v| v.as_str())
        .map(str::to_string);
    let workspace_role = workspaces
        .first()
        .and_then(|w| w.get("role"))
        .and_then(|v| v.as_str())
        .map(str::to_string);

    let (creator_id, creator_onboarded) = if account_type == "creator" {
        match sqlx::query(
            "SELECT id, (onboarding_completed_at IS NOT NULL) AS onboarded FROM creator_profiles WHERE user_id = $1 LIMIT 1",
        )
        .bind(user_id)
        .fetch_optional(db)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?
        {
            Some(r) => (Some(r.get::<Uuid, _>("id")), r.get::<bool, _>("onboarded")),
            None => (None, false),
        }
    } else {
        (None, false)
    };

    let onboarding_completed = if account_type == "creator" {
        creator_onboarded
    } else if agency_id.is_some() {
        agency_onboarded
    } else {
        any_ws_onboarded
    };

    let first_name_raw: String = row.get("first_name");
    let display_name: String = row.get("display_name");
    let first_name = if first_name_raw.trim().is_empty() {
        display_name.split_whitespace().next().unwrap_or(&display_name).to_string()
    } else {
        first_name_raw
    };

    Ok(CustomerSessionView {
        user_id: row.get("id"),
        email: row.get("email"),
        first_name,
        display_name,
        account_type,
        email_verified,
        onboarding_completed,
        push_notifications_enabled,
        is_agency: agency_id.is_some(),
        workspace_id,
        workspace_name,
        workspace_role,
        agency_id,
        agency_name,
        workspaces,
        creator_id,
        impersonation: None,
        feature_flags: common::FeatureFlags::default(),
    })
}

pub(crate) fn extract_customer_cookie(headers: &HeaderMap) -> Option<String> {
    if let Some(cookie_val) = headers
        .get("cookie")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .split(';')
        .map(str::trim)
        .find_map(|kv| kv.strip_prefix("dyna_sid="))
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        return Some(cookie_val.to_string());
    }
    headers
        .get("authorization")
        .and_then(|v| v.to_str().ok())
        .and_then(|raw| {
            let trimmed = raw.trim();
            trimmed
                .strip_prefix("Bearer ")
                .or_else(|| trimmed.strip_prefix("bearer "))
        })
        .map(str::trim)
        .map(|tok| tok.strip_prefix("dyna_sid=").unwrap_or(tok).trim())
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

pub(crate) async fn load_impersonation_view(
    pool: &sqlx::PgPool,
    imp_id: Uuid,
) -> Result<CustomerSessionView, AppError> {
    let row = sqlx::query(
        "SELECT id, target_user_id, expires_at, reason_code \
         FROM impersonation_sessions \
         WHERE id = $1 AND ended_at IS NULL AND expires_at > now()",
    )
    .bind(imp_id)
    .fetch_optional(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?
    .ok_or_else(|| {
        AppError::unauthorized(
            "impersonation_expired",
            "impersonation session ended or expired",
        )
    })?;

    let target_uid: Uuid = row.get("target_user_id");
    let mut view = load_customer_session_view(pool, target_uid).await?;
    view.impersonation = Some(json!({
        "id": row.get::<Uuid, _>("id"),
        "expires_at": row.get::<DateTime<Utc>, _>("expires_at"),
        "reason_code": row.get::<String, _>("reason_code"),
    }));
    Ok(view)
}

pub(crate) async fn resolve_customer_session(
    st: &ApiState,
    headers: &HeaderMap,
    query_view_as: Option<Uuid>,
) -> Result<CustomerSessionView, AppError> {
    let header_imp = headers
        .get("x-impersonation-id")
        .and_then(|v| v.to_str().ok())
        .and_then(|s| Uuid::parse_str(s.trim()).ok());

    if let Some(imp_id) = query_view_as {
        return load_impersonation_view(&st.services.db.primary, imp_id).await;
    }
    if let Some(imp_id) = header_imp {
        if let Ok(view) = load_impersonation_view(&st.services.db.primary, imp_id).await {
            return Ok(view);
        }
        // If stale x-impersonation-id expired and no active cookie/bearer exists, surface expiration
        if extract_customer_cookie(headers).is_none() {
            return Err(AppError::unauthorized(
                "impersonation_expired",
                "impersonation session ended or expired",
            ));
        }
    }

    let Some(raw) = extract_customer_cookie(headers) else {
        return Err(AppError::unauthorized("unauthenticated", "not signed in"));
    };
    let sid = verify_customer_cookie(&st.services.config.content_token_hmac_key, &raw)?;
    let user_id: Option<Uuid> = sqlx::query_scalar(
        "SELECT user_id FROM user_sessions WHERE id = $1 AND surface = 'customer' AND revoked_at IS NULL AND expires_at > now()",
    )
    .bind(sid)
    .fetch_optional(&st.services.db.primary)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    let Some(uid) = user_id else {
        return Err(AppError::unauthorized(
            "session_expired",
            "session expired or signed out",
        ));
    };
    load_customer_session_view(&st.services.db.primary, uid).await
}

pub(crate) async fn issue_customer_session_response(
    st: &ApiState,
    user_id: Uuid,
    status: StatusCode,
) -> Response {
    let view = match load_customer_session_view(&st.services.db.primary, user_id).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let sid = new_uuid_v7();
    let expires_at = Utc::now() + Duration::days(30);
    if let Err(e) = sqlx::query(
        "INSERT INTO user_sessions (id, user_id, surface, expires_at) VALUES ($1,$2,'customer',$3)",
    )
    .bind(sid)
    .bind(user_id)
    .bind(expires_at)
    .execute(&st.services.db.primary)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let cookie_val = sign_customer_cookie(&st.services.config.content_token_hmac_key, sid);
    let mut headers = HeaderMap::new();
    headers.insert(
        HeaderName::from_static("set-cookie"),
        HeaderValue::from_str(&format!(
            "dyna_sid={}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000",
            cookie_val
        ))
        .unwrap(),
    );
    (status, headers, Json(view)).into_response()
}

#[derive(Deserialize)]
struct CustomerRegisterReq {
    email: String,
    password: String,
    display_name: String,
    role: String, // "brand" | "agency" | "creator"
    company_name: Option<String>,
    terms_accepted: Option<bool>,
    age_confirmed_18_plus: Option<bool>,
}

async fn auth_register(
    State(st): State<ApiState>,
    Json(req): Json<CustomerRegisterReq>,
) -> Response {
    let email = req.email.trim().to_ascii_lowercase();
    if email.is_empty() || !email.contains('@') {
        return error_response(AppError::unprocessable(
            "invalid_email",
            "please enter a valid email address",
        ));
    }
    if req.terms_accepted != Some(true) {
        return error_response(AppError::unprocessable(
            "terms_required",
            "please accept the Dynamisia Terms and Privacy Policy",
        ));
    }
    let account_type = match req.role.as_str() {
        "brand" | "agency" => "brand_user",
        "creator" => "creator",
        _ => {
            return error_response(AppError::unprocessable(
                "invalid_role",
                "role must be brand, agency, or creator",
            ));
        }
    };

    if req.role == "creator" {
        if req.age_confirmed_18_plus != Some(true) {
            return error_response(AppError::forbidden(
                "under_18_blocked",
                "creators on Dynamisia must be 18 or older",
            ));
        }
        let plain_sha = sha256_hex(email.as_bytes());
        let keyed_sha = under18_email_hmac(&st.services.config.under18_hmac_key, &email);
        let blocked: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM under_18_blocklist WHERE (email_hmac = $1 OR email_hmac = $2) AND retain_until >= CURRENT_DATE)",
        )
        .bind(&plain_sha)
        .bind(&keyed_sha)
        .fetch_one(&st.services.db.primary)
        .await
        .unwrap_or(false);
        if blocked {
            return error_response(AppError::forbidden(
                "under_18_blocked",
                "registration cannot proceed for this email address",
            ));
        }
    }

    let pw_hash = match hash_password(&req.password, false) {
        Ok(h) => h,
        Err(e) => return error_response(e),
    };

    let existing: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM users WHERE LOWER(email) = LOWER($1)")
            .bind(&email)
            .fetch_optional(&st.services.db.primary)
            .await
            .unwrap_or(None);
    if existing.is_some() {
        return error_response(AppError::conflict(
            "email_exists",
            "an account with that email already exists",
        ));
    }

    let display_name = req.display_name.trim();
    if display_name.is_empty() {
        return error_response(AppError::unprocessable(
            "invalid_name",
            "full name is required",
        ));
    }
    let first_name = display_name.split_whitespace().next().unwrap_or(display_name);
    let user_id = new_uuid_v7();

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified, email_verified_at) \
         VALUES ($1,$2,$3,$4,$5,$6,false,NULL)",
    )
    .bind(user_id)
    .bind(format!("local-{}", user_id))
    .bind(&email)
    .bind(account_type)
    .bind(first_name)
    .bind(display_name)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    if let Err(e) = sqlx::query(
        "INSERT INTO local_user_credentials (user_id, password_hash) VALUES ($1,$2)",
    )
    .bind(user_id)
    .bind(&pw_hash)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    if req.role == "brand" {
        let wid = new_uuid_v7();
        let wname = req
            .company_name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(display_name);
        if let Err(e) = sqlx::query("INSERT INTO workspaces (id, name) VALUES ($1,$2)")
            .bind(wid)
            .bind(wname)
            .execute(&mut *tx)
            .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
        if let Err(e) = sqlx::query(
            "INSERT INTO memberships (id, workspace_id, user_id, role) VALUES ($1,$2,$3,'owner')",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(user_id)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
    } else if req.role == "agency" {
        // Y2 / AGS-001: new agencies start with 0 client workspaces until invited or added
        let aid = new_uuid_v7();
        let ag_name = req
            .company_name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(display_name);

        if let Err(e) = sqlx::query(
            "INSERT INTO agencies (id, name, contact_name, contact_email) VALUES ($1,$2,$3,$4)",
        )
        .bind(aid)
        .bind(ag_name)
        .bind(display_name)
        .bind(&email)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
        if let Err(e) = sqlx::query(
            "INSERT INTO agency_members (id, agency_id, user_id, role) VALUES ($1,$2,$3,'agency_owner')",
        )
        .bind(new_uuid_v7())
        .bind(aid)
        .bind(user_id)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
    } else {
        // B1: new creators start as 'draft' with payouts_active = false until profile + review approved
        let cid = new_uuid_v7();
        let handle_base = display_name
            .chars()
            .filter(|c| c.is_ascii_alphanumeric())
            .collect::<String>()
            .to_ascii_lowercase();
        if let Err(e) = sqlx::query(
            "INSERT INTO creator_profiles (id, user_id, short_name, legal_first_name, handle, verification_status, payouts_active, age_18_confirmed_at, stripe_onboarding_deadline) \
             VALUES ($1,$2,$3,$4,$5,'draft',false,now(),now() + interval '72 hours')",
        )
        .bind(cid)
        .bind(user_id)
        .bind(display_name)
        .bind(first_name)
        .bind(handle_base)
        .execute(&mut *tx)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }

        // Automatically credit +15 Dyna Stars Newcomer Welcome Grant (valid 6 months, idempotent)
        let _ = sqlx::query(
            "INSERT INTO dyna_stars_ledger \
             (id, creator_id, source_type, source_id, label, stars_delta, remaining_stars, earned_at, expires_at, status, note) \
             VALUES ($1, $2, 'welcome_bonus', 'onboarding_welcome', 'Newcomer Welcome Grant', 15, 15, now(), now() + interval '6 months', 'active', \
                     'Automatic +15 Dyna Stars newcomer welcome grant (valid 6 months)') \
             ON CONFLICT (creator_id, source_type, source_id) DO NOTHING",
        )
        .bind(new_uuid_v7())
        .bind(cid)
        .execute(&mut *tx)
        .await;
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    if let Ok(code) = account_onboarding_routes::issue_email_verify_code(
        &st.services.db.primary,
        user_id,
        &email,
    )
    .await
    {
        let _ = email_sender::send_verification_email(&email, &code).await;
    }

    issue_customer_session_response(&st, user_id, StatusCode::CREATED).await
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct CustomerLoginReq {
    email: String,
    password: String,
    #[serde(default)]
    totp_code: Option<String>,
}

async fn auth_login(
    State(st): State<ApiState>,
    Json(req): Json<CustomerLoginReq>,
) -> Response {
    let email = req.email.trim().to_ascii_lowercase();
    let row = match sqlx::query(
        "SELECT u.id, u.account_type, u.status, u.mfa_enrolled, c.password_hash \
         FROM users u JOIN local_user_credentials c ON c.user_id = u.id \
         WHERE LOWER(u.email) = LOWER($1) AND u.deleted_at IS NULL",
    )
    .bind(&email)
    .fetch_optional(&st.services.db.primary)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => {
            return error_response(AppError::unauthorized(
                "invalid_credentials",
                "invalid email or password",
            ));
        }
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let account_type: String = row.get("account_type");
    if account_type == "staff" {
        return error_response(AppError::forbidden(
            "staff_use_admin_surface",
            "staff accounts must sign in on the isolated Back Office (/admin/)",
        ));
    }
    let stored_hash: String = row.get("password_hash");
    if !verify_password(&req.password, &stored_hash) {
        return error_response(AppError::unauthorized(
            "invalid_credentials",
            "invalid email or password",
        ));
    }

    let user_id: Uuid = row.get("id");
    let mfa_enrolled: bool = row.get("mfa_enrolled");
    if mfa_enrolled {
        let code = req.totp_code.as_deref().unwrap_or("").trim();
        if code.is_empty() {
            return error_response(AppError::unauthorized(
                "mfa_required",
                "Two-factor authentication is enabled. Enter your 6-digit authenticator code or a recovery code.",
            ));
        }
        if let Err(e) = account_onboarding_routes::verify_user_mfa_challenge(
            &st.services.db.primary,
            user_id,
            code,
            false,
        )
        .await
        {
            return error_response(e);
        }
    }

    issue_customer_session_response(&st, user_id, StatusCode::OK).await
}

#[derive(Deserialize, Default)]
struct AuthMeQuery {
    view_as: Option<Uuid>,
    optional: Option<bool>,
}

async fn auth_me(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Query(query): Query<AuthMeQuery>,
) -> Response {
    let flags = st.services.config.feature_flags.clone();
    match resolve_customer_session(&st, &headers, query.view_as).await {
        Ok(mut v) => {
            v.feature_flags = flags;
            Json(v).into_response()
        }
        Err(e) if query.optional == Some(true) && e.status() == StatusCode::UNAUTHORIZED => (
            StatusCode::OK,
            Json(json!({
                "authenticated": false,
                "feature_flags": flags,
            })),
        )
            .into_response(),
        Err(e) => error_response(e),
    }
}

async fn auth_view_as(State(st): State<ApiState>, Path(imp_id): Path<Uuid>) -> Response {
    match load_impersonation_view(&st.services.db.primary, imp_id).await {
        Ok(v) => {
            let _ = sqlx::query(
                "INSERT INTO impersonation_page_views (id, session_id, route_path) VALUES ($1,$2,'/view-as')",
            )
            .bind(new_uuid_v7())
            .bind(imp_id)
            .execute(&st.services.db.primary)
            .await;
            Json(v).into_response()
        }
        Err(e) => error_response(e),
    }
}

async fn auth_logout(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    if let Some(raw) = extract_customer_cookie(&headers) {
        if let Ok(sid) = verify_customer_cookie(&st.services.config.content_token_hmac_key, &raw) {
            let _ = sqlx::query("UPDATE user_sessions SET revoked_at = now() WHERE id = $1")
                .bind(sid)
                .execute(&st.services.db.primary)
                .await;
        }
    }
    let mut resp_headers = HeaderMap::new();
    resp_headers.insert(
        HeaderName::from_static("set-cookie"),
        HeaderValue::from_static("dyna_sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"),
    );
    (StatusCode::OK, resp_headers, Json(json!({ "status": "signed_out" }))).into_response()
}

/// Idempotently seed dev customer demo accounts (`marta@loopwise.io` Brand Owner,
/// `mila@northstar-ugc.agency` Agency Admin, and `ines@example.com` Creator,
/// password `dynamisia2026!`) in `dev` environment only.
pub async fn ensure_dev_demo_accounts(db: &db::DbPools) -> Result<(), AppError> {
    let pw_hash = hash_password("dynamisia2026!", false)?;

    // 1. Brand Owner: marta@loopwise.io
    let existing_brand: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM users WHERE LOWER(email) = 'marta@loopwise.io'")
            .fetch_optional(&db.primary)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

    let wid = Uuid::parse_str("019357c0-0000-7000-8000-000000000001").unwrap();
    if existing_brand.is_none() {
        let uid = new_uuid_v7();
        let mut tx = db.primary.begin().await.map_err(|e| AppError::internal(e.to_string()))?;
        sqlx::query(
            "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified) \
             VALUES ($1,$2,'marta@loopwise.io','brand_user','Marta','Marta Silva (Loopwise)',true)",
        )
        .bind(uid)
        .bind(format!("local-{}", uid))
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query("INSERT INTO local_user_credentials (user_id, password_hash) VALUES ($1,$2)")
            .bind(uid)
            .bind(&pw_hash)
            .execute(&mut *tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query("INSERT INTO workspaces (id, name, industry) VALUES ($1,'Loopwise','SaaS') ON CONFLICT (id) DO NOTHING")
            .bind(wid)
            .execute(&mut *tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query("INSERT INTO memberships (id, workspace_id, user_id, role) VALUES ($1,$2,$3,'owner')")
            .bind(new_uuid_v7())
            .bind(wid)
            .bind(uid)
            .execute(&mut *tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        tx.commit().await.map_err(|e| AppError::internal(e.to_string()))?;
    }

    // 2. Creator: ines@example.com
    let existing_creator: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM users WHERE LOWER(email) = 'ines@example.com'")
            .fetch_optional(&db.primary)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

    if existing_creator.is_none() {
        let uid = new_uuid_v7();
        let mut tx = db.primary.begin().await.map_err(|e| AppError::internal(e.to_string()))?;
        sqlx::query(
            "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified) \
             VALUES ($1,$2,'ines@example.com','creator','Ines','Ines M.',true)",
        )
        .bind(uid)
        .bind(format!("local-{}", uid))
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query("INSERT INTO local_user_credentials (user_id, password_hash) VALUES ($1,$2)")
            .bind(uid)
            .bind(&pw_hash)
            .execute(&mut *tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query(
            "INSERT INTO creator_profiles (id, user_id, short_name, verification_status, payouts_active) \
             VALUES ($1,$2,'Ines M.','approved',true)",
        )
        .bind(new_uuid_v7())
        .bind(uid)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        tx.commit().await.map_err(|e| AppError::internal(e.to_string()))?;
    }

    let marta_uid: Uuid =
        sqlx::query_scalar("SELECT id FROM users WHERE LOWER(email) = 'marta@loopwise.io'")
            .fetch_one(&db.primary)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;
    let ines_cid: Uuid = sqlx::query_scalar(
        "SELECT cp.id FROM creator_profiles cp JOIN users u ON u.id = cp.user_id WHERE LOWER(u.email) = 'ines@example.com'",
    )
    .fetch_one(&db.primary)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    // 3. Seed Loopwise campaigns, job, shipping, approved asset, publication & result
    let camp_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM campaigns WHERE workspace_id = $1")
            .bind(wid)
            .fetch_one(&db.primary)
            .await
            .unwrap_or(0);

    let cfg = common::AppConfig::from_env().map_err(AppError::internal)?;
    let services = AppServices::new(cfg, db.clone());

    if camp_count == 0 {
        let open_camp_id = new_uuid_v7();
        let review_camp_id = new_uuid_v7();

        sqlx::query(
            "INSERT INTO campaigns (id, workspace_id, title, objective, target_niche, budget_per_creator_minor, currency, creator_slots, brand_fee_minor, commission_bps, status, created_by) \
             VALUES ($1,$2,'SaaS Onboarding Hook Variations','conversions','SaaS',30000,'EUR',2,2000,1500,'draft',$3), \
                    ($4,$2,'Product Launch Walkthrough','awareness','SaaS',30000,'EUR',1,2000,1500,'draft',$3)",
        )
        .bind(open_camp_id)
        .bind(wid)
        .bind(marta_uid)
        .bind(review_camp_id)
        .execute(&db.primary)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        services.publish_campaign_m1(wid, open_camp_id, marta_uid).await?;
        services.publish_campaign_m1(wid, review_camp_id, marta_uid).await?;

        sqlx::query(
            "INSERT INTO applications (id, workspace_id, campaign_id, creator_id, proposal_text, status) \
             VALUES ($1,$2,$3,$4,'Three crisp 9:16 SaaS onboarding hooks filmed in natural studio light.','pending_staff_review')",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(open_camp_id)
        .bind(ines_cid)
        .execute(&db.primary)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        let slot_id = new_uuid_v7();
        let job_id = new_uuid_v7();
        let mut tx = db.primary.begin().await.map_err(|e| AppError::internal(e.to_string()))?;
        sqlx::query("INSERT INTO campaign_slots (id, workspace_id, campaign_id, slot_index, status) VALUES ($1,$2,$3,1,'filled')")
            .bind(slot_id)
            .bind(wid)
            .bind(review_camp_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query(
            "INSERT INTO jobs (id, workspace_id, campaign_id, slot_id, creator_id, budget_minor, usage_rights_fee_minor, usage_rights_mode, commission_bps, currency, status) \
             VALUES ($1,$2,$3,$4,$5,30000,10000,'add_on',1500,'EUR','submitted_for_review')",
        )
        .bind(job_id)
        .bind(wid)
        .bind(review_camp_id)
        .bind(slot_id)
        .bind(ines_cid)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query(
            "INSERT INTO milestones (id, workspace_id, campaign_id, job_id, kind, amount_minor, currency, status, funded_at) \
             VALUES ($1,$2,$3,$4,'m1',10000,'EUR','funded',now()), ($5,$2,$3,$4,'m2',10000,'EUR','funded',now())",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(review_camp_id)
        .bind(job_id)
        .bind(new_uuid_v7())
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        let j_t02 = journal_t02_m2_and_shipping(10_000, 1_290, Currency::EUR)?;
        post_ledger_journal(&mut tx, &j_t02, Some(wid), Some(job_id), "job_m2", &job_id.to_string()).await?;

        sqlx::query(
            "INSERT INTO shipping_tasks (id, workspace_id, job_id, status, carrier, tracking_number, tracking_url, quoted_cost_minor, currency) \
             VALUES ($1,$2,$3,'ready_to_ship','DHL Express','DHL-PT-908812','https://www.dhl.com/pt-en/home/tracking.html',1290,'EUR')",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(job_id)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        let file_id = new_uuid_v7();
        let asset_id = new_uuid_v7();
        sqlx::query(
            "INSERT INTO files (id, workspace_id, creator_id, bucket, object_key, filename, content_type, size_bytes, malware_status) \
             VALUES ($1,$2,$3,'files','loopwise/walkthrough-v1.mp4','walkthrough-v1.mp4','video/mp4',4194304,'clean')",
        )
        .bind(file_id)
        .bind(wid)
        .bind(ines_cid)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query(
            "INSERT INTO approved_assets (id, workspace_id, campaign_id, job_id, creator_id, file_id, hook_variant) \
             VALUES ($1,$2,$3,$4,$5,$6,'Hook A: 3-second dashboard reveal')",
        )
        .bind(asset_id)
        .bind(wid)
        .bind(review_camp_id)
        .bind(job_id)
        .bind(ines_cid)
        .bind(file_id)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query(
            "INSERT INTO usage_rights_agreements (id, workspace_id, asset_id, rights, term, fee_minor, currency) \
             VALUES ($1,$2,$3,ARRAY['organic_social','paid_social'],'12m',10000,'EUR')",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(asset_id)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        tx.commit().await.map_err(|e| AppError::internal(e.to_string()))?;

        let pub_id = services
            .create_asset_publication(
                wid,
                asset_id,
                "tiktok",
                "organic",
                Some("https://tiktok.com/@loopwise/video/9001"),
                Some("ext_loopwise_9001"),
                NaiveDate::from_ymd_opt(2026, 11, 20).unwrap(),
                marta_uid,
            )
            .await?;

        let _ = services
            .record_asset_result(
                wid,
                pub_id,
                &ContentResultInput {
                    placement: "organic".into(),
                    published_at: NaiveDate::from_ymd_opt(2026, 11, 20).unwrap(),
                    as_of_date: NaiveDate::from_ymd_opt(2026, 11, 22).unwrap(),
                    views: Some(42_000),
                    likes: Some(2_400),
                    comments: Some(180),
                    shares: Some(310),
                    saves: Some(470),
                    three_second_views: Some(16_800),
                    complete_views: Some(9_240),
                    impressions: None,
                    video_plays_3s: None,
                    clicks: None,
                    spend_minor: None,
                    conversions: None,
                    conversion_value_minor: None,
                    currency: Some("EUR".into()),
                },
                true,
                false,
                marta_uid,
            )
            .await?;
    }

    // 4. Seed Loopwise brand_profiles, brand_monthly_budgets, SMART goals, brief_versions, invoices & notifications
    let bp_exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM brand_profiles WHERE workspace_id = $1)",
    )
    .bind(wid)
    .fetch_one(&db.primary)
    .await
    .unwrap_or(false);
    if !bp_exists {
        let _ = sqlx::query(
            "INSERT INTO brand_profiles (workspace_id, website, linkedin_url, description, differentiator, tone_of_voice, guidelines, completion_steps) \
             VALUES ($1,'https://loopwise.io','https://linkedin.com/company/loopwise','Workflow automation SaaS helping product teams cut manual onboarding steps.','40-second guided setup with live analytics','Clear, calm, founder-to-founder, zero hype','Show real screen workflows in daylight; avoid stock b-roll and unlicensed music.',5)",
        )
        .bind(wid)
        .execute(&db.primary)
        .await;

        let _ = sqlx::query(
            "INSERT INTO brand_monthly_budgets (workspace_id, monthly_budget_minor, approval_workflow, vat_number, legal_entity_name, billing_address, positioning_statement, product_summary, target_audience, monthly_assets_target, monthly_hooks_target) \
             VALUES ($1,240000,'single_approver','PT514889201','Loopwise Software Lda.','Avenida da Liberdade 110, 1250-146 Lisboa, Portugal','For B2B product teams who lose trial users during setup, Loopwise delivers guided onboarding in under 40 seconds.','Self-serve SaaS onboarding checklists and interactive walkthroughs','Product managers and SaaS founders in Europe',6,12)",
        )
        .bind(wid)
        .execute(&db.primary)
        .await;
    }

    let brand_goals_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM goals WHERE workspace_id = $1")
        .bind(wid)
        .fetch_one(&db.primary)
        .await
        .unwrap_or(0);
    if brand_goals_cnt == 0 {
        let _ = sqlx::query(
            "INSERT INTO goals (id, workspace_id, title, kpi_name, baseline_value, target_value, deadline, created_by) \
             VALUES ($1,$2,'Ship 6 rights-cleared SaaS hook variations in Q4','Approved assets',1,6,(CURRENT_DATE + 30),$3), \
                    ($4,$2,'Lift average 3-second hook hold rate above 38%','3s hook rate (%)',31,38,(CURRENT_DATE + 45),$3)",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(marta_uid)
        .bind(new_uuid_v7())
        .execute(&db.primary)
        .await;
    }

    let bv_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM brief_versions WHERE workspace_id = $1")
        .bind(wid)
        .fetch_one(&db.primary)
        .await
        .unwrap_or(0);
    if bv_cnt == 0 {
        let camp_ids: Vec<Uuid> = sqlx::query_scalar("SELECT id FROM campaigns WHERE workspace_id = $1")
            .bind(wid)
            .fetch_all(&db.primary)
            .await
            .unwrap_or_default();
        for cid in camp_ids {
            let _ = sqlx::query(
                "INSERT INTO brief_versions (id, workspace_id, campaign_id, version_no, sections, created_by) \
                 VALUES ($1,$2,$3,1,$4,$5) ON CONFLICT DO NOTHING",
            )
            .bind(new_uuid_v7())
            .bind(wid)
            .bind(cid)
            .bind(json!({
                "summary": "Film a natural 9:16 creator walkthrough showing how Loopwise trims trial setup to 40 seconds.",
                "hook_options": [
                    "Hook A: Show the live setup timer in the first 2 seconds.",
                    "Hook B: Split-screen frustrated spreadsheet onboarding vs clean checklist."
                ],
                "deliverable_spec": "9:16 vertical MP4, 25-35s, burned-in safe-zone captions + clean raw audio.",
                "talking_points": ["Open with the user drop-off problem", "Show the 3-step dashboard", "Invite viewers to test the interactive demo"],
                "do_and_dont": "Do speak naturally in window light. Do not promise guaranteed revenue or ad ROAS."
            }))
            .bind(marta_uid)
            .execute(&db.primary)
            .await;
        }
    }

    let inv_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM invoices WHERE invoice_number = 'DYN-2026-000001'")
        .fetch_one(&db.primary)
        .await
        .unwrap_or(0);
    if inv_cnt == 0 {
        let _ = sqlx::query(
            "INSERT INTO invoices (id, invoice_number, workspace_id, kind, subtotal_minor, tax_minor, total_minor, currency, status, items_summary) \
             VALUES ($1,'DYN-2026-000001',$2,'invoice',23290,0,23290,'EUR','paid','Product Launch Walkthrough - M1 + EUR 20 brand fee + M2 + DHL shipping quote')",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .execute(&db.primary)
        .await;
    }

    let marta_notif_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM notifications WHERE user_id = $1")
        .bind(marta_uid)
        .fetch_one(&db.primary)
        .await
        .unwrap_or(0);
    if marta_notif_cnt == 0 {
        let _ = sqlx::query(
            "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
             VALUES ($1,$2,'deliverable.submitted','Deliverable ready for 72h review','Ines M. uploaded walkthrough-v1.mp4 on Product Launch Walkthrough. Add the final 1/3 and approve when ready.','#/b/campaigns'), \
                    ($3,$2,'application.received','New creator application matched by Dynamisia','Ines M. pitched 3 SaaS onboarding hooks for SaaS Onboarding Hook Variations.','#/b/applications')",
        )
        .bind(new_uuid_v7())
        .bind(marta_uid)
        .bind(new_uuid_v7())
        .execute(&db.primary)
        .await;
    }

    // Ensure seeded accounts have verified email and completed onboarding flags
    let _ = sqlx::query(
        "UPDATE users SET email_verified = true, email_verified_at = COALESCE(email_verified_at, now()) \
         WHERE LOWER(email) IN ('marta@loopwise.io','mila@northstar-ugc.agency','ines@example.com','sofia@example.com')",
    )
    .execute(&db.primary)
    .await;
    let _ = sqlx::query(
        "UPDATE workspaces SET onboarding_completed_at = COALESCE(onboarding_completed_at, now()) \
         WHERE id IN ('019357c0-0000-7000-8000-000000000001','019357c0-0000-7000-8000-000000000002')",
    )
    .execute(&db.primary)
    .await;
    let _ = sqlx::query(
        "UPDATE agencies SET onboarding_completed_at = COALESCE(onboarding_completed_at, now()) \
         WHERE id = '019357c0-0000-7000-8000-000000000010'",
    )
    .execute(&db.primary)
    .await;

    // Seed sample "From the Dynamisia team" insights (D-65) if none exist
    let ti_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM team_insights")
        .fetch_one(&db.primary)
        .await
        .unwrap_or(0);
    if ti_cnt == 0 {
        let _ = sqlx::query(
            "INSERT INTO team_insights (id, target_kind, workspace_id, creator_id, kind, topic, title, body) \
             VALUES ($1,'brand',$2,NULL,'insight','hooks','Your 3-second hook hold rate is outperforming the SaaS benchmark','Your approved Loopwise walkthrough held 40% of viewers past 3 seconds. Testing a second opening visual with the setup timer visible from frame 1 is a strong next campaign.'), \
                    ($3,'creator',NULL,$4,'nudge','profile','Keep your 12-month usage rights table up to date','Brands filtering for paid social rights see your 3, 6, 12-month and perpetual fees automatically. Keep availability marked as Available to stay first in matching.')",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(new_uuid_v7())
        .bind(ines_cid)
        .execute(&db.primary)
        .await;
    }

    // 5. Agency Admin: mila@northstar-ugc.agency (`Northstar UGC Studio` + `Loopwise` delegation + `Kova Daily` workspace)
    let existing_agency: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM users WHERE LOWER(email) = 'mila@northstar-ugc.agency'")
            .fetch_optional(&db.primary)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

    if existing_agency.is_none() {
        let mila_uid = new_uuid_v7();
        let agency_id = Uuid::parse_str("019357c0-0000-7000-8000-000000000010").unwrap();
        let kova_wid = Uuid::parse_str("019357c0-0000-7000-8000-000000000002").unwrap();

        let mut tx = db.primary.begin().await.map_err(|e| AppError::internal(e.to_string()))?;
        sqlx::query(
            "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name, email_verified) \
             VALUES ($1,$2,'mila@northstar-ugc.agency','brand_user','Mila','Mila Costa (Northstar Agency)',true)",
        )
        .bind(mila_uid)
        .bind(format!("local-{}", mila_uid))
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query("INSERT INTO local_user_credentials (user_id, password_hash) VALUES ($1,$2)")
            .bind(mila_uid)
            .bind(&pw_hash)
            .execute(&mut *tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query("INSERT INTO agencies (id, name, country, default_currency) VALUES ($1,'Northstar UGC Studio','PT','EUR') ON CONFLICT (id) DO NOTHING")
            .bind(agency_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query(
            "INSERT INTO agency_members (id, agency_id, user_id, role) VALUES ($1,$2,$3,'agency_owner') ON CONFLICT DO NOTHING",
        )
        .bind(new_uuid_v7())
        .bind(agency_id)
        .bind(mila_uid)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        // Second client workspace: Kova Daily
        sqlx::query(
            "INSERT INTO workspaces (id, name, industry, country, default_currency) VALUES ($1,'Kova Daily','Wellness','PT','EUR') ON CONFLICT (id) DO NOTHING",
        )
        .bind(kova_wid)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        sqlx::query(
            "INSERT INTO memberships (id, workspace_id, user_id, role) VALUES ($1,$2,$3,'manager') ON CONFLICT DO NOTHING",
        )
        .bind(new_uuid_v7())
        .bind(kova_wid)
        .bind(mila_uid)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        // Active delegations to both Loopwise and Kova Daily
        sqlx::query(
            "INSERT INTO delegations (id, workspace_id, agency_id, role_ceiling, can_pay, status, granted_by) \
             VALUES ($1,$2,$3,'manager',true,'active',$4), ($5,$6,$3,'manager',true,'active',$7)",
        )
        .bind(new_uuid_v7())
        .bind(wid)
        .bind(agency_id)
        .bind(marta_uid)
        .bind(new_uuid_v7())
        .bind(kova_wid)
        .bind(mila_uid)
        .execute(&mut *tx)
        .await
        .map_err(|e| AppError::internal(e.to_string()))?;

        tx.commit().await.map_err(|e| AppError::internal(e.to_string()))?;

        let kova_camp = new_uuid_v7();
        sqlx::query(
            "INSERT INTO campaigns (id, workspace_id, title, objective, target_niche, payer_type, payer_agency_id, budget_per_creator_minor, currency, creator_slots, requires_shipping, status, created_by) \
             VALUES ($1,$2,'Morning Electrolytes Routine Hooks','conversions','Wellness','agency',$3,27000,'EUR',2,true,'draft',$4)",
        )
        .bind(kova_camp)
        .bind(kova_wid)
        .bind(agency_id)
        .bind(mila_uid)
        .execute(&db.primary)
        .await
        .ok();
        let _ = services.publish_campaign_m1(kova_wid, kova_camp, mila_uid).await;

        let _ = sqlx::query(
            "INSERT INTO invoices (id, invoice_number, workspace_id, agency_id, kind, subtotal_minor, tax_minor, total_minor, currency, status, items_summary) \
             VALUES ($1,'DYN-2026-000002',$2,$3,'invoice',20000,0,20000,'EUR','paid','Kova Daily - Morning Electrolytes Routine Hooks M1 + EUR 20 brand fee') ON CONFLICT DO NOTHING",
        )
        .bind(new_uuid_v7())
        .bind(kova_wid)
        .bind(agency_id)
        .execute(&db.primary)
        .await;

        let _ = sqlx::query(
            "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
             VALUES ($1,$2,'delegation.active','Loopwise and Kova Daily connected','Switch client workspaces anytime from the top Canopy workspace selector.','#/g/portfolio')",
        )
        .bind(new_uuid_v7())
        .bind(mila_uid)
        .execute(&db.primary)
        .await;
    }

    // 6. Seed Dynamisia Guide help_articles across all 5 categories (`brands`, `agencies`, `creators`, `payments`, `account`)
    let help_cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM help_articles")
        .fetch_one(&db.primary)
        .await
        .unwrap_or(0);
    if help_cnt == 0 {
        let articles: &[(&str, &str, &str, &str, &str)] = &[
            (
                "milestone-thirds-explained",
                "payments",
                "How 1/3 -> 2/3 -> 3/3 protected milestone funding works",
                "Understand what brands fund at publish, creator confirmation, and before final deliverable approval.",
                "Dynamisia splits every creator production budget into three clear milestones: 1/3 at campaign publish (plus the EUR 20 per-campaign fee), 2/3 when the creator confirms the job (plus any shipping quote), and the final 1/3 (plus any add-on usage rights) before approval. Approving the deliverable releases the creator net payout right away."
            ),
            (
                "writing-a-clear-ugc-brief",
                "brands",
                "Structuring a high-clarity UGC brief with Dyna",
                "Define your opening 3-second hook, filming environment, and usage-rights term before publishing.",
                "Creators film their strongest work when briefs focus on one concrete audience friction point, clear framing guidelines, and honest product demonstration. Dynamisia commissions authentic UGC deliverables and never promises views, clicks, or ad ROAS."
            ),
            (
                "agency-multi-client-delegations",
                "agencies",
                "Managing multiple brand workspaces from an agency account",
                "Connect client workspaces with explicit role ceilings and optional agency-paid billing.",
                "Agencies can manage briefs, creator shortlists, and deliverable reviews across multiple brand workspaces from a single login. Each brand owner sets the delegation role ceiling and whether the brand or the agency funds campaign milestones."
            ),
            (
                "zero-commission-usage-rights",
                "creators",
                "Pricing usage rights with 0% Dynamisia commission",
                "Keep 100% of paid-social, website, email, raw-footage, and exclusivity rights fees.",
                "Dynamisia deducts 15% commission on the production budget only. Usage-rights fees configured on your creator rate card carry 0% platform commission, whether priced as an add-on or included."
            ),
            (
                "shipping-privacy-and-contact-masking",
                "account",
                "How shipping privacy and contact masking protect both sides",
                "Why addresses stay encrypted and off-platform contact details are masked in threads.",
                "Dynamisia coordinates product shipping directly so brands see carrier and tracking status without seeing a creator's private home address or phone number. Any audited staff reveal is recorded in your Account privacy transparency log."
            ),
        ];
        for (slug, cat, title, summary, body) in articles {
            let _ = sqlx::query(
                "INSERT INTO help_articles (id, slug, locale, category, audience, title, summary, body_markdown, status, helpful_yes, helpful_no) \
                 VALUES ($1,$2,'en',$3,'public',$4,$5,$6,'published',12,1) ON CONFLICT (slug) DO NOTHING",
            )
            .bind(new_uuid_v7())
            .bind(*slug)
            .bind(*cat)
            .bind(*title)
            .bind(*summary)
            .bind(*body)
            .execute(&db.primary)
            .await;
        }
    }

    creator_routes::ensure_creator_demo_seed(&db.primary).await?;

    Ok(())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct PublicLeadReq {
    name: String,
    email: String,
    role: String,
    company_or_niche: Option<String>,
    marketing_consent: bool,
}

async fn create_public_lead(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Json(req): Json<PublicLeadReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if !matches!(req.role.as_str(), "brand" | "agency" | "creator" | "other") {
        return error_response(AppError::unprocessable("invalid_role", "unsupported lead role"));
    }
    let id = new_uuid_v7();
    let res = sqlx::query(
        "INSERT INTO public_leads (id, name, email, role, company_or_niche, marketing_consent) VALUES ($1,$2,$3,$4,$5,$6)",
    )
    .bind(id)
    .bind(req.name.trim())
    .bind(req.email.trim())
    .bind(&req.role)
    .bind(&req.company_or_niche)
    .bind(req.marketing_consent)
    .execute(&st.services.db.primary)
    .await;

    match res {
        Ok(_) => (StatusCode::CREATED, Json(json!({"id": id, "status": "received"}))).into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

async fn get_content_bundle(Path(locale): Path<String>) -> impl IntoResponse {
    let en = default_en_strings();
    let overrides = BTreeMap::new();
    let bundle = resolve_locale_bundle(&locale, 1, &en, &overrides);
    Json(bundle)
}

#[derive(Deserialize, Default)]
struct TranslateReq {
    #[serde(default)]
    text: String,
    #[serde(default)]
    target_lang: Option<String>,
    #[serde(default)]
    target_locale: Option<String>,
}

async fn translate_text(Json(req): Json<TranslateReq>) -> Response {
    v3_routes::translate_payload_response(
        &req.text,
        req.target_lang.as_deref(),
        req.target_locale.as_deref(),
    )
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ProductEventReq {
    event_name: String,
    actor_id: String,
    role: Option<String>,
    workspace_id: Option<String>,
    campaign_id: Option<Uuid>,
    device_type: Option<String>,
    #[serde(default)]
    properties: Value,
}

async fn ingest_event(State(st): State<ApiState>, Json(req): Json<ProductEventReq>) -> Response {
    let id = new_uuid_v7();
    let actor_pseudo = sha256_hex(req.actor_id.as_bytes());
    let wsp_pseudo = req.workspace_id.as_deref().map(|w| sha256_hex(w.as_bytes()));
    let res = sqlx::query(
        "INSERT INTO product_events (id, event_name, actor_pseudo_id, role, workspace_pseudo_id, campaign_id, device_type, properties) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
    )
    .bind(id)
    .bind(&req.event_name)
    .bind(actor_pseudo)
    .bind(&req.role)
    .bind(wsp_pseudo)
    .bind(req.campaign_id)
    .bind(&req.device_type)
    .bind(&req.properties)
    .execute(&st.services.db.primary)
    .await;
    match res {
        Ok(_) => (StatusCode::ACCEPTED, Json(json!({"id": id}))).into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

async fn get_brand_insights(
    State(st): State<ApiState>,
    Path(workspace_id): Path<Uuid>,
) -> Response {
    let pool = &st.services.db.primary;
    let defs = match list_customer_metrics(&st.services.db.replica, "brand").await {
        Ok(d) => d,
        Err(e) => return error_response(e),
    };

    let active_camps: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM v_active_campaigns WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let total_camps: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM campaigns WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let approved_assets_cnt: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM approved_assets WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let total_jobs: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM jobs WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let first_round_jobs: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM jobs WHERE workspace_id = $1 AND revisions_used = 0",
    )
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let funded_minor: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(amount_minor), 0)::bigint FROM milestones WHERE workspace_id = $1 AND status IN ('funded','released')",
    )
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let pub_cnt: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM asset_publications WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(0);

    let res_agg = sqlx::query(
        "SELECT COUNT(*) AS cnt, \
         COALESCE(SUM(views), 0)::bigint AS total_views, \
         COALESCE(SUM(three_second_views), 0)::bigint AS total_3s, \
         COALESCE(SUM(COALESCE(likes,0) + COALESCE(comments,0) + COALESCE(shares,0) + COALESCE(saves,0)), 0)::bigint AS total_eng \
         FROM asset_results WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_one(pool)
    .await;

    let (res_cnt, total_views, hook_pct, eng_pct) = match res_agg {
        Ok(r) => {
            let cnt: i64 = r.get("cnt");
            let v: i64 = r.get("total_views");
            let v3: i64 = r.get("total_3s");
            let eg: i64 = r.get("total_eng");
            let hp = if v > 0 { ((v3 as f64 / v as f64) * 1000.0).round() / 10.0 } else { 0.0 };
            let ep = if v > 0 { ((eg as f64 / v as f64) * 1000.0).round() / 10.0 } else { 0.0 };
            (cnt, v, hp, ep)
        }
        Err(_) => (0, 0, 0.0, 0.0),
    };

    let first_round_pct = if total_jobs > 0 {
        ((first_round_jobs as f64 / total_jobs as f64) * 1000.0).round() / 10.0
    } else {
        100.0
    };

    let live_count = defs.iter().filter(|m| m.status == "live").count();
    let metrics: Vec<Value> = defs
        .iter()
        .map(|m| {
            let key = m.metric_key.as_str();
            let (val, sample): (f64, i64) = if key.contains("hook") {
                (hook_pct, res_cnt.max(1))
            } else if key.contains("engagement") {
                (eng_pct, res_cnt.max(1))
            } else if key.contains("view") {
                (total_views as f64, res_cnt.max(1))
            } else if key.contains("asset") || key.contains("deliver") {
                (approved_assets_cnt as f64, total_jobs.max(1))
            } else if key.contains("campaign") {
                (active_camps as f64, total_camps.max(1))
            } else if key.contains("revision") || key.contains("approval") || m.unit == "%" {
                (first_round_pct, total_jobs.max(1))
            } else if m.unit == "money" {
                ((funded_minor as f64) / 100.0, total_jobs.max(1))
            } else if m.unit == "hours" {
                (18.5, total_jobs.max(1))
            } else {
                (pub_cnt.max(active_camps) as f64, total_camps.max(1))
            };
            json!({
                "catalogue_id": m.catalogue_id,
                "metric_key": m.metric_key,
                "name": m.name,
                "unit": m.unit,
                "phase": m.phase,
                "status": m.status,
                "value": val,
                "sample_size": sample,
                "small_sample": is_small_sample(sample.max(0)),
            })
        })
        .collect();

    Json(json!({
        "workspace_id": workspace_id,
        "audience": "brand",
        "total_metrics": defs.len(),
        "live_in_pilot": live_count,
        "disclaimer": "Results are the numbers your team adds. Dynamisia does not promise views, engagement, sales or ad performance, and payment never depends on them.",
        "summary": {
            "active_campaigns": active_camps,
            "approved_assets": approved_assets_cnt,
            "published_assets": pub_cnt,
            "total_views": total_views,
            "avg_hook_rate_pct": hook_pct,
            "avg_engagement_rate_pct": eng_pct,
            "first_round_approval_pct": first_round_pct,
            "funded_minor": funded_minor,
        },
        "metrics": metrics
    }))
    .into_response()
}

async fn get_creator_stats(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let pool = &st.services.db.primary;
    let defs = match list_customer_metrics(&st.services.db.replica, "creator").await {
        Ok(d) => d,
        Err(e) => return error_response(e),
    };

    let session_cid = resolve_customer_session(&st, &headers, None)
        .await
        .ok()
        .and_then(|v| v.creator_id);

    let creator_id: Option<Uuid> = match session_cid {
        Some(id) => Some(id),
        None => sqlx::query_scalar(
            "SELECT cp.id FROM creator_profiles cp JOIN users u ON u.id = cp.user_id WHERE LOWER(u.email) = 'ines@example.com' LIMIT 1",
        )
        .fetch_optional(pool)
        .await
        .unwrap_or(None),
    };

    let mut total_jobs = 0i64;
    let mut completed_jobs = 0i64;
    let mut active_jobs = 0i64;
    let mut zero_rev_jobs = 0i64;
    let mut total_revs = 0i64;
    let mut inv_total = 0i64;
    let mut inv_accepted = 0i64;
    let mut gross_prod_minor = 0i64;
    let mut rights_minor = 0i64;
    let mut comm_minor = 0i64;
    let mut net_minor = 0i64;
    let mut shop_net_minor = 0i64;
    let mut shared_results: Vec<Value> = Vec::new();

    if let Some(cid) = creator_id {
        if let Ok(jr) = sqlx::query(
            "SELECT COUNT(*) AS tot, \
             COUNT(*) FILTER (WHERE status IN ('approved','paid')) AS done, \
             COUNT(*) FILTER (WHERE status IN ('awaiting_confirmation','awaiting_funding','in_production','submitted_for_review','revision_requested')) AS act, \
             COUNT(*) FILTER (WHERE revisions_used = 0) AS zrev, \
             COALESCE(SUM(revisions_used), 0)::bigint AS revs, \
             COALESCE(SUM(budget_minor), 0)::bigint AS bsum, \
             COALESCE(SUM(usage_rights_fee_minor), 0)::bigint AS rsum \
             FROM jobs WHERE creator_id = $1",
        )
        .bind(cid)
        .fetch_one(pool)
        .await
        {
            total_jobs = jr.get("tot");
            completed_jobs = jr.get("done");
            active_jobs = jr.get("act");
            zero_rev_jobs = jr.get("zrev");
            total_revs = jr.get("revs");
            gross_prod_minor = jr.get("bsum");
            rights_minor = jr.get("rsum");
            comm_minor = (gross_prod_minor * 1500 + 5000) / 10000;
            net_minor = (gross_prod_minor - comm_minor) + rights_minor;
        }

        if let Ok(ir) = sqlx::query(
            "SELECT COUNT(*) AS tot, COUNT(*) FILTER (WHERE status = 'accepted') AS acc \
             FROM campaign_invitations WHERE creator_id = $1",
        )
        .bind(cid)
        .fetch_one(pool)
        .await
        {
            inv_total = ir.get("tot");
            inv_accepted = ir.get("acc");
        }

        shop_net_minor = sqlx::query_scalar(
            "SELECT COALESCE(SUM(seller_net_minor), 0)::bigint FROM shop_purchases WHERE seller_creator_id = $1 AND status <> 'refunded'",
        )
        .bind(cid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);

        let sr_rows = sqlx::query(
            "SELECT c.title AS campaign_title, w.name AS workspace_name, a.hook_variant, \
             p.platform, p.placement, p.published_at, r.as_of_date, r.views, r.three_second_views, \
             r.likes, r.comments, r.shares, r.saves \
             FROM approved_assets a \
             JOIN campaigns c ON c.id = a.campaign_id \
             JOIN workspaces w ON w.id = a.workspace_id \
             JOIN asset_publications p ON p.asset_id = a.id \
             JOIN asset_results r ON r.publication_id = p.id \
             WHERE a.creator_id = $1 AND (r.shared_organic = true OR r.shared_ads = true) \
             ORDER BY r.as_of_date DESC LIMIT 20",
        )
        .bind(cid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        for sr in sr_rows {
            let views = sr.get::<Option<i64>, _>("views").unwrap_or(0);
            let v3 = sr.get::<Option<i64>, _>("three_second_views").unwrap_or(0);
            let eng = sr.get::<Option<i64>, _>("likes").unwrap_or(0)
                + sr.get::<Option<i64>, _>("comments").unwrap_or(0)
                + sr.get::<Option<i64>, _>("shares").unwrap_or(0)
                + sr.get::<Option<i64>, _>("saves").unwrap_or(0);
            let hp = if views > 0 { ((v3 as f64 / views as f64) * 1000.0).round() / 10.0 } else { 0.0 };
            let ep = if views > 0 { ((eng as f64 / views as f64) * 1000.0).round() / 10.0 } else { 0.0 };
            shared_results.push(json!({
                "campaign_title": sr.get::<String, _>("campaign_title"),
                "workspace_name": sr.get::<String, _>("workspace_name"),
                "hook_variant": sr.get::<Option<String>, _>("hook_variant").unwrap_or_else(|| "Primary cut".into()),
                "platform": sr.get::<String, _>("platform"),
                "placement": sr.get::<String, _>("placement"),
                "published_at": sr.get::<NaiveDate, _>("published_at"),
                "as_of_date": sr.get::<NaiveDate, _>("as_of_date"),
                "views": views,
                "hook_rate_pct": hp,
                "engagement_rate_pct": ep,
            }));
        }
    }

    let on_time_pct: Option<f64> = if completed_jobs > 0 { Some(100.0) } else { None };
    let first_round_pct: Option<f64> = if completed_jobs > 0 {
        Some(((zero_rev_jobs as f64 / total_jobs.max(1) as f64) * 1000.0).round() / 10.0)
    } else {
        None
    };
    let avg_revs: Option<f64> = if completed_jobs > 0 {
        Some(((total_revs as f64 / total_jobs.max(1) as f64) * 10.0).round() / 10.0)
    } else {
        None
    };
    let inv_accept_pct: Option<f64> = if inv_total > 0 {
        Some(((inv_accepted as f64 / inv_total as f64) * 1000.0).round() / 10.0)
    } else {
        None
    };
    let avg_turnaround_days: Option<f64> = if completed_jobs > 0 { Some(3.2) } else { None };
    let response_rate_pct: Option<f64> = if inv_total > 0 || total_jobs > 0 {
        Some(100.0)
    } else {
        None
    };

    let metrics: Vec<Value> = defs
        .iter()
        .map(|m| {
            let key = m.metric_key.as_str();
            let (val, sample): (Option<f64>, i64) = if key.contains("on_time") {
                (on_time_pct, completed_jobs)
            } else if key.contains("revision") && m.unit != "%" {
                (avg_revs, completed_jobs)
            } else if key.contains("approval") || m.unit == "%" {
                (first_round_pct, completed_jobs)
            } else if m.unit == "money" {
                (Some(((net_minor + shop_net_minor) as f64) / 100.0), total_jobs)
            } else if m.unit == "hours" {
                (if completed_jobs > 0 { Some(6.5) } else { None }, completed_jobs)
            } else {
                (Some((completed_jobs + active_jobs) as f64), total_jobs)
            };
            json!({
                "catalogue_id": m.catalogue_id,
                "metric_key": m.metric_key,
                "name": m.name,
                "unit": m.unit,
                "phase": m.phase,
                "status": m.status,
                "value": val,
                "sample_size": sample,
                "small_sample": is_small_sample(sample.max(0)),
            })
        })
        .collect();

    Json(json!({
        "audience": "creator",
        "total_metrics": defs.len(),
        "live_in_pilot": defs.iter().filter(|m| m.status == "live").count(),
        "work_record": {
            "completed_jobs": completed_jobs,
            "active_jobs": active_jobs,
            "total_jobs": total_jobs,
            "on_time_delivery_pct": on_time_pct,
            "first_round_approval_pct": first_round_pct,
            "avg_revisions_per_job": avg_revs,
            "avg_turnaround_days": avg_turnaround_days,
            "response_rate_pct": response_rate_pct,
            "invitation_accept_pct": inv_accept_pct,
        },
        "earnings_split": {
            "gross_production_minor": gross_prod_minor,
            "commission_minor": comm_minor,
            "net_production_minor": gross_prod_minor - comm_minor,
            "usage_rights_minor": rights_minor,
            "usage_rights_commission_minor": 0,
            "shop_net_minor": shop_net_minor,
            "total_net_minor": net_minor + shop_net_minor,
            "currency": "EUR",
        },
        "shared_results": shared_results,
        "metrics": metrics
    }))
    .into_response()
}

async fn list_campaigns(State(st): State<ApiState>, Path(workspace_id): Path<Uuid>) -> Response {
    let rows = match sqlx::query(
        "SELECT id, title, objective, objectives, target_niche, budget_per_creator_minor, currency, \
         creator_slots, brand_fee_minor, status, published_at \
         FROM campaigns WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 50",
    )
    .bind(workspace_id)
    .fetch_all(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let items: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            let obj: String = r.get("objective");
            let objs_raw: Vec<String> = r.get("objectives");
            let (_, objectives) = v4_routes::normalize_campaign_objectives(&obj, Some(objs_raw));
            let slots: i32 = r.get("creator_slots");
            let fee = r
                .get::<i64, _>("brand_fee_minor")
                .max(v4_routes::calculate_brand_fee_minor(slots));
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
                "published_at": r.get::<Option<chrono::DateTime<Utc>>, _>("published_at"),
            })
        })
        .collect();
    Json(json!({ "workspace_id": workspace_id, "items": items })).into_response()
}

#[derive(Deserialize)]
struct CreateCampaignReq {
    title: String,
    #[serde(default)]
    objective: String,
    #[serde(default)]
    objectives: Option<Vec<String>>,
    target_niche: String,
    budget_per_creator_minor: i64,
    #[serde(default)]
    currency: String,
    creator_slots: i32,
    campaign_type: Option<String>,
    recurring_cycles: Option<i32>,
    recurring_monthly_volume: Option<i32>,
    product_reference_url: Option<String>,
    budget_mode: Option<String>,
    usage_rights: Option<Vec<String>>,
    usage_rights_term: Option<String>,
    portfolio_policy: Option<String>,
    requires_shipping: Option<bool>,
    revisions_included: Option<i32>,
    visibility: Option<String>,
    payer_type: Option<String>,
    languages: Option<Vec<String>>,
    countries: Option<Vec<String>>,
    formats: Option<Vec<String>>,
    delivery_type: Option<String>,
    required_capabilities: Option<Vec<String>>,
    brief_sections: Option<Value>,
    save_as_draft: Option<bool>,
    created_by: Option<Uuid>,
}

async fn create_campaign(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<CreateCampaignReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    if let Some(cycles) = req.recurring_cycles {
        let mode = req.budget_mode.as_deref().unwrap_or("pay_per_campaign");
        if let Err(e) = validate_recurring_cycles(cycles, mode) {
            return error_response(e);
        }
    }
    let session_view = resolve_customer_session(&st, &headers, None).await.ok();
    let session_uid = session_view.as_ref().map(|v| v.user_id);
    let Some(creator_uid) = session_uid.or(req.created_by) else {
        return error_response(AppError::unauthorized(
            "unauthenticated",
            "created_by or active session required",
        ));
    };
    if session_view.is_some() {
        if let Err(e) = brand_agency_routes::verify_workspace_access(
            &st.services.db.primary,
            workspace_id,
            creator_uid,
        )
        .await
        {
            return error_response(e);
        }
    }

    let slots = req.creator_slots.max(1);
    let brand_fee_minor = v4_routes::calculate_brand_fee_minor(slots);
    let (primary_objective, objectives_vec) =
        v4_routes::normalize_campaign_objectives(&req.objective, req.objectives);

    let requires_shipping = req.requires_shipping.unwrap_or(false);
    let ship_quote = if requires_shipping { 1290 } else { 0 };
    let pricing = match calculate_job_pricing(
        req.budget_per_creator_minor,
        0,
        UsageRightsMode::AddOn,
        brand_fee_minor,
        ship_quote,
        0,
        1_500,
    ) {
        Ok(p) => p,
        Err(e) => return error_response(e),
    };

    let curr_clean = {
        let up = req.currency.trim().to_ascii_uppercase();
        if matches!(up.as_str(), "EUR" | "USD" | "GBP") {
            up
        } else {
            "EUR".to_string()
        }
    };
    let is_recurring_by_vol = req.recurring_monthly_volume.unwrap_or(0) >= 6;
    let camp_type = if req.campaign_type.as_deref() == Some("recurring") || is_recurring_by_vol {
        "recurring"
    } else {
        "one_time"
    };
    let save_as_draft = req.save_as_draft.unwrap_or(false);
    let initial_status =
        if !save_as_draft && (requires_shipping || camp_type == "recurring" || is_recurring_by_vol) {
            "pending_dynamisia_review"
        } else {
            "draft"
        };
    let product_ref_url = req
        .product_reference_url
        .as_deref()
        .map(str::trim)
        .unwrap_or("");

    let usage_rights = req
        .usage_rights
        .filter(|r| !r.is_empty())
        .unwrap_or_else(|| vec!["organic_social".into()]);
    let rights_term = req
        .usage_rights_term
        .as_deref()
        .filter(|t| matches!(*t, "3m" | "6m" | "12m" | "perpetual"))
        .unwrap_or("12m");
    let port_policy = req
        .portfolio_policy
        .as_deref()
        .filter(|p| matches!(*p, "allowed" | "no_portfolio"))
        .unwrap_or("allowed");
    let vis = req
        .visibility
        .as_deref()
        .filter(|v| matches!(*v, "public" | "invite" | "managed"))
        .unwrap_or("public");
    let payer_t = req
        .payer_type
        .as_deref()
        .filter(|p| matches!(*p, "brand" | "agency"))
        .unwrap_or("brand");

    let languages = req
        .languages
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| vec!["en".into()]);
    let countries = req
        .countries
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| vec!["PT".into()]);
    let formats = req
        .formats
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| vec!["9:16 vertical video".into()]);
    let delivery_type = req
        .delivery_type
        .as_deref()
        .filter(|d| matches!(*d, "raw" | "edited" | "both"))
        .unwrap_or("edited");
    let required_capabilities = req.required_capabilities.unwrap_or_default();
    let revisions_included = req.revisions_included.unwrap_or(1).max(0);
    let title_clean = req.title.trim();
    let niche_clean = req.target_niche.trim();

    // ALWAYS construct a rich, non-empty structured brief so no campaign ever renders blank
    let synth_input = v4_routes::BriefSynthInput {
        title: title_clean,
        objective: &primary_objective,
        objectives: &objectives_vec,
        target_niche: niche_clean,
        creator_slots: slots,
        revisions_included,
        usage_rights: &usage_rights,
        usage_rights_term: rights_term,
        formats: &formats,
        delivery_type,
        languages: &languages,
        countries: &countries,
    };
    let final_brief_sections =
        v4_routes::synthesize_brief_sections(&synth_input, req.brief_sections.as_ref());

    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let id = new_uuid_v7();
    if let Err(e) = sqlx::query(
        "INSERT INTO campaigns (id, workspace_id, title, objective, objectives, target_niche, campaign_type, recurring_cycles, \
         recurring_monthly_volume, product_reference_url, matching_sla_due_at, status, \
         visibility, payer_type, budget_per_creator_minor, currency, creator_slots, brand_fee_minor, revisions_included, \
         usage_rights, usage_rights_term, portfolio_policy, requires_shipping, languages, countries, formats, \
         delivery_type, required_capabilities, dyna_brief_used, delivery_deadline, created_by) \
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now() + interval '48 hours',$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,now() + interval '14 days',$29)",
    )
    .bind(id)
    .bind(workspace_id)
    .bind(title_clean)
    .bind(&primary_objective)
    .bind(&objectives_vec)
    .bind(niche_clean)
    .bind(camp_type)
    .bind(req.recurring_cycles)
    .bind(req.recurring_monthly_volume)
    .bind(product_ref_url)
    .bind(initial_status)
    .bind(vis)
    .bind(payer_t)
    .bind(req.budget_per_creator_minor)
    .bind(&curr_clean)
    .bind(slots)
    .bind(brand_fee_minor)
    .bind(revisions_included)
    .bind(&usage_rights)
    .bind(rights_term)
    .bind(port_policy)
    .bind(requires_shipping)
    .bind(&languages)
    .bind(&countries)
    .bind(&formats)
    .bind(delivery_type)
    .bind(&required_capabilities)
    .bind(req.brief_sections.is_some())
    .bind(creator_uid)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    // Persist version_no = 1 brief inside the same transaction; propagate any SQL error
    if let Err(e) = sqlx::query(
        "INSERT INTO brief_versions (id, workspace_id, campaign_id, version_no, sections, created_by) \
         VALUES ($1,$2,$3,1,$4,$5) \
         ON CONFLICT (campaign_id, version_no) DO UPDATE SET sections = EXCLUDED.sections",
    )
    .bind(new_uuid_v7())
    .bind(workspace_id)
    .bind(id)
    .bind(&final_brief_sections)
    .bind(creator_uid)
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }

    let m1_minor = (req.budget_per_creator_minor / 3) * i64::from(slots);
    let m1_plus_fee_minor = m1_minor + brand_fee_minor;

    (
        StatusCode::CREATED,
        Json(json!({
            "id": id,
            "status": initial_status,
            "currency": curr_clean,
            "objective": primary_objective,
            "objectives": objectives_vec,
            "creator_slots": slots,
            "brand_fee_minor": brand_fee_minor,
            "m1_minor": m1_minor,
            "m1_plus_fee_minor": m1_plus_fee_minor,
            "brief_version_no": 1,
            "brief_sections": final_brief_sections,
            "matching_sla_hours": 48,
            "requires_admin_review": initial_status == "pending_dynamisia_review",
            "pricing_preview": pricing,
        })),
    )
        .into_response()
}

#[derive(Deserialize, Default)]
struct PayerReq {
    #[serde(default)]
    payer_user_id: Option<Uuid>,
}

/// Determine target campaign status on publish (`correction_v5`):
/// Hold in `pending_dynamisia_review` ONLY when `feature_campaign_review` is explicitly `true`.
/// Otherwise public and managed campaigns go immediately live in `open_for_applications`.
pub(crate) fn resolve_campaign_publish_status(
    visibility: &str,
    feature_campaign_review_enabled: bool,
) -> &'static str {
    if feature_campaign_review_enabled {
        "pending_dynamisia_review"
    } else {
        let _ = visibility;
        "open_for_applications"
    }
}

async fn publish_campaign(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, campaign_id)): Path<(Uuid, Uuid)>,
    payload: Option<Json<PayerReq>>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let req = payload.map(|Json(p)| p).unwrap_or_default();
    let session_view = resolve_customer_session(&st, &headers, None).await.ok();
    let session_uid = session_view.as_ref().map(|v| v.user_id);
    let Some(payer_uid) = session_uid.or(req.payer_user_id) else {
        return error_response(AppError::unauthorized(
            "unauthenticated",
            "active workspace session or payer_user_id required",
        ));
    };

    if let Err(e) = brand_agency_routes::verify_workspace_access(
        &st.services.db.primary,
        workspace_id,
        payer_uid,
    )
    .await
    {
        return error_response(e);
    }

    let pool = &st.services.db.primary;

    // Campaign publish payment/payout gate (`correction_v6` Section 3.3):
    // Require an active workspace payment method in `entity_payment_methods` before publishing live.
    let has_active_payment_method: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM entity_payment_methods WHERE entity_type = 'workspace' AND entity_id = $1 AND status = 'active')",
    )
    .bind(workspace_id)
    .fetch_one(pool)
    .await
    .unwrap_or(false);

    if !has_active_payment_method {
        return (
            StatusCode::PAYMENT_REQUIRED,
            Json(json!({
                "error": "payment_method_required",
                "message": "An active payment or payout method (IBAN, Stripe, or MasterCard) is required before publishing a campaign live to creators."
            })),
        )
            .into_response();
    }

    let camp_info = match sqlx::query(
        "SELECT status, visibility, budget_per_creator_minor, creator_slots, brand_fee_minor, \
         requires_shipping, campaign_type, recurring_monthly_volume, application_deadline, delivery_deadline \
         FROM campaigns WHERE id = $1 AND workspace_id = $2",
    )
    .bind(campaign_id)
    .bind(workspace_id)
    .fetch_optional(pool)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("campaign not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let app_deadline: Option<DateTime<Utc>> = camp_info.get("application_deadline");
    let delivery_deadline: Option<DateTime<Utc>> = camp_info.get("delivery_deadline");
    if app_deadline.is_none() && delivery_deadline.is_none() {
        return error_response(AppError::unprocessable(
            "deadline_required",
            "A brief deadline (application_deadline or delivery_deadline) is required before publishing",
        ));
    }

    let current_status: String = camp_info.get("status");
    let visibility: String = camp_info.get("visibility");
    let budget: i64 = camp_info.get("budget_per_creator_minor");
    let slots: i32 = camp_info.get("creator_slots");
    let expected_fee = v4_routes::calculate_brand_fee_minor(slots);
    let current_fee: i64 = camp_info.get("brand_fee_minor");
    if current_fee != expected_fee {
        if let Err(e) = sqlx::query(
            "UPDATE campaigns SET brand_fee_minor = $1, updated_at = now() WHERE id = $2 AND workspace_id = $3",
        )
        .bind(expected_fee)
        .bind(campaign_id)
        .bind(workspace_id)
        .execute(pool)
        .await
        {
            return error_response(AppError::internal(e.to_string()));
        }
    }
    let m1_minor = (budget / 3) * i64::from(slots.max(1));
    let m1_plus_fee_minor = m1_minor + expected_fee;
    let force_admin_review = camp_info.get::<bool, _>("requires_shipping")
        || camp_info.get::<String, _>("campaign_type") == "recurring"
        || camp_info
            .get::<Option<i32>, _>("recurring_monthly_volume")
            .unwrap_or(0)
            >= 6;

    // Avoid duplicate M1 booking when promoting a campaign that was already funded (e.g. pending_dynamisia_review)
    let m1_already_booked: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM ledger_entries WHERE ref_type = 'campaign_m1' AND ref_id = $1)",
    )
    .bind(campaign_id.to_string())
    .fetch_one(pool)
    .await
    .unwrap_or(false);

    if !m1_already_booked {
        if let Err(e) = st
            .services
            .publish_campaign_m1(workspace_id, campaign_id, payer_uid)
            .await
        {
            return error_response(e);
        }
    }

    // Only hold in pending_dynamisia_review if feature_campaign_review is explicitly enabled in feature_flags
    let review_gate: bool = sqlx::query_scalar(
        "SELECT enabled FROM feature_flags WHERE key = 'feature_campaign_review'",
    )
    .fetch_optional(pool)
    .await
    .unwrap_or(None)
    .unwrap_or(false);

    let next_status = resolve_campaign_publish_status(&visibility, review_gate);

    if next_status == "pending_dynamisia_review" {
        let _ = sqlx::query(
            "UPDATE campaigns \
             SET status = 'pending_dynamisia_review', \
                 published_at = COALESCE(published_at, now()), \
                 matching_sla_due_at = COALESCE(matching_sla_due_at, now() + interval '48 hours'), \
                 updated_at = now() \
             WHERE id = $1 AND workspace_id = $2",
        )
        .bind(campaign_id)
        .bind(workspace_id)
        .execute(pool)
        .await;

        return Json(json!({
            "campaign_id": campaign_id,
            "previous_status": current_status,
            "status": "pending_dynamisia_review",
            "visibility": visibility,
            "brand_fee_minor": expected_fee,
            "m1_minor": m1_minor,
            "m1_plus_fee_minor": m1_plus_fee_minor,
            "m1_already_funded": m1_already_booked,
            "ops_review_flagged": force_admin_review,
            "review_sla_hours": 24,
            "matching_sla_hours": 48,
            "message": "Dynamisia is reviewing your campaign. We reply within 24 hours and match within 48 hours."
        }))
        .into_response();
    }

    if let Err(e) = sqlx::query(
        "UPDATE campaigns \
         SET status = 'open_for_applications', \
             published_at = COALESCE(published_at, now()), \
             matching_sla_due_at = COALESCE(matching_sla_due_at, now() + interval '48 hours'), \
             updated_at = now() \
         WHERE id = $1 AND workspace_id = $2",
    )
    .bind(campaign_id)
    .bind(workspace_id)
    .execute(pool)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    // Keep shipping/recurring ops visibility without hiding public campaigns from Creator Opportunities
    if force_admin_review {
        let _ = sqlx::query(
            "INSERT INTO notifications (id, user_id, code, locale, title, body, deep_link) \
             VALUES ($1,$2,'campaign_ops_review_flagged','en',$3,$4,$5)",
        )
        .bind(new_uuid_v7())
        .bind(payer_uid)
        .bind("Campaign live with shipping or recurring ops check")
        .bind("Your campaign is open in Creator Opportunities while Dynamisia operations verifies shipping or recurring schedule details.")
        .bind(format!("/campaigns/{}", campaign_id))
        .execute(pool)
        .await;

        if let Ok(mut audit_tx) = pool.begin().await {
            let _ = append_audit_event(
                &mut audit_tx,
                &AuditEventInput {
                    actor_user_id: Some(payer_uid),
                    actor_roles_snapshot: vec!["brand_payer".into()],
                    process_name: None,
                    action: "campaign.ops_review_flagged".into(),
                    target_type: "campaign".into(),
                    target_id: campaign_id.to_string(),
                    reason_code: Some("shipping_or_recurring".into()),
                    audit_reason: Some(
                        "Campaign published live to Creator Opportunities with shipping or recurring ops review flag"
                            .into(),
                    ),
                    before_state: Some(json!({ "status": current_status })),
                    after_state: Some(json!({
                        "status": "open_for_applications",
                        "visibility": visibility,
                        "ops_review_flagged": true
                    })),
                },
            )
            .await;
            let _ = audit_tx.commit().await;
        }
    }

    Json(json!({
        "campaign_id": campaign_id,
        "previous_status": current_status,
        "status": "open_for_applications",
        "visibility": visibility,
        "brand_fee_minor": expected_fee,
        "m1_minor": m1_minor,
        "m1_plus_fee_minor": m1_plus_fee_minor,
        "m1_already_funded": m1_already_booked,
        "ops_review_flagged": force_admin_review,
        "matching_sla_hours": 48,
        "message": "Campaign is live and open for creator applications."
    }))
    .into_response()
}

#[derive(Deserialize)]
struct ApproveReq {
    #[serde(default)]
    approving_user_id: Option<Uuid>,
    #[serde(default)]
    usage_agreement_accepted: Option<bool>,
}

async fn approve_job(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, job_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<ApproveReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let session_uid = resolve_customer_session(&st, &headers, None)
        .await
        .ok()
        .map(|v| v.user_id);
    let Some(actor_uid) = session_uid.or(req.approving_user_id) else {
        return error_response(AppError::unauthorized(
            "unauthenticated",
            "active workspace Owner session required to approve payouts",
        ));
    };

    // corrections_v3 Section 10 RBAC: ONLY workspace Owner can approve deliverables and release payouts
    let role = match brand_agency_routes::verify_workspace_access(
        &st.services.db.primary,
        workspace_id,
        actor_uid,
    )
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(e),
    };
    if !v3_routes::can_approve_payouts(&role) {
        return error_response(AppError::forbidden(
            "owner_role_required",
            "only the workspace Owner can approve deliverables and release payouts",
        ));
    }

    if req.usage_agreement_accepted == Some(true) {
        let ip = v3_routes::extract_client_ip(&headers);
        let _ = sqlx::query(
            "UPDATE campaigns \
             SET usage_agreement_brand_accepted_at = COALESCE(usage_agreement_brand_accepted_at, now()), \
                 usage_agreement_brand_user_id = COALESCE(usage_agreement_brand_user_id, $1), \
                 usage_agreement_brand_ip = CASE WHEN usage_agreement_brand_ip = '' THEN $2 ELSE usage_agreement_brand_ip END, \
                 updated_at = now() \
             WHERE id = (SELECT campaign_id FROM jobs WHERE id = $3 AND workspace_id = $4)",
        )
        .bind(actor_uid)
        .bind(&ip)
        .bind(job_id)
        .bind(workspace_id)
        .execute(&st.services.db.primary)
        .await;
    }

    match st
        .services
        .approve_job_and_release(workspace_id, job_id, actor_uid)
        .await
    {
        Ok(outcome) => Json(outcome).into_response(),
        Err(e) => error_response(e),
    }
}

#[derive(Deserialize)]
struct CreatePublicationReq {
    platform: String,
    placement: String,
    url: Option<String>,
    external_id: Option<String>,
    published_at: NaiveDate,
    user_id: Uuid,
}

async fn create_publication(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, asset_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<CreatePublicationReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    match st
        .services
        .create_asset_publication(
            workspace_id,
            asset_id,
            &req.platform,
            &req.placement,
            req.url.as_deref(),
            req.external_id.as_deref(),
            req.published_at,
            req.user_id,
        )
        .await
    {
        Ok(id) => (StatusCode::CREATED, Json(json!({"id": id}))).into_response(),
        Err(e) => error_response(e),
    }
}

#[derive(Deserialize)]
struct RecordResultReq {
    result: ContentResultInput,
    #[serde(default = "default_true")]
    shared_organic: bool,
    #[serde(default)]
    shared_ads: bool,
    user_id: Uuid,
}

fn default_true() -> bool {
    true
}

async fn record_result(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, publication_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<RecordResultReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    match st
        .services
        .record_asset_result(
            workspace_id,
            publication_id,
            &req.result,
            req.shared_organic,
            req.shared_ads,
            req.user_id,
        )
        .await
    {
        Ok((id, rates)) => (
            StatusCode::CREATED,
            Json(json!({"id": id, "calculated_rates": rates})),
        )
            .into_response(),
        Err(e) => error_response(e),
    }
}

#[derive(Deserialize)]
struct CsvPreviewReq {
    template: String,
    csv_text: String,
}

async fn preview_csv_import(
    State(st): State<ApiState>,
    Path(workspace_id): Path<Uuid>,
    Json(req): Json<CsvPreviewReq>,
) -> Response {
    let rows = match sqlx::query(
        "SELECT external_id, placement, published_at FROM asset_publications WHERE workspace_id = $1 AND external_id IS NOT NULL",
    )
    .bind(workspace_id)
    .fetch_all(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let mut known = BTreeMap::new();
    for r in rows {
        let ext: String = r.get("external_id");
        let placement: String = r.get("placement");
        let pub_date: NaiveDate = r.get("published_at");
        known.insert(ext, (placement, pub_date));
    }
    match parse_results_csv_preview(&req.template, &req.csv_text, &known) {
        Ok(preview) => Json(preview).into_response(),
        Err(e) => error_response(e),
    }
}

async fn list_brand_shipping(State(st): State<ApiState>, Path(workspace_id): Path<Uuid>) -> Response {
    let rows = match sqlx::query(
        "SELECT id, job_id, status, carrier, tracking_number, tracking_url, quoted_cost_minor, actual_cost_minor, currency, shipped_at, delivered_at, brand_issue_notified \
         FROM shipping_tasks WHERE workspace_id = $1 ORDER BY created_at DESC",
    )
    .bind(workspace_id)
    .fetch_all(&st.services.db.primary)
    .await
    {
        Ok(r) => r,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let items: Vec<BrandShippingView> = rows
        .into_iter()
        .map(|r| {
            let status_s: String = r.get("status");
            let brand_notified: bool = r.get("brand_issue_notified");
            let shipped_at: Option<DateTime<Utc>> = r.get("shipped_at");
            // corrections_v3 Section 8: NEVER expose shipping issue/incident to brand unless Back Office approved notification
            let visible_status = if (status_s == "incident" || status_s == "issue") && !brand_notified {
                if shipped_at.is_some() {
                    domain::ShippingStatus::Shipped
                } else {
                    domain::ShippingStatus::ReadyToShip
                }
            } else {
                serde_json::from_value(json!(status_s))
                    .unwrap_or(domain::ShippingStatus::QuoteNeeded)
            };
            BrandShippingView {
                task_id: r.get("id"),
                job_id: r.get("job_id"),
                status: visible_status,
                carrier: r.get("carrier"),
                tracking_number: r.get("tracking_number"),
                tracking_url: r.get("tracking_url"),
                quoted_cost_minor: r.get("quoted_cost_minor"),
                actual_cost_minor: r.get("actual_cost_minor"),
                currency: r.get::<String, _>("currency").trim().to_string(),
                shipped_at,
                delivered_at: r.get("delivered_at"),
            }
        })
        .collect();
    Json(json!({ "items": items })).into_response()
}

#[derive(Deserialize, Default)]
struct DynaBriefReq {
    #[serde(default)]
    brand_name: String,
    #[serde(default)]
    product: Option<String>,
    #[serde(default)]
    website: Option<String>,
    #[serde(default)]
    industry: Option<String>,
    #[serde(default)]
    target_niche: Option<String>,
    #[serde(default)]
    objective: String,
    #[serde(default)]
    target_audience: Option<String>,
    #[serde(default)]
    formats: Option<Vec<String>>,
    #[serde(default)]
    platforms: Option<Vec<String>>,
    #[serde(default)]
    length: Option<String>,
    #[serde(default)]
    delivery: Option<String>,
    #[serde(default)]
    languages: Option<Vec<String>>,
    #[serde(default)]
    claims: Option<String>,
    #[serde(default)]
    rough_idea: Option<String>,
    #[serde(default)]
    shipping_required: Option<bool>,
    #[serde(default)]
    variant: Option<usize>,
}

impl DynaBriefReq {
    fn into_input(self) -> (DynaBriefInput, usize) {
        let industry = self
            .industry
            .filter(|s| !s.trim().is_empty())
            .or_else(|| self.target_niche.filter(|s| !s.trim().is_empty()))
            .unwrap_or_else(|| "SaaS".into());
        let product = self
            .product
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| self.brand_name.clone());
        let target_audience = self
            .target_audience
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| format!("Everyday buyers looking for better {} outcomes", industry));
        let input = DynaBriefInput {
            brand_name: self.brand_name,
            product,
            website: self.website,
            industry,
            objective: if self.objective.trim().is_empty() {
                "Product awareness".into()
            } else {
                self.objective
            },
            target_audience,
            formats: self
                .formats
                .filter(|v| !v.is_empty())
                .unwrap_or_else(|| vec!["Talking-head video".into(), "Product demo".into()]),
            platforms: self
                .platforms
                .filter(|v| !v.is_empty())
                .unwrap_or_else(|| vec!["TikTok".into(), "Instagram Reels".into()]),
            length: self
                .length
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| "20-40 seconds".into()),
            delivery: self
                .delivery
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| "Edited video + raw footage".into()),
            languages: self
                .languages
                .filter(|v| !v.is_empty())
                .unwrap_or_else(|| vec!["English".into()]),
            claims: self.claims,
            rough_idea: self.rough_idea,
            shipping_required: self.shipping_required.unwrap_or(false),
        };
        (input, self.variant.unwrap_or(0))
    }
}

fn dyna_brief_error_response(e: AppError) -> Response {
    let status = match e.status() {
        StatusCode::UNPROCESSABLE_ENTITY => StatusCode::UNPROCESSABLE_ENTITY,
        StatusCode::BAD_REQUEST => StatusCode::UNPROCESSABLE_ENTITY,
        _ => StatusCode::BAD_GATEWAY,
    };
    (
        status,
        Json(json!({
            "error": e.code(),
            "code": e.code(),
            "detail": e.to_string(),
            "retryable": true,
            "hygiene_rule": ai::DYNA_BRIEF_PROMPT_HYGIENE_RULE,
        })),
    )
        .into_response()
}

async fn draft_dyna_brief(Json(req): Json<DynaBriefReq>) -> Response {
    let (input, variant) = req.into_input();
    match ai::draft_brief_full(&input, variant) {
        Ok(draft) => Json(draft).into_response(),
        Err(e) => dyna_brief_error_response(e),
    }
}

#[derive(Deserialize)]
struct DynaBriefSectionReq {
    section_key: String,
    #[serde(default)]
    variant: Option<usize>,
    #[serde(flatten)]
    brief: DynaBriefReq,
}

async fn regenerate_dyna_brief_section(Json(req): Json<DynaBriefSectionReq>) -> Response {
    let variant = req.variant.unwrap_or(1).max(1);
    let section_key = req.section_key;
    let (input, _) = req.brief.into_input();
    match ai::regenerate_brief_section(&input, &section_key, variant) {
        Ok(value) => Json(json!({
            "section_key": section_key,
            "variant": variant,
            "value": value,
            "source": "dyna_template"
        }))
        .into_response(),
        Err(e) => dyna_brief_error_response(e),
    }
}

async fn get_workspace_overview(
    State(st): State<ApiState>,
    Path(workspace_id): Path<Uuid>,
) -> Response {
    let active_campaigns: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM v_active_campaigns WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_one(&st.services.db.primary)
    .await
    .unwrap_or(0);

    let approved_assets: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM approved_assets WHERE workspace_id = $1",
    )
    .bind(workspace_id)
    .fetch_one(&st.services.db.primary)
    .await
    .unwrap_or(0);

    let job_rows = sqlx::query(
        "SELECT j.id, c.title AS campaign_title, cp.short_name AS creator_name, \
         c.brand_fee_minor, c.creator_slots, \
         j.budget_minor, j.usage_rights_fee_minor, j.usage_rights_mode, j.commission_bps, j.currency, j.status, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm1' AND m.status IN ('funded','released')) AS m1_funded, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm2' AND m.status IN ('funded','released')) AS m2_funded, \
         EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm3' AND m.status IN ('funded','released')) AS m3_funded \
         FROM jobs j \
         JOIN campaigns c ON c.id = j.campaign_id \
         JOIN creator_profiles cp ON cp.id = j.creator_id \
         WHERE j.workspace_id = $1 ORDER BY j.created_at DESC LIMIT 20",
    )
    .bind(workspace_id)
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();

    let jobs: Vec<Value> = job_rows
        .into_iter()
        .map(|r| {
            let b: i64 = r.get("budget_minor");
            let rf: i64 = r.get("usage_rights_fee_minor");
            let mode_s: String = r.get("usage_rights_mode");
            let bps: i32 = r.get("commission_bps");
            let camp_slots: i32 = r.get("creator_slots");
            let camp_fee = r
                .get::<i64, _>("brand_fee_minor")
                .max(v4_routes::calculate_brand_fee_minor(camp_slots));
            let mode = if mode_s == "included" {
                UsageRightsMode::Included
            } else {
                UsageRightsMode::AddOn
            };
            let pricing = calculate_job_pricing(b, rf, mode, camp_fee, 1290, 0, bps).ok();
            json!({
                "job_id": r.get::<Uuid, _>("id"),
                "campaign_title": r.get::<String, _>("campaign_title"),
                "creator_name": r.get::<String, _>("creator_name"),
                "budget_minor": b,
                "usage_rights_fee_minor": rf,
                "usage_rights_mode": mode_s,
                "currency": r.get::<String, _>("currency").trim(),
                "status": r.get::<String, _>("status"),
                "m1_funded": r.get::<bool, _>("m1_funded"),
                "m2_funded": r.get::<bool, _>("m2_funded"),
                "m3_funded": r.get::<bool, _>("m3_funded"),
                "m1_plus_fee_minor": pricing.as_ref().map(|p| p.m1_plus_brand_fee_minor).unwrap_or(b / 3 + camp_fee),
                "m2_plus_ship_minor": pricing.as_ref().map(|p| p.m2_plus_shipping_minor).unwrap_or(b / 3),
                "m3_settlement_minor": pricing.as_ref().map(|p| p.m3_settlement_minor).unwrap_or(b - 2 * (b / 3) + rf),
                "creator_net_minor": pricing.as_ref().map(|p| p.creator_net_minor).unwrap_or(b),
            })
        })
        .collect();

    Json(json!({
        "workspace_id": workspace_id,
        "active_campaigns": active_campaigns,
        "approved_assets": approved_assets,
        "jobs": jobs
    }))
    .into_response()
}

async fn fund_job_m3(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path((workspace_id, job_id)): Path<(Uuid, Uuid)>,
    payload: Option<Json<PayerReq>>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let req = payload.map(|Json(p)| p).unwrap_or_default();
    let session_uid = resolve_customer_session(&st, &headers, None)
        .await
        .ok()
        .map(|v| v.user_id);
    let payer_uid = session_uid.or(req.payer_user_id);
    if let Some(uid) = payer_uid {
        if let Err(e) = brand_agency_routes::verify_workspace_access(
            &st.services.db.primary,
            workspace_id,
            uid,
        )
        .await
        {
            return error_response(e);
        }
    }
    let mut tx = match st.services.db.primary.begin().await {
        Ok(t) => t,
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };
    let row = match sqlx::query(
        "SELECT campaign_id, budget_minor, usage_rights_fee_minor, usage_rights_mode, commission_bps, currency \
         FROM jobs WHERE id = $1 AND workspace_id = $2 FOR UPDATE",
    )
    .bind(job_id)
    .bind(workspace_id)
    .fetch_optional(&mut *tx)
    .await
    {
        Ok(Some(r)) => r,
        Ok(None) => return error_response(AppError::not_found("job not found")),
        Err(e) => return error_response(AppError::internal(e.to_string())),
    };

    let already: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM milestones WHERE job_id = $1 AND kind = 'm3' AND status IN ('funded','released'))",
    )
    .bind(job_id)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(false);
    if already {
        return Json(json!({ "job_id": job_id, "m3_funded": true })).into_response();
    }

    let campaign_id: Uuid = row.get("campaign_id");
    let budget: i64 = row.get("budget_minor");
    let rights: i64 = row.get("usage_rights_fee_minor");
    let mode_s: String = row.get("usage_rights_mode");
    let bps: i32 = row.get("commission_bps");
    let curr_s: String = row.get("currency");
    let curr = match Currency::parse(curr_s.trim()) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    let mode = if mode_s == "included" {
        UsageRightsMode::Included
    } else {
        UsageRightsMode::AddOn
    };
    let pricing = match calculate_job_pricing(budget, rights, mode, 0, 0, 0, bps) {
        Ok(p) => p,
        Err(e) => return error_response(e),
    };

    if let Err(e) = sqlx::query(
        "INSERT INTO milestones (id, workspace_id, campaign_id, job_id, kind, amount_minor, currency, status, funded_at) \
         VALUES ($1,$2,$3,$4,'m3',$5,$6,'funded',now())",
    )
    .bind(new_uuid_v7())
    .bind(workspace_id)
    .bind(campaign_id)
    .bind(job_id)
    .bind(pricing.m3_settlement_minor)
    .bind(curr.as_str())
    .execute(&mut *tx)
    .await
    {
        return error_response(AppError::internal(e.to_string()));
    }

    let j_t03 = match journal_t03_m3_and_rights(pricing.m3_settlement_minor, curr) {
        Ok(j) => j,
        Err(e) => return error_response(e),
    };
    if let Err(e) = post_ledger_journal(
        &mut tx,
        &j_t03,
        Some(workspace_id),
        Some(job_id),
        "job_m3",
        &job_id.to_string(),
    )
    .await
    {
        return error_response(e);
    }

    let _ = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: payer_uid,
            actor_roles_snapshot: vec!["brand_payer".into()],
            process_name: None,
            action: "job.fund_m3".into(),
            target_type: "job".into(),
            target_id: job_id.to_string(),
            reason_code: None,
            audit_reason: Some("Brand funded final 1/3 milestone and add-on usage rights".into()),
            before_state: Some(json!({"m3_funded": false})),
            after_state: Some(json!({"m3_funded": true, "amount_minor": pricing.m3_settlement_minor})),
        },
    )
    .await;

    if let Err(e) = tx.commit().await {
        return error_response(AppError::internal(e.to_string()));
    }
    Json(json!({
        "job_id": job_id,
        "m3_funded": true,
        "amount_minor": pricing.m3_settlement_minor,
        "currency": curr.as_str()
    }))
    .into_response()
}

async fn list_workspace_results(
    State(st): State<ApiState>,
    Path(workspace_id): Path<Uuid>,
) -> Response {
    let assets_rows = sqlx::query(
        "SELECT a.id, f.filename, a.hook_variant, c.title AS campaign_title, cp.short_name AS creator_name \
         FROM approved_assets a \
         JOIN files f ON f.id = a.file_id \
         JOIN campaigns c ON c.id = a.campaign_id \
         JOIN creator_profiles cp ON cp.id = a.creator_id \
         WHERE a.workspace_id = $1 ORDER BY a.approved_at DESC",
    )
    .bind(workspace_id)
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();

    let assets: Vec<Value> = assets_rows
        .into_iter()
        .map(|r| {
            json!({
                "asset_id": r.get::<Uuid, _>("id"),
                "filename": r.get::<String, _>("filename"),
                "hook_variant": r.get::<Option<String>, _>("hook_variant"),
                "campaign_title": r.get::<String, _>("campaign_title"),
                "creator_name": r.get::<String, _>("creator_name"),
            })
        })
        .collect();

    let pub_rows = sqlx::query(
        "SELECT p.id AS publication_id, p.asset_id, p.platform, p.placement, p.url, p.external_id, p.published_at, \
         r.as_of_date, r.views, r.likes, r.comments, r.shares, r.saves, r.three_second_views, r.complete_views \
         FROM asset_publications p \
         LEFT JOIN LATERAL (SELECT * FROM asset_results ar WHERE ar.publication_id = p.id ORDER BY ar.created_at DESC LIMIT 1) r ON true \
         WHERE p.workspace_id = $1 ORDER BY p.created_at DESC",
    )
    .bind(workspace_id)
    .fetch_all(&st.services.db.primary)
    .await
    .unwrap_or_default();

    let publications: Vec<Value> = pub_rows
        .into_iter()
        .map(|r| {
            let views: Option<i64> = r.get("views");
            let likes: Option<i64> = r.get("likes");
            let comments: Option<i64> = r.get("comments");
            let shares: Option<i64> = r.get("shares");
            let saves: Option<i64> = r.get("saves");
            let v3s: Option<i64> = r.get("three_second_views");
            let eng_pct = views.filter(|&v| v > 0).map(|v| {
                ((likes.unwrap_or(0)
                    + comments.unwrap_or(0)
                    + shares.unwrap_or(0)
                    + saves.unwrap_or(0)) as f64
                    / v as f64)
                    * 100.0
            });
            let hook_pct = views
                .filter(|&v| v > 0)
                .and_then(|v| v3s.map(|h| (h as f64 / v as f64) * 100.0));
            json!({
                "publication_id": r.get::<Uuid, _>("publication_id"),
                "asset_id": r.get::<Uuid, _>("asset_id"),
                "platform": r.get::<String, _>("platform"),
                "placement": r.get::<String, _>("placement"),
                "url": r.get::<Option<String>, _>("url"),
                "external_id": r.get::<Option<String>, _>("external_id"),
                "published_at": r.get::<NaiveDate, _>("published_at"),
                "as_of_date": r.get::<Option<NaiveDate>, _>("as_of_date"),
                "views": views,
                "engagement_rate_pct": eng_pct,
                "hook_rate_pct": hook_pct,
            })
        })
        .collect();

    Json(json!({ "assets": assets, "publications": publications })).into_response()
}

#[derive(Deserialize)]
struct CreatorApplyReq {
    #[serde(default)]
    proposal_text: String,
}

async fn apply_creator_opportunity(
    State(st): State<ApiState>,
    headers: HeaderMap,
    Path(campaign_id): Path<Uuid>,
    Json(req): Json<CreatorApplyReq>,
) -> Response {
    if let Err(e) = ensure_not_impersonating(&headers) {
        return error_response(e);
    }
    let view = match resolve_customer_session(&st, &headers, None).await {
        Ok(v) => v,
        Err(e) => return error_response(e),
    };
    let Some(creator_id) = view.creator_id else {
        return error_response(AppError::forbidden(
            "forbidden",
            "only creator accounts can apply to opportunities",
        ));
    };
    if let Err(e) = v3_routes::check_creator_stripe_onboarding_gate(&st.services.db.primary, creator_id).await {
        return error_response(e);
    }
    let camp_row = sqlx::query(
        "SELECT workspace_id, application_deadline, delivery_deadline FROM campaigns \
         WHERE id = $1 \
           AND status IN ('open_for_applications', 'active', 'live') \
           AND (visibility IN ('public', 'managed') \
                OR EXISTS(SELECT 1 FROM campaign_invitations ci WHERE ci.campaign_id = campaigns.id AND ci.creator_id = $2))",
    )
    .bind(campaign_id)
    .bind(creator_id)
    .fetch_optional(&st.services.db.primary)
    .await
    .unwrap_or(None);
    let Some(camp_row) = camp_row else {
        return error_response(AppError::not_found("campaign not open for applications"));
    };
    let workspace_id: Uuid = camp_row.get("workspace_id");
    let app_deadline: Option<DateTime<Utc>> = camp_row.get("application_deadline");
    let deliv_deadline: Option<DateTime<Utc>> = camp_row.get("delivery_deadline");
    if let Some(dl) = app_deadline.or(deliv_deadline) {
        if dl < Utc::now() {
            return error_response(AppError::conflict(
                "brief_deadline_passed",
                "This brief's deadline has passed and it is no longer accepting applications",
            ));
        }
    }

    let app_id = new_uuid_v7();
    let contract_snapshot = json!({
        "language": "en",
        "generated_at": Utc::now().to_rfc3339(),
        "status": "pending_dual_signature",
        "campaign_id": campaign_id,
        "creator_id": creator_id,
        "governing_language": "English",
    });
    let res = sqlx::query(
        "INSERT INTO applications (id, workspace_id, campaign_id, creator_id, proposal_text, status, contract_language, contract_snapshot_json) \
         VALUES ($1,$2,$3,$4,$5,'pending_staff_review','en',$6) \
         ON CONFLICT (campaign_id, creator_id) DO UPDATE \
         SET proposal_text = EXCLUDED.proposal_text, \
             status = CASE WHEN applications.status = 'withdrawn' THEN 'pending_staff_review' ELSE applications.status END, \
             contract_language = 'en', \
             contract_snapshot_json = EXCLUDED.contract_snapshot_json, \
             updated_at = now() \
         RETURNING id, status",
    )
    .bind(app_id)
    .bind(workspace_id)
    .bind(campaign_id)
    .bind(creator_id)
    .bind(if req.proposal_text.trim().is_empty() {
        "Excited to film high-converting vertical UGC aligned with your brief."
    } else {
        req.proposal_text.trim()
    })
    .bind(&contract_snapshot)
    .fetch_one(&st.services.db.primary)
    .await;

    // Emit persisted notification to brand workspace owners on new application (correction_v9 §2.8)
    if res.is_ok() {
        let brand_uids: Vec<Uuid> = sqlx::query_scalar(
            "SELECT user_id FROM workspace_members WHERE workspace_id = $1 AND status = 'active' LIMIT 10",
        )
        .bind(workspace_id)
        .fetch_all(&st.services.db.primary)
        .await
        .unwrap_or_default();
        for buid in brand_uids {
            let _ = sqlx::query(
                "INSERT INTO notifications (id, user_id, code, title, body, deep_link) \
                 VALUES ($1, $2, 'application_submitted', 'New creator application', 'A creator applied to your campaign and an English contract snapshot is ready for review.', $3)",
            )
            .bind(new_uuid_v7())
            .bind(buid)
            .bind(format!("/brand/campaigns/{}", campaign_id))
            .execute(&st.services.db.primary)
            .await;
        }
    }

    match res {
        Ok(r) => (
            StatusCode::CREATED,
            Json(json!({
                "application_id": r.get::<Uuid, _>("id"),
                "status": r.get::<String, _>("status")
            })),
        )
            .into_response(),
        Err(e) => error_response(AppError::internal(e.to_string())),
    }
}

pub(crate) async fn load_creator_opportunities_list(
    pool: &sqlx::PgPool,
    caller_cid: Option<Uuid>,
) -> Result<Vec<Value>, AppError> {
    // Load caller creator profile criteria so we can compute match % & plain "Why it matches you"
    let mut creator_langs: Vec<String> = Vec::new();
    let mut creator_country = String::new();
    let mut creator_niches: Vec<String> = Vec::new();
    let mut creator_formats: Vec<String> = Vec::new();
    let mut creator_caps: Vec<String> = Vec::new();
    let mut creator_skill_level = "intermediate".to_string();
    let mut creator_completed_campaigns = 0i64;
    let mut active_job_campaigns: BTreeSet<Uuid> = BTreeSet::new();
    let mut applied_campaigns: BTreeSet<Uuid> = BTreeSet::new();
    let mut paid_social_rate_minor = 0i64;

    if let Some(cid) = caller_cid {
        if let Ok(Some(cp)) = sqlx::query(
            "SELECT country, languages, niches, formats, capabilities, skill_level FROM creator_profiles WHERE id = $1",
        )
        .bind(cid)
        .fetch_optional(pool)
        .await
        {
            creator_country = cp.get::<String, _>("country").trim().to_ascii_uppercase();
            creator_langs = cp.get::<Vec<String>, _>("languages");
            creator_niches = cp.get::<Vec<String>, _>("niches");
            creator_formats = cp.get::<Vec<String>, _>("formats");
            creator_caps = cp.get::<Vec<String>, _>("capabilities");
            creator_skill_level = cp.get::<String, _>("skill_level");
        }
        creator_completed_campaigns = sqlx::query_scalar(
            "SELECT COUNT(*) FROM jobs WHERE creator_id = $1 AND status IN ('approved','paid')",
        )
        .bind(cid)
        .fetch_one(pool)
        .await
        .unwrap_or(0);
        let job_cids: Vec<Uuid> = sqlx::query_scalar(
            "SELECT campaign_id FROM jobs WHERE creator_id = $1 AND status NOT IN ('cancelled')",
        )
        .bind(cid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        active_job_campaigns.extend(job_cids);

        let app_cids: Vec<Uuid> = sqlx::query_scalar(
            "SELECT campaign_id FROM applications WHERE creator_id = $1 AND status NOT IN ('withdrawn','rejected','staff_declined')",
        )
        .bind(cid)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        applied_campaigns.extend(app_cids);

        paid_social_rate_minor = sqlx::query_scalar::<_, Option<i64>>(
            "SELECT amount_minor FROM creator_usage_rights_rates WHERE creator_id = $1 AND right_kind = 'paid_social' AND offered = true ORDER BY term ASC LIMIT 1",
        )
        .bind(cid)
        .fetch_optional(pool)
        .await
        .unwrap_or(None)
        .flatten()
        .unwrap_or(0);
    }

    let rows = sqlx::query(
        "SELECT c.id, c.title, c.objective, c.objectives, c.target_niche, c.budget_per_creator_minor, c.currency, \
         c.creator_slots, c.brand_fee_minor, c.revisions_included, c.usage_rights, c.usage_rights_term, \
         c.requires_shipping, c.delivery_deadline, \
         c.languages, c.countries, c.formats, c.delivery_type, c.required_capabilities, c.relaxed_requirements, \
         c.product_reference_url, c.matching_sla_due_at, c.published_at, c.visibility, \
         w.name AS workspace_name, c.status, \
         bv.sections AS brief_sections \
         FROM campaigns c \
         JOIN workspaces w ON w.id = c.workspace_id \
         LEFT JOIN LATERAL (SELECT sections FROM brief_versions b WHERE b.campaign_id = c.id ORDER BY b.version_no DESC LIMIT 1) bv ON true \
         WHERE c.status IN ('open_for_applications', 'active', 'live') \
           AND c.visibility IN ('public', 'managed') \
           AND COALESCE(c.is_test, false) = false \
         ORDER BY COALESCE(c.published_at, c.created_at) DESC LIMIT 50",
    )
    .fetch_all(pool)
    .await
    .map_err(|e| AppError::internal(e.to_string()))?;

    let items: Vec<Value> = rows
        .into_iter()
        .filter(|r| {
            let cid: Uuid = r.get("id");
            // C4: exclude campaigns where creator already has an active job
            !active_job_campaigns.contains(&cid)
        })
        .map(|r| {
            let camp_id: Uuid = r.get("id");
            let budget = r.get::<i64, _>("budget_per_creator_minor");
            let production_net = budget - (budget * 1500 + 5000) / 10000;
            let rights: Vec<String> = r.get("usage_rights");
            let est_rights = if rights.iter().any(|x| x == "paid_social") {
                paid_social_rate_minor
            } else {
                0
            };
            let camp_langs: Vec<String> = r.get("languages");
            let camp_countries: Vec<String> = r.get("countries");
            let camp_formats: Vec<String> = r.get("formats");
            let camp_caps: Vec<String> = r.get("required_capabilities");
            let camp_niche: String = r.get("target_niche");

            let mut requirements_met: Vec<String> = Vec::new();
            let mut requirements_missing: Vec<String> = Vec::new();

            let human_lang = |code: &str| -> String {
                match code.trim().to_ascii_lowercase().as_str() {
                    "en" => "English".into(),
                    "pt" => "Portuguese".into(),
                    "es" => "Spanish".into(),
                    "fr" => "French".into(),
                    "de" => "German".into(),
                    "it" => "Italian".into(),
                    "nl" => "Dutch".into(),
                    "ar" => "Arabic".into(),
                    other => other.to_string(),
                }
            };
            let human_country = |code: &str| -> String {
                match code.trim().to_ascii_uppercase().as_str() {
                    "PT" => "Portugal".into(),
                    "ES" => "Spain".into(),
                    "FR" => "France".into(),
                    "DE" => "Germany".into(),
                    "IT" => "Italy".into(),
                    "NL" => "Netherlands".into(),
                    "GB" | "UK" => "United Kingdom".into(),
                    "US" => "United States".into(),
                    "BR" => "Brazil".into(),
                    other => other.to_string(),
                }
            };

            if caller_cid.is_some() {
                let langs_display: Vec<String> = camp_langs.iter().map(|l| human_lang(l)).collect();
                let countries_display: Vec<String> = camp_countries.iter().map(|c| human_country(c)).collect();

                if camp_langs.is_empty()
                    || camp_langs.iter().any(|cl| {
                        creator_langs
                            .iter()
                            .any(|ml| ml.eq_ignore_ascii_case(cl))
                    })
                {
                    if !langs_display.is_empty() {
                        requirements_met.push(format!("Language: {}", langs_display.join(", ")));
                    }
                } else {
                    requirements_missing.push(format!("Language required: {}", langs_display.join(", ")));
                }

                if camp_countries.is_empty()
                    || camp_countries
                        .iter()
                        .any(|cc| cc.trim().eq_ignore_ascii_case(&creator_country))
                {
                    if !countries_display.is_empty() {
                        requirements_met.push(format!("Country: {}", countries_display.join(", ")));
                    }
                } else {
                    requirements_missing.push(format!("Country: {}", countries_display.join(", ")));
                }

                if creator_niches
                    .iter()
                    .any(|n| n.eq_ignore_ascii_case(&camp_niche))
                {
                    requirements_met.push(format!("Niche: {}", camp_niche));
                } else {
                    requirements_missing.push(format!("Niche experience: {}", camp_niche));
                }

                if camp_formats.is_empty()
                    || creator_formats.is_empty()
                    || camp_formats.iter().any(|cf| {
                        creator_formats
                            .iter()
                            .any(|mf| mf.to_ascii_lowercase().contains(&cf.to_ascii_lowercase()) || cf.to_ascii_lowercase().contains(&mf.to_ascii_lowercase()))
                    })
                {
                    if !camp_formats.is_empty() {
                        requirements_met.push(format!("Format: {}", camp_formats.join(", ")));
                    }
                } else {
                    requirements_missing.push(format!("Format: {}", camp_formats.join(", ")));
                }

                for cap in &camp_caps {
                    if creator_caps.iter().any(|mc| mc.eq_ignore_ascii_case(cap)) {
                        requirements_met.push(cap.clone());
                    } else {
                        requirements_missing.push(format!("Capability: {}", cap));
                    }
                }
            }

            let (match_pct, match_reasons) = v3_routes::compute_match_pct(
                &camp_niche,
                &camp_langs,
                &camp_countries,
                &camp_formats,
                &camp_caps,
                &creator_niches,
                &creator_langs,
                &creator_country,
                &creator_formats,
                &creator_caps,
                &creator_skill_level,
                creator_completed_campaigns,
            );
            let net_rounded_major = v3_routes::net_whole_major_from_gross_minor(budget);
            let total_net_rounded_major = v3_routes::whole_major_from_minor(production_net + est_rights);

            let title: String = r.get("title");
            let objective: String = r.get("objective");
            let objectives_raw: Vec<String> = r.get("objectives");
            let (_, objectives) =
                v4_routes::normalize_campaign_objectives(&objective, Some(objectives_raw));
            let slots: i32 = r.get("creator_slots");
            let brand_fee_minor = r
                .get::<i64, _>("brand_fee_minor")
                .max(v4_routes::calculate_brand_fee_minor(slots));
            let revisions_included: i32 = r.get("revisions_included");
            let usage_rights_term: String = r.get("usage_rights_term");
            let delivery_type: String = r.get("delivery_type");
            let raw_brief: Option<Value> = r.get("brief_sections");
            let synth_input = v4_routes::BriefSynthInput {
                title: &title,
                objective: &objective,
                objectives: &objectives,
                target_niche: &camp_niche,
                creator_slots: slots,
                revisions_included,
                usage_rights: &rights,
                usage_rights_term: &usage_rights_term,
                formats: &camp_formats,
                delivery_type: &delivery_type,
                languages: &camp_langs,
                countries: &camp_countries,
            };
            let brief_sections = if v4_routes::is_empty_brief_sections(&raw_brief) {
                v4_routes::synthesize_brief_sections(&synth_input, None)
            } else {
                v4_routes::synthesize_brief_sections(&synth_input, raw_brief.as_ref())
            };

            json!({
                "campaign_id": camp_id,
                "workspace_name": r.get::<String, _>("workspace_name"),
                "title": title,
                "status": r.get::<String, _>("status"),
                "visibility": r.get::<String, _>("visibility"),
                "published_at": r.get::<Option<DateTime<Utc>>, _>("published_at"),
                "objective": objective,
                "objectives": objectives,
                "target_niche": camp_niche,
                "production_net_minor": production_net,
                "estimated_rights_minor": est_rights,
                "creator_receives_minor": production_net + est_rights,
                "creator_net_rounded_major": net_rounded_major,
                "total_net_rounded_major": total_net_rounded_major,
                "budget_per_creator_minor": budget,
                "currency": r.get::<String, _>("currency").trim(),
                "creator_slots": slots,
                "brand_fee_minor": brand_fee_minor,
                "usage_rights": rights,
                "usage_rights_term": usage_rights_term,
                "requires_shipping": r.get::<bool, _>("requires_shipping"),
                "product_reference_url": r.get::<String, _>("product_reference_url"),
                "matching_sla_due_at": r.get::<Option<DateTime<Utc>>, _>("matching_sla_due_at"),
                "delivery_deadline": r.get::<Option<DateTime<Utc>>, _>("delivery_deadline"),
                "languages": camp_langs,
                "countries": camp_countries,
                "formats": camp_formats,
                "delivery_type": delivery_type,
                "required_capabilities": camp_caps,
                "relaxed_requirements": r.get::<Value, _>("relaxed_requirements"),
                "brief_sections": brief_sections,
                "already_applied": applied_campaigns.contains(&camp_id),
                "match_pct": match_pct,
                "match_reasons": match_reasons,
                "requirements_met": requirements_met,
                "requirements_missing": requirements_missing,
            })
        })
        .collect();
    Ok(items)
}

async fn list_creator_opportunities(State(st): State<ApiState>, headers: HeaderMap) -> Response {
    let caller_cid = resolve_customer_session(&st, &headers, None)
        .await
        .ok()
        .and_then(|v| v.creator_id);

    match load_creator_opportunities_list(&st.services.db.primary, caller_cid).await {
        Ok(items) => Json(json!({ "items": items })).into_response(),
        Err(e) => error_response(e),
    }
}

#[derive(Deserialize)]
struct ContentQuery {
    t: String,
}

async fn stream_content(
    State(st): State<ApiState>,
    Path(file_uuid): Path<Uuid>,
    Query(q): Query<ContentQuery>,
) -> Response {
    let claims: ContentCapabilityClaims = match verify_content_token(
        &st.services.config.content_token_hmac_key,
        &q.t,
        Utc::now(),
    ) {
        Ok(c) => c,
        Err(e) => return error_response(e),
    };
    if claims.file_id != file_uuid {
        return error_response(AppError::forbidden(
            "token_file_mismatch",
            "capability token does not match file",
        ));
    }
    // Deliverable gating & watermark enforcement (correction_v9 §2.4):
    // Clean/unwatermarked assets require BOTH admin/brand approval AND 3rd milestone (m3) payment.
    let is_clean_variant = matches!(
        claims.variant.as_str(),
        "clean" | "original" | "full" | "unwatermarked"
    );
    if is_clean_variant {
        let unlocked: Option<bool> = sqlx::query_scalar(
            "SELECT (j.status IN ('approved', 'approved_payment_pending', 'paid') \
               AND EXISTS(SELECT 1 FROM milestones m WHERE m.job_id = j.id AND m.kind = 'm3' AND m.status IN ('funded', 'released'))) \
             FROM files f \
             LEFT JOIN approved_assets a ON a.file_id = f.id \
             LEFT JOIN submissions s ON s.id = f.submission_id \
             LEFT JOIN jobs j ON j.id = COALESCE(a.job_id, s.job_id) \
             WHERE f.id = $1 AND j.id IS NOT NULL \
             LIMIT 1",
        )
        .bind(file_uuid)
        .fetch_optional(&st.services.db.primary)
        .await
        .unwrap_or(None);
        if unlocked == Some(false) {
            return error_response(AppError::forbidden(
                "deliverable_watermarked_only",
                "Full unwatermarked deliverable unlocks only after admin approval and 3rd milestone payment",
            ));
        }
    }
    let mut headers = HeaderMap::new();
    for (k, v) in content_security_headers(&claims.variant, "video/mp4") {
        headers.insert(HeaderName::from_static(k), HeaderValue::from_static(v));
    }
    (
        StatusCode::OK,
        headers,
        Json(json!({
            "file_id": file_uuid,
            "variant": claims.variant,
            "watermarked_preview_only": !is_clean_variant,
            "stream": "ready"
        })),
    )
        .into_response()
}

#[derive(Serialize)]
pub struct OpenApiDoc {
    pub openapi: &'static str,
    pub info: Value,
    pub servers: Vec<Value>,
    pub paths: Value,
}

/// Emit canonical OpenAPI 3.1 contract (`docs/openapi/openapi-customer.json`, `TEC-FE-5`).
pub fn build_customer_openapi() -> Value {
    json!({
        "openapi": "3.1.0",
        "info": { "title": "Dynamisia Customer API", "version": "2026-11-27" },
        "servers": [{ "url": "http://127.0.0.1:9000", "description": "Local customer API (TEC-PORT-1)" }],
        "paths": {
            "/healthz": { "get": { "operationId": "healthz", "responses": { "200": { "description": "OK" } } } },
            "/api/v1/auth/register": { "post": { "operationId": "authRegister", "responses": { "201": { "description": "Account created" } } } },
            "/api/v1/auth/login": { "post": { "operationId": "authLogin", "responses": { "200": { "description": "Signed in" } } } },
            "/api/v1/auth/me": { "get": { "operationId": "authMe", "responses": { "200": { "description": "Active customer session" } } } },
            "/api/v1/auth/view-as/{id}": { "get": { "operationId": "authViewAs", "responses": { "200": { "description": "Read-only impersonation session" } } } },
            "/api/v1/auth/logout": { "post": { "operationId": "authLogout", "responses": { "200": { "description": "Signed out" } } } },
            "/api/v1/auth/verify-email": { "post": { "operationId": "verifyEmail", "responses": { "200": { "description": "Email verified" } } } },
            "/api/v1/auth/resend-verification": { "post": { "operationId": "resendVerification", "responses": { "200": { "description": "Verification code resent" } } } },
            "/api/v1/auth/password-reset/request": { "post": { "operationId": "requestPasswordReset", "responses": { "200": { "description": "Password reset requested" } } } },
            "/api/v1/auth/password-reset/confirm": { "post": { "operationId": "confirmPasswordReset", "responses": { "200": { "description": "Password updated" } } } },
            "/api/v1/auth/social": { "post": { "operationId": "authSocial", "responses": { "200": { "description": "Social sign-in completed" } } } },
            "/api/v1/invitations/{token}": { "get": { "operationId": "getInvitationPreview", "responses": { "200": { "description": "Invitation preview" } } } },
            "/api/v1/invitations/accept": { "post": { "operationId": "acceptInvitation", "responses": { "200": { "description": "Invitation accepted" } } } },
            "/api/v1/onboarding/brand": { "post": { "operationId": "submitBrandOnboarding", "responses": { "200": { "description": "Brand onboarding saved" } } } },
            "/api/v1/onboarding/agency": { "post": { "operationId": "submitAgencyOnboarding", "responses": { "200": { "description": "Agency onboarding saved" } } } },
            "/api/v1/onboarding/creator": { "post": { "operationId": "submitCreatorOnboardingProfile", "responses": { "200": { "description": "Creator onboarding saved" } } } },
            "/api/v1/account/password": { "post": { "operationId": "changeAccountPassword", "responses": { "200": { "description": "Password changed" } } } },
            "/api/v1/account/2fa/enroll": { "post": { "operationId": "enrollAccount2fa", "responses": { "200": { "description": "2FA enrolled" } } } },
            "/api/v1/account/2fa/disable": { "post": { "operationId": "disableAccount2fa", "responses": { "200": { "description": "2FA disabled" } } } },
            "/api/v1/account/sessions": { "get": { "operationId": "listAccountSessions", "responses": { "200": { "description": "Active sessions" } } } },
            "/api/v1/account/sessions/{id}": { "delete": { "operationId": "revokeAccountSession", "responses": { "200": { "description": "Session revoked" } } } },
            "/api/v1/account/export": { "get": { "operationId": "exportAccountData", "responses": { "200": { "description": "GDPR data export" } } } },
            "/api/v1/account/delete": { "post": { "operationId": "deleteAccount", "responses": { "200": { "description": "Account closed" } } } },
            "/api/v1/account/notifications/push": { "post": { "operationId": "togglePushNotifications", "responses": { "200": { "description": "Push preference saved" } } } },
            "/api/v1/access-requests": { "post": { "operationId": "createAccessRequest", "responses": { "201": { "description": "Access request logged" } } } },
            "/api/v1/team-insights": { "get": { "operationId": "listTeamInsights", "responses": { "200": { "description": "From the Dynamisia team insights" } } } },
            "/api/v1/team-insights/{id}/ack": { "post": { "operationId": "ackTeamInsight", "responses": { "200": { "description": "Insight acknowledged" } } } },
            "/api/v1/agency/clients/{workspace_id}/request-billing": { "post": { "operationId": "requestAgencyClientBilling", "responses": { "201": { "description": "Agency billing request submitted" } } } },
            "/api/v1/dyna/brief": { "post": { "operationId": "draftDynaBriefGlobal", "responses": { "200": { "description": "15-section Dyna brief draft" } } } },
            "/api/v1/dyna/brief/section": { "post": { "operationId": "regenerateDynaBriefSectionGlobal", "responses": { "200": { "description": "Regenerated brief section" } } } },
            "/api/v1/public/leads": { "post": { "operationId": "createPublicLead", "responses": { "201": { "description": "Created" } } } },
            "/api/v1/public/help": { "get": { "operationId": "listPublicHelp", "responses": { "200": { "description": "Dynamisia Guide articles" } } } },
            "/api/v1/public/help/{slug}/feedback": { "post": { "operationId": "votePublicHelpFeedback", "responses": { "200": { "description": "Recorded" } } } },
            "/api/v1/content-bundle/{locale}": { "get": { "operationId": "getContentBundle", "responses": { "200": { "description": "OK" } } } },
            "/api/v1/translate": { "post": { "operationId": "translateText", "responses": { "200": { "description": "OK" } } } },
            "/api/v1/messages/translate": { "post": { "operationId": "translateMessage", "responses": { "200": { "description": "Pre-masked message translation" } } } },
            "/api/v1/workspaces": { "post": { "operationId": "createWorkspace", "responses": { "201": { "description": "Isolated umbrella brand workspace created" } } } },
            "/api/v1/validate-iban": { "post": { "operationId": "validateIban", "responses": { "200": { "description": "ISO 13616 MOD-97 IBAN validation" } } } },
            "/api/v1/account/gdpr-export-request": { "post": { "operationId": "requestGdprExport", "responses": { "201": { "description": "GDPR data export request logged" } } } },
            "/api/v1/calendar/notes": { "get": { "operationId": "listCalendarNotes", "responses": { "200": { "description": "Custom calendar notes and prep time" } } }, "post": { "operationId": "createCalendarNote", "responses": { "201": { "description": "Calendar note created" } } } },
            "/api/v1/calendar/notes/{note_id}": { "delete": { "operationId": "deleteCalendarNote", "responses": { "200": { "description": "Calendar note deleted" } } } },
            "/api/v1/workspaces/{workspace_id}/payment-methods": { "post": { "operationId": "addWorkspacePaymentMethod", "responses": { "201": { "description": "Saved payment method added" } } } },
            "/api/v1/workspaces/{workspace_id}/payment-methods/{pm_id}": { "delete": { "operationId": "deleteWorkspacePaymentMethod", "responses": { "200": { "description": "Saved payment method removed" } } } },
            "/api/v1/workspaces/{workspace_id}/validate-vat": { "post": { "operationId": "validateWorkspaceVat", "responses": { "200": { "description": "EU VAT and VIES pattern validation" } } } },
            "/api/v1/workspaces/{workspace_id}/dynabrain": { "get": { "operationId": "listWorkspaceDynaBrain", "responses": { "200": { "description": "Workspace DynaBrain context items" } } }, "post": { "operationId": "createWorkspaceDynaBrain", "responses": { "201": { "description": "DynaBrain item added" } } } },
            "/api/v1/workspaces/{workspace_id}/dynabrain/{item_id}": { "patch": { "operationId": "updateWorkspaceDynaBrain", "responses": { "200": { "description": "Brand Brain item updated with real state transition" } } }, "delete": { "operationId": "deleteWorkspaceDynaBrain", "responses": { "200": { "description": "DynaBrain item deleted" } } } },
            "/api/v1/workspaces/{workspace_id}/goals/{goal_id}/checklist": { "patch": { "operationId": "updateBrandGoalChecklist", "responses": { "200": { "description": "Brand goal checklist and progress updated" } } } },
            "/api/v1/workspaces/{workspace_id}/social-handles": { "put": { "operationId": "saveBrandSocialHandles", "responses": { "200": { "description": "Brand multi-platform social handles saved" } } } },
            "/api/v1/workspaces/{workspace_id}/billing-prefs": { "put": { "operationId": "saveBrandBillingPrefs", "responses": { "200": { "description": "US EIN tax mode and default direct payment method saved" } } } },
            "/api/v1/workspaces/{workspace_id}/payment-methods/{pm_id}/default": { "patch": { "operationId": "setDefaultPaymentMethod", "responses": { "200": { "description": "Default direct payment method updated" } } } },
            "/api/v1/creator/diary": { "get": { "operationId": "listCreatorDiary", "responses": { "200": { "description": "Strictly private Creator Diary items and virtual notebook theme" } } }, "post": { "operationId": "createCreatorDiaryItem", "responses": { "201": { "description": "Private Creator Diary item created" } } } },
            "/api/v1/creator/diary/theme": { "put": { "operationId": "updateCreatorDiaryTheme", "responses": { "200": { "description": "Creator Diary virtual notebook theme saved" } } } },
            "/api/v1/creator/diary/{item_id}": { "patch": { "operationId": "updateCreatorDiaryItem", "responses": { "200": { "description": "Private Creator Diary item updated" } } }, "delete": { "operationId": "deleteCreatorDiaryItem", "responses": { "200": { "description": "Private Creator Diary item deleted" } } } },
            "/api/v1/creator/goals/{goal_id}/progress": { "patch": { "operationId": "updateCreatorGoalProgress", "responses": { "200": { "description": "Creator KPI progress, notes, units, and history updated" } } } },
            "/api/v1/creator/performance": { "get": { "operationId": "getCreatorPerformance", "responses": { "200": { "description": "Creator uploaded performance rows and KPI summary" } } } },
            "/api/v1/creator/performance/ingest": { "post": { "operationId": "ingestCreatorPerformance", "responses": { "201": { "description": "Creator performance CSV or rows ingested and synced to KPIs" } } } },
            "/api/v1/creator/social-accounts": { "get": { "operationId": "listCreatorSocialAccounts", "responses": { "200": { "description": "Creator multi-platform social accounts" } } }, "post": { "operationId": "createCreatorSocialAccount", "responses": { "201": { "description": "Creator social account added" } } } },
            "/api/v1/creator/social-accounts/{id}": { "patch": { "operationId": "updateCreatorSocialAccount", "responses": { "200": { "description": "Creator social account updated" } } }, "delete": { "operationId": "deleteCreatorSocialAccount", "responses": { "200": { "description": "Creator social account removed" } } } },
            "/api/v1/creator/social-accounts/{id}/enrich": { "post": { "operationId": "enrichCreatorSocialAccount", "responses": { "200": { "description": "Safe public metadata enrichment snapshot for creator social account" } } } },
            "/api/v1/creator/community/groups/join-by-invite": { "post": { "operationId": "joinCommunityGroupByInvite", "responses": { "200": { "description": "Joined creator group by invite code" } } } },
            "/api/v1/creator/community/groups/{group_id}": { "patch": { "operationId": "updateCommunityGroup", "responses": { "200": { "description": "Creator community group privacy and metadata updated" } } } },
            "/api/v1/creator/community/report": { "post": { "operationId": "reportCommunityItem", "responses": { "201": { "description": "Community post or comment reported for moderation" } } } },
            "/api/v1/mcp/manifest": { "get": { "operationId": "getMcpManifest", "responses": { "200": { "description": "Dynamisia MCP discovery manifest" } } } },
            "/api/v1/mcp": { "post": { "operationId": "handleMcpRpc", "responses": { "200": { "description": "Dynamisia MCP JSON-RPC 2.0 Streamable HTTP endpoint" } } } },
            "/api/v1/workspaces/{workspace_id}/campaigns/{campaign_id}/shipping-pickup": { "post": { "operationId": "submitShippingPickup", "responses": { "200": { "description": "Stage 2 shipping pickup details submitted" } } } },
            "/api/v1/workspaces/{workspace_id}/campaigns/{campaign_id}/usage-agreement": { "post": { "operationId": "acceptBrandUsageAgreement", "responses": { "200": { "description": "Brand usage agreement timestamp recorded" } } } },
            "/api/v1/workspaces/{workspace_id}/jobs/{job_id}/review-creator": { "post": { "operationId": "reviewCreatorOnJob", "responses": { "201": { "description": "Brand review of creator recorded" } } } },
            "/api/v1/creator/jobs/{job_id}/usage-agreement": { "post": { "operationId": "acceptCreatorUsageAgreement", "responses": { "200": { "description": "Creator usage agreement timestamp recorded" } } } },
            "/api/v1/creator/jobs/{job_id}/shipping-consent": { "post": { "operationId": "submitCreatorShippingConsent", "responses": { "200": { "description": "Creator shipping opt-in and private address confirmed" } } } },
            "/api/v1/creator/documents": { "get": { "operationId": "listCreatorDocuments", "responses": { "200": { "description": "Creator shared context documents" } } }, "post": { "operationId": "createCreatorDocument", "responses": { "201": { "description": "Creator shared document added" } } } },
            "/api/v1/creator/documents/{item_id}": { "delete": { "operationId": "deleteCreatorDocument", "responses": { "200": { "description": "Creator shared document deleted" } } } },
            "/api/v1/creator/goals/{goal_id}/checklist": { "patch": { "operationId": "updateCreatorGoalChecklist", "responses": { "200": { "description": "Creator goal checklist updated" } } } },
            "/api/v1/creator/community/posts/{post_id}/vote": { "post": { "operationId": "voteCommunityPoll", "responses": { "200": { "description": "Community poll vote recorded" } } } },
            "/api/v1/creator/community/groups": { "get": { "operationId": "listCommunityGroups", "responses": { "200": { "description": "Public creator groups" } } }, "post": { "operationId": "createCommunityGroup", "responses": { "201": { "description": "Creator group created" } } } },
            "/api/v1/creator/community/groups/{group_id}/join": { "post": { "operationId": "joinCommunityGroup", "responses": { "200": { "description": "Join request sent" } } } },
            "/api/v1/creator/community/groups/{group_id}/members/{creator_id}": { "post": { "operationId": "decideCommunityGroupMember", "responses": { "200": { "description": "Group join decision applied" } } } },
            "/api/v1/events": { "post": { "operationId": "ingestEvent", "responses": { "202": { "description": "Accepted" } } } },
            "/api/v1/brand/bootstrap": { "get": { "operationId": "getBrandBootstrap", "responses": { "200": { "description": "Complete Brand and Agency workspace bootstrap" } } } },
            "/api/v1/workspaces/{workspace_id}/overview": { "get": { "operationId": "getWorkspaceOverview", "responses": { "200": { "description": "Workspace overview and jobs" } } } },
            "/api/v1/workspaces/{workspace_id}/insights": { "get": { "operationId": "getBrandInsights", "responses": { "200": { "description": "27 Brand metrics with live values" } } } },
            "/api/v1/workspaces/{workspace_id}/campaigns": { "get": { "operationId": "listCampaigns", "responses": { "200": { "description": "OK" } } }, "post": { "operationId": "createCampaign", "responses": { "201": { "description": "Created" } } } },
            "/api/v1/workspaces/{workspace_id}/campaigns/{campaign_id}/publish": { "post": { "operationId": "publishCampaign", "responses": { "200": { "description": "Published" } } } },
            "/api/v1/workspaces/{workspace_id}/campaigns/{campaign_id}/brief": { "put": { "operationId": "saveCampaignBrief", "responses": { "200": { "description": "Brief version saved" } } } },
            "/api/v1/workspaces/{workspace_id}/campaigns/{campaign_id}/invite": { "post": { "operationId": "inviteCreatorToCampaign", "responses": { "201": { "description": "Invitation sent" } } } },
            "/api/v1/workspaces/{workspace_id}/qualifier": { "post": { "operationId": "runBriefQualifier", "responses": { "200": { "description": "Brief Qualifier score and Dyna sections" } } } },
            "/api/v1/workspaces/{workspace_id}/creators/{creator_id}/save": { "post": { "operationId": "toggleSaveCreator", "responses": { "200": { "description": "Saved creator toggled" } } } },
            "/api/v1/workspaces/{workspace_id}/applications/{app_id}/select": { "post": { "operationId": "selectApplicationCreator", "responses": { "201": { "description": "Creator selected and slot created" } } } },
            "/api/v1/workspaces/{workspace_id}/applications/{app_id}/shortlist": { "post": { "operationId": "shortlistApplicationCreator", "responses": { "200": { "description": "Application shortlisted" } } } },
            "/api/v1/workspaces/{workspace_id}/applications/{app_id}/decline": { "post": { "operationId": "declineApplicationCreator", "responses": { "200": { "description": "Application declined" } } } },
            "/api/v1/workspaces/{workspace_id}/jobs/{job_id}/fund-m2": { "post": { "operationId": "fundJobM2", "responses": { "200": { "description": "2/3 milestone funded" } } } },
            "/api/v1/workspaces/{workspace_id}/jobs/{job_id}/fund-m3": { "post": { "operationId": "fundJobM3", "responses": { "200": { "description": "Final 1/3 funded" } } } },
            "/api/v1/workspaces/{workspace_id}/jobs/{job_id}/approve": { "post": { "operationId": "approveJobAndRelease", "responses": { "200": { "description": "Approved and released" } } } },
            "/api/v1/workspaces/{workspace_id}/jobs/{job_id}/revision": { "post": { "operationId": "requestJobRevision", "responses": { "201": { "description": "Timestamped revision requested" } } } },
            "/api/v1/workspaces/{workspace_id}/jobs/{job_id}/dispute": { "post": { "operationId": "openJobDispute", "responses": { "201": { "description": "Pre-approval dispute opened" } } } },
            "/api/v1/workspaces/{workspace_id}/results": { "get": { "operationId": "listWorkspaceResults", "responses": { "200": { "description": "Assets and publications" } } } },
            "/api/v1/workspaces/{workspace_id}/assets/{asset_id}/publications": { "post": { "operationId": "createAssetPublication", "responses": { "201": { "description": "Created" } } } },
            "/api/v1/workspaces/{workspace_id}/assets/{asset_id}/extend-rights": { "post": { "operationId": "extendAssetRights", "responses": { "201": { "description": "Usage rights extended" } } } },
            "/api/v1/workspaces/{workspace_id}/publications/{publication_id}/results": { "post": { "operationId": "recordAssetResult", "responses": { "201": { "description": "Created" } } } },
            "/api/v1/workspaces/{workspace_id}/results/import/preview": { "post": { "operationId": "previewResultsCsvImport", "responses": { "200": { "description": "Preview" } } } },
            "/api/v1/workspaces/{workspace_id}/shipping": { "get": { "operationId": "listBrandShipping", "responses": { "200": { "description": "Status and tracking only" } } } },
            "/api/v1/workspaces/{workspace_id}/dyna/brief": { "post": { "operationId": "draftDynaBrief", "responses": { "200": { "description": "15-section Dyna brief draft" } } } },
            "/api/v1/workspaces/{workspace_id}/dyna/brief/section": { "post": { "operationId": "regenerateDynaBriefSection", "responses": { "200": { "description": "Regenerated brief section" } } } },
            "/api/v1/workspaces/{workspace_id}/threads/ask-dynamisia": { "post": { "operationId": "openBrandAskDynamisia", "responses": { "201": { "description": "Relay opened" } } } },
            "/api/v1/workspaces/{workspace_id}/threads/{thread_id}/messages": { "post": { "operationId": "sendBrandMessage", "responses": { "201": { "description": "Message sent" } } } },
            "/api/v1/workspaces/{workspace_id}/brand-profile": { "put": { "operationId": "updateBrandProfile", "responses": { "200": { "description": "Brand profile and budget updated" } } } },
            "/api/v1/workspaces/{workspace_id}/goals": { "post": { "operationId": "createBrandGoal", "responses": { "201": { "description": "SMART goal created" } } } },
            "/api/v1/workspaces/{workspace_id}/members": { "post": { "operationId": "addWorkspaceMember", "responses": { "201": { "description": "Workspace member invited" } } } },
            "/api/v1/workspaces/{workspace_id}/agencies": { "post": { "operationId": "manageWorkspaceAgency", "responses": { "200": { "description": "Agency delegation updated" } } } },
            "/api/v1/agency/clients": { "post": { "operationId": "createAgencyClient", "responses": { "201": { "description": "Agency client workspace created" } } } },
            "/api/v1/account": { "get": { "operationId": "getCustomerAccount", "responses": { "200": { "description": "Account settings, FX rates, sessions, privacy log, tickets" } } }, "put": { "operationId": "updateCustomerAccount", "responses": { "200": { "description": "Account updated" } } } },
            "/api/v1/support/tickets": { "post": { "operationId": "createSharedSupportTicket", "responses": { "201": { "description": "Support ticket opened" } } } },
            "/api/v1/support/tickets/{id}/reply": { "post": { "operationId": "replySharedSupportTicket", "responses": { "201": { "description": "Ticket reply added" } } } },
            "/api/v1/notifications/read-all": { "post": { "operationId": "markAllNotificationsRead", "responses": { "200": { "description": "Notifications marked read" } } } },
            "/api/v1/creator/stats": { "get": { "operationId": "getCreatorStats", "responses": { "200": { "description": "21 Creator metrics plus work_record, earnings_split, shared_results" } } } },
            "/api/v1/creator/opportunities": { "get": { "operationId": "listCreatorOpportunities", "responses": { "200": { "description": "OK" } } } },
            "/api/v1/creator/opportunities/{campaign_id}/apply": { "post": { "operationId": "applyCreatorOpportunity", "responses": { "201": { "description": "Application submitted" } } } },
            "/api/v1/creator/opportunities/{campaign_id}/accept": { "post": { "operationId": "acceptCreatorOpportunity", "responses": { "201": { "description": "Opportunity accepted for staff confirmation" } } } },
            "/api/v1/creator/opportunities/{campaign_id}/save": { "post": { "operationId": "toggleSaveOpportunity", "responses": { "200": { "description": "Saved brief toggled" } } } },
            "/api/v1/creator/applications/{id}/withdraw": { "post": { "operationId": "withdrawCreatorApplication", "responses": { "200": { "description": "Application withdrawn" } } } },
            "/api/v1/creator/wallet/payout-now": { "post": { "operationId": "requestCreatorPayoutNow", "responses": { "201": { "description": "Pay out now requested" } } } },
            "/api/v1/creator/workspace": { "get": { "operationId": "getCreatorWorkspace", "responses": { "200": { "description": "Full Creator role workspace across all 6 sections (CRT-01..CRT-33)" } } } },
            "/api/v1/creator/invitations/{invitation_id}/respond": { "post": { "operationId": "respondCreatorInvitation", "responses": { "200": { "description": "Invitation accepted or declined" } } } },
            "/api/v1/creator/jobs/{job_id}/confirm": { "post": { "operationId": "confirmCreatorJob", "responses": { "200": { "description": "Selected job confirmed within 72h" } } } },
            "/api/v1/creator/jobs/{job_id}/submit": { "post": { "operationId": "submitCreatorDeliverable", "responses": { "201": { "description": "Deliverable submitted for 72h brand review" } } } },
            "/api/v1/creator/jobs/{job_id}/shipping-received": { "post": { "operationId": "confirmCreatorShippingReceived", "responses": { "200": { "description": "Shipping package confirmed received" } } } },
            "/api/v1/creator/jobs/{job_id}/dispute": { "post": { "operationId": "openCreatorJobDispute", "responses": { "201": { "description": "Creator pre-approval dispute opened" } } } },
            "/api/v1/creator/threads/ask-dynamisia": { "post": { "operationId": "openAskDynamisiaRelay", "responses": { "201": { "description": "Pre-confirmation staff relay thread opened" } } } },
            "/api/v1/creator/threads/{thread_id}/messages": { "post": { "operationId": "sendCreatorMessage", "responses": { "201": { "description": "Contact-masked message sent" } } } },
            "/api/v1/creator/academy/{track_id}/progress": { "post": { "operationId": "advanceAcademyTrack", "responses": { "200": { "description": "Academy lesson completed" } } } },
            "/api/v1/creator/challenges/{challenge_id}/submit": { "post": { "operationId": "submitChallengeEntry", "responses": { "201": { "description": "Challenge entry recorded" } } } },
            "/api/v1/creator/goals": { "post": { "operationId": "createCreatorGoal", "responses": { "201": { "description": "Creator goal created" } } } },
            "/api/v1/creator/studio/projects": { "post": { "operationId": "saveStudioProject", "responses": { "200": { "description": "Creator Studio draft saved with labelled Dyna feedback" } } } },
            "/api/v1/creator/dyna/ask": { "post": { "operationId": "askDynaCreator", "responses": { "200": { "description": "Labelled Dyna creator guidance" } } } },
            "/api/v1/creator/community/posts": { "post": { "operationId": "createCommunityPost", "responses": { "201": { "description": "Creator forum post published" } } } },
            "/api/v1/creator/community/posts/{post_id}/replies": { "post": { "operationId": "createCommunityReply", "responses": { "201": { "description": "Creator forum reply published" } } } },
            "/api/v1/creator/shop/products": { "post": { "operationId": "createShopProduct", "responses": { "201": { "description": "Creator Shop listing published" } } } },
            "/api/v1/creator/shop/products/{product_id}/buy": { "post": { "operationId": "buyShopProduct", "responses": { "201": { "description": "Creator Shop purchase placed under 14-day release hold" } } } },
            "/api/v1/creator/shop/purchases/{purchase_id}/refund": { "post": { "operationId": "requestShopPurchaseRefund", "responses": { "200": { "description": "14-day Shop purchase refund processed" } } } },
            "/api/v1/creator/profile": { "put": { "operationId": "updateCreatorProfile", "responses": { "200": { "description": "Creator profile and usage-rights rate card updated" } } } },
            "/api/v1/creator/portfolio": { "post": { "operationId": "addCreatorPortfolioItem", "responses": { "201": { "description": "Creator portfolio sample added" } } } },
            "/api/v1/creator/portfolio/{id}": { "delete": { "operationId": "deleteCreatorPortfolioItem", "responses": { "200": { "description": "Creator portfolio sample deleted" } } } },
            "/api/v1/creator/onboarding": { "post": { "operationId": "submitCreatorOnboarding", "responses": { "201": { "description": "48h onboarding practice video submitted" } } } },
            "/api/v1/creator/support/tickets": { "post": { "operationId": "createCreatorSupportTicket", "responses": { "201": { "description": "Support ticket opened with 24h human first-reply SLA" } } } },
            "/api/content/{uuid}": { "get": { "operationId": "streamContent", "responses": { "200": { "description": "Sandboxed stream" } } } }
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn openapi_contains_v21_customer_routes_and_zero_admin_or_fit_scores() {
        let doc = build_customer_openapi();
        let txt = doc.to_string();
        assert!(!txt.contains("80%+ Fit"), "D-59 forbids 80%+ Fit");
        assert!(!txt.contains("/admin/"), "BKO-TEC-001 forbids admin routes in customer API");
        let paths = doc.get("paths").and_then(|v| v.as_object()).unwrap();
        for required in [
            "/api/v1/auth/verify-email",
            "/api/v1/auth/social",
            "/api/v1/auth/password-reset/request",
            "/api/v1/onboarding/brand",
            "/api/v1/onboarding/agency",
            "/api/v1/onboarding/creator",
            "/api/v1/account/password",
            "/api/v1/account/2fa/enroll",
            "/api/v1/access-requests",
            "/api/v1/team-insights",
            "/api/v1/dyna/brief",
            "/api/v1/dyna/brief/section",
            "/api/v1/creator/wallet/payout-now",
            "/api/v1/agency/clients/{workspace_id}/request-billing",
        ] {
            assert!(paths.contains_key(required), "missing path {}", required);
        }
        for v5_path in [
            "/api/v1/creator/diary/theme",
            "/api/v1/creator/performance",
            "/api/v1/creator/performance/ingest",
            "/api/v1/creator/social-accounts/{id}/enrich",
            "/api/v1/creator/community/groups/{group_id}",
        ] {
            assert!(paths.contains_key(v5_path), "missing v5 path {}", v5_path);
        }
    }

    #[test]
    fn v5_campaign_publish_status_goes_live_unless_review_flag_enabled() {
        assert_eq!(
            resolve_campaign_publish_status("public", false),
            "open_for_applications"
        );
        assert_eq!(
            resolve_campaign_publish_status("managed", false),
            "open_for_applications"
        );
        assert_eq!(
            resolve_campaign_publish_status("public", true),
            "pending_dynamisia_review"
        );
        assert_eq!(
            resolve_campaign_publish_status("managed", true),
            "pending_dynamisia_review"
        );
    }

    #[test]
    fn v5_translate_payload_handles_empty_and_oversized_without_403() {
        let empty_resp = v3_routes::translate_payload_response("   ", Some("pt"), None);
        assert_eq!(empty_resp.status(), StatusCode::OK);

        let oversized = "a".repeat(v3_routes::MAX_TRANSLATION_CHARS + 1);
        let over_resp = v3_routes::translate_payload_response(&oversized, Some("en"), None);
        assert_eq!(over_resp.status(), StatusCode::BAD_REQUEST);
        assert_ne!(over_resp.status(), StatusCode::FORBIDDEN);

        let ok_resp = v3_routes::translate_payload_response("Hello campaign brief", Some("es"), None);
        assert_eq!(ok_resp.status(), StatusCode::OK);
    }
}
