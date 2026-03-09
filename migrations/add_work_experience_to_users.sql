-- Migration: Add work experience and professional info to users table
-- Purpose: Enhance candidate profiles with work history, LinkedIn, and skills
-- Author: Claude Code
-- Date: 2026-01-05

-- Add work experience as JSONB array
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS work_experience JSONB DEFAULT '[]'::jsonb;

-- Add LinkedIn profile URL
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS linkedin_url TEXT;

-- Add tools/skills array
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS tools_skills TEXT[];

-- Create GIN index for JSONB work_experience for better query performance
CREATE INDEX IF NOT EXISTS idx_users_work_experience ON users USING GIN (work_experience);

-- Create index for LinkedIn URL lookups
CREATE INDEX IF NOT EXISTS idx_users_linkedin ON users(linkedin_url) WHERE linkedin_url IS NOT NULL;

-- Add validation constraint for LinkedIn URL format (optional but recommended)
ALTER TABLE users
  ADD CONSTRAINT check_linkedin_url_format CHECK (
    linkedin_url IS NULL OR
    linkedin_url ~ '^https?://(www\.)?linkedin\.com/.*'
  );

-- Add comments for documentation
COMMENT ON COLUMN users.work_experience IS 'Array of work experience entries in JSON format: [{company, position, startDate, endDate, description, current}]';
COMMENT ON COLUMN users.linkedin_url IS 'LinkedIn profile URL for the user';
COMMENT ON COLUMN users.tools_skills IS 'Array of technical tools and skills';

-- Create example/template for work_experience JSON structure
COMMENT ON COLUMN users.work_experience IS 'Work experience JSON array structure:
[
  {
    "company": "Company Name",
    "position": "Job Title",
    "startDate": "2020-01",
    "endDate": "2022-12" or null,
    "description": "Job description and achievements",
    "current": false
  }
]';
