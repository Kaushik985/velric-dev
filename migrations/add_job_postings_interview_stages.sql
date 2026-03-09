-- Migration: Add interview stages to job_postings
-- Purpose: Allow job postings to define custom interview pipelines
-- Date: 2026-01-07

-- Add pipeline columns; create created_by_recruiter_id as TEXT to match existing users.id type
ALTER TABLE job_postings
ADD COLUMN IF NOT EXISTS interview_stages JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS total_stages INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS created_by_recruiter_id TEXT;

-- If the column exists but is not text, attempt a safe conversion to text (non-destructive)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'job_postings' AND column_name = 'created_by_recruiter_id' AND data_type <> 'text'
  ) THEN
    BEGIN
      BEGIN
        ALTER TABLE job_postings ALTER COLUMN created_by_recruiter_id TYPE text USING created_by_recruiter_id::text;
        RAISE NOTICE 'Converted job_postings.created_by_recruiter_id to text';
      EXCEPTION WHEN others THEN
        RAISE NOTICE 'Could not convert job_postings.created_by_recruiter_id to text: %', SQLERRM;
      END;
    END;
  END IF;
END
$$;

-- Try to add the foreign key constraint (guarded) - will only succeed if users.id is compatible
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'job_postings_created_by_recruiter_fkey'
  ) THEN
    BEGIN
      BEGIN
        ALTER TABLE job_postings
          ADD CONSTRAINT job_postings_created_by_recruiter_fkey
          FOREIGN KEY (created_by_recruiter_id) REFERENCES users(id);
        RAISE NOTICE 'Foreign key job_postings_created_by_recruiter_fkey created.';
      EXCEPTION WHEN others THEN
        RAISE NOTICE 'Could not create foreign key job_postings_created_by_recruiter_fkey: %', SQLERRM;
      END;
    END;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_job_postings_recruiter ON job_postings(created_by_recruiter_id);

COMMENT ON COLUMN job_postings.interview_stages IS 'JSON array of stage names in order, e.g. ["Phone Screen","Tech","Final"]';
COMMENT ON COLUMN job_postings.total_stages IS 'Integer count of stages (kept for convenience)';
COMMENT ON COLUMN job_postings.created_by_recruiter_id IS 'Recruiter who created the job posting';
