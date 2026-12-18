-- Local dev/self-hosted password credential store (used when Firebase Auth emulator is absent).
-- Production Identity Platform delegates password verification to Firebase Auth.
CREATE TABLE IF NOT EXISTS local_user_credentials (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
