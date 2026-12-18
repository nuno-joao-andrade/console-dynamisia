-- Migration 000017: Per-user RFC 6238 TOTP authenticator factor storage for QR-code 2FA enrollment.

CREATE TABLE IF NOT EXISTS user_totp_factors (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  secret_base32 TEXT NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE user_totp_factors TO app;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE user_totp_factors TO staff_admin;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE user_totp_factors TO worker;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
    GRANT SELECT ON TABLE user_totp_factors TO readonly;
  END IF;
END $$;
