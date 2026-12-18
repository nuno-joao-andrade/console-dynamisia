-- Migration 000018: Hardened TOTP replay protection (last_used_step) and per-user brute-force lockout.

ALTER TABLE user_totp_factors
  ADD COLUMN IF NOT EXISTS last_used_step BIGINT,
  ADD COLUMN IF NOT EXISTS failed_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;
