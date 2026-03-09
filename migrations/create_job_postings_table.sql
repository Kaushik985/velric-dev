-- Migration: Create job_postings table
-- Purpose: Allow recruiters to create internal job postings that interviews and offers can be linked to
-- Author: Claude Code
-- Date: 2026-01-05

-- Create job_postings table
CREATE TABLE IF NOT EXISTS job_postings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recruiter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  /* Job Details */
  job_title TEXT NOT NULL,
  job_description TEXT,
  department TEXT,
  location TEXT,
  employment_type TEXT CHECK (employment_type IN ('full-time', 'part-time', 'contract', 'internship')),
  salary_range TEXT,
  required_skills TEXT[] DEFAULT '{}', -- Array of required skills
  preferred_skills TEXT[] DEFAULT '{}', -- Array of preferred skills

  /* Status */
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'closed', 'draft')),

  /* Metadata */
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  closed_at TIMESTAMP WITH TIME ZONE,

  /* Constraints */
  CONSTRAINT job_postings_job_title_not_empty CHECK (LENGTH(TRIM(job_title)) > 0)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_job_postings_recruiter ON job_postings(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_job_postings_status ON job_postings(status);
CREATE INDEX IF NOT EXISTS idx_job_postings_created ON job_postings(created_at DESC);

-- Add function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_job_postings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updated_at
CREATE TRIGGER trigger_update_job_postings_updated_at
  BEFORE UPDATE ON job_postings
  FOR EACH ROW
  EXECUTE FUNCTION update_job_postings_updated_at();

-- Add comment to table for documentation
COMMENT ON TABLE job_postings IS 'Internal job postings created by recruiters. Not public-facing.';
COMMENT ON COLUMN job_postings.job_title IS 'Title of the job position (required)';
COMMENT ON COLUMN job_postings.status IS 'Job posting status: active, paused, closed, draft';
COMMENT ON COLUMN job_postings.required_skills IS 'Array of skills that are required for the position';
COMMENT ON COLUMN job_postings.preferred_skills IS 'Array of skills that are preferred but not required';
