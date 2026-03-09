-- Migration: Add company_code column to users table
-- Purpose: Store unique 6-digit company code for recruiter companies
-- Author: Claude Code
-- Date: 2026-02-25

-- Add company_code column to users table
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS company_code VARCHAR(6);

-- Add company_role column to distinguish between company creator and employees
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS company_role VARCHAR(50) DEFAULT 'creator' CHECK (
    company_role IN ('creator', 'employee')
  );

-- Create unique index for company_code to ensure no duplicates
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_company_code_unique 
  ON users(company_code) 
  WHERE company_code IS NOT NULL;

-- Create index for efficient lookups by company_code
CREATE INDEX IF NOT EXISTS idx_users_company_code 
  ON users(company_code) 
  WHERE company_code IS NOT NULL;

-- Add comments for documentation
COMMENT ON COLUMN users.company_code IS 'Unique 6-digit company code generated when recruiter creates a company during survey submission';
COMMENT ON COLUMN users.company_role IS 'Role of recruiter in company: creator (created company) or employee (joined company)';
