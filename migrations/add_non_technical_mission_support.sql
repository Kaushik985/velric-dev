-- Migration: Add Non-Technical Mission Support
-- Description: Adds columns for non-technical missions (quizzes, case studies, written responses)
-- Author: Velric Team
-- Date: 2024-12-20

-- =====================================================
-- Step 1: Add new columns to blueprints table
-- =====================================================

-- Add mission_type column
ALTER TABLE blueprints
ADD COLUMN IF NOT EXISTS mission_type VARCHAR(50) DEFAULT 'technical';

-- Add non_technical_content column (JSONB for flexible content)
ALTER TABLE blueprints
ADD COLUMN IF NOT EXISTS non_technical_content JSONB DEFAULT NULL;

-- Add task_description column (for hybrid buggy code generation)
ALTER TABLE blueprints
ADD COLUMN IF NOT EXISTS task_description TEXT DEFAULT '';

-- Add test_descriptions column (human-readable test descriptions)
ALTER TABLE blueprints
ADD COLUMN IF NOT EXISTS test_descriptions TEXT[] DEFAULT '{}';

-- Add test_dependencies column if not exists
ALTER TABLE blueprints
ADD COLUMN IF NOT EXISTS test_dependencies JSONB DEFAULT NULL;

-- =====================================================
-- Step 2: Update category CHECK constraint
-- =====================================================

-- Drop existing constraint
ALTER TABLE blueprints
DROP CONSTRAINT IF EXISTS blueprints_category_check;

-- Add new constraint with non-technical categories
ALTER TABLE blueprints
ADD CONSTRAINT blueprints_category_check
CHECK (category IN (
    -- Technical categories
    'backend', 'frontend', 'devops', 'mobile', 'data',
    -- Non-technical categories
    'healthcare', 'finance', 'marketing', 'general_professional'
));

-- =====================================================
-- Step 3: Add mission_type CHECK constraint
-- =====================================================

ALTER TABLE blueprints
ADD CONSTRAINT blueprints_mission_type_check
CHECK (mission_type IN ('technical', 'case_study', 'document_analysis', 'written_response', 'quiz'));

-- =====================================================
-- Step 4: Add columns to mutated_missions table
-- =====================================================

-- Add mission_type column
ALTER TABLE mutated_missions
ADD COLUMN IF NOT EXISTS mission_type VARCHAR(50) DEFAULT 'technical';

-- Add non_technical_content column
ALTER TABLE mutated_missions
ADD COLUMN IF NOT EXISTS non_technical_content JSONB DEFAULT NULL;

-- Add user_response column (for non-technical submissions)
ALTER TABLE mutated_missions
ADD COLUMN IF NOT EXISTS user_response JSONB DEFAULT NULL;

-- Add grade_result column (for non-technical grading results)
ALTER TABLE mutated_missions
ADD COLUMN IF NOT EXISTS grade_result JSONB DEFAULT NULL;

-- Add final_score column
ALTER TABLE mutated_missions
ADD COLUMN IF NOT EXISTS final_score DECIMAL(5,2) DEFAULT NULL;

-- Add test_dependencies column if not exists
ALTER TABLE mutated_missions
ADD COLUMN IF NOT EXISTS test_dependencies JSONB DEFAULT NULL;

-- =====================================================
-- Step 5: Create indexes for new columns
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_blueprints_mission_type ON blueprints(mission_type);
CREATE INDEX IF NOT EXISTS idx_blueprints_category_mission_type ON blueprints(category, mission_type);
CREATE INDEX IF NOT EXISTS idx_mutated_missions_mission_type ON mutated_missions(mission_type);

-- =====================================================
-- Step 6: Update comments
-- =====================================================

COMMENT ON COLUMN blueprints.mission_type IS 'Type of mission: technical (code), case_study, document_analysis, written_response, or quiz';
COMMENT ON COLUMN blueprints.non_technical_content IS 'JSON content for non-technical missions: quiz questions, case study documents, written prompts, grading rubrics';
COMMENT ON COLUMN blueprints.task_description IS 'Human-readable description of what the code should do (for hybrid buggy code generation)';
COMMENT ON COLUMN blueprints.test_descriptions IS 'Array of human-readable descriptions of what each test checks';

COMMENT ON COLUMN mutated_missions.mission_type IS 'Type of mission (copied from blueprint)';
COMMENT ON COLUMN mutated_missions.non_technical_content IS 'Non-technical content with variable substitution applied';
COMMENT ON COLUMN mutated_missions.user_response IS 'User responses for non-technical missions (quiz answers, written text, etc.)';
COMMENT ON COLUMN mutated_missions.grade_result IS 'Grading result from AI or deterministic grading';
