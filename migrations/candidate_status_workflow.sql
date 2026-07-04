-- Migration: Candidate status workflow (recruiter revenue path P0 §4)
-- Purpose: Make candidate_job_progress.overall_status the canonical per-candidate-per-role
--          pipeline status, add an append-only audit table, and provide an atomic
--          transition function that performs the full status fan-out in one transaction.
-- Date: 2026-07-04
-- NOTE: Run this file as a whole (scripts/run-migration.js or the Supabase SQL editor).
--       apply-migration.js splits on ';' and would corrupt the function body below.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

/* ---------------------------------------------------------------------------
 * 1. Re-type candidate_job_progress.overall_status to the canonical enum.
 *    The column was previously written by no code path (default 'in-progress'),
 *    so a value backfill is sufficient; no compatibility layer is needed.
 * ------------------------------------------------------------------------- */

UPDATE candidate_job_progress
SET overall_status = 'under_review'
WHERE overall_status IS NULL
   OR overall_status NOT IN
     ('new_applicant', 'under_review', 'mission_assigned', 'mission_completed',
      'moved_to_interview', 'rejected', 'offer');

ALTER TABLE candidate_job_progress
  ALTER COLUMN overall_status SET DEFAULT 'new_applicant',
  ALTER COLUMN overall_status SET NOT NULL;

DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  -- Defensive: drop any existing CHECK on overall_status (live schema may have
  -- drifted from the repo DDL), then recreate with the canonical value set.
  SELECT conname INTO v_constraint
  FROM pg_constraint
  WHERE conrelid = 'candidate_job_progress'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%overall_status%';
  IF v_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE candidate_job_progress DROP CONSTRAINT %I', v_constraint);
  END IF;
END $$;

ALTER TABLE candidate_job_progress
  ADD CONSTRAINT candidate_job_progress_overall_status_check
  CHECK (overall_status IN
    ('new_applicant', 'under_review', 'mission_assigned', 'mission_completed',
     'moved_to_interview', 'rejected', 'offer'));

ALTER TABLE candidate_job_progress
  ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS status_updated_by TEXT,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

COMMENT ON COLUMN candidate_job_progress.overall_status IS
  'Canonical pipeline position for this candidate on this job posting. Single source of truth; interview_requests.interview_status tracks individual interview events only.';

/* ---------------------------------------------------------------------------
 * 2. Append-only audit table.
 * ------------------------------------------------------------------------- */

CREATE TABLE IF NOT EXISTS candidate_status_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  progress_id UUID NOT NULL REFERENCES candidate_job_progress(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL,
  job_posting_id UUID NOT NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_id TEXT,
  actor_type TEXT NOT NULL DEFAULT 'recruiter'
    CHECK (actor_type IN ('recruiter', 'system', 'candidate')),
  reason TEXT,
  cancelled_missions INTEGER NOT NULL DEFAULT 0,
  cancelled_interviews INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_status_events_candidate_job
  ON candidate_status_events(candidate_id, job_posting_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_status_events_progress
  ON candidate_status_events(progress_id, created_at DESC);

ALTER TABLE candidate_status_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role can do everything on candidate_status_events"
  ON candidate_status_events;
CREATE POLICY "Service role can do everything on candidate_status_events"
  ON candidate_status_events
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

COMMENT ON TABLE candidate_status_events IS
  'Append-only audit log of candidate pipeline status transitions (who/when/why + fan-out counts)';

/* ---------------------------------------------------------------------------
 * 3. Atomic transition function — the single writer for pipeline status.
 *    Performs the full fan-out in one transaction:
 *      - upsert candidate_job_progress
 *      - append candidate_status_events
 *      - on 'rejected': cancel job-linked non-terminal missions and pending
 *        interview requests for that job (completed work is preserved)
 *      - insert candidate_inbox_messages row when message text is provided
 *    Transition LEGALITY is validated by the TypeScript state machine
 *    (lib/status/stateMachine.ts) before calling; the CHECK constraint above is
 *    the last-resort guard.
 * ------------------------------------------------------------------------- */

CREATE OR REPLACE FUNCTION transition_candidate_status(
  p_candidate_id TEXT,
  p_job_posting_id UUID,
  p_to_status TEXT,
  p_actor_id TEXT DEFAULT NULL,
  p_actor_type TEXT DEFAULT 'recruiter',
  p_reason TEXT DEFAULT NULL,
  p_recruiter_id TEXT DEFAULT NULL,
  p_recruiter_name TEXT DEFAULT NULL,
  p_inbox_title TEXT DEFAULT NULL,
  p_inbox_message TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $fn$
DECLARE
  v_progress candidate_job_progress%ROWTYPE;
  v_from_status TEXT;
  v_cancelled_missions INTEGER := 0;
  v_cancelled_v3 INTEGER := 0;
  v_cancelled_interviews INTEGER := 0;
  v_event_id UUID;
BEGIN
  -- Lock (or create) the progress row so concurrent transitions serialize.
  SELECT * INTO v_progress
  FROM candidate_job_progress
  WHERE candidate_id = p_candidate_id AND job_posting_id = p_job_posting_id
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO candidate_job_progress
      (candidate_id, job_posting_id, recruiter_id, overall_status,
       status_updated_at, status_updated_by,
       rejection_reason)
    VALUES
      (p_candidate_id, p_job_posting_id, p_recruiter_id, p_to_status,
       NOW(), p_actor_id,
       CASE WHEN p_to_status = 'rejected' THEN p_reason END)
    RETURNING * INTO v_progress;
    v_from_status := NULL;
  ELSE
    v_from_status := v_progress.overall_status;

    IF v_from_status = p_to_status THEN
      RETURN jsonb_build_object(
        'changed', false,
        'from_status', v_from_status,
        'to_status', p_to_status,
        'progress_id', v_progress.id
      );
    END IF;

    UPDATE candidate_job_progress
    SET overall_status   = p_to_status,
        status_updated_at = NOW(),
        status_updated_by = p_actor_id,
        recruiter_id      = COALESCE(p_recruiter_id, recruiter_id),
        rejection_reason  = CASE WHEN p_to_status = 'rejected'
                                 THEN COALESCE(p_reason, rejection_reason)
                                 ELSE rejection_reason END,
        completed_at      = CASE WHEN p_to_status IN ('rejected', 'offer')
                                 THEN NOW() ELSE completed_at END,
        updated_at        = NOW()
    WHERE id = v_progress.id
    RETURNING * INTO v_progress;
  END IF;

  -- Rejection fan-out: cancel this job's missions that are not yet terminal.
  -- Preserved statuses (completed/graded/passed/failed/submitted/grading_in_progress)
  -- keep the candidate's finished or in-grading work intact. Missions with
  -- job_posting_id IS NULL are practice missions and are never touched.
  IF p_to_status = 'rejected' THEN
    UPDATE user_mission
    SET status = 'cancelled',
        updated_at = NOW()
    WHERE user_id::text = p_candidate_id
      AND job_posting_id = p_job_posting_id
      AND status IN ('suggested', 'starred', 'in_progress', 'active');
    GET DIAGNOSTICS v_cancelled_missions = ROW_COUNT;

    -- V3 pipeline uses its own vocabulary; 'abandoned' is its existing
    -- terminal-without-completion status.
    UPDATE v3_generated_problems
    SET status = 'abandoned',
        updated_at = NOW()
    WHERE user_id = p_candidate_id
      AND job_posting_id = p_job_posting_id
      AND status = 'active';
    GET DIAGNOSTICS v_cancelled_v3 = ROW_COUNT;
    v_cancelled_missions := v_cancelled_missions + v_cancelled_v3;

    UPDATE interview_requests
    SET interview_status = 'cancelled',
        updated_at = NOW()
    WHERE candidate_id = p_candidate_id
      AND job_posting_id = p_job_posting_id
      AND interview_status IN ('pending', 'accepted', 'rescheduled');
    GET DIAGNOSTICS v_cancelled_interviews = ROW_COUNT;
  END IF;

  INSERT INTO candidate_status_events
    (progress_id, candidate_id, job_posting_id, from_status, to_status,
     actor_id, actor_type, reason, cancelled_missions, cancelled_interviews)
  VALUES
    (v_progress.id, p_candidate_id, p_job_posting_id, v_from_status, p_to_status,
     p_actor_id, p_actor_type, p_reason, v_cancelled_missions, v_cancelled_interviews)
  RETURNING id INTO v_event_id;

  IF p_inbox_title IS NOT NULL AND p_inbox_message IS NOT NULL THEN
    INSERT INTO candidate_inbox_messages
      (candidate_id, message_type, title, message, recruiter_id, recruiter_name)
    VALUES
      (p_candidate_id, 'system', p_inbox_title, p_inbox_message,
       p_recruiter_id, p_recruiter_name);
  END IF;

  RETURN jsonb_build_object(
    'changed', true,
    'progress_id', v_progress.id,
    'event_id', v_event_id,
    'from_status', v_from_status,
    'to_status', p_to_status,
    'cancelled_missions', v_cancelled_missions,
    'cancelled_interviews', v_cancelled_interviews,
    'status_updated_at', v_progress.status_updated_at
  );
END;
$fn$;

COMMENT ON FUNCTION transition_candidate_status IS
  'Atomic candidate pipeline transition + fan-out (audit event, rejection mission/interview cancellation, inbox message). Call via statusService only.';
