-- Complete D-59 cleanup across notifications, metric definitions, messages, and broadcasts on upgraded DBs.

UPDATE notifications
SET title = REPLACE(title, '80%+ Fit', 'Matched by Dynamisia'),
    body = REPLACE(body, '80%+ Fit', 'Matched by Dynamisia')
WHERE title LIKE '%80%+ Fit%'
   OR body LIKE '%80%+ Fit%';

UPDATE metric_definitions
SET definition = REPLACE(definition, '"80%+ Fit"', '"Matched by Dynamisia"'),
    updated_at = now()
WHERE definition LIKE '%80%+ Fit%';

UPDATE broadcasts
SET title = REPLACE(title, '80%+ Fit', 'Matched by Dynamisia'),
    body = REPLACE(body, '80%+ Fit', 'Matched by Dynamisia')
WHERE title LIKE '%80%+ Fit%'
   OR body LIKE '%80%+ Fit%';
