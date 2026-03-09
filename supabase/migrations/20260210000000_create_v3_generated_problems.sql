-- Migration: Create V3 Generated Problems Schema
-- This schema supports the velric-agentic AI-powered problem generation system
-- Users build solutions from scratch (vs V2's "fix bugs" model)

-- ============================================
-- V3 GENERATED PROBLEMS TABLE
-- Stores problems created by the multi-agent system
-- ============================================

CREATE TABLE IF NOT EXISTS v3_generated_problems (
    -- Primary key
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- User reference (TEXT to match users table)
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- Problem ID from velric-agentic (e.g., "tobi_20260209_185441")
    problem_id TEXT NOT NULL UNIQUE,

    -- Generation status from AI agents (APPROVED, MAX_ITERATIONS_REACHED, etc.)
    generation_status TEXT NOT NULL DEFAULT 'APPROVED',

    -- Challenge metadata (JSONB)
    -- { title, difficulty, estimated_time_hours, description }
    challenge JSONB NOT NULL,

    -- Requirements (JSONB)
    -- { summary, specifications: [], constraints: [] }
    requirements JSONB NOT NULL,

    -- Code (JSONB)
    -- { language: "javascript", code: "..." }
    starter_code JSONB NOT NULL,  -- Empty scaffolding with TODOs
    solution JSONB NOT NULL,       -- Complete answer key (hidden from user)

    -- Learning content (arrays)
    hints TEXT[] DEFAULT '{}',
    learning_objectives TEXT[] DEFAULT '{}',

    -- Tests (JSONB)
    -- { test_suite: {...}, test_files: [...], dependencies: {...}, test_descriptions: [...] }
    tests JSONB NOT NULL,

    -- Generation metrics (JSONB)
    -- { time_seconds, iterations }
    execution_metrics JSONB DEFAULT '{}',

    -- Snapshot of user profile at generation time (JSONB)
    -- { name, level, industry, interests, strengths }
    user_profile_snapshot JSONB DEFAULT '{}',

    -- Problem status for user (not generation status)
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_v3_problems_user_id ON v3_generated_problems(user_id);
CREATE INDEX IF NOT EXISTS idx_v3_problems_status ON v3_generated_problems(status);
CREATE INDEX IF NOT EXISTS idx_v3_problems_user_status ON v3_generated_problems(user_id, status);
CREATE INDEX IF NOT EXISTS idx_v3_problems_created_at ON v3_generated_problems(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v3_problems_problem_id ON v3_generated_problems(problem_id);

-- ============================================
-- V3 PROBLEM SUBMISSIONS TABLE
-- Stores user code submissions and test results
-- ============================================

CREATE TABLE IF NOT EXISTS v3_problem_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- References v3_generated_problems.id (UUID)
    problem_id UUID NOT NULL REFERENCES v3_generated_problems(id) ON DELETE CASCADE,

    -- User reference (TEXT to match users table)
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- Submitted code
    user_code TEXT NOT NULL,

    -- Test results
    tests_passed INTEGER DEFAULT 0,
    tests_total INTEGER DEFAULT 0,
    test_output TEXT,
    execution_time_ms INTEGER,

    -- Timestamps
    submitted_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_v3_submissions_problem_id ON v3_problem_submissions(problem_id);
CREATE INDEX IF NOT EXISTS idx_v3_submissions_user_id ON v3_problem_submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_v3_submissions_submitted_at ON v3_problem_submissions(submitted_at DESC);

-- ============================================
-- TRIGGER: Update updated_at timestamp
-- ============================================

CREATE OR REPLACE FUNCTION update_v3_problems_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_v3_problems_updated_at ON v3_generated_problems;
CREATE TRIGGER trigger_v3_problems_updated_at
    BEFORE UPDATE ON v3_generated_problems
    FOR EACH ROW
    EXECUTE FUNCTION update_v3_problems_updated_at();

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS
ALTER TABLE v3_generated_problems ENABLE ROW LEVEL SECURITY;
ALTER TABLE v3_problem_submissions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own generated problems" ON v3_generated_problems;
DROP POLICY IF EXISTS "Service role has full access to v3_generated_problems" ON v3_generated_problems;
DROP POLICY IF EXISTS "Users can view their own submissions" ON v3_problem_submissions;
DROP POLICY IF EXISTS "Users can insert their own submissions" ON v3_problem_submissions;
DROP POLICY IF EXISTS "Service role has full access to v3_problem_submissions" ON v3_problem_submissions;

-- V3 Generated Problems policies
CREATE POLICY "Users can view their own generated problems"
    ON v3_generated_problems FOR SELECT
    USING (user_id = current_setting('request.jwt.claims', true)::json->>'sub');

-- Service role bypass for API operations (velric-agentic uses service role key)
CREATE POLICY "Service role has full access to v3_generated_problems"
    ON v3_generated_problems FOR ALL
    USING (current_setting('role', true) = 'service_role');

-- V3 Problem Submissions policies
CREATE POLICY "Users can view their own submissions"
    ON v3_problem_submissions FOR SELECT
    USING (user_id = current_setting('request.jwt.claims', true)::json->>'sub');

CREATE POLICY "Users can insert their own submissions"
    ON v3_problem_submissions FOR INSERT
    WITH CHECK (user_id = current_setting('request.jwt.claims', true)::json->>'sub');

CREATE POLICY "Service role has full access to v3_problem_submissions"
    ON v3_problem_submissions FOR ALL
    USING (current_setting('role', true) = 'service_role');

-- ============================================
-- COMMENTS
-- ============================================

COMMENT ON TABLE v3_generated_problems IS 'Problems generated by velric-agentic multi-agent AI system (V3)';
COMMENT ON COLUMN v3_generated_problems.starter_code IS 'Empty scaffolding code that users start with (function signatures + TODOs)';
COMMENT ON COLUMN v3_generated_problems.solution IS 'Complete answer key - hidden from users until completion';
COMMENT ON COLUMN v3_generated_problems.problem_id IS 'Unique ID from velric-agentic (format: username_YYYYMMDD_HHMMSS)';
COMMENT ON COLUMN v3_generated_problems.generation_status IS 'AI agent approval status (APPROVED, MAX_ITERATIONS_REACHED)';
COMMENT ON COLUMN v3_generated_problems.status IS 'User progress status (active, completed, abandoned)';

COMMENT ON TABLE v3_problem_submissions IS 'User code submissions with test results for V3 problems';
