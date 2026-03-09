-- Seed Data: Initial Recruiter Access Codes
-- Description: Inserts initial access codes for recruiter verification
-- Author: Velric Team
-- Date: 2025-12-16

-- =====================================================
-- Insert Initial Access Codes
-- =====================================================

-- Default primary access code
INSERT INTO recruiter_access_codes (
  code, 
  description, 
  is_active,
  max_uses,
  expires_at
) VALUES (
  '123456',
  'Default recruiter access code - Primary',
  true,
  NULL,  -- Unlimited uses
  NULL   -- Never expires
) ON CONFLICT (code) DO NOTHING;

-- Backup access code
INSERT INTO recruiter_access_codes (
  code, 
  description, 
  is_active,
  max_uses,
  expires_at
) VALUES (
  '999888',
  'Backup recruiter access code',
  true,
  NULL,  -- Unlimited uses
  NULL   -- Never expires
) ON CONFLICT (code) DO NOTHING;

-- Temporary access code (expires in 30 days)
INSERT INTO recruiter_access_codes (
  code, 
  description, 
  is_active,
  max_uses,
  expires_at
) VALUES (
  '777666',
  'Temporary access code - 30 day expiration',
  true,
  100,   -- Max 100 uses
  NOW() + INTERVAL '30 days'
) ON CONFLICT (code) DO NOTHING;

-- =====================================================
-- Verification
-- =====================================================

-- Display inserted codes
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
