-- Migration: Link interview_requests to job_postings and add stage tracking
-- Purpose: Track which job and which pipeline stage an interview belongs to
-- Date: 2026-01-07

ALTER TABLE interview_requests
ADD COLUMN IF NOT EXISTS job_posting_id UUID,
ADD COLUMN IF NOT EXISTS current_stage INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS stage_name TEXT,
ADD COLUMN IF NOT EXISTS is_final_stage BOOLEAN DEFAULT false;

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_interview_requests_job ON interview_requests(job_posting_id);
CREATE INDEX IF NOT EXISTS idx_interview_requests_candidate_job ON interview_requests(candidate_id, job_posting_id);
CREATE INDEX IF NOT EXISTS idx_interview_requests_stage ON interview_requests(current_stage);

-- Ensure stage is positive
ALTER TABLE interview_requests
ADD CONSTRAINT IF NOT EXISTS chk_current_stage_positive CHECK (current_stage > 0);

COMMENT ON COLUMN interview_requests.job_posting_id IS 'Reference to job_postings.id that this interview relates to';
COMMENT ON COLUMN interview_requests.current_stage IS 'The numeric stage index (1-based) for this interview within the job pipeline';
COMMENT ON COLUMN interview_requests.stage_name IS 'Name of the stage the interview represents';
COMMENT ON COLUMN interview_requests.is_final_stage IS 'True when this interview corresponds to the final stage for the job';
