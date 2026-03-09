/* Standalone Migration: Recruiter Access Code System */

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE TABLE IF NOT EXISTS recruiter_access_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(6) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  max_uses INTEGER DEFAULT NULL,
  current_uses INTEGER DEFAULT 0,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT valid_code_format CHECK (code ~ '^[0-9]{6}$'),
  CONSTRAINT valid_usage_count CHECK (
    max_uses IS NULL OR current_uses <= max_uses
  )
);

CREATE INDEX IF NOT EXISTS idx_active_codes 
ON recruiter_access_codes(code) 
WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_code_expiration 
ON recruiter_access_codes(expires_at) 
WHERE is_active = true AND expires_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS recruiter_access_verifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL,
  access_code_id UUID REFERENCES recruiter_access_codes(id),
  verified_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ip_address INET,
  user_agent TEXT,
  
  CONSTRAINT unique_user_verification UNIQUE(user_id)
);

CREATE INDEX IF NOT EXISTS idx_verified_users 
ON recruiter_access_verifications(user_id);

CREATE INDEX IF NOT EXISTS idx_verifications_by_code 
ON recruiter_access_verifications(access_code_id);

CREATE TABLE IF NOT EXISTS recruiter_access_attempts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT,
  code_entered VARCHAR(6) NOT NULL,
  success BOOLEAN NOT NULL,
  ip_address INET,
  user_agent TEXT,
  attempted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT valid_attempt_code CHECK (code_entered ~ '^[0-9]{6}$')
);

CREATE INDEX IF NOT EXISTS idx_recent_attempts 
ON recruiter_access_attempts(user_id, attempted_at DESC);

CREATE INDEX IF NOT EXISTS idx_failed_attempts 
ON recruiter_access_attempts(success, attempted_at DESC) 
WHERE success = false;

CREATE INDEX IF NOT EXISTS idx_attempts_by_code 
ON recruiter_access_attempts(code_entered, attempted_at DESC);

ALTER TABLE recruiter_access_codes DISABLE ROW LEVEL SECURITY;
ALTER TABLE recruiter_access_verifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE recruiter_access_attempts DISABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_recruiter_access_codes_updated_at ON recruiter_access_codes;
CREATE TRIGGER update_recruiter_access_codes_updated_at
BEFORE UPDATE ON recruiter_access_codes
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

INSERT INTO recruiter_access_codes (code, description, is_active, max_uses, expires_at) 
VALUES 
  ('123456', 'Primary recruiter access code', true, NULL, NULL),
  ('999888', 'Backup recruiter access code', true, NULL, NULL)
ON CONFLICT (code) DO NOTHING;

SELECT 
  code,
  description,
  is_active,
  max_uses,
  current_uses,
  expires_at,
  created_at
FROM recruiter_access_codes
ORDER BY created_at DESC;
