-- Migration: Add job posting and interview tracking to recruiter_decisions table
-- Purpose: Link decisions to job postings and track interview completion requirements
-- Author: Claude Code
-- Date: 2026-01-05

-- Add job posting linkage
ALTER TABLE recruiter_decisions
  ADD COLUMN IF NOT EXISTS job_posting_id UUID REFERENCES job_postings(id) ON DELETE SET NULL;

-- Add interview request linkage
ALTER TABLE recruiter_decisions
  ADD COLUMN IF NOT EXISTS interview_request_id TEXT REFERENCES interview_requests(id) ON DELETE SET NULL;

-- Add flag to indicate if interview completion is required before this decision can be made
ALTER TABLE recruiter_decisions
  ADD COLUMN IF NOT EXISTS requires_interview_completion BOOLEAN DEFAULT true;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_job_posting ON recruiter_decisions(job_posting_id);
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_interview_request ON recruiter_decisions(interview_request_id);

-- Index for finding decisions requiring interview validation
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_requires_interview
  ON recruiter_decisions(recruiter_id, candidate_id, requires_interview_completion)
  WHERE requires_interview_completion = true;

-- Add comments for documentation
COMMENT ON COLUMN recruiter_decisions.job_posting_id IS 'Links decision to a specific job posting (especially important for offers)';
COMMENT ON COLUMN recruiter_decisions.interview_request_id IS 'Links decision to the interview that led to this decision';
COMMENT ON COLUMN recruiter_decisions.requires_interview_completion IS 'Whether this decision requires a completed interview (enforces professional hiring flow)';
