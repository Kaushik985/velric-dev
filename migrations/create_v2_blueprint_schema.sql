-- Migration: Create V2 Blueprint System Schema
-- Description: Creates tables for the Velric V2 hybrid mutation system
-- Author: Velric Team
-- Date: 2024-12-19
-- Dependencies: users table must exist

-- =====================================================
-- Enable UUID extension if not already enabled
-- =====================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- Table 1: blueprints
-- Gold standard code library with verified tests
-- =====================================================

CREATE TABLE IF NOT EXISTS blueprints (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Identity
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT NOT NULL,

    -- Classification
    category VARCHAR(50) NOT NULL CHECK (category IN ('backend', 'frontend', 'devops', 'mobile', 'data')),
    subcategory VARCHAR(100),
    language VARCHAR(50) NOT NULL,
    framework VARCHAR(100),
    difficulty VARCHAR(50) NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),

    -- The Gold Code (working, tests pass)
    code TEXT NOT NULL,
    code_filename VARCHAR(255) NOT NULL,

    -- Test Suite
    test_code TEXT NOT NULL,
    test_filename VARCHAR(255) NOT NULL,
    test_framework VARCHAR(50) NOT NULL CHECK (test_framework IN ('jest', 'pytest', 'mocha', 'vitest', 'go-test', 'unittest')),
    expected_test_count INTEGER NOT NULL CHECK (expected_test_count > 0),

    -- Sabotage Targets (what AI can break)
    target_functions JSONB NOT NULL DEFAULT '[]'::jsonb,

    -- Story Template (for personalization)
    story_template JSONB NOT NULL DEFAULT '{}'::jsonb,

    -- Skills & Industries this blueprint teaches
    skills TEXT[] NOT NULL DEFAULT '{}',
    industries TEXT[] NOT NULL DEFAULT '{}',

    -- Metadata
    author VARCHAR(255),
    version INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for blueprints
CREATE INDEX IF NOT EXISTS idx_blueprints_category ON blueprints(category);
CREATE INDEX IF NOT EXISTS idx_blueprints_difficulty ON blueprints(difficulty);
CREATE INDEX IF NOT EXISTS idx_blueprints_category_difficulty ON blueprints(category, difficulty);
CREATE INDEX IF NOT EXISTS idx_blueprints_language ON blueprints(language);
CREATE INDEX IF NOT EXISTS idx_blueprints_framework ON blueprints(framework) WHERE framework IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_blueprints_slug ON blueprints(slug);
CREATE INDEX IF NOT EXISTS idx_blueprints_is_active ON blueprints(is_active) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_blueprints_skills ON blueprints USING GIN(skills);
CREATE INDEX IF NOT EXISTS idx_blueprints_industries ON blueprints USING GIN(industries);

-- =====================================================
-- Table 2: mutated_missions
-- Personalized missions generated from blueprints
-- =====================================================

CREATE TABLE IF NOT EXISTS mutated_missions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    blueprint_id UUID NOT NULL REFERENCES blueprints(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- Personalized Content (from Reskinning)
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    context TEXT NOT NULL,
    story_variables JSONB NOT NULL DEFAULT '{}'::jsonb,

    -- The Sabotaged Code (what user sees)
    sabotaged_code TEXT NOT NULL,
    sabotaged_filename VARCHAR(255) NOT NULL,

    -- Sabotage Details (for grading/hints)
    sabotage_description TEXT NOT NULL,
    sabotage_type VARCHAR(100) NOT NULL CHECK (sabotage_type IN (
        'logic_error', 'missing_check', 'wrong_return', 'off_by_one',
        'null_reference', 'async_bug', 'security_flaw', 'type_error'
    )),
    sabotage_difficulty VARCHAR(50) NOT NULL CHECK (sabotage_difficulty IN ('beginner', 'intermediate', 'advanced')),
    sabotage_lines JSONB DEFAULT '[]'::jsonb,
    hints JSONB DEFAULT '[]'::jsonb,

    -- The Solution (original working code)
    solution_code TEXT NOT NULL,

    -- Test Suite (copied from blueprint)
    test_code TEXT NOT NULL,
    test_filename VARCHAR(255) NOT NULL,

    -- Status Tracking
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'started', 'submitted', 'passed', 'failed')),

    -- Timing
    time_limit_minutes INTEGER DEFAULT 60 CHECK (time_limit_minutes > 0),

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    started_at TIMESTAMP WITH TIME ZONE,
    submitted_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,

    -- Track attempts
    attempt_count INTEGER DEFAULT 0
);

-- Indexes for mutated_missions
CREATE INDEX IF NOT EXISTS idx_mutated_missions_user_id ON mutated_missions(user_id);
CREATE INDEX IF NOT EXISTS idx_mutated_missions_blueprint_id ON mutated_missions(blueprint_id);
CREATE INDEX IF NOT EXISTS idx_mutated_missions_status ON mutated_missions(status);
CREATE INDEX IF NOT EXISTS idx_mutated_missions_user_status ON mutated_missions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_mutated_missions_created_at ON mutated_missions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mutated_missions_user_created ON mutated_missions(user_id, created_at DESC);

-- =====================================================
-- Table 3: mission_submissions
-- Individual submission attempts for mutated missions
-- =====================================================

CREATE TABLE IF NOT EXISTS mission_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mutated_mission_id UUID NOT NULL REFERENCES mutated_missions(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number > 0),

    -- User's Submitted Code
    submitted_code TEXT NOT NULL,

    -- Test Execution Results
    tests_passed BOOLEAN,
    tests_run INTEGER CHECK (tests_run IS NULL OR tests_run >= 0),
    tests_succeeded INTEGER CHECK (tests_succeeded IS NULL OR tests_succeeded >= 0),
    tests_failed INTEGER CHECK (tests_failed IS NULL OR tests_failed >= 0),
    test_output TEXT,
    test_details JSONB DEFAULT '{}'::jsonb,
    execution_time_ms INTEGER CHECK (execution_time_ms IS NULL OR execution_time_ms >= 0),
    execution_error TEXT,

    -- AI Grading (only populated if tests pass)
    ai_grade DECIMAL(4,2) CHECK (ai_grade IS NULL OR (ai_grade >= 0 AND ai_grade <= 10)),
    ai_feedback TEXT,
    ai_analysis JSONB DEFAULT '{}'::jsonb,

    -- Final Scores
    final_score DECIMAL(4,2) CHECK (final_score IS NULL OR (final_score >= 0 AND final_score <= 10)),
    letter_grade VARCHAR(2) CHECK (letter_grade IS NULL OR letter_grade IN ('A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F')),
    velric_score_delta INTEGER DEFAULT 0,

    -- Tab Switch Tracking (anti-cheat)
    tab_switch_count INTEGER DEFAULT 0 CHECK (tab_switch_count >= 0),

    -- Timestamps
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    graded_at TIMESTAMP WITH TIME ZONE,

    -- Unique constraint: one attempt per attempt_number per mission
    UNIQUE(mutated_mission_id, user_id, attempt_number)
);

-- Indexes for mission_submissions
CREATE INDEX IF NOT EXISTS idx_mission_submissions_mission_id ON mission_submissions(mutated_mission_id);
CREATE INDEX IF NOT EXISTS idx_mission_submissions_user_id ON mission_submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_mission_submissions_user_mission ON mission_submissions(user_id, mutated_mission_id);
CREATE INDEX IF NOT EXISTS idx_mission_submissions_tests_passed ON mission_submissions(tests_passed) WHERE tests_passed = TRUE;
CREATE INDEX IF NOT EXISTS idx_mission_submissions_submitted_at ON mission_submissions(submitted_at DESC);

-- =====================================================
-- Table 4: blueprint_usage_stats
-- Analytics for blueprint performance
-- =====================================================

CREATE TABLE IF NOT EXISTS blueprint_usage_stats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    blueprint_id UUID NOT NULL REFERENCES blueprints(id) ON DELETE CASCADE,

    -- Aggregated Stats
    times_served INTEGER DEFAULT 0 CHECK (times_served >= 0),
    times_started INTEGER DEFAULT 0 CHECK (times_started >= 0),
    times_completed INTEGER DEFAULT 0 CHECK (times_completed >= 0),
    times_passed INTEGER DEFAULT 0 CHECK (times_passed >= 0),

    -- Performance Metrics
    avg_completion_time_minutes DECIMAL(6,2),
    avg_attempts_to_pass DECIMAL(4,2),
    avg_score DECIMAL(4,2),

    -- Quality Signals
    pass_rate DECIMAL(5,2) CHECK (pass_rate IS NULL OR (pass_rate >= 0 AND pass_rate <= 100)),
    abandonment_rate DECIMAL(5,2) CHECK (abandonment_rate IS NULL OR (abandonment_rate >= 0 AND abandonment_rate <= 100)),

    -- Time Period
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Unique constraint: one record per blueprint per period
    UNIQUE(blueprint_id, period_start, period_end),

    -- Ensure period_end is after period_start
    CONSTRAINT valid_period CHECK (period_end >= period_start)
);

-- Indexes for blueprint_usage_stats
CREATE INDEX IF NOT EXISTS idx_blueprint_usage_stats_blueprint_id ON blueprint_usage_stats(blueprint_id);
CREATE INDEX IF NOT EXISTS idx_blueprint_usage_stats_period ON blueprint_usage_stats(period_start, period_end);
CREATE INDEX IF NOT EXISTS idx_blueprint_usage_stats_pass_rate ON blueprint_usage_stats(pass_rate DESC) WHERE pass_rate IS NOT NULL;

-- =====================================================
-- Triggers for updated_at timestamp
-- =====================================================

-- Reuse existing update_updated_at_column function if it exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers (drop first if exist to avoid conflicts)
DROP TRIGGER IF EXISTS update_blueprints_updated_at ON blueprints;
CREATE TRIGGER update_blueprints_updated_at
    BEFORE UPDATE ON blueprints
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_mutated_missions_updated_at ON mutated_missions;
CREATE TRIGGER update_mutated_missions_updated_at
    BEFORE UPDATE ON mutated_missions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_blueprint_usage_stats_updated_at ON blueprint_usage_stats;
CREATE TRIGGER update_blueprint_usage_stats_updated_at
    BEFORE UPDATE ON blueprint_usage_stats
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Row Level Security (RLS) Policies
-- =====================================================

-- Enable RLS on all tables
ALTER TABLE blueprints ENABLE ROW LEVEL SECURITY;
ALTER TABLE mutated_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mission_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE blueprint_usage_stats ENABLE ROW LEVEL SECURITY;

-- Blueprints: Anyone can read active blueprints
DROP POLICY IF EXISTS "Anyone can read active blueprints" ON blueprints;
CREATE POLICY "Anyone can read active blueprints"
    ON blueprints
    FOR SELECT
    USING (is_active = TRUE);

-- Mutated Missions: Users can only see their own missions
DROP POLICY IF EXISTS "Users can read own missions" ON mutated_missions;
CREATE POLICY "Users can read own missions"
    ON mutated_missions
    FOR SELECT
    USING (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can insert own missions" ON mutated_missions;
CREATE POLICY "Users can insert own missions"
    ON mutated_missions
    FOR INSERT
    WITH CHECK (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can update own missions" ON mutated_missions;
CREATE POLICY "Users can update own missions"
    ON mutated_missions
    FOR UPDATE
    USING (auth.uid()::text = user_id);

-- Mission Submissions: Users can only see their own submissions
DROP POLICY IF EXISTS "Users can read own submissions" ON mission_submissions;
CREATE POLICY "Users can read own submissions"
    ON mission_submissions
    FOR SELECT
    USING (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can insert own submissions" ON mission_submissions;
CREATE POLICY "Users can insert own submissions"
    ON mission_submissions
    FOR INSERT
    WITH CHECK (auth.uid()::text = user_id);

-- Blueprint Usage Stats: Only service role can access (for analytics)
DROP POLICY IF EXISTS "Service role can manage stats" ON blueprint_usage_stats;
CREATE POLICY "Service role can manage stats"
    ON blueprint_usage_stats
    FOR ALL
    USING (TRUE)
    WITH CHECK (TRUE);

-- =====================================================
-- DEVELOPMENT: Disable RLS for testing
-- Comment these out for production!
-- =====================================================
ALTER TABLE blueprints DISABLE ROW LEVEL SECURITY;
ALTER TABLE mutated_missions DISABLE ROW LEVEL SECURITY;
ALTER TABLE mission_submissions DISABLE ROW LEVEL SECURITY;
ALTER TABLE blueprint_usage_stats DISABLE ROW LEVEL SECURITY;

-- =====================================================
-- Comments for documentation
-- =====================================================

COMMENT ON TABLE blueprints IS 'Gold standard code library with verified tests. Each blueprint represents a coding challenge template that can be mutated into personalized missions.';
COMMENT ON COLUMN blueprints.target_functions IS 'JSON array of functions that can be sabotaged. Each entry has name, startLine, endLine, and sabotageIdeas.';
COMMENT ON COLUMN blueprints.story_template IS 'JSON template for personalizing mission story. Contains titleTemplate, contextTemplate, and variables array.';

COMMENT ON TABLE mutated_missions IS 'Personalized missions generated from blueprints. Contains sabotaged code that users must fix.';
COMMENT ON COLUMN mutated_missions.sabotage_type IS 'Type of bug introduced: logic_error, missing_check, wrong_return, off_by_one, null_reference, async_bug, security_flaw, type_error';
COMMENT ON COLUMN mutated_missions.hints IS 'JSON array of progressive hints to help users. Each hint reveals more about the bug location.';

COMMENT ON TABLE mission_submissions IS 'Individual submission attempts for mutated missions. Tracks test results and AI grading.';
COMMENT ON COLUMN mission_submissions.test_details IS 'JSON object with arrays: passed (test names), failed (test names), errors (error messages)';
COMMENT ON COLUMN mission_submissions.ai_analysis IS 'JSON object with codeQuality, efficiency, security, bestPractices scores and strengths/improvements arrays';

COMMENT ON TABLE blueprint_usage_stats IS 'Aggregated analytics for blueprint performance. Used to identify which blueprints are effective.';
