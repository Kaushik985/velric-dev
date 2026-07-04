-- Migration: Candidate PDF sharing + AI recruiter summaries (recruiter revenue path P0 §2–3)
-- Purpose: (1) opaque revocable share tokens for the candidate-overview PDF so it can
--          be opened without a Velric account; (2) cached per-candidate-per-role AI
--          recruiter summaries consumed by both the profile panel and the PDF.
-- Date: 2026-07-04

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

/* ---------------------------------------------------------------------------
 * 1. Public share tokens for candidate-overview PDFs.
 * ------------------------------------------------------------------------- */

CREATE TABLE IF NOT EXISTS candidate_pdf_shares (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  token TEXT NOT NULL UNIQUE,
  candidate_id TEXT NOT NULL,
  job_posting_id UUID,
  created_by TEXT NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  revoked_at TIMESTAMP WITH TIME ZONE,
  access_count INTEGER NOT NULL DEFAULT 0,
  last_accessed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pdf_shares_token ON candidate_pdf_shares(token);
CREATE INDEX IF NOT EXISTS idx_pdf_shares_candidate ON candidate_pdf_shares(candidate_id);
CREATE INDEX IF NOT EXISTS idx_pdf_shares_creator ON candidate_pdf_shares(created_by);

ALTER TABLE candidate_pdf_shares ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role can do everything on candidate_pdf_shares"
  ON candidate_pdf_shares;
CREATE POLICY "Service role can do everything on candidate_pdf_shares"
  ON candidate_pdf_shares
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

COMMENT ON TABLE candidate_pdf_shares IS
  'Opaque tokens granting unauthenticated access to a candidate-overview PDF. Expiring, revocable, access-counted.';

/* ---------------------------------------------------------------------------
 * 2. Cached AI recruiter summaries (per candidate, optionally per job posting).
 * ------------------------------------------------------------------------- */

CREATE TABLE IF NOT EXISTS candidate_role_summaries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id TEXT NOT NULL,
  job_posting_id UUID,
  summary JSONB NOT NULL,
  model TEXT,
  source_fingerprint TEXT NOT NULL,
  generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- One summary per (candidate, job); job_posting_id NULL = role-agnostic summary.
-- Postgres UNIQUE treats NULLs as distinct, so use a coalesced unique index.
CREATE UNIQUE INDEX IF NOT EXISTS uq_role_summaries_candidate_job
  ON candidate_role_summaries(candidate_id, COALESCE(job_posting_id, '00000000-0000-0000-0000-000000000000'::uuid));

ALTER TABLE candidate_role_summaries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role can do everything on candidate_role_summaries"
  ON candidate_role_summaries;
CREATE POLICY "Service role can do everything on candidate_role_summaries"
  ON candidate_role_summaries
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

COMMENT ON TABLE candidate_role_summaries IS
  'Cached AI-generated recruiter summaries: {overview, strengths[], concerns[], suggested_questions[], role_fit}. source_fingerprint invalidates on new submissions / resume update / status change.';
COMMENT ON COLUMN candidate_role_summaries.source_fingerprint IS
  'Hash of (submission ids + resume updated_at + pipeline status) used to detect staleness.';
