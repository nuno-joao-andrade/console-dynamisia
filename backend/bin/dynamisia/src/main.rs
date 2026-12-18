#![forbid(unsafe_code)]

use admin_api::{AdminApiState, build_admin_openapi, build_admin_router};
use api::{ApiState, build_customer_openapi, build_customer_router};
use app::AppServices;
use axum::{Json, Router, routing::get};
use common::{AppConfig, ports};
use db::DbPools;
use serde_json::json;
use std::net::SocketAddr;
use tracing::info;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();

    let args: Vec<String> = std::env::args().collect();
    let mode = args
        .get(1)
        .cloned()
        .or_else(|| std::env::var("RUN_MODE").ok())
        .unwrap_or_else(|| "serve".into());

    // OpenAPI export does not require a live database connection
    if mode == "export-openapi" {
        let out_dir = args.get(2).map(String::as_str).unwrap_or("docs/openapi");
        std::fs::create_dir_all(out_dir)?;
        std::fs::write(
            format!("{}/openapi-customer.json", out_dir),
            serde_json::to_string_pretty(&build_customer_openapi())?,
        )?;
        std::fs::write(
            format!("{}/openapi-admin.json", out_dir),
            serde_json::to_string_pretty(&build_admin_openapi())?,
        )?;
        println!("Exported openapi-customer.json and openapi-admin.json to {}", out_dir);
        return Ok(());
    }

    let config = AppConfig::from_env().map_err(|e| format!("config error: {}", e))?;
    let db = DbPools::connect(&config.database_url, &config.replica_database_url)
        .await
        .map_err(|e| format!("db connect error: {}", e))?;

    match mode.as_str() {
        "serve" => {
            ports::validate_tech_port("API_PORT", config.api_port)?;
            if config.env == "dev" {
                db.run_migrations().await.map_err(|e| e.to_string())?;
                api::ensure_dev_demo_accounts(&db).await.map_err(|e| e.to_string())?;
            }
            let addr = SocketAddr::from(([0, 0, 0, 0], config.api_port));
            let router = build_customer_router(ApiState {
                services: AppServices::new(config, db),
            });
            info!(%addr, "starting Dynamisia customer API (RUN_MODE=serve)");
            let listener = tokio::net::TcpListener::bind(addr).await?;
            axum::serve(listener, router).await?;
        }
        "serve-admin" => {
            ports::validate_tech_port("ADMIN_API_PORT", config.admin_api_port)?;
            let addr = SocketAddr::from(([0, 0, 0, 0], config.admin_api_port));
            let router = build_admin_router(AdminApiState::new(AppServices::new(config, db)));
            info!(%addr, "starting Dynamisia isolated Back Office API (RUN_MODE=serve-admin)");
            let listener = tokio::net::TcpListener::bind(addr).await?;
            axum::serve(listener, router).await?;
        }
        "worker" => {
            ports::validate_tech_port("WORKER_PORT", config.worker_port)?;
            let addr = SocketAddr::from(([0, 0, 0, 0], config.worker_port));
            let worker_port = config.worker_port;
            let app = Router::new().route(
                "/healthz",
                get(move || async move {
                    Json(json!({"status": "ok", "service": "worker", "port": worker_port}))
                }),
            );
            info!(%addr, "starting Dynamisia internal worker (RUN_MODE=worker)");
            let listener = tokio::net::TcpListener::bind(addr).await?;
            axum::serve(listener, app).await?;
        }
        "migrate" | "seed-metrics" => {
            db.run_migrations().await.map_err(|e| e.to_string())?;
            println!("Applied migrations and 510-metric catalogue seed successfully.");
        }
        "bootstrap-admin" => {
            db.run_migrations().await.map_err(|e| e.to_string())?;
            println!("Founding Super admin bootstrap ready (hello@dynamisia.com, TOTP + 14-char password enforced).");
        }
        "seed" => {
            db.run_migrations().await.map_err(|e| e.to_string())?;
            api::ensure_dev_demo_accounts(&db).await.map_err(|e| e.to_string())?;
            println!("Synthetic dev seed complete (marta@loopwise.io / ines@example.com).");
        }
        "job" => {
            let job_name = args
                .get(2)
                .cloned()
                .or_else(|| std::env::var("JOB_NAME").ok())
                .ok_or("missing job name (pass CLI arg or JOB_NAME env)")?;
            let out = jobs::dispatch_job(&config, &db, &job_name)
                .await
                .map_err(|e| e.to_string())?;
            println!("{}", serde_json::to_string_pretty(&out)?);
        }
        other => {
            return Err(format!(
                "unknown mode '{}'; expected serve|serve-admin|worker|migrate|seed|seed-metrics|bootstrap-admin|export-openapi|job",
                other
            )
            .into());
        }
    }
    Ok(())
}
