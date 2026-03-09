-- V3 Submissions Table
-- Stores all submissions for V3 AI-generated missions

CREATE TABLE IF NOT EXISTS v3_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mission_id UUID NOT NULL REFERENCES v3_generated_problems(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Submitted code
    submitted_code TEXT NOT NULL,
    attempt_number INTEGER NOT NULL DEFAULT 1,
    tab_switch_count INTEGER NOT NULL DEFAULT 0,

    -- Test results
    tests_passed BOOLEAN DEFAULT FALSE,
    tests_total INTEGER DEFAULT 0,
    tests_succeeded INTEGER DEFAULT 0,
    tests_failed INTEGER DEFAULT 0,
    test_details JSONB DEFAULT '[]'::jsonb,

    -- AI Grading results
    ai_grade DECIMAL(4,2),  -- Raw AI grade (0-10)
    final_score DECIMAL(4,2),  -- After penalties (0-10)
    letter_grade VARCHAR(2),  -- A+, A, B+, B, C+, C, D, F
    grades JSONB,  -- Category scores: Technical Accuracy, Code Quality, etc.
    feedback TEXT,  -- Detailed feedback from AI
    summary TEXT,  -- Brief summary
    strengths TEXT[],  -- Array of strengths
    improvements TEXT[],  -- Array of improvement suggestions
    penalties JSONB,  -- { tab_switch: number, attempts: number }

    -- Status tracking
    status VARCHAR(20) DEFAULT 'submitted',  -- submitted, tested, graded, error

    -- Timestamps
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    graded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_v3_submissions_mission_id ON v3_submissions(mission_id);
CREATE INDEX IF NOT EXISTS idx_v3_submissions_user_id ON v3_submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_v3_submissions_user_mission ON v3_submissions(user_id, mission_id);
CREATE INDEX IF NOT EXISTS idx_v3_submissions_status ON v3_submissions(status);
CREATE INDEX IF NOT EXISTS idx_v3_submissions_final_score ON v3_submissions(final_score);

-- Row Level Security
ALTER TABLE v3_submissions ENABLE ROW LEVEL SECURITY;

-- Users can view their own submissions
CREATE POLICY "Users can view own submissions"
    ON v3_submissions FOR SELECT
    USING (auth.uid() = user_id);

-- Users can create submissions for their own missions
CREATE POLICY "Users can create own submissions"
    ON v3_submissions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Service role can do anything
CREATE POLICY "Service role has full access"
    ON v3_submissions FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- Updated at trigger
CREATE OR REPLACE FUNCTION update_v3_submissions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER v3_submissions_updated_at
    BEFORE UPDATE ON v3_submissions
    FOR EACH ROW
    EXECUTE FUNCTION update_v3_submissions_updated_at();

-- Comments
COMMENT ON TABLE v3_submissions IS 'Stores user submissions for V3 AI-generated missions';
COMMENT ON COLUMN v3_submissions.ai_grade IS 'Raw grade from AI (0-10 scale)';
COMMENT ON COLUMN v3_submissions.final_score IS 'Final score after penalties (0-10 scale)';
COMMENT ON COLUMN v3_submissions.grades IS 'Category scores: Technical Accuracy, Code Quality, Clarity, Creativity, Relevance';
COMMENT ON COLUMN v3_submissions.penalties IS 'Applied penalties: { tab_switch: percent, attempts: percent }';
