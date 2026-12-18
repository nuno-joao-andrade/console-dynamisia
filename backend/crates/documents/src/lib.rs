#![forbid(unsafe_code)]

use chrono::NaiveDate;
use common::AppError;
use domain::{ContentResultInput, validate_and_calculate_results};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// Format gapless invoice sequence (`TAX-001`, `TEC-SCH-10`).
pub fn format_invoice_number(prefix: &str, year: i32, seq: i32) -> String {
    format!("{}-{:04}-{:06}", prefix, year, seq)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CsvPreviewRow {
    pub line_no: usize,
    pub external_id: String,
    pub matched_publication: bool,
    pub valid: bool,
    pub error: Option<String>,
    pub views: Option<i64>,
    pub impressions: Option<i64>,
    pub clicks: Option<i64>,
    pub spend_minor: Option<i64>,
    pub conversions: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CsvImportPreview {
    pub template: String,
    pub rows_matched: usize,
    pub rows_unmatched: usize,
    pub rows_invalid: usize,
    pub rows: Vec<CsvPreviewRow>,
}

/// Two-step CSV results preview parser for Meta, TikTok & Dynamisia templates (`RES-003`, `RES-008`).
pub fn parse_results_csv_preview(
    template: &str,
    csv_text: &str,
    known_publications: &BTreeMap<String, (String, NaiveDate)>, // external_id -> (placement, published_at)
) -> Result<CsvImportPreview, AppError> {
    if !matches!(template, "meta" | "tiktok" | "dynamisia") {
        return Err(AppError::unprocessable("invalid_template", "template must be meta, tiktok, or dynamisia"));
    }
    let mut lines = csv_text.lines().filter(|l| !l.trim().is_empty());
    let Some(header_line) = lines.next() else {
        return Err(AppError::unprocessable("empty_csv", "CSV file has no header row"));
    };
    let headers: Vec<String> = header_line
        .split(',')
        .map(|h| h.trim().trim_matches('"').to_ascii_lowercase())
        .collect();

    let idx = |names: &[&str]| -> Option<usize> {
        headers.iter().position(|h| names.iter().any(|n| h == n))
    };
    let id_col = idx(&["ad_id", "external_id", "post_id", "url"]).ok_or_else(|| {
        AppError::unprocessable("missing_id_column", "CSV must contain ad_id, post_id, external_id, or url")
    })?;
    let date_col = idx(&["as_of_date", "reporting_ends", "date"]);
    let views_col = idx(&["views", "video_views"]);
    let imp_col = idx(&["impressions"]);
    let clicks_col = idx(&["clicks", "link_clicks"]);
    let spend_col = idx(&["spend", "amount_spent", "spend_minor"]);
    let conv_col = idx(&["conversions", "results"]);
    let curr_col = idx(&["currency"]);

    let mut rows = Vec::new();
    let mut rows_matched = 0usize;
    let mut rows_unmatched = 0usize;
    let mut rows_invalid = 0usize;

    for (i, line) in lines.enumerate() {
        let cols: Vec<&str> = line.split(',').map(|c| c.trim().trim_matches('"')).collect();
        let get = |c: Option<usize>| c.and_then(|k| cols.get(k)).copied().filter(|v| !v.is_empty());
        let ext_id = get(Some(id_col)).unwrap_or("").to_string();
        let views = get(views_col).and_then(|v| v.parse::<i64>().ok());
        let impressions = get(imp_col).and_then(|v| v.parse::<i64>().ok());
        let clicks = get(clicks_col).and_then(|v| v.parse::<i64>().ok());
        let conversions = get(conv_col).and_then(|v| v.parse::<i64>().ok());
        let spend_minor = get(spend_col).and_then(|v| {
            if headers[spend_col.unwrap()] == "spend_minor" {
                v.parse::<i64>().ok()
            } else {
                v.parse::<f64>().ok().map(|f| (f * 100.0).round() as i64)
            }
        });
        let currency = get(curr_col).map(|s| s.to_string()).or_else(|| Some("EUR".into()));

        if let Some((placement, pub_date)) = known_publications.get(&ext_id) {
            let as_of = get(date_col)
                .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok())
                .unwrap_or(*pub_date);
            let input = ContentResultInput {
                placement: placement.clone(),
                published_at: *pub_date,
                as_of_date: as_of,
                views,
                likes: None,
                comments: None,
                shares: None,
                saves: None,
                three_second_views: None,
                complete_views: None,
                impressions,
                video_plays_3s: None,
                clicks,
                spend_minor,
                conversions,
                conversion_value_minor: None,
                currency,
            };
            match validate_and_calculate_results(&input) {
                Ok(_) => {
                    rows_matched += 1;
                    rows.push(CsvPreviewRow {
                        line_no: i + 2,
                        external_id: ext_id,
                        matched_publication: true,
                        valid: true,
                        error: None,
                        views,
                        impressions,
                        clicks,
                        spend_minor,
                        conversions,
                    });
                }
                Err(e) => {
                    rows_invalid += 1;
                    rows.push(CsvPreviewRow {
                        line_no: i + 2,
                        external_id: ext_id,
                        matched_publication: true,
                        valid: false,
                        error: Some(e.to_string()),
                        views,
                        impressions,
                        clicks,
                        spend_minor,
                        conversions,
                    });
                }
            }
        } else {
            rows_unmatched += 1;
            rows.push(CsvPreviewRow {
                line_no: i + 2,
                external_id: ext_id,
                matched_publication: false,
                valid: false,
                error: Some("publication not matched".into()),
                views,
                impressions,
                clicks,
                spend_minor,
                conversions,
            });
        }
    }

    Ok(CsvImportPreview {
        template: template.to_string(),
        rows_matched,
        rows_unmatched,
        rows_invalid,
        rows,
    })
}

/// Build an `.ics` calendar feed entry (`TEC-DOC`, `7.1`).
pub fn build_ics_event(uid: &str, summary: &str, date: NaiveDate) -> String {
    let dt = date.format("%Y%m%d");
    format!(
        "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Dynamisia//Calendar//EN\r\nBEGIN:VEVENT\r\nUID:{}\r\nDTSTART;VALUE=DATE:{}\r\nSUMMARY:{}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n",
        uid, dt, summary
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn res_003_csv_import_preview_and_invoice_sequence() {
        assert_eq!(format_invoice_number("DYN", 2026, 42), "DYN-2026-000042");
        let mut pubs = BTreeMap::new();
        pubs.insert("AD-100".into(), ("paid".into(), NaiveDate::from_ymd_opt(2026, 11, 1).unwrap()));
        let csv = "ad_id,as_of_date,impressions,clicks,spend,conversions,currency\n\
                   AD-100,2026-11-08,20000,400,250.00,20,EUR\n\
                   AD-100,2026-11-08,100,500,50.00,1,EUR\n\
                   AD-999,2026-11-08,1000,10,10.00,0,EUR\n";
        let preview = parse_results_csv_preview("meta", csv, &pubs).unwrap();
        assert_eq!(preview.rows_matched, 1);
        assert_eq!(preview.rows_invalid, 1); // clicks 500 > impressions 100
        assert_eq!(preview.rows_unmatched, 1);
    }
}
