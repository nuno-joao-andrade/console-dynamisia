use lettre::{
    message::{header::ContentType, Mailbox, MultiPart, SinglePart},
    transport::smtp::{
        authentication::Credentials,
        client::{Tls, TlsParameters},
    },
    AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor,
};
use once_cell::sync::Lazy;
use serde_json::json;
use std::collections::HashMap;
use std::time::{Duration, Instant};
use tokio::sync::RwLock;

#[derive(Debug, Clone)]
pub struct EmailDeliveryOutcome {
    pub delivered: bool,
    pub provider: &'static str,
}

struct CachedTemplate {
    html: String,
    fetched_at: Instant,
}

static TEMPLATE_CACHE: Lazy<RwLock<HashMap<String, CachedTemplate>>> =
    Lazy::new(|| RwLock::new(HashMap::new()));

fn html_escape(raw: &str) -> String {
    raw.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn render_template(template: &str, vars: &[(&str, &str)]) -> String {
    let mut rendered = template.to_string();
    for (k, v) in vars {
        let placeholder = format!("{{{{{k}}}}}");
        rendered = rendered.replace(&placeholder, &html_escape(v));
    }
    rendered
}

/// Load an HTML email template from the private GCS bucket `GCS_BUCKET_EMAIL_TEMPLATES`
/// (cached in memory for 5 minutes) with a safe built-in fallback.
async fn load_gcs_template(template_name: &str) -> Option<String> {
    let bucket = std::env::var("GCS_BUCKET_EMAIL_TEMPLATES")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())?;

    {
        let guard = TEMPLATE_CACHE.read().await;
        if let Some(cached) = guard.get(template_name) {
            if cached.fetched_at.elapsed() < Duration::from_secs(300) {
                return Some(cached.html.clone());
            }
        }
    }

    let token = crate::media_routes::gcs_access_token().await?;
    let object_name = if template_name.ends_with(".html") {
        template_name.to_string()
    } else {
        format!("{template_name}.html")
    };
    let url = format!(
        "https://storage.googleapis.com/storage/v1/b/{}/o/{}?alt=media",
        crate::media_routes::encode_gcs_path(&bucket),
        crate::media_routes::encode_gcs_path(&object_name)
    );
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(5))
        .build()
        .ok()?;
    let resp = client.get(&url).bearer_auth(token).send().await.ok()?;
    if !resp.status().is_success() {
        tracing::warn!(status = %resp.status(), bucket, template_name, "email template fetch from GCS failed; using built-in fallback");
        return None;
    }
    let html = resp.text().await.ok()?;
    if html.trim().is_empty() {
        return None;
    }
    {
        let mut guard = TEMPLATE_CACHE.write().await;
        guard.insert(
            template_name.to_string(),
            CachedTemplate {
                html: html.clone(),
                fetched_at: Instant::now(),
            },
        );
    }
    Some(html)
}

/// Send an email using SMTPS (`mail.dynamisia.com:465`, implicit TLS) if configured,
/// falling back to Resend / SendGrid / Postmark if SMTP is unset.
/// Templates are loaded from the private GCS bucket `GCS_BUCKET_EMAIL_TEMPLATES` behind the backend.
pub async fn send_templated_email(
    to_email: &str,
    template_name: &str,
    subject: &str,
    text_body: &str,
    fallback_html: &str,
    vars: &[(&str, &str)],
) -> EmailDeliveryOutcome {
    let from = std::env::var("EMAIL_FROM")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "Dynamisia <tech@dynamisia.com>".to_string());

    let html_body = match load_gcs_template(template_name).await {
        Some(tpl) => render_template(&tpl, vars),
        None => render_template(fallback_html, vars),
    };

    // 1. Primary: SMTPS (mail.dynamisia.com:465, implicit TLS) via pure-Rust lettre (distroless-safe)
    let smtp_host = std::env::var("SMTP_HOST")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty());
    let smtp_user = std::env::var("SMTP_USERNAME")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty());
    let smtp_pass = std::env::var("SMTP_PASSWORD")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty());

    if let (Some(host), Some(user), Some(pass)) = (smtp_host, smtp_user, smtp_pass) {
        let port: u16 = std::env::var("SMTP_PORT")
            .ok()
            .and_then(|v| v.trim().parse().ok())
            .unwrap_or(465);

        let from_mailbox: Mailbox = match from.parse() {
            Ok(m) => m,
            Err(_) => match user.parse() {
                Ok(m) => m,
                Err(e) => {
                    tracing::warn!(error = %e, from, "email_sender: invalid SMTP from address");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "smtp",
                    };
                }
            },
        };
        let to_mailbox: Mailbox = match to_email.parse() {
            Ok(m) => m,
            Err(e) => {
                tracing::warn!(error = %e, to = %to_email, "email_sender: invalid recipient address");
                return EmailDeliveryOutcome {
                    delivered: false,
                    provider: "smtp",
                };
            }
        };

        let email_msg = match Message::builder()
            .from(from_mailbox)
            .to(to_mailbox)
            .subject(subject)
            .multipart(
                MultiPart::alternative()
                    .singlepart(
                        SinglePart::builder()
                            .header(ContentType::TEXT_PLAIN)
                            .body(text_body.to_string()),
                    )
                    .singlepart(
                        SinglePart::builder()
                            .header(ContentType::TEXT_HTML)
                            .body(html_body.clone()),
                    ),
            ) {
            Ok(m) => m,
            Err(e) => {
                tracing::warn!(error = %e, "email_sender: failed to build MIME message");
                return EmailDeliveryOutcome {
                    delivered: false,
                    provider: "smtp",
                };
            }
        };

        let tls_params = match TlsParameters::new(host.clone()) {
            Ok(p) => p,
            Err(e) => {
                tracing::warn!(error = %e, host, "email_sender: failed to build rustls TLS parameters");
                return EmailDeliveryOutcome {
                    delivered: false,
                    provider: "smtp",
                };
            }
        };

        let tls = if port == 465 {
            Tls::Wrapper(tls_params)
        } else {
            Tls::Required(tls_params)
        };

        let mailer = AsyncSmtpTransport::<Tokio1Executor>::builder_dangerous(&host)
            .port(port)
            .tls(tls)
            .credentials(Credentials::new(user, pass))
            .timeout(Some(Duration::from_secs(15)))
            .build();

        match mailer.send(email_msg).await {
            Ok(_) => {
                tracing::info!(provider = "smtp", host, port, to = %to_email, template = template_name, "email sent via SMTPS");
                return EmailDeliveryOutcome {
                    delivered: true,
                    provider: "smtp",
                };
            }
            Err(e) => {
                tracing::warn!(provider = "smtp", host, port, to = %to_email, error = %e, "SMTPS email delivery failed");
                return EmailDeliveryOutcome {
                    delivered: false,
                    provider: "smtp",
                };
            }
        }
    }

    let client = match reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
    {
        Ok(c) => c,
        Err(e) => {
            tracing::warn!(error = %e, "email_sender: failed to build HTTP client");
            return EmailDeliveryOutcome {
                delivered: false,
                provider: "none",
            };
        }
    };

    // 2. Fallback: Resend
    if let Ok(api_key) = std::env::var("RESEND_API_KEY") {
        let key = api_key.trim();
        if !key.is_empty() {
            match client
                .post("https://api.resend.com/emails")
                .bearer_auth(key)
                .json(&json!({
                    "from": from,
                    "to": [to_email],
                    "subject": subject,
                    "text": text_body,
                    "html": html_body,
                }))
                .send()
                .await
            {
                Ok(resp) if resp.status().is_success() => {
                    tracing::info!(provider = "resend", to = %to_email, "email sent");
                    return EmailDeliveryOutcome {
                        delivered: true,
                        provider: "resend",
                    };
                }
                Ok(resp) => {
                    let status = resp.status();
                    let body = resp.text().await.unwrap_or_default();
                    tracing::warn!(provider = "resend", %status, body = %body, "email failed");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "resend",
                    };
                }
                Err(e) => {
                    tracing::warn!(provider = "resend", error = %e, "email transport error");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "resend",
                    };
                }
            }
        }
    }

    // 3. Fallback: SendGrid
    if let Ok(api_key) = std::env::var("SENDGRID_API_KEY") {
        let key = api_key.trim();
        if !key.is_empty() {
            let from_email = extract_bare_email(&from);
            match client
                .post("https://api.sendgrid.com/v3/mail/send")
                .bearer_auth(key)
                .json(&json!({
                    "personalizations": [{ "to": [{ "email": to_email }] }],
                    "from": { "email": from_email, "name": "Dynamisia" },
                    "subject": subject,
                    "content": [
                        { "type": "text/plain", "value": text_body },
                        { "type": "text/html", "value": html_body }
                    ]
                }))
                .send()
                .await
            {
                Ok(resp) if resp.status().is_success() => {
                    tracing::info!(provider = "sendgrid", to = %to_email, "email sent");
                    return EmailDeliveryOutcome {
                        delivered: true,
                        provider: "sendgrid",
                    };
                }
                Ok(resp) => {
                    let status = resp.status();
                    let body = resp.text().await.unwrap_or_default();
                    tracing::warn!(provider = "sendgrid", %status, body = %body, "email failed");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "sendgrid",
                    };
                }
                Err(e) => {
                    tracing::warn!(provider = "sendgrid", error = %e, "email transport error");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "sendgrid",
                    };
                }
            }
        }
    }

    // 4. Fallback: Postmark
    if let Ok(token) = std::env::var("POSTMARK_SERVER_TOKEN") {
        let tok = token.trim();
        if !tok.is_empty() {
            match client
                .post("https://api.postmarkapp.com/email")
                .header("X-Postmark-Server-Token", tok)
                .json(&json!({
                    "From": from,
                    "To": to_email,
                    "Subject": subject,
                    "TextBody": text_body,
                    "HtmlBody": html_body,
                }))
                .send()
                .await
            {
                Ok(resp) if resp.status().is_success() => {
                    tracing::info!(provider = "postmark", to = %to_email, "email sent");
                    return EmailDeliveryOutcome {
                        delivered: true,
                        provider: "postmark",
                    };
                }
                Ok(resp) => {
                    let status = resp.status();
                    let body = resp.text().await.unwrap_or_default();
                    tracing::warn!(provider = "postmark", %status, body = %body, "email failed");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "postmark",
                    };
                }
                Err(e) => {
                    tracing::warn!(provider = "postmark", error = %e, "email transport error");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "postmark",
                    };
                }
            }
        }
    }

    tracing::warn!(
        to = %to_email,
        "email_sender: no email provider configured (set SMTP_HOST/SMTP_USERNAME/SMTP_PASSWORD or RESEND_API_KEY)"
    );
    EmailDeliveryOutcome {
        delivered: false,
        provider: "none",
    }
}

/// Send a 6-digit account email verification code using `verify-email.html` from GCS + SMTPS.
pub async fn send_verification_email(to_email: &str, code: &str) -> EmailDeliveryOutcome {
    let text_body = format!(
        "Welcome to Dynamisia!\n\nYour 6-digit verification code is: {code}\n\nThis code expires in 24 hours. If you did not create a Dynamisia account, you can safely ignore this email."
    );
    let fallback_html = "<div style=\"font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#172A34;\">\
       <h2 style=\"margin:0 0 12px;font-size:20px;\">Verify your Dynamisia account</h2>\
       <p style=\"margin:0 0 18px;font-size:15px;line-height:1.5;\">Enter the 6-digit code below to confirm your email address:</p>\
       <div style=\"font-size:32px;font-weight:800;letter-spacing:0.2em;text-align:center;padding:16px 20px;border-radius:14px;background:#EAF3F5;border:1px solid #C6EBFE;color:#01090F;\">{{code}}</div>\
       <p style=\"margin:18px 0 0;font-size:13px;color:#5A6B7C;\">This code expires in 24 hours. If you did not create a Dynamisia account, you can safely ignore this email.</p>\
     </div>";

    send_templated_email(
        to_email,
        "verify-email.html",
        "Verify your Dynamisia account",
        &text_body,
        fallback_html,
        &[("code", code)],
    )
    .await
}

fn extract_bare_email(from: &str) -> &str {
    if let (Some(start), Some(end)) = (from.find('<'), from.rfind('>')) {
        if end > start + 1 {
            return from[start + 1..end].trim();
        }
    }
    from.trim()
}
