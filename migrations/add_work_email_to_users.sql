-- Migration: Add Work Email Fields to Users Table
-- Description: Support dual email system - primary email (login) + work email (verified)
-- Date: 2025-12-27

-- Add work email fields to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS work_email TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS work_email_verified BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS work_email_verified_at TIMESTAMPTZ;

-- Index for work email lookups
CREATE INDEX IF NOT EXISTS idx_users_work_email ON users(work_email) WHERE work_email IS NOT NULL;

-- Comments for documentation
COMMENT ON COLUMN users.work_email IS 'Verified company work email (different from login email)';
COMMENT ON COLUMN users.work_email_verified IS 'Whether the work email has been verified via OTP';
COMMENT ON COLUMN users.work_email_verified_at IS 'Timestamp when work email was verified';

-- Note: users.email remains the primary login credential
-- Note: recruiter_survey_responses.work_email kept for historical data, but users.work_email is source of truth
