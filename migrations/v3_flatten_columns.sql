-- Migration: Flatten V3 Generated Problems JSONB columns to individual columns
-- Run this in Supabase SQL Editor

-- ============================================
-- ADD FLAT COLUMNS
-- ============================================

-- Challenge fields
ALTER TABLE v3_generated_problems
    ADD COLUMN IF NOT EXISTS challenge_title TEXT,
    ADD COLUMN IF NOT EXISTS challenge_difficulty TEXT,
    ADD COLUMN IF NOT EXISTS challenge_description TEXT,
    ADD COLUMN IF NOT EXISTS challenge_estimated_time_hours TEXT;

-- Requirements fields
ALTER TABLE v3_generated_problems
    ADD COLUMN IF NOT EXISTS requirements_summary TEXT,
    ADD COLUMN IF NOT EXISTS requirements_constraints TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS requirements_specifications TEXT[] DEFAULT '{}';

-- Starter code fields
ALTER TABLE v3_generated_problems
    ADD COLUMN IF NOT EXISTS starter_code_text TEXT,
    ADD COLUMN IF NOT EXISTS starter_code_language TEXT DEFAULT 'javascript';

-- Solution fields
ALTER TABLE v3_generated_problems
    ADD COLUMN IF NOT EXISTS solution_text TEXT,
    ADD COLUMN IF NOT EXISTS solution_language TEXT DEFAULT 'javascript';

-- Tests fields
ALTER TABLE v3_generated_problems
    ADD COLUMN IF NOT EXISTS tests_code TEXT,
    ADD COLUMN IF NOT EXISTS tests_language TEXT DEFAULT 'javascript',
    ADD COLUMN IF NOT EXISTS tests_dependencies JSONB DEFAULT '{}';

-- Execution metrics fields
ALTER TABLE v3_generated_problems
    ADD COLUMN IF NOT EXISTS iterations INTEGER,
    ADD COLUMN IF NOT EXISTS generation_time_seconds FLOAT;

-- User profile snapshot fields
ALTER TABLE v3_generated_problems
    ADD COLUMN IF NOT EXISTS user_name TEXT,
    ADD COLUMN IF NOT EXISTS user_level TEXT,
    ADD COLUMN IF NOT EXISTS user_industry TEXT,
    ADD COLUMN IF NOT EXISTS user_interests TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS user_strengths TEXT[] DEFAULT '{}';

-- ============================================
-- DROP OLD JSONB COLUMNS
-- ============================================

ALTER TABLE v3_generated_problems
    DROP COLUMN IF EXISTS challenge,
    DROP COLUMN IF EXISTS requirements,
    DROP COLUMN IF EXISTS starter_code,
    DROP COLUMN IF EXISTS solution,
    DROP COLUMN IF EXISTS tests,
    DROP COLUMN IF EXISTS execution_metrics,
    DROP COLUMN IF EXISTS user_profile_snapshot;

-- ============================================
-- ADD COMMENTS
-- ============================================

COMMENT ON COLUMN v3_generated_problems.challenge_title IS 'Problem title';
COMMENT ON COLUMN v3_generated_problems.challenge_difficulty IS 'Difficulty rating (e.g., 7/10)';
COMMENT ON COLUMN v3_generated_problems.challenge_description IS 'Problem description';
COMMENT ON COLUMN v3_generated_problems.challenge_estimated_time_hours IS 'Estimated time to complete';

COMMENT ON COLUMN v3_generated_problems.requirements_summary IS 'Summary of what user needs to implement';
COMMENT ON COLUMN v3_generated_problems.requirements_constraints IS 'Array of constraints for the solution';
COMMENT ON COLUMN v3_generated_problems.requirements_specifications IS 'Array of specifications to implement';

COMMENT ON COLUMN v3_generated_problems.starter_code_text IS 'Empty scaffolding code with TODOs';
COMMENT ON COLUMN v3_generated_problems.starter_code_language IS 'Programming language for starter code';

COMMENT ON COLUMN v3_generated_problems.solution_text IS 'Complete answer key (hidden from users)';
COMMENT ON COLUMN v3_generated_problems.solution_language IS 'Programming language for solution';

COMMENT ON COLUMN v3_generated_problems.tests_code IS 'Test code to validate user submissions';
COMMENT ON COLUMN v3_generated_problems.tests_language IS 'Programming language for tests';
COMMENT ON COLUMN v3_generated_problems.tests_dependencies IS 'NPM/pip dependencies for running tests';

COMMENT ON COLUMN v3_generated_problems.iterations IS 'Number of AI agent iterations during generation';
COMMENT ON COLUMN v3_generated_problems.generation_time_seconds IS 'Total time taken to generate problem';

COMMENT ON COLUMN v3_generated_problems.user_name IS 'User name at time of generation';
COMMENT ON COLUMN v3_generated_problems.user_level IS 'User skill level at time of generation';
COMMENT ON COLUMN v3_generated_problems.user_industry IS 'User industry at time of generation';
COMMENT ON COLUMN v3_generated_problems.user_interests IS 'User interests at time of generation';
COMMENT ON COLUMN v3_generated_problems.user_strengths IS 'User strengths at time of generation';
