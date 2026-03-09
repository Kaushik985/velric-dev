/*
  Recruiter Decision Flow - Database Schema
  Creates tables for storing recruiter decisions and candidate inbox messages
*/

/* Enable UUID extension if not already enabled */
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

/* 
  Table: recruiter_decisions
  Stores all recruiter decisions (offer, reject, second-interview)
*/
CREATE TABLE IF NOT EXISTS recruiter_decisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recruiter_id TEXT NOT NULL,
  candidate_id TEXT NOT NULL,
  decision_type TEXT NOT NULL CHECK (decision_type IN ('offer', 'reject', 'second-interview')),
  
  /* Offer fields */
  job_title TEXT,
  salary TEXT,
  start_date DATE,
  offer_details TEXT,
  
  /* Reject fields */
  rejection_reason TEXT,
  feedback TEXT,
  
  /* Second interview fields */
  interview_date DATE,
  interview_time TIME,
  interview_type TEXT,
  interview_notes TEXT,
  
  /* Metadata */
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

/* Indexes for performance */
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_candidate ON recruiter_decisions(candidate_id);
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_recruiter ON recruiter_decisions(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_created ON recruiter_decisions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_type ON recruiter_decisions(decision_type);

/* 
  Table: candidate_inbox_messages
  Stores inbox messages for candidates
*/
CREATE TABLE IF NOT EXISTS candidate_inbox_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id TEXT NOT NULL,
  message_type TEXT NOT NULL CHECK (message_type IN ('offer', 'rejection', 'interview_request', 'system', 'message')),
  
  /* Message content */
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  
  /* Related data */
  recruiter_id TEXT,
  recruiter_name TEXT,
  decision_id UUID REFERENCES recruiter_decisions(id) ON DELETE CASCADE,
  
  /* Metadata */
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

/* Indexes for performance */
CREATE INDEX IF NOT EXISTS idx_candidate_inbox_candidate ON candidate_inbox_messages(candidate_id);
CREATE INDEX IF NOT EXISTS idx_candidate_inbox_read ON candidate_inbox_messages(is_read);
CREATE INDEX IF NOT EXISTS idx_candidate_inbox_created ON candidate_inbox_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_candidate_inbox_type ON candidate_inbox_messages(message_type);

/* RLS Policies - Disable for now since we're using service role */
ALTER TABLE recruiter_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidate_inbox_messages ENABLE ROW LEVEL SECURITY;

/* Allow service role full access */
CREATE POLICY "Service role can do everything on recruiter_decisions"
  ON recruiter_decisions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role can do everything on candidate_inbox_messages"
  ON candidate_inbox_messages
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

/* Optional: Allow authenticated users to read their own data */
CREATE POLICY "Candidates can read their own inbox messages"
  ON candidate_inbox_messages
  FOR SELECT
  TO authenticated
  USING (candidate_id = current_setting('request.jwt.claims', true)::json->>'sub');

CREATE POLICY "Recruiters can read their own decisions"
  ON recruiter_decisions
  FOR SELECT
  TO authenticated
  USING (recruiter_id = current_setting('request.jwt.claims', true)::json->>'sub');

/* Comments for documentation */
COMMENT ON TABLE recruiter_decisions IS 'Stores all recruiter decisions for candidates (offers, rejections, second interviews)';
COMMENT ON TABLE candidate_inbox_messages IS 'Stores inbox messages that candidates receive from recruiters';
COMMENT ON COLUMN recruiter_decisions.decision_type IS 'Type of decision: offer, reject, or second-interview';
COMMENT ON COLUMN candidate_inbox_messages.message_type IS 'Type of message: offer, rejection, interview_request, or system';
