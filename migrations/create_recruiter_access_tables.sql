-- Migration: Create Recruiter Access Code Tables
-- Description: Creates tables for managing recruiter access code verification
-- Author: Velric Team
-- Date: 2025-12-16

-- =====================================================
-- Table 1: recruiter_access_codes
-- Stores valid access codes for recruiter verification
-- =====================================================

CREATE TABLE IF NOT EXISTS recruiter_access_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(6) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  max_uses INTEGER DEFAULT NULL,  -- NULL = unlimited uses
  current_uses INTEGER DEFAULT 0,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by TEXT REFERENCES users(id),  -- Changed from UUID to TEXT
  
  -- Constraint: Code must be exactly 6 digits
  CONSTRAINT valid_code_format CHECK (code ~ '^[0-9]{6}$'),
  
  -- Constraint: current_uses cannot exceed max_uses
  CONSTRAINT valid_usage_count CHECK (
    max_uses IS NULL OR current_uses <= max_uses
  )
);

-- Index for fast lookups of active codes
CREATE INDEX IF NOT EXISTS idx_active_codes 
ON recruiter_access_codes(code) 
WHERE is_active = true;

-- Index for expiration checks
CREATE INDEX IF NOT EXISTS idx_code_expiration 
ON recruiter_access_codes(expires_at) 
WHERE is_active = true AND expires_at IS NOT NULL;

-- =====================================================
-- Table 2: recruiter_access_verifications
-- Tracks which recruiters have been verified
-- =====================================================

CREATE TABLE IF NOT EXISTS recruiter_access_verifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- Changed from UUID to TEXT
  access_code_id UUID REFERENCES recruiter_access_codes(id),
  verified_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ip_address INET,
  user_agent TEXT,
  
  -- One verification per user
  CONSTRAINT unique_user_verification UNIQUE(user_id)
);

-- Index for fast user verification lookups
CREATE INDEX IF NOT EXISTS idx_verified_users 
ON recruiter_access_verifications(user_id);

-- Index for audit queries by code
CREATE INDEX IF NOT EXISTS idx_verifications_by_code 
ON recruiter_access_verifications(access_code_id);

-- =====================================================
-- Table 3: recruiter_access_attempts
-- Audit log for all verification attempts
-- =====================================================

CREATE TABLE IF NOT EXISTS recruiter_access_attempts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,  -- Changed from UUID to TEXT
  code_entered VARCHAR(6) NOT NULL,
  success BOOLEAN NOT NULL,
  ip_address INET,
  user_agent TEXT,
  attempted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraint: Code format validation
  CONSTRAINT valid_attempt_code CHECK (code_entered ~ '^[0-9]{6}$')
);

-- Index for rate limiting queries (recent attempts by user)
CREATE INDEX IF NOT EXISTS idx_recent_attempts 
ON recruiter_access_attempts(user_id, attempted_at DESC);

-- Index for security audit queries
CREATE INDEX IF NOT EXISTS idx_failed_attempts 
ON recruiter_access_attempts(success, attempted_at DESC) 
WHERE success = false;

-- Index for code analysis
CREATE INDEX IF NOT EXISTS idx_attempts_by_code 
ON recruiter_access_attempts(code_entered, attempted_at DESC);

-- =====================================================
-- Row Level Security (RLS) Policies
-- =====================================================

-- Enable RLS on all tables
ALTER TABLE recruiter_access_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE recruiter_access_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE recruiter_access_attempts ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can read active access codes (for validation)
CREATE POLICY "Anyone can read active codes" 
ON recruiter_access_codes 
FOR SELECT 
USING (is_active = true);

-- Policy: Users can read their own verification status
CREATE POLICY "Users can read own verification" 
ON recruiter_access_verifications 
FOR SELECT 
USING (auth.uid()::text = user_id);  -- Cast UUID to TEXT

-- Policy: Users can insert their own verification
CREATE POLICY "Users can create own verification" 
ON recruiter_access_verifications 
FOR INSERT 
WITH CHECK (auth.uid()::text = user_id);  -- Cast UUID to TEXT

-- Policy: Users can read their own attempts
CREATE POLICY "Users can read own attempts" 
ON recruiter_access_attempts 
FOR SELECT 
USING (auth.uid()::text = user_id);  -- Cast UUID to TEXT

-- Policy: Anyone can insert attempts (for logging)
CREATE POLICY "Anyone can log attempts" 
ON recruiter_access_attempts 
FOR INSERT 
WITH CHECK (true);

-- =====================================================
-- Triggers for updated_at timestamp
-- =====================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_recruiter_access_codes_updated_at
BEFORE UPDATE ON recruiter_access_codes
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Comments for documentation
-- =====================================================

COMMENT ON TABLE recruiter_access_codes IS 
'Stores valid access codes for recruiter verification. Supports expiration and usage limits.';

COMMENT ON TABLE recruiter_access_verifications IS 
'Tracks which recruiters have successfully verified with an access code. One record per user.';

COMMENT ON TABLE recruiter_access_attempts IS 
'Audit log of all access code verification attempts for security monitoring and rate limiting.';

COMMENT ON COLUMN recruiter_access_codes.max_uses IS 
'Maximum number of times this code can be used. NULL means unlimited.';

COMMENT ON COLUMN recruiter_access_codes.current_uses IS 
'Current number of times this code has been used successfully.';

COMMENT ON COLUMN recruiter_access_attempts.success IS 
'Whether the access code verification attempt was successful.';
