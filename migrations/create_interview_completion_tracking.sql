-- Migration: Create interview_completion_tracking table
-- Purpose: Track which recruiters completed interviews with which candidates to enforce action restrictions
-- Author: Claude Code
-- Date: 2026-01-05

-- Create interview_completion_tracking table
CREATE TABLE IF NOT EXISTS interview_completion_tracking (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  /* Core Relationship */
  recruiter_id TEXT NOT NULL,
  candidate_id TEXT NOT NULL,
  interview_request_id TEXT NOT NULL REFERENCES interview_requests(id) ON DELETE CASCADE,

  /* Interview Details */
  round_number INTEGER NOT NULL DEFAULT 1 CHECK (round_number >= 1),
  completion_status TEXT NOT NULL CHECK (
    completion_status IN ('completed', 'no-show-candidate', 'no-show-recruiter', 'no-show-both')
  ),

  /* Timestamps */
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  /* Constraints */
  -- Ensure one completion record per recruiter-candidate-round combination
  CONSTRAINT unique_completion_per_round UNIQUE (recruiter_id, candidate_id, round_number),

  -- Completed interviews must have completed_at timestamp
  CONSTRAINT completed_at_required_for_completed CHECK (
    (completion_status != 'completed') OR
    (completion_status = 'completed' AND completed_at IS NOT NULL)
  )
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_interview_completion_recruiter_candidate
  ON interview_completion_tracking(recruiter_id, candidate_id);

CREATE INDEX IF NOT EXISTS idx_interview_completion_status
  ON interview_completion_tracking(completion_status);

CREATE INDEX IF NOT EXISTS idx_interview_completion_interview
  ON interview_completion_tracking(interview_request_id);

CREATE INDEX IF NOT EXISTS idx_interview_completion_completed_at
  ON interview_completion_tracking(completed_at DESC)
  WHERE completion_status = 'completed';

-- Composite index for quick action validation queries
CREATE INDEX IF NOT EXISTS idx_interview_completion_action_validation
  ON interview_completion_tracking(recruiter_id, candidate_id, completion_status)
  WHERE completion_status = 'completed';

-- Add comments for documentation
COMMENT ON TABLE interview_completion_tracking IS 'Tracks completed interviews between recruiters and candidates to enforce action restrictions';
COMMENT ON COLUMN interview_completion_tracking.completion_status IS 'Status of interview completion: completed (both attended) or various no-show scenarios';
COMMENT ON COLUMN interview_completion_tracking.round_number IS 'Which round of interview this was (1 for first, 2 for second, etc.)';
COMMENT ON COLUMN interview_completion_tracking.completed_at IS 'When the interview was marked as completed';

-- Create helper function to check if recruiter can send offer
CREATE OR REPLACE FUNCTION can_send_offer(p_recruiter_id TEXT, p_candidate_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM interview_completion_tracking
    WHERE recruiter_id = p_recruiter_id
      AND candidate_id = p_candidate_id
      AND completion_status = 'completed'
    LIMIT 1
  );
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION can_send_offer IS 'Checks if recruiter has completed at least one interview with candidate';

-- Create helper function to check if recruiter can request second round
CREATE OR REPLACE FUNCTION can_request_second_round(p_recruiter_id TEXT, p_candidate_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM interview_completion_tracking
    WHERE recruiter_id = p_recruiter_id
      AND candidate_id = p_candidate_id
      AND round_number = 1
      AND completion_status = 'completed'
    LIMIT 1
  );
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION can_request_second_round IS 'Checks if recruiter has completed first round interview with candidate';

-- Create helper function to get completed interview count
CREATE OR REPLACE FUNCTION get_completed_interview_count(p_recruiter_id TEXT, p_candidate_id TEXT)
RETURNS INTEGER AS $$
BEGIN
  RETURN (
    SELECT COUNT(*)
    FROM interview_completion_tracking
    WHERE recruiter_id = p_recruiter_id
      AND candidate_id = p_candidate_id
      AND completion_status = 'completed'
  );
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_completed_interview_count IS 'Returns count of completed interviews between recruiter and candidate';
