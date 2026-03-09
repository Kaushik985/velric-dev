-- Migration: Create interview_feedback table
-- Purpose: Store feedback from both recruiters and candidates after interviews
-- Author: Claude Code
-- Date: 2026-01-05

-- Create interview_feedback table
CREATE TABLE IF NOT EXISTS interview_feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  interview_request_id TEXT NOT NULL REFERENCES interview_requests(id) ON DELETE CASCADE,

  /* Who submitted this feedback */
  submitted_by_user_id TEXT NOT NULL,
  submitted_by_type TEXT NOT NULL CHECK (submitted_by_type IN ('recruiter', 'candidate')),

  /* Attendance Confirmation (Required) */
  interview_took_place BOOLEAN NOT NULL,
  no_show_reason TEXT, -- Only if interview_took_place = false

  /* General Feedback (Only if interview_took_place = true) */
  overall_rating INTEGER CHECK (overall_rating >= 1 AND overall_rating <= 5),
  notes TEXT,

  /* Recruiter-Specific Feedback Fields */
  technical_skills_rating INTEGER CHECK (technical_skills_rating >= 1 AND technical_skills_rating <= 5),
  communication_skills_rating INTEGER CHECK (communication_skills_rating >= 1 AND communication_skills_rating <= 5),
  cultural_fit_rating INTEGER CHECK (cultural_fit_rating >= 1 AND cultural_fit_rating <= 5),
  strengths TEXT,
  areas_for_improvement TEXT,
  recommendation TEXT CHECK (recommendation IN ('strong-yes', 'yes', 'maybe', 'no', 'strong-no')),

  /* Candidate-Specific Feedback Fields */
  interviewer_professionalism_rating INTEGER CHECK (interviewer_professionalism_rating >= 1 AND interviewer_professionalism_rating <= 5),
  role_clarity_rating INTEGER CHECK (role_clarity_rating >= 1 AND role_clarity_rating <= 5),
  interest_level INTEGER CHECK (interest_level >= 1 AND interest_level <= 5),
  would_like_to_reschedule BOOLEAN DEFAULT false,

  /* Metadata */
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  /* Constraints */
  -- Each party can only submit feedback once per interview
  CONSTRAINT unique_feedback_per_user_per_interview UNIQUE (interview_request_id, submitted_by_user_id),

  -- If interview took place, overall_rating must be provided
  CONSTRAINT feedback_rating_required_if_took_place CHECK (
    (interview_took_place = false) OR
    (interview_took_place = true AND overall_rating IS NOT NULL)
  ),

  -- If interview didn't take place, no_show_reason should be provided
  CONSTRAINT no_show_reason_if_not_took_place CHECK (
    (interview_took_place = true) OR
    (interview_took_place = false AND no_show_reason IS NOT NULL)
  )
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_interview_feedback_interview ON interview_feedback(interview_request_id);
CREATE INDEX IF NOT EXISTS idx_interview_feedback_submitted_by ON interview_feedback(submitted_by_user_id);
CREATE INDEX IF NOT EXISTS idx_interview_feedback_submitted_at ON interview_feedback(submitted_at DESC);

-- Index for finding interviews with/without feedback
CREATE INDEX IF NOT EXISTS idx_interview_feedback_interview_type
  ON interview_feedback(interview_request_id, submitted_by_type);

-- Add function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_interview_feedback_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updated_at
CREATE TRIGGER trigger_update_interview_feedback_updated_at
  BEFORE UPDATE ON interview_feedback
  FOR EACH ROW
  EXECUTE FUNCTION update_interview_feedback_updated_at();

-- Add comments for documentation
COMMENT ON TABLE interview_feedback IS 'Post-interview feedback from both recruiters and candidates';
COMMENT ON COLUMN interview_feedback.interview_took_place IS 'Whether the interview actually happened (attendance confirmation)';
COMMENT ON COLUMN interview_feedback.no_show_reason IS 'Reason why interview didn''t take place (if applicable)';
COMMENT ON COLUMN interview_feedback.submitted_by_type IS 'Whether feedback was submitted by recruiter or candidate';
COMMENT ON COLUMN interview_feedback.recommendation IS 'Recruiter''s hiring recommendation (only for recruiter feedback)';
COMMENT ON COLUMN interview_feedback.would_like_to_reschedule IS 'Whether the submitter wants to reschedule (if no-show)';
