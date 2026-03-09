-- Migration: Add interview tracking columns to interview_requests table
-- Purpose: Enable interview status tracking, multi-round support, and job posting linkage
-- Author: Claude Code
-- Date: 2026-01-05

-- Add job posting linkage
ALTER TABLE interview_requests
  ADD COLUMN IF NOT EXISTS job_posting_id UUID REFERENCES job_postings(id) ON DELETE SET NULL;

-- Add interview status tracking
ALTER TABLE interview_requests
  ADD COLUMN IF NOT EXISTS interview_status TEXT DEFAULT 'scheduled' CHECK (
    interview_status IN (
      'scheduled',           -- Interview request created, waiting for candidate acceptance
      'accepted',            -- Candidate accepted the interview request
      'rejected',            -- Candidate rejected the interview request
      'in-progress',         -- Interview is currently happening (within time window)
      'completed',           -- Interview successfully completed (both attended)
      'no-show-candidate',   -- Recruiter confirmed, candidate didn't show
      'no-show-recruiter',   -- Candidate confirmed, recruiter didn't show
      'no-show-both',        -- Neither party showed up
      'cancelled',           -- Interview was cancelled before scheduled time
      'awaiting-feedback'    -- Interview time passed, waiting for feedback forms
    )
  );

-- Add scheduled time tracking (when the interview is planned to start/end)
ALTER TABLE interview_requests
  ADD COLUMN IF NOT EXISTS scheduled_start_time TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS scheduled_end_time TIMESTAMP WITH TIME ZONE;

-- Add actual time tracking (when interview actually started/ended)
ALTER TABLE interview_requests
  ADD COLUMN IF NOT EXISTS actual_start_time TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS actual_end_time TIMESTAMP WITH TIME ZONE;

-- Add attendance tracking (when each party joined)
ALTER TABLE interview_requests
  ADD COLUMN IF NOT EXISTS recruiter_joined_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS candidate_joined_at TIMESTAMP WITH TIME ZONE;

-- Add multi-round interview support
ALTER TABLE interview_requests
  ADD COLUMN IF NOT EXISTS round_number INTEGER DEFAULT 1 CHECK (round_number >= 1 AND round_number <= 10),
  ADD COLUMN IF NOT EXISTS previous_interview_id TEXT REFERENCES interview_requests(id) ON DELETE SET NULL;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_interview_requests_job_posting ON interview_requests(job_posting_id);
CREATE INDEX IF NOT EXISTS idx_interview_requests_status ON interview_requests(interview_status);
CREATE INDEX IF NOT EXISTS idx_interview_requests_scheduled_start ON interview_requests(scheduled_start_time);
CREATE INDEX IF NOT EXISTS idx_interview_requests_round ON interview_requests(round_number);
CREATE INDEX IF NOT EXISTS idx_interview_requests_previous ON interview_requests(previous_interview_id);

-- Create composite index for finding interviews needing status updates
CREATE INDEX IF NOT EXISTS idx_interview_requests_status_updates
  ON interview_requests(interview_status, scheduled_start_time, scheduled_end_time)
  WHERE interview_status IN ('scheduled', 'accepted');

-- Add comments for documentation
COMMENT ON COLUMN interview_requests.interview_status IS 'Current status of the interview in the workflow';
COMMENT ON COLUMN interview_requests.scheduled_start_time IS 'When the interview is scheduled to start';
COMMENT ON COLUMN interview_requests.scheduled_end_time IS 'When the interview is scheduled to end';
COMMENT ON COLUMN interview_requests.round_number IS 'Interview round number (1 for first round, 2 for second, etc.)';
COMMENT ON COLUMN interview_requests.previous_interview_id IS 'References the previous round interview if this is a follow-up';
COMMENT ON COLUMN interview_requests.job_posting_id IS 'Links interview to a specific job posting';
