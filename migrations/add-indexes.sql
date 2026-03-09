-- Critical Indexes for Scalability
-- Run these in Supabase SQL Editor

-- ============================================================================
-- USERS TABLE INDEXES
-- ============================================================================

-- For recruiter candidate filtering (hot path)
CREATE INDEX IF NOT EXISTS idx_users_is_recruiter 
ON users(is_recruiter) 
WHERE is_recruiter = false;

-- For name/email search (hot path)
CREATE INDEX IF NOT EXISTS idx_users_name_search 
ON users USING gin(to_tsvector('english', name));

CREATE INDEX IF NOT EXISTS idx_users_email_search 
ON users(email);

-- For profile completeness checks
CREATE INDEX IF NOT EXISTS idx_users_onboarded 
ON users(onboarded) 
WHERE onboarded = true;

-- ============================================================================
-- SURVEY_RESPONSES TABLE INDEXES
-- ============================================================================

-- For JOINs with users (hot path)
CREATE INDEX IF NOT EXISTS idx_survey_responses_user_id 
ON survey_responses(user_id);

-- For mission focus filtering
CREATE INDEX IF NOT EXISTS idx_survey_responses_mission_focus 
ON survey_responses USING gin(mission_focus);

-- For strength areas filtering
CREATE INDEX IF NOT EXISTS idx_survey_responses_strength_areas 
ON survey_responses USING gin(strength_areas);

-- ============================================================================
-- USER_MISSION TABLE INDEXES
-- ============================================================================

-- For user analytics (hot path)
CREATE INDEX IF NOT EXISTS idx_user_mission_user_id 
ON user_mission(user_id);

-- For status filtering (hot path)
CREATE INDEX IF NOT EXISTS idx_user_mission_status 
ON user_mission(status) 
WHERE status IN ('completed', 'graded');

-- For score calculations
CREATE INDEX IF NOT EXISTS idx_user_mission_velric_score 
ON user_mission(user_id, velric_score) 
WHERE velric_score IS NOT NULL;

-- For completed missions count
CREATE INDEX IF NOT EXISTS idx_user_mission_completed 
ON user_mission(user_id, status, completed_at) 
WHERE status IN ('completed', 'graded');

-- ============================================================================
-- MUTATED_MISSIONS TABLE INDEXES
-- ============================================================================

-- For V2 mission queries (hot path)
CREATE INDEX IF NOT EXISTS idx_mutated_missions_user_id 
ON mutated_missions(user_id);

-- For active mission checks
CREATE INDEX IF NOT EXISTS idx_mutated_missions_user_status 
ON mutated_missions(user_id, status) 
WHERE status IN ('started', 'pending');

-- For blueprint lookups
CREATE INDEX IF NOT EXISTS idx_mutated_missions_blueprint_id 
ON mutated_missions(blueprint_id);

-- ============================================================================
-- MISSION_SUBMISSIONS TABLE INDEXES
-- ============================================================================

-- For latest submission lookups (hot path)
CREATE INDEX IF NOT EXISTS idx_mission_submissions_mission_id 
ON mission_submissions(mutated_mission_id, attempt_number DESC);

-- For score calculations
CREATE INDEX IF NOT EXISTS idx_mission_submissions_final_score 
ON mission_submissions(mutated_mission_id, final_score) 
WHERE final_score IS NOT NULL;

-- ============================================================================
-- PROFILE_VIEWS TABLE INDEXES
-- ============================================================================

-- For profile view counts (hot path)
CREATE INDEX IF NOT EXISTS idx_profile_views_viewed_user_id 
ON profile_views(viewed_user_id, viewed_at);

-- For recruiter activity tracking
CREATE INDEX IF NOT EXISTS idx_profile_views_viewer_user_id 
ON profile_views(viewer_user_id, viewed_at);

-- ============================================================================
-- RECRUITER_DECISIONS TABLE INDEXES
-- ============================================================================

-- For dashboard analytics (hot path)
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_recruiter_id 
ON recruiter_decisions(recruiter_id, created_at);

-- For decision type filtering
CREATE INDEX IF NOT EXISTS idx_recruiter_decisions_type_status 
ON recruiter_decisions(recruiter_id, decision_type, status, created_at);

-- ============================================================================
-- INTERVIEW_REQUESTS TABLE INDEXES
-- ============================================================================

-- For pending feedback queries (hot path)
CREATE INDEX IF NOT EXISTS idx_interview_requests_candidate_id 
ON interview_requests(candidate_id, interview_status);

CREATE INDEX IF NOT EXISTS idx_interview_requests_recruiter_id 
ON interview_requests(recruiter_id, interview_status);

-- For status filtering
CREATE INDEX IF NOT EXISTS idx_interview_requests_status 
ON interview_requests(interview_status, scheduled_end_time) 
WHERE interview_status IN ('accepted', 'scheduled', 'in-progress', 'awaiting-feedback');

-- ============================================================================
-- DOCVERIFY_DOCUMENTS TABLE INDEXES
-- ============================================================================

-- For verification status checks (hot path)
CREATE INDEX IF NOT EXISTS idx_docverify_documents_user_id 
ON docverify_documents(user_id, verification_status);

-- For verified documents lookup
CREATE INDEX IF NOT EXISTS idx_docverify_documents_verified 
ON docverify_documents(user_id) 
WHERE verification_status = 'verified';

-- ============================================================================
-- NOTES
-- ============================================================================

-- These indexes are for HOT PATHS only (frequently accessed queries)
-- Monitor index usage with:
-- SELECT * FROM pg_stat_user_indexes WHERE schemaname = 'public';

-- If an index is not being used, consider dropping it to reduce write overhead

