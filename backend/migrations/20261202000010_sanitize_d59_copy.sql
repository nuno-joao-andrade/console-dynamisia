-- Sanitize any pre-v2.1 seeded database rows containing legacy "80%+ Fit" text (Decision D-59).
-- Ensures upgraded dev/stg environments expose zero fit-score wording across Brand, Creator, and Back Office APIs.

UPDATE campaign_invitations
SET reason_for_brand = REPLACE(reason_for_brand, '80%+ Fit', 'Matched by Dynamisia'),
    updated_at = now()
WHERE reason_for_brand LIKE '%80%+ Fit%';

UPDATE help_articles
SET title = REPLACE(title, '80%+ Fit', 'Matched by Dynamisia'),
    summary = REPLACE(summary, '80%+ Fit', 'Matched by Dynamisia'),
    body_markdown = REPLACE(body_markdown, '80%+ Fit', 'Matched by Dynamisia'),
    updated_at = now()
WHERE title LIKE '%80%+ Fit%'
   OR summary LIKE '%80%+ Fit%'
   OR body_markdown LIKE '%80%+ Fit%';

UPDATE config_versions
SET value = REPLACE(value::text, '80%+ Fit', 'Matched by Dynamisia')::jsonb
WHERE value::text LIKE '%80%+ Fit%';
