use serde_json::json;
use std::time::Duration;

#[derive(Debug, Clone)]
pub struct EmailDeliveryOutcome {
    pub delivered: bool,
    pub provider: &'static str,
}

/// Send a 6-digit account email verification code via the first configured transactional
/// email provider (`RESEND_API_KEY`, `SENDGRID_API_KEY`, or `POSTMARK_SERVER_TOKEN`).
/// Works natively inside distroless containers using pure-Rust `reqwest` (`rustls-tls`).
pub async fn send_verification_email(to_email: &str, code: &str) -> EmailDeliveryOutcome {
    let from = std::env::var("EMAIL_FROM")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "Dynamisia <no-reply@dynamisia.com>".to_string());

    let subject = "Verify your Dynamisia account";
    let text_body = format!(
        "Welcome to Dynamisia!\n\nYour 6-digit verification code is: {code}\n\nThis code expires in 24 hours. If you did not create a Dynamisia account, you can safely ignore this email."
    );
    let html_body = format!(
        "<div style=\"font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#172A34;\">\
           <h2 style=\"margin:0 0 12px;font-size:20px;\">Verify your Dynamisia account</h2>\
           <p style=\"margin:0 0 18px;font-size:15px;line-height:1.5;\">Enter the 6-digit code below to confirm your email address:</p>\
           <div style=\"font-size:32px;font-weight:800;letter-spacing:0.2em;text-align:center;padding:16px 20px;border-radius:14px;background:#EAF3F5;border:1px solid #C6EBFE;color:#01090F;\">{code}</div>\
           <p style=\"margin:18px 0 0;font-size:13px;color:#5A6B7C;\">This code expires in 24 hours. If you did not create a Dynamisia account, you can safely ignore this email.</p>\
         </div>"
    );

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

    // 1. Resend (https://resend.com/docs/api-reference/emails/send-email)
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
                    tracing::info!(provider = "resend", to = %to_email, "verification email sent");
                    return EmailDeliveryOutcome {
                        delivered: true,
                        provider: "resend",
                    };
                }
                Ok(resp) => {
                    let status = resp.status();
                    let body = resp.text().await.unwrap_or_default();
                    tracing::warn!(provider = "resend", %status, body = %body, "verification email failed");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "resend",
                    };
                }
                Err(e) => {
                    tracing::warn!(provider = "resend", error = %e, "verification email transport error");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "resend",
                    };
                }
            }
        }
    }

    // 2. SendGrid (https://docs.sendgrid.com/api-reference/mail-send/mail-send)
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
                    tracing::info!(provider = "sendgrid", to = %to_email, "verification email sent");
                    return EmailDeliveryOutcome {
                        delivered: true,
                        provider: "sendgrid",
                    };
                }
                Ok(resp) => {
                    let status = resp.status();
                    let body = resp.text().await.unwrap_or_default();
                    tracing::warn!(provider = "sendgrid", %status, body = %body, "verification email failed");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "sendgrid",
                    };
                }
                Err(e) => {
                    tracing::warn!(provider = "sendgrid", error = %e, "verification email transport error");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "sendgrid",
                    };
                }
            }
        }
    }

    // 3. Postmark (https://postmarkapp.com/developer/api/email-api)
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
                    tracing::info!(provider = "postmark", to = %to_email, "verification email sent");
                    return EmailDeliveryOutcome {
                        delivered: true,
                        provider: "postmark",
                    };
                }
                Ok(resp) => {
                    let status = resp.status();
                    let body = resp.text().await.unwrap_or_default();
                    tracing::warn!(provider = "postmark", %status, body = %body, "verification email failed");
                    return EmailDeliveryOutcome {
                        delivered: false,
                        provider: "postmark",
                    };
                }
                Err(e) => {
                    tracing::warn!(provider = "postmark", error = %e, "verification email transport error");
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
        "email_sender: no email provider configured (set RESEND_API_KEY, SENDGRID_API_KEY, or POSTMARK_SERVER_TOKEN)"
    );
    EmailDeliveryOutcome {
        delivered: false,
        provider: "none",
    }
}

fn extract_bare_email(from: &str) -> &str {
    if let (Some(start), Some(end)) = (from.find('<'), from.rfind('>')) {
        if end > start + 1 {
            return from[start + 1..end].trim();
        }
    }
    from.trim()
}
