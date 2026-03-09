-- migrations/add_graduation_and_joining_to_survey.sql
-- Purpose: Add year_of_graduation and joining_availability fields to survey_responses table
-- These fields capture candidate availability and graduation year for recruiter insights

-- Add year_of_graduation column (int8 for storing years like 2020, 2021, etc.)
ALTER TABLE survey_responses
ADD COLUMN IF NOT EXISTS year_of_graduation INT8;

-- Add joining_availability column (text for storing values like 'immediately', '2 weeks', '1 month', '2+ months')
ALTER TABLE survey_responses
ADD COLUMN IF NOT EXISTS joining_availability TEXT;

-- Add constraints to ensure data integrity
ALTER TABLE survey_responses
ADD CONSTRAINT chk_year_of_graduation_valid CHECK (
  year_of_graduation IS NULL OR (year_of_graduation >= 1900 AND year_of_graduation <= 2100)
),
ADD CONSTRAINT chk_joining_availability_valid CHECK (
  joining_availability IS NULL OR 
  joining_availability IN ('immediately', '2 weeks', '1 month', '2+ months')
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_survey_year_of_graduation 
  ON survey_responses(year_of_graduation);

CREATE INDEX IF NOT EXISTS idx_survey_joining_availability 
  ON survey_responses(joining_availability);

-- Add comments for documentation
COMMENT ON COLUMN survey_responses.year_of_graduation IS 'Year of graduation from school (e.g., 2020, 2021, etc.)';
COMMENT ON COLUMN survey_responses.joining_availability IS 'When the candidate can start work: immediately, 2 weeks, 1 month, or 2+ months';
