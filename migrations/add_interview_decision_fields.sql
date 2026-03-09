-- Migration: Add interview decision fields to interview_feedback table
-- Purpose: Add pass/fail decision and next step intent for recruiters
-- Author: Claude Code  
-- Date: 2026-01-07

-- Add interview decision fields for recruiters
ALTER TABLE interview_feedback 
ADD COLUMN interview_decision TEXT CHECK (interview_decision IN ('pass', 'fail', 'maybe')),
ADD COLUMN next_step_intent TEXT CHECK (next_step_intent IN ('offer', 'second-round', 'reject', 'consider-later'));

-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_interview_feedback_decision ON interview_feedback(interview_decision);
CREATE INDEX IF NOT EXISTS idx_interview_feedback_next_step ON interview_feedback(next_step_intent);

-- Add comments
COMMENT ON COLUMN interview_feedback.interview_decision IS 'Recruiter decision: pass, fail, or maybe';
COMMENT ON COLUMN interview_feedback.next_step_intent IS 'Recruiter intended next step: offer, second-round, reject, or consider-later';