-- Generation Jobs Table
-- Tracks async V3 mission generation jobs

CREATE TABLE IF NOT EXISTS generation_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Job status: pending, generating, completed, failed
    status VARCHAR(20) NOT NULL DEFAULT 'pending',

    -- Generation parameters (count, etc.)
    generation_params JSONB DEFAULT '{}'::jsonb,

    -- Result: references the generated problem when complete
    problem_id UUID REFERENCES v3_generated_problems(id) ON DELETE SET NULL,

    -- Error tracking
    error_message TEXT,

    -- Timestamps
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_generation_jobs_user_id ON generation_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_status ON generation_jobs(status);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_user_status ON generation_jobs(user_id, status);

-- Row Level Security
ALTER TABLE generation_jobs ENABLE ROW LEVEL SECURITY;

-- Users can view their own jobs
CREATE POLICY "Users can view own generation jobs"
    ON generation_jobs FOR SELECT
    USING (auth.uid() = user_id);

-- Users can create their own jobs
CREATE POLICY "Users can create own generation jobs"
    ON generation_jobs FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Service role can do anything (needed for velric-agentic updates)
CREATE POLICY "Service role has full access to generation jobs"
    ON generation_jobs FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- Updated at trigger
CREATE OR REPLACE FUNCTION update_generation_jobs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER generation_jobs_updated_at
    BEFORE UPDATE ON generation_jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_generation_jobs_updated_at();

-- Comments
COMMENT ON TABLE generation_jobs IS 'Tracks async V3 mission generation jobs';
COMMENT ON COLUMN generation_jobs.status IS 'Job status: pending, generating, completed, failed';
COMMENT ON COLUMN generation_jobs.generation_params IS 'Parameters passed to generation (count, etc.)';
COMMENT ON COLUMN generation_jobs.problem_id IS 'References the generated problem when complete';
