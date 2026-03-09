-- Migration: Add missing columns to users table for recruiter profiles
-- Purpose: Add company, bio, profile_image, and verification_status columns
-- Author: Claude Code
-- Date: 2026-01-17

-- Add company column to users table
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS company TEXT;

-- Add bio column for recruiter profiles
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS bio TEXT;

-- Add profile_image column (if not already exists from other migrations)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS profile_image TEXT;

-- Add verification_status column for recruiter verification
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'unverified' CHECK (
    verification_status IN ('unverified', 'pending', 'verified', 'rejected')
  );

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_users_company ON users(company) WHERE company IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_verification_status ON users(verification_status);

-- Add comments for documentation
COMMENT ON COLUMN users.company IS 'Company name for recruiter accounts';
COMMENT ON COLUMN users.bio IS 'Biography/profile description for recruiters';
COMMENT ON COLUMN users.profile_image IS 'URL to profile image/avatar';
COMMENT ON COLUMN users.verification_status IS 'Verification status: unverified, pending, verified, rejected';

