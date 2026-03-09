-- =====================================================
-- Add Error Tracking Columns to mission_submissions
-- =====================================================
-- This migration adds columns for error-driven validation tracking
-- These columns track the primary error from test output and whether
-- the user's fix eliminated the target error

ALTER TABLE mission_submissions
ADD COLUMN IF NOT EXISTS primary_error TEXT,
ADD COLUMN IF NOT EXISTS target_error_matched BOOLEAN;

-- Add comment for documentation
COMMENT ON COLUMN mission_submissions.primary_error IS 'The main error extracted from test output (for error-driven validation)';
COMMENT ON COLUMN mission_submissions.target_error_matched IS 'Whether the user''s fix eliminated the target error (true = fixed, false/null = still present)';

