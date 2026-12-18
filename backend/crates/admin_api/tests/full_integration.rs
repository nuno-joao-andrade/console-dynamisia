#![forbid(unsafe_code)]

use admin_api::{AdminApiState, build_admin_openapi, build_admin_router};
use admin_auth::all_endpoint_policies;
use api::{ApiState, build_customer_openapi, build_customer_router};
use app::AppServices;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode};
use chrono::{NaiveDate, Utc};
use common::{AppConfig, new_uuid_v7, totp_code_for_step};
use db::{AuditEventInput, DbPools, append_audit_event, verify_audit_chain};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use tower::ServiceExt;

async fn body_json(resp: axum::response::Response) -> Value {
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).unwrap_or(Value::Null)
}

#[test]
fn openapi_exports_cover_all_137_admin_endpoints_and_9000_plus_ports() {
    let cust = build_customer_openapi();
    assert_eq!(cust["servers"][0]["url"], "http://127.0.0.1:9000");
    assert!(cust["paths"].as_object().unwrap().len() >= 15);

    let adm = build_admin_openapi();
    assert_eq!(adm["servers"][0]["url"], "http://127.0.0.1:9001");
    let mut op_ids = std::collections::BTreeSet::new();
    for (_path, methods) in adm["paths"].as_object().unwrap() {
        for (_m, spec) in methods.as_object().unwrap() {
            if let Some(id) = spec["operationId"].as_str() {
                op_ids.insert(id.to_string());
            }
        }
    }
    assert!(op_ids.len() >= 137, "OpenAPI must cover all 137 BKO-API endpoints plus v2.7 routes");
    for p in all_endpoint_policies() {
        assert!(op_ids.contains(p.id), "missing {} in admin OpenAPI", p.id);
    }
    for v27_path in [
        "/admin/api/campaigns/{id}/review",
        "/admin/api/campaigns/{id}/manage",
        "/admin/api/jobs/{id}/review-manage",
        "/admin/api/matching/board",
        "/admin/api/matching/board/match",
        "/admin/api/usage",
        "/admin/api/team-insights",
        "/admin/api/metrics/groups",
        "/admin/api/payout-now/{id}/process",
        "/admin/api/access-requests/{id}/resolve",
    ] {
        assert!(adm["paths"].get(v27_path).is_some(), "missing v2.7 path {} in admin OpenAPI", v27_path);
    }
}

#[test]
fn rbac_manifest_toml_matches_all_137_policies() {
    let manifest = include_str!("../../admin_auth/rbac_manifest.toml");
    for p in all_endpoint_policies() {
        assert!(
            manifest.contains(&format!("id = \"{}\"", p.id)),
            "rbac_manifest.toml missing {}",
            p.id
        );
    }
}

/// Live end-to-end integration tests against the running PostgreSQL (`localhost:5432`, db `dynamisia`).
/// Run with: `RUN_DB_TESTS=1 cargo test -p admin_api --test full_integration`
#[tokio::test]
async fn full_postgres_and_http_e2e_suite() {
    if std::env::var("RUN_DB_TESTS").unwrap_or_default() != "1" {
        return;
    }

    let config = AppConfig::from_env().expect("valid config with 9000+ ports");
    let db = DbPools::connect(&config.database_url, &config.replica_database_url)
        .await
        .expect("connect to host PostgreSQL");

    // 1. Verify all 530 seeded metrics (510 v2.6 + 20 Group 11 Usage & Engagement in v2.7)
    let (total, live, daily, brand, creator): (i64, i64, i64, i64, i64) = sqlx::query_as(
        "SELECT COUNT(*), COUNT(*) FILTER (WHERE status='live'), \
         COUNT(*) FILTER (WHERE daily_review_group IS NOT NULL), \
         COUNT(*) FILTER (WHERE customer_audience IN ('brand','both')), \
         COUNT(*) FILTER (WHERE customer_audience IN ('creator','both')) \
         FROM metric_definitions",
    )
    .fetch_one(&db.replica)
    .await
    .unwrap();
    assert_eq!((total, live, daily, brand, creator), (530, 402, 53, 27, 21));

    // 2. Verify append-only immutability trigger on audit_events (BKO-E2E-02)
    let mut tx = db.primary.begin().await.unwrap();
    let row = append_audit_event(
        &mut tx,
        &AuditEventInput {
            actor_user_id: None,
            actor_roles_snapshot: vec![],
            process_name: Some("integration-test".into()),
            action: "test.audit_chain".into(),
            target_type: "system".into(),
            target_id: "self".into(),
            reason_code: None,
            audit_reason: Some("Testing daily SHA-256 hash chain".into()),
            before_state: None,
            after_state: Some(json!({"ok": true})),
        },
    )
    .await
    .unwrap();
    tx.commit().await.unwrap();

    let update_err = sqlx::query("UPDATE audit_events SET action = 'tampered' WHERE id = $1")
        .bind(row.id)
        .execute(&db.primary)
        .await
        .unwrap_err();
    assert!(update_err.to_string().contains("append-only"), "expected append-only trigger error, got {}", update_err);

    let (cnt, _head, valid) = verify_audit_chain(&db.primary, Utc::now().date_naive()).await.unwrap();
    assert!(cnt >= 1 && valid, "audit SHA-256 hash chain must verify cleanly");

    // 3. Verify unbalanced double-entry ledger group is rejected at COMMIT by deferred trigger
    let mut bad_tx = db.primary.begin().await.unwrap();
    sqlx::query(
        "INSERT INTO ledger_entries (id, entry_group_id, template_code, account_code, account, direction, amount_minor, currency, ref_type, ref_id) \
         VALUES ($1,$2,'T-01',1100,'processor_clearing','debit',10000,'EUR','test','bad')",
    )
    .bind(new_uuid_v7())
    .bind(new_uuid_v7())
    .execute(&mut *bad_tx)
    .await
    .unwrap();
    let commit_err = bad_tx.commit().await.unwrap_err();
    assert!(commit_err.to_string().contains("Unbalanced ledger"), "got {}", commit_err);

    // 4. Verify BKO-JOB-031 pilot-daily-snapshot computes all 53 daily metrics cleanly
    let snap = jobs::run_pilot_daily_snapshot(&db, NaiveDate::from_ymd_opt(2026, 11, 22).unwrap(), 0)
        .await
        .unwrap();
    assert_eq!(snap.metrics_computed, 53);
    assert_eq!(snap.metrics_not_computed, 0);

    // 5. Verify BKO-JOB-022 audit-export & BKO-JOB-004 reconcile-payments
    let (rc, _, _) = jobs::run_audit_export(&config, &db, Utc::now().date_naive()).await.unwrap();
    assert!(rc >= 1);
    let (balanced, disc) = jobs::run_reconcile_payments(&db, "on_demand").await.unwrap();
    assert!(balanced && disc == 0);

    // 6. Verify Customer API route isolation & insights/stats endpoints
    let services = AppServices::new(config.clone(), db.clone());
    let customer_app = build_customer_router(ApiState { services: services.clone() });

    // Customer API must NEVER mount /admin/api/* (BKO-TEC-001)
    let resp = customer_app
        .clone()
        .oneshot(Request::builder().uri("/admin/api/metrics").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::NOT_FOUND);

    // Brand Insights returns 27 metrics (26 live in pilot, M-406 draft)
    let wid = new_uuid_v7();
    let resp = customer_app
        .clone()
        .oneshot(Request::builder().uri(format!("/api/v1/workspaces/{}/insights", wid)).body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let body = body_json(resp).await;
    assert_eq!(body["total_metrics"], 27);
    assert_eq!(body["live_in_pilot"], 26);

    // Creator My stats returns 21 live metrics
    let resp = customer_app
        .clone()
        .oneshot(Request::builder().uri("/api/v1/creator/stats").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let body = body_json(resp).await;
    assert_eq!(body["total_metrics"], 21);
    assert_eq!(body["live_in_pilot"], 21);

    // 7. Verify Admin API auth, TOTP login, data-driven 510-metric RBAC & step-up
    let admin_state = AdminApiState::new(services.clone());
    let totp_code = totp_code_for_step(&admin_state.totp_secret, Utc::now().timestamp() as u64 / 30);
    let admin_app = build_admin_router(admin_state);

    // Unauthenticated rejected with 401
    let resp = admin_app
        .clone()
        .oneshot(Request::builder().uri("/admin/api/metrics").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);

    // Helper to log in as any staff role
    async fn login_role(app: &axum::Router, role: &str, totp: &str) -> (String, String) {
        let resp = app
            .clone()
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri("/admin/api/auth/login")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({"email": format!("{}@dynamisia.com", role), "totp_code": totp, "roles": [role]}).to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let cookie = resp
            .headers()
            .get("set-cookie")
            .unwrap()
            .to_str()
            .unwrap()
            .split(';')
            .next()
            .unwrap()
            .to_string();
        let body = body_json(resp).await;
        (cookie, body["csrf_token"].as_str().unwrap().to_string())
    }

    let (sa_cookie, sa_csrf) = login_role(&admin_app, "super_admin", &totp_code).await;
    let (sup_cookie, _) = login_role(&admin_app, "support", &totp_code).await;
    let (ts_cookie, _) = login_role(&admin_app, "trust_safety", &totp_code).await;
    let (am_cookie, _) = login_role(&admin_app, "account_manager", &totp_code).await;

    // Role visibility counts MUST match dynamisia_metric_groups_530.csv master!
    for (cookie, expected_metrics, expected_daily) in [
        (&sa_cookie, 530, 53),
        (&sup_cookie, 15, 2),
        (&ts_cookie, 18, 2),
        (&am_cookie, 206, 26),
    ] {
        let resp = admin_app
            .clone()
            .oneshot(Request::builder().uri("/admin/api/metrics").header("cookie", cookie).body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let body = body_json(resp).await;
        assert_eq!(body["count"], expected_metrics);

        let resp = admin_app
            .clone()
            .oneshot(Request::builder().uri("/admin/api/pilot/daily").header("cookie", cookie).body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let body = body_json(resp).await;
        assert_eq!(body["visible_daily_metrics"], expected_daily);
    }

    // PUT /admin/api/config without step-up returns 401 step_up_required
    let resp = admin_app
        .clone()
        .oneshot(
            Request::builder()
                .method(Method::PUT)
                .uri("/admin/api/config")
                .header("cookie", &sa_cookie)
                .header("x-csrf-token", &sa_csrf)
                .header("x-audit-reason", "Testing step-up requirement")
                .header("content-type", "application/json")
                .body(Body::from(json!({"key": "approval_expiry_action", "value": "auto_approve"}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    assert_eq!(body_json(resp).await["code"], "step_up_required");

    // Grant config_content step-up -> setting approval_expiry_action = auto_approve MUST return 422
    let resp = admin_app
        .clone()
        .oneshot(
            Request::builder()
                .method(Method::POST)
                .uri("/admin/api/auth/step-up")
                .header("cookie", &sa_cookie)
                .header("content-type", "application/json")
                .body(Body::from(json!({"totp_code": totp_code, "family": "config_content"}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);

    let resp = admin_app
        .clone()
        .oneshot(
            Request::builder()
                .method(Method::PUT)
                .uri("/admin/api/config")
                .header("cookie", &sa_cookie)
                .header("x-csrf-token", &sa_csrf)
                .header("x-audit-reason", "Testing auto_approve prohibition")
                .header("content-type", "application/json")
                .body(Body::from(json!({"key": "approval_expiry_action", "value": "auto_approve"}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body_json(resp).await["code"], "auto_approve_forbidden");

    // Shipping blocked before 2/3 funding (BKO-E2E-04)
    let resp = admin_app
        .clone()
        .oneshot(
            Request::builder()
                .method(Method::PATCH)
                .uri(format!("/admin/api/shipping/tasks/{}", new_uuid_v7()))
                .header("cookie", &sa_cookie)
                .header("x-csrf-token", &sa_csrf)
                .header("x-audit-reason", "Attempt premature shipping")
                .header("content-type", "application/json")
                .body(Body::from(json!({"next_status": "shipped", "m2_and_shipping_funded": false}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::CONFLICT);
    assert_eq!(body_json(resp).await["code"], "shipping_not_funded");

    // 8. Live DB end-to-end Approve = Release (E2E-01 / BKO-E2E-08 / BKO-E2E-25) + RES-001/RES-008
    let brand_uid = new_uuid_v7();
    let creator_uid = new_uuid_v7();
    let workspace_id = new_uuid_v7();
    let creator_profile_id = new_uuid_v7();
    let campaign_id = new_uuid_v7();
    let slot_id = new_uuid_v7();
    let job_id = new_uuid_v7();

    sqlx::query(
        "INSERT INTO users (id, firebase_uid, email, account_type, first_name, display_name) \
         VALUES ($1, $2, $3, 'brand_user', 'Rita', 'Rita Brand'), ($4, $5, $6, 'creator', 'Ana', 'Ana Creator')",
    )
    .bind(brand_uid)
    .bind(format!("fb-brand-{}", brand_uid))
    .bind(format!("brand-{}@loopwise.test", brand_uid))
    .bind(creator_uid)
    .bind(format!("fb-creator-{}", creator_uid))
    .bind(format!("creator-{}@creator.test", creator_uid))
    .execute(&db.primary)
    .await
    .unwrap();

    sqlx::query("INSERT INTO workspaces (id, name) VALUES ($1, 'Loopwise Studio Test')")
        .bind(workspace_id)
        .execute(&db.primary)
        .await
        .unwrap();

    sqlx::query(
        "INSERT INTO creator_profiles (id, user_id, short_name, verification_status, payouts_active) \
         VALUES ($1, $2, 'Ana C.', 'approved', true)",
    )
    .bind(creator_profile_id)
    .bind(creator_uid)
    .execute(&db.primary)
    .await
    .unwrap();

    sqlx::query(
        "INSERT INTO campaigns (id, workspace_id, title, objective, target_niche, budget_per_creator_minor, \
         currency, creator_slots, brand_fee_minor, commission_bps, status, created_by) \
         VALUES ($1,$2,'Autumn UGC','conversions','beauty',30000,'EUR',1,2000,1500,'draft',$3)",
    )
    .bind(campaign_id)
    .bind(workspace_id)
    .bind(brand_uid)
    .execute(&db.primary)
    .await
    .unwrap();

    // Publish campaign M1 + brand fee (T-01 balanced ledger)
    services.publish_campaign_m1(workspace_id, campaign_id, brand_uid).await.unwrap();

    sqlx::query("INSERT INTO campaign_slots (id, workspace_id, campaign_id, slot_index, status) VALUES ($1,$2,$3,1,'filled')")
        .bind(slot_id)
        .bind(workspace_id)
        .bind(campaign_id)
        .execute(&db.primary)
        .await
        .unwrap();

    sqlx::query(
        "INSERT INTO jobs (id, workspace_id, campaign_id, slot_id, creator_id, budget_minor, \
         usage_rights_fee_minor, usage_rights_mode, commission_bps, currency, status) \
         VALUES ($1,$2,$3,$4,$5,30000,10000,'add_on',1500,'EUR','submitted_for_review')",
    )
    .bind(job_id)
    .bind(workspace_id)
    .bind(campaign_id)
    .bind(slot_id)
    .bind(creator_profile_id)
    .execute(&db.primary)
    .await
    .unwrap();

    // Only M1 + M2 funded -> Approve = Release MUST return 409 final_third_unfunded (BKO-E2E-08)
    sqlx::query(
        "INSERT INTO milestones (id, workspace_id, campaign_id, job_id, kind, amount_minor, currency, status, funded_at) \
         VALUES ($1,$2,$3,$4,'m1',10000,'EUR','funded',now()), ($5,$2,$3,$4,'m2',10000,'EUR','funded',now())",
    )
    .bind(new_uuid_v7())
    .bind(workspace_id)
    .bind(campaign_id)
    .bind(job_id)
    .bind(new_uuid_v7())
    .execute(&db.primary)
    .await
    .unwrap();

    let blocked = services.approve_job_and_release(workspace_id, job_id, brand_uid).await.unwrap_err();
    assert_eq!(blocked.code(), "final_third_unfunded");

    // Fund M3 -> atomic Approve = Release posts balanced T-05 + T-06, pays creator 35500 minor (0% comm on 10000 R)
    sqlx::query(
        "INSERT INTO milestones (id, workspace_id, campaign_id, job_id, kind, amount_minor, currency, status, funded_at) \
         VALUES ($1,$2,$3,$4,'m3',20000,'EUR','funded',now())",
    )
    .bind(new_uuid_v7())
    .bind(workspace_id)
    .bind(campaign_id)
    .bind(job_id)
    .execute(&db.primary)
    .await
    .unwrap();

    let outcome = services.approve_job_and_release(workspace_id, job_id, brand_uid).await.unwrap();
    assert_eq!(outcome.status, "paid");
    assert_eq!(outcome.commission_minor, 4500);
    assert_eq!(outcome.creator_net_minor, 35500);

    // RES-001 usage rights enforcement + RES-008 result rate calculation on live PostgreSQL
    let file_id = new_uuid_v7();
    let asset_id = new_uuid_v7();
    sqlx::query(
        "INSERT INTO files (id, workspace_id, creator_id, bucket, object_key, filename, content_type, size_bytes, malware_status) \
         VALUES ($1,$2,$3,'files','demo/hook.mp4','hook.mp4','video/mp4',1048576,'clean')",
    )
    .bind(file_id)
    .bind(workspace_id)
    .bind(creator_profile_id)
    .execute(&db.primary)
    .await
    .unwrap();

    sqlx::query(
        "INSERT INTO approved_assets (id, workspace_id, campaign_id, job_id, creator_id, file_id) \
         VALUES ($1,$2,$3,$4,$5,$6)",
    )
    .bind(asset_id)
    .bind(workspace_id)
    .bind(campaign_id)
    .bind(job_id)
    .bind(creator_profile_id)
    .bind(file_id)
    .execute(&db.primary)
    .await
    .unwrap();

    sqlx::query(
        "INSERT INTO usage_rights_agreements (id, workspace_id, asset_id, rights, term, fee_minor, currency) \
         VALUES ($1,$2,$3,ARRAY['organic_social'], '12m', 10000, 'EUR')",
    )
    .bind(new_uuid_v7())
    .bind(workspace_id)
    .bind(asset_id)
    .execute(&db.primary)
    .await
    .unwrap();

    // Paid placement without paid_social right MUST be blocked (RES-001 / AST-006)
    let pub_blocked = services
        .create_asset_publication(
            workspace_id,
            asset_id,
            "tiktok",
            "paid",
            None,
            Some("ad_123"),
            NaiveDate::from_ymd_opt(2026, 11, 22).unwrap(),
            brand_uid,
        )
        .await
        .unwrap_err();
    assert_eq!(pub_blocked.code(), "usage_rights_not_covered");

    // Organic placement succeeds & records append-only asset_results with CTR/CPA/ROAS
    let pub_id = services
        .create_asset_publication(
            workspace_id,
            asset_id,
            "tiktok",
            "organic",
            Some("https://tiktok.com/@loopwise/video/123"),
            None,
            NaiveDate::from_ymd_opt(2026, 11, 22).unwrap(),
            brand_uid,
        )
        .await
        .unwrap();

    let (_res_id, rates) = services
        .record_asset_result(
            workspace_id,
            pub_id,
            &domain::ContentResultInput {
                placement: "organic".into(),
                published_at: NaiveDate::from_ymd_opt(2026, 11, 22).unwrap(),
                as_of_date: NaiveDate::from_ymd_opt(2026, 11, 22).unwrap(),
                views: Some(20_000),
                likes: Some(1_000),
                comments: Some(100),
                shares: Some(50),
                saves: Some(50),
                three_second_views: Some(7_000),
                complete_views: Some(4_000),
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
            brand_uid,
        )
        .await
        .unwrap();
    assert!((rates.engagement_rate_pct.unwrap() - 6.0).abs() < 1e-6);
    assert!((rates.hook_rate_pct.unwrap() - 35.0).abs() < 1e-6);

    // Final ledger reconciliation check confirms ALL posted journals (T-01, T-05, T-06) balance to 0
    let (reconciled, discrepancies) = jobs::run_reconcile_payments(&db, "on_demand").await.unwrap();
    assert!(reconciled && discrepancies == 0);
}
