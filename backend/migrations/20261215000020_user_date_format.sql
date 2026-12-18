-- Persist user-preferred date format ('auto' = browser default).
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS date_format TEXT NOT NULL DEFAULT 'auto';
