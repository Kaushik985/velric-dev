-- Migration: Create Recruiter Survey System
-- Description: Tables for recruiter onboarding survey with email verification and domain matching
-- Date: 2025-12-26

-- Main survey responses table
CREATE TABLE IF NOT EXISTS recruiter_survey_responses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- Step 1: Email Verification
  work_email TEXT NOT NULL,
  work_email_verified BOOLEAN DEFAULT false,
  email_verification_code TEXT,
  email_verification_sent_at TIMESTAMPTZ,
  email_verification_expires_at TIMESTAMPTZ,
  email_verification_attempts INTEGER DEFAULT 0,

  -- Step 2: Basic Identity
  full_name TEXT NOT NULL,
  phone TEXT,

  -- Step 3: Company Information
  company_name TEXT NOT NULL,
  company_website TEXT NOT NULL,
  company_domain TEXT NOT NULL,
  company_size TEXT NOT NULL CHECK (company_size IN (
    '1-10', '11-50', '51-200', '201-500', '501-1000', '1001-5000', '5000+'
  )),
  industry TEXT NOT NULL,
  company_location TEXT NOT NULL,
  company_linkedin_url TEXT,

  -- Step 4: Domain Verification (Auto-calculated)
  domain_verified BOOLEAN DEFAULT false,
  domain_verification_status TEXT DEFAULT 'pending' CHECK (domain_verification_status IN (
    'pending', 'verified', 'failed', 'override'
  )),
  domain_mismatch_reason TEXT,

  -- Step 5: Credibility
  job_title TEXT NOT NULL,
  linkedin_profile_url TEXT NOT NULL,
  years_of_experience TEXT NOT NULL CHECK (years_of_experience IN (
    '0-2', '3-5', '6-10', '11-15', '16-20', '20+'
  )),
  authorization_declaration BOOLEAN NOT NULL DEFAULT false,

  -- Metadata
  survey_completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  CONSTRAINT unique_user_survey UNIQUE(user_id),
  CONSTRAINT valid_work_email CHECK (work_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$'),
  CONSTRAINT authorization_required CHECK (authorization_declaration = true OR survey_completed = false)
);

-- Verification attempts audit log
CREATE TABLE IF NOT EXISTS recruiter_email_verification_attempts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  survey_response_id UUID REFERENCES recruiter_survey_responses(id) ON DELETE CASCADE,
  work_email TEXT NOT NULL,
  verification_code TEXT NOT NULL,
  success BOOLEAN NOT NULL,
  attempted_at TIMESTAMPTZ DEFAULT NOW(),
  ip_address INET
);

-- Update users table to track survey completion
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'recruiter_survey_completed'
  ) THEN
    ALTER TABLE users ADD COLUMN recruiter_survey_completed BOOLEAN DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'recruiter_survey_completed_at'
  ) THEN
    ALTER TABLE users ADD COLUMN recruiter_survey_completed_at TIMESTAMPTZ;
  END IF;
END $$;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_recruiter_survey_user_id ON recruiter_survey_responses(user_id);
CREATE INDEX IF NOT EXISTS idx_recruiter_survey_work_email ON recruiter_survey_responses(work_email);
CREATE INDEX IF NOT EXISTS idx_recruiter_survey_domain_verification ON recruiter_survey_responses(domain_verified);
CREATE INDEX IF NOT EXISTS idx_recruiter_survey_completed ON recruiter_survey_responses(survey_completed);
CREATE INDEX IF NOT EXISTS idx_users_recruiter_survey ON users(recruiter_survey_completed) WHERE is_recruiter = true;

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_recruiter_survey_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
DROP TRIGGER IF EXISTS trigger_update_recruiter_survey_updated_at ON recruiter_survey_responses;
CREATE TRIGGER trigger_update_recruiter_survey_updated_at
  BEFORE UPDATE ON recruiter_survey_responses
  FOR EACH ROW
  EXECUTE FUNCTION update_recruiter_survey_updated_at();

-- Comments for documentation
COMMENT ON TABLE recruiter_survey_responses IS 'Stores recruiter onboarding survey data with email and domain verification';
COMMENT ON TABLE recruiter_email_verification_attempts IS 'Audit log for email verification code attempts';
COMMENT ON COLUMN recruiter_survey_responses.work_email_verified IS 'Whether the work email has been verified via OTP code';
COMMENT ON COLUMN recruiter_survey_responses.domain_verified IS 'Whether the work email domain matches the company website domain';
COMMENT ON COLUMN recruiter_survey_responses.domain_verification_status IS 'Status of domain verification: pending, verified, failed, or override (user confirmed despite mismatch)';
COMMENT ON COLUMN recruiter_survey_responses.authorization_declaration IS 'Recruiter confirmed they are authorized to hire for this company';
