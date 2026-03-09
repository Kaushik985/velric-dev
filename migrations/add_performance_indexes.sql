-- Performance Optimization: Add Missing Indexes for Hot Paths
-- This migration adds indexes to improve query performance on frequently accessed endpoints
-- Focus: Auth, Dashboard, Mission Fetch, Interview/Profile endpoints

-- =====================================================
-- 1. Survey Responses (Hot Path: Dashboard, Profile)
-- =====================================================

-- Composite index for fetching latest survey by user (used in quick-stats, profile)
CREATE INDEX IF NOT EXISTS idx_survey_responses_user_created 
  ON survey_responses(user_id, created_at DESC);

-- Index for filtering by user_id (already exists but ensure it's there)
CREATE INDEX IF NOT EXISTS idx_survey_responses_user_id 
  ON survey_responses(user_id);

-- =====================================================
-- 2. Profile Views (Hot Path: Dashboard Quick Stats)
-- =====================================================

-- Composite index for counting profile views by user and date range
CREATE INDEX IF NOT EXISTS idx_profile_views_user_date 
  ON profile_views(viewed_user_id, viewed_at DESC)
  WHERE viewed_user_id IS NOT NULL;

-- Index for date range queries (used in monthly stats)
CREATE INDEX IF NOT EXISTS idx_profile_views_viewed_at 
  ON profile_views(viewed_at DESC);

-- =====================================================
-- 3. Interview Requests (Hot Path: Interview Endpoints)
-- =====================================================

-- Composite index for candidate's interview requests with pagination
CREATE INDEX IF NOT EXISTS idx_interview_requests_candidate_created 
  ON interview_requests(candidate_id, created_at DESC)
  WHERE candidate_id IS NOT NULL;

-- Composite index for recruiter's interview requests
CREATE INDEX IF NOT EXISTS idx_interview_requests_recruiter_created 
  ON interview_requests(recruiter_id, created_at DESC)
  WHERE recruiter_id IS NOT NULL;

-- Composite index for status-based queries (common filter)
CREATE INDEX IF NOT EXISTS idx_interview_requests_candidate_status 
  ON interview_requests(candidate_id, interview_status, created_at DESC);

-- =====================================================
-- 4. User Mission (Hot Path: Dashboard, Mission Fetch)
-- =====================================================

-- Composite index for user missions by status (used in dashboard stats)
CREATE INDEX IF NOT EXISTS idx_user_mission_user_status_created 
  ON user_mission(user_id, status, created_at DESC)
  WHERE user_id IS NOT NULL;

-- Composite index for completed missions (used in analytics)
CREATE INDEX IF NOT EXISTS idx_user_mission_user_completed 
  ON user_mission(user_id, completed_at DESC)
  WHERE status = 'completed' AND completed_at IS NOT NULL;

-- Index for mission_id lookups (used when fetching mission details)
CREATE INDEX IF NOT EXISTS idx_user_mission_mission_id 
  ON user_mission(mission_id)
  WHERE mission_id IS NOT NULL;

-- =====================================================
-- 5. Users Table (Hot Path: Search, Auth)
-- =====================================================

-- Text search index for name searches (used in recruiter search)
-- Note: PostgreSQL full-text search would be better, but this helps with ILIKE queries
CREATE INDEX IF NOT EXISTS idx_users_name_trgm 
  ON users USING gin(name gin_trgm_ops);

-- Index for email searches (used in authentication and search)
CREATE INDEX IF NOT EXISTS idx_users_email_trgm 
  ON users USING gin(email gin_trgm_ops);

-- If pg_trgm extension not available, fallback to regular index
-- CREATE INDEX IF NOT EXISTS idx_users_name_lower 
--   ON users(lower(name));
-- CREATE INDEX IF NOT EXISTS idx_users_email_lower 
--   ON users(lower(email));

-- =====================================================
-- 6. Recruiter Decisions (Hot Path: Dashboard Analytics)
-- =====================================================

-- Composite index for recruiter dashboard queries
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_recruiter_created 
  ON recruiter_decisions(recruiter_id, created_at DESC)
  WHERE recruiter_id IS NOT NULL;

-- Index for candidate lookups in decisions
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_candidate 
  ON recruiter_decisions(candidate_id)
  WHERE candidate_id IS NOT NULL;

-- =====================================================
-- 7. Candidate Inbox (Hot Path: Inbox Endpoints)
-- =====================================================

-- Composite index for unread messages (common query pattern)
CREATE INDEX IF NOT EXISTS idx_candidate_inbox_candidate_unread 
  ON candidate_inbox_messages(candidate_id, is_read, created_at DESC)
  WHERE candidate_id IS NOT NULL;

-- =====================================================
-- 8. Missions Table (Hot Path: Mission Fetch)
-- =====================================================

-- Composite index for user's missions (if missions have user_id)
CREATE INDEX IF NOT EXISTS idx_missions_user_status 
  ON missions(user_id, status, created_at DESC)
  WHERE user_id IS NOT NULL;

-- Index for active missions (common filter)
CREATE INDEX IF NOT EXISTS idx_missions_status_created 
  ON missions(status, created_at DESC)
  WHERE status = 'active';

-- =====================================================
-- 9. Mutated Missions (Hot Path: V2 Mission System)
-- =====================================================

-- Ensure composite index exists for user's mutated missions
CREATE INDEX IF NOT EXISTS idx_mutated_missions_user_status_created 
  ON mutated_missions(user_id, status, created_at DESC)
  WHERE user_id IS NOT NULL;

-- =====================================================
-- Notes:
-- =====================================================
-- 1. These indexes focus on hot paths identified in the codebase
-- 2. Composite indexes are ordered by selectivity (most selective first)
-- 3. Partial indexes (WHERE clauses) reduce index size for filtered queries
-- 4. DESC ordering helps with "latest first" queries
-- 5. Monitor index usage with: SELECT * FROM pg_stat_user_indexes;
-- 6. For text search, consider enabling pg_trgm extension:
--    CREATE EXTENSION IF NOT EXISTS pg_trgm;


