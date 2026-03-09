-- Migration: Create candidate_job_progress table
-- Purpose: Track each candidate's progress through a specific job's pipeline
-- Date: 2026-01-07

CREATE TABLE IF NOT EXISTS candidate_job_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id TEXT NOT NULL,
  job_posting_id UUID NOT NULL,
  recruiter_id TEXT,

  current_stage INTEGER DEFAULT 1,
  max_stage_reached INTEGER DEFAULT 1,
  overall_status TEXT DEFAULT 'in-progress',

  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_interview_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,

  notes TEXT,

  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  CONSTRAINT unique_candidate_job_progress UNIQUE (candidate_id, job_posting_id)
);

CREATE INDEX IF NOT EXISTS idx_candidate_job_progress_candidate ON candidate_job_progress(candidate_id);
CREATE INDEX IF NOT EXISTS idx_candidate_job_progress_job ON candidate_job_progress(job_posting_id);
CREATE INDEX IF NOT EXISTS idx_candidate_job_progress_recruiter ON candidate_job_progress(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_candidate_job_progress_status ON candidate_job_progress(overall_status);

COMMENT ON TABLE candidate_job_progress IS 'Tracks a candidate''s progress through a job''s interview pipeline';
COMMENT ON COLUMN candidate_job_progress.current_stage IS 'Current stage index (1-based)';
COMMENT ON COLUMN candidate_job_progress.max_stage_reached IS 'Maximum stage index reached so far';
