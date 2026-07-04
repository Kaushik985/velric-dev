-- Migration: Role-specific mission linkage (recruiter revenue path P0 §4)
-- Purpose: Link missions to the job posting they were assigned for, so a rejection
--          can cancel role-specific missions while practice missions (job_posting_id
--          IS NULL) and completed work are preserved. Also adds the 'cancelled'
--          mission status.
-- Date: 2026-07-04
-- RUN ORDER: apply BEFORE candidate_status_workflow.sql (its transition function
--            updates user_mission.job_posting_id / status='cancelled' at runtime).
-- NOTE: The live user_mission table has no DDL in this repo (schema drift), so all
--       constraint changes introspect pg_constraint instead of assuming names.

/* ---------------------------------------------------------------------------
 * 1. user_mission: job linkage + assignment provenance + defensive updated_at.
 * ------------------------------------------------------------------------- */

ALTER TABLE user_mission
  ADD COLUMN IF NOT EXISTS job_posting_id UUID,
  ADD COLUMN IF NOT EXISTS assigned_by TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

COMMENT ON COLUMN user_mission.job_posting_id IS
  'Job posting this mission was assigned for. NULL = self-generated/practice mission (never cancelled by pipeline rejection).';
COMMENT ON COLUMN user_mission.assigned_by IS
  'Recruiter user id when the mission was recruiter-assigned; NULL for self-generated missions.';

CREATE INDEX IF NOT EXISTS idx_user_mission_job_posting
  ON user_mission(user_id, job_posting_id)
  WHERE job_posting_id IS NOT NULL;

/* ---------------------------------------------------------------------------
 * 2. Extend the user_mission status vocabulary with 'cancelled'.
 *    Drop whatever CHECK the live table has on status (name/value drift) and
 *    recreate with the union of every status value the codebase writes today
 *    plus 'cancelled'.
 * ------------------------------------------------------------------------- */

DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  FOR v_constraint IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'user_mission'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE user_mission DROP CONSTRAINT %I', v_constraint);
  END LOOP;
END $$;

ALTER TABLE user_mission
  ADD CONSTRAINT user_mission_status_check
  CHECK (status IN
    ('suggested', 'starred', 'active', 'in_progress', 'submitted',
     'grading_in_progress', 'graded', 'grading_failed', 'completed',
     'passed', 'failed', 'cancelled'));

/* ---------------------------------------------------------------------------
 * 3. v3_generated_problems: same job linkage for the V3 mission pipeline.
 * ------------------------------------------------------------------------- */

ALTER TABLE v3_generated_problems
  ADD COLUMN IF NOT EXISTS job_posting_id UUID,
  ADD COLUMN IF NOT EXISTS assigned_by TEXT;

COMMENT ON COLUMN v3_generated_problems.job_posting_id IS
  'Job posting this generated problem was assigned for. NULL = practice/self-serve.';

CREATE INDEX IF NOT EXISTS idx_v3_problems_job_posting
  ON v3_generated_problems(user_id, job_posting_id)
  WHERE job_posting_id IS NOT NULL;
