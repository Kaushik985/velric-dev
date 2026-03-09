-- Migration: Add programming_languages column to survey_responses
-- This column stores the programming languages selected by technical users during the survey

-- Add programming_languages column (JSONB array of strings)
ALTER TABLE survey_responses
ADD COLUMN IF NOT EXISTS programming_languages JSONB DEFAULT '[]'::jsonb;

-- Add comment for documentation
COMMENT ON COLUMN survey_responses.programming_languages IS 'Array of programming languages selected by technical users (e.g., ["JavaScript", "Python", "TypeScript"])';

-- Create index for efficient querying by programming language
CREATE INDEX IF NOT EXISTS idx_survey_responses_programming_languages
ON survey_responses USING GIN (programming_languages);
