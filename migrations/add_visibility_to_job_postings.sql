-- Migration: Add visibility and company_code to job_postings table
-- Purpose: Enable company-wide job posting visibility for admins
-- Allows job postings to be visible to entire company or just recruiter
-- Author: Claude Code
-- Date: 2026-01-15

-- Add visibility column to job_postings
ALTER TABLE job_postings
ADD COLUMN visibility TEXT DEFAULT 'recruiter' CHECK (visibility IN ('recruiter', 'company'));

-- Add company_code column to job_postings
ALTER TABLE job_postings
ADD COLUMN company_code TEXT;

-- Create index for visibility and company_code queries
CREATE INDEX IF NOT EXISTS idx_job_postings_visibility_company 
ON job_postings(visibility, company_code);

-- Create index for company_code alone (useful for filtering)
CREATE INDEX IF NOT EXISTS idx_job_postings_company_code 
ON job_postings(company_code);

-- Update existing records to have company_code from recruiter's company
UPDATE job_postings jp
SET company_code = u.company_code
FROM users u
WHERE jp.recruiter_id = u.id AND jp.company_code IS NULL;
