-- Migration: Ensure job_posting_id foreign key constraint exists
-- Purpose: Make sure Supabase PostgREST can detect the relationship between interview_requests and job_postings
-- Author: Claude Code
-- Date: 2026-01-17

-- Drop existing constraint if it exists (in case it was created without a name)
DO $$
BEGIN
  -- Check if column exists
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'interview_requests' 
    AND column_name = 'job_posting_id'
  ) THEN
    -- Drop any existing unnamed constraint
    ALTER TABLE interview_requests 
    DROP CONSTRAINT IF EXISTS interview_requests_job_posting_id_fkey;
    
    -- Create explicitly named foreign key constraint
    ALTER TABLE interview_requests
    ADD CONSTRAINT interview_requests_job_posting_id_fkey
    FOREIGN KEY (job_posting_id) 
    REFERENCES job_postings(id) 
    ON DELETE SET NULL;
  ELSE
    -- Column doesn't exist, add it with the constraint
    ALTER TABLE interview_requests
    ADD COLUMN job_posting_id UUID,
    ADD CONSTRAINT interview_requests_job_posting_id_fkey
    FOREIGN KEY (job_posting_id) 
    REFERENCES job_postings(id) 
    ON DELETE SET NULL;
  END IF;
END $$;

-- Ensure index exists
CREATE INDEX IF NOT EXISTS idx_interview_requests_job_posting ON interview_requests(job_posting_id);

-- Add comment
COMMENT ON COLUMN interview_requests.job_posting_id IS 'Links interview to a specific job posting';



