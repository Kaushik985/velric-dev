-- Create a comprehensive PostgreSQL function to get candidates with all data aggregated
-- This function replaces multiple queries with a single aggregation query
-- Supports all filters: search, domain, score range, skill clusters, location, remote work, 
-- sponsorship, citizenship, experience, education, graduation year, seniority, availability

CREATE OR REPLACE FUNCTION get_candidates_aggregated(
  -- Search and basic filters
  search_term TEXT DEFAULT NULL,
  domain_filter TEXT DEFAULT NULL, -- comma-separated list
  min_score DECIMAL DEFAULT NULL,
  max_score DECIMAL DEFAULT NULL,
  
  -- Skill and specialization filters
  skill_clusters_filter TEXT DEFAULT NULL, -- comma-separated list
  specializations_filter TEXT DEFAULT NULL, -- comma-separated list
  
  -- Location and logistics filters
  location_filter TEXT DEFAULT NULL, -- comma-separated list
  remote_work_filter TEXT DEFAULT NULL, -- comma-separated list
  sponsorship_filter TEXT DEFAULT NULL, -- comma-separated list
  citizenship_filter TEXT DEFAULT NULL, -- comma-separated list
  
  -- Experience and education filters
  min_experience INTEGER DEFAULT NULL,
  max_experience INTEGER DEFAULT NULL,
  education_level_filter TEXT DEFAULT NULL, -- comma-separated list
  min_graduation_year INTEGER DEFAULT NULL,
  max_graduation_year INTEGER DEFAULT NULL,
  seniority_filter TEXT DEFAULT NULL, -- comma-separated list
  availability_filter TEXT DEFAULT NULL, -- comma-separated list
  
  -- Pagination
  page_limit INTEGER DEFAULT 10,
  page_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  -- User fields
  id TEXT,
  name TEXT,
  email TEXT,
  onboarded BOOLEAN,
  profile_complete BOOLEAN,
  profile_image TEXT,
  docverify_status TEXT,
  
  -- Calculated scores
  velric_score DECIMAL(4,1),
  missions_completed INTEGER,
  
  -- Survey data
  industry TEXT,
  mission_focus TEXT[],
  strength_areas TEXT[],
  experience_summary TEXT,
  education_level TEXT,
  learning_preference TEXT,
  logistics_preferences JSONB,
  interview_availability JSONB,
  
  -- Verification status
  is_user_verified BOOLEAN,
  docverify_status_display TEXT,
  
  -- Pagination metadata
  total_count BIGINT
) 
LANGUAGE plpgsql
AS $$
DECLARE
  v_total_count BIGINT;
BEGIN
  RETURN QUERY
  WITH 
  -- Calculate velric scores for all users (V1 + V2)
  v1_scores AS (
    SELECT 
      um.user_id,
      um.velric_score::DECIMAL(4,1) AS score
    FROM user_mission um
    WHERE um.velric_score IS NOT NULL
  ),
  v2_scores AS (
    SELECT 
      mm.user_id,
      ms.final_score::DECIMAL(4,1) AS score
    FROM mutated_missions mm
    INNER JOIN LATERAL (
      SELECT final_score, attempt_number
      FROM mission_submissions
      WHERE mutated_mission_id = mm.id
        AND final_score IS NOT NULL
      ORDER BY attempt_number DESC
      LIMIT 1
    ) ms ON true
    WHERE mm.status IN ('passed', 'failed')
  ),
  all_scores AS (
    SELECT user_id, score FROM v1_scores
    UNION ALL
    SELECT user_id, score FROM v2_scores
  ),
  user_velric_scores AS (
    SELECT 
      user_id,
      CASE 
        WHEN COUNT(*) > 0 THEN ROUND((SUM(score)::DECIMAL / COUNT(*)::DECIMAL)::NUMERIC, 1)
        ELSE 0::DECIMAL(4,1)
      END AS velric_score
    FROM all_scores
    GROUP BY user_id
  ),
  
  -- Count completed missions (V1 + V2)
  v1_completed AS (
    SELECT 
      user_id,
      COUNT(*) AS count
    FROM user_mission
    WHERE status IN ('completed', 'graded')
    GROUP BY user_id
  ),
  v2_completed AS (
    SELECT 
      user_id,
      COUNT(*) AS count
    FROM mutated_missions
    WHERE status IN ('passed', 'failed')
    GROUP BY user_id
  ),
  missions_completed_counts AS (
    SELECT 
      COALESCE(v1.user_id, v2.user_id) AS user_id,
      COALESCE(v1.count, 0) + COALESCE(v2.count, 0) AS missions_completed
    FROM v1_completed v1
    FULL OUTER JOIN v2_completed v2 ON v1.user_id = v2.user_id
  ),
  
  -- Get DocVerify verification status
  docverify_verified AS (
    SELECT DISTINCT user_id
    FROM docverify_documents
    WHERE verification_status = 'verified'
  ),
  
  -- Main candidate data with all joins
  candidate_data AS (
    SELECT 
      u.id,
      u.name,
      u.email,
      u.onboarded,
      u.profile_complete,
      u.profile_image,
      u.docverify_status,
      
      -- Velric score (default to 0 if no missions)
      COALESCE(uvs.velric_score, 0::DECIMAL(4,1)) AS velric_score,
      
      -- Missions completed (default to 0)
      COALESCE(mcc.missions_completed, 0) AS missions_completed,
      
      -- Survey data
      sr.industry,
      sr.mission_focus,
      sr.strength_areas,
      sr.experience_summary,
      sr.education_level,
      sr.learning_preference,
      sr.logistics_preferences,
      sr.interview_availability,
      
      -- Verification status
      CASE 
        WHEN dv.user_id IS NOT NULL OR u.docverify_status = 'completed' THEN true
        ELSE false
      END AS is_user_verified,
      
      CASE 
        WHEN dv.user_id IS NOT NULL OR u.docverify_status = 'completed' THEN 'Verified'
        WHEN u.docverify_status IN ('flagged', 'suspicious') THEN 'Flagged'
        WHEN u.docverify_status IN ('in_progress', 'pending') THEN 'Pending'
        ELSE NULL
      END AS docverify_status_display
      
    FROM users u
    LEFT JOIN user_velric_scores uvs ON u.id = uvs.user_id
    LEFT JOIN missions_completed_counts mcc ON u.id = mcc.user_id
    LEFT JOIN survey_responses sr ON u.id = sr.user_id
    LEFT JOIN docverify_verified dv ON u.id = dv.user_id
    WHERE u.is_recruiter = false
  ),
  
  -- Apply filters
  filtered_candidates AS (
    SELECT *
    FROM candidate_data cd
    WHERE 
      -- Search filter (name, email, domain, industry, skills, experience)
      (search_term IS NULL OR search_term = '' OR
        LOWER(cd.name) LIKE '%' || LOWER(search_term) || '%' OR
        LOWER(cd.email) LIKE '%' || LOWER(search_term) || '%' OR
        LOWER(cd.industry) LIKE '%' || LOWER(search_term) || '%' OR
        (cd.mission_focus IS NOT NULL AND EXISTS (
          SELECT 1 FROM unnest(cd.mission_focus) mf 
          WHERE LOWER(mf) LIKE '%' || LOWER(search_term) || '%'
        )) OR
        (cd.experience_summary IS NOT NULL AND LOWER(cd.experience_summary) LIKE '%' || LOWER(search_term) || '%')
      )
      
      -- Domain filter (industry or mission_focus)
      AND (domain_filter IS NULL OR domain_filter = '' OR domain_filter = 'All' OR
        EXISTS (
          SELECT 1 FROM unnest(string_to_array(domain_filter, ',')) df
          WHERE 
            LOWER(TRIM(df)) = LOWER(cd.industry) OR
            (cd.mission_focus IS NOT NULL AND EXISTS (
              SELECT 1 FROM unnest(cd.mission_focus) mf 
              WHERE LOWER(mf) = LOWER(TRIM(df))
            ))
        )
      )
      
      -- Score range filter
      AND (min_score IS NULL OR cd.velric_score >= min_score)
      AND (max_score IS NULL OR cd.velric_score <= max_score)
      
      -- Skill clusters filter (check in experience_summary or strength_areas)
      AND (skill_clusters_filter IS NULL OR skill_clusters_filter = '' OR
        EXISTS (
          SELECT 1 FROM unnest(string_to_array(skill_clusters_filter, ',')) scf
          WHERE 
            (cd.experience_summary IS NOT NULL AND LOWER(cd.experience_summary) LIKE '%' || LOWER(TRIM(scf)) || '%') OR
            (cd.strength_areas IS NOT NULL AND EXISTS (
              SELECT 1 FROM unnest(cd.strength_areas) sa 
              WHERE LOWER(sa) LIKE '%' || LOWER(TRIM(scf)) || '%'
            ))
        )
      )
      
      -- Specializations filter (mission_focus)
      AND (specializations_filter IS NULL OR specializations_filter = '' OR
        (cd.mission_focus IS NOT NULL AND EXISTS (
          SELECT 1 FROM unnest(string_to_array(specializations_filter, ',')) sf
          WHERE EXISTS (
            SELECT 1 FROM unnest(cd.mission_focus) mf 
            WHERE LOWER(mf) LIKE '%' || LOWER(TRIM(sf)) || '%'
          )
        ))
      )
      
      -- Location filter (logistics_preferences.current_region)
      AND (location_filter IS NULL OR location_filter = '' OR
        EXISTS (
          SELECT 1 FROM unnest(string_to_array(location_filter, ',')) lf
          WHERE 
            (cd.logistics_preferences->>'current_region' IS NOT NULL AND 
             LOWER(cd.logistics_preferences->>'current_region') LIKE '%' || LOWER(TRIM(lf)) || '%')
        )
      )
      
      -- Remote work filter
      AND (remote_work_filter IS NULL OR remote_work_filter = '' OR
        EXISTS (
          SELECT 1 FROM unnest(string_to_array(remote_work_filter, ',')) rwf
          WHERE cd.logistics_preferences->>'remote_work_international' = TRIM(rwf)
        )
      )
      
      -- Sponsorship filter
      AND (sponsorship_filter IS NULL OR sponsorship_filter = '' OR
        EXISTS (
          SELECT 1 FROM unnest(string_to_array(sponsorship_filter, ',')) sf
          WHERE cd.logistics_preferences->>'sponsorship_consideration' = TRIM(sf)
        )
      )
      
      -- Citizenship filter (legal_work_regions)
      AND (citizenship_filter IS NULL OR citizenship_filter = '' OR
        EXISTS (
          SELECT 1 FROM unnest(string_to_array(citizenship_filter, ',')) cf
          WHERE 
            cd.logistics_preferences->'legal_work_regions' IS NOT NULL AND
            EXISTS (
              SELECT 1 FROM jsonb_array_elements_text(cd.logistics_preferences->'legal_work_regions') lwr
              WHERE LOWER(lwr) LIKE '%' || LOWER(TRIM(cf)) || '%'
            )
        )
      )
      
      -- Experience filter (extract years from experience_summary - simplified)
      -- If no experience found in text, include the candidate (don't filter out)
      AND (min_experience IS NULL OR 
        cd.experience_summary IS NULL OR
        CASE 
          WHEN regexp_match(LOWER(cd.experience_summary), '(\d+)\+?\s*(?:year|yr)') IS NULL THEN true
          ELSE (regexp_match(LOWER(cd.experience_summary), '(\d+)\+?\s*(?:year|yr)'))[1]::INTEGER >= min_experience
        END)
      AND (max_experience IS NULL OR 
        cd.experience_summary IS NULL OR
        CASE 
          WHEN regexp_match(LOWER(cd.experience_summary), '(\d+)\+?\s*(?:year|yr)') IS NULL THEN true
          ELSE (regexp_match(LOWER(cd.experience_summary), '(\d+)\+?\s*(?:year|yr)'))[1]::INTEGER <= max_experience
        END)
      
      -- Education level filter
      AND (education_level_filter IS NULL OR education_level_filter = '' OR
        EXISTS (
          SELECT 1 FROM unnest(string_to_array(education_level_filter, ',')) elf
          WHERE cd.education_level = TRIM(elf)
        )
      )
      
      -- Graduation year filter (extract from experience_summary - simplified)
      AND (min_graduation_year IS NULL OR 
        (cd.experience_summary IS NULL) OR
        (cd.experience_summary IS NOT NULL AND 
         EXISTS (
           SELECT 1 FROM regexp_matches(cd.experience_summary, '\b(19|20)\d{2}\b', 'g') matches
           WHERE matches[1]::INTEGER >= min_graduation_year
         )))
      AND (max_graduation_year IS NULL OR 
        (cd.experience_summary IS NULL) OR
        (cd.experience_summary IS NOT NULL AND 
         NOT EXISTS (
           SELECT 1 FROM regexp_matches(cd.experience_summary, '\b(19|20)\d{2}\b', 'g') matches
           WHERE matches[1]::INTEGER > max_graduation_year
         )))
      
      -- Availability filter (check if interview_availability has timeSlots)
      AND (availability_filter IS NULL OR availability_filter = '' OR
        (cd.interview_availability IS NOT NULL AND 
         cd.interview_availability->'timeSlots' IS NOT NULL AND
         jsonb_array_length(cd.interview_availability->'timeSlots') > 0))
  ),
  
  -- Get total count before pagination
  total_count_cte AS (
    SELECT COUNT(*) AS total_count
    FROM filtered_candidates
  )
  
  -- Return paginated results with total count
  SELECT 
    fc.id,
    fc.name,
    fc.email,
    fc.onboarded,
    fc.profile_complete,
    fc.profile_image,
    fc.docverify_status,
    fc.velric_score,
    fc.missions_completed,
    fc.industry,
    fc.mission_focus,
    fc.strength_areas,
    fc.experience_summary,
    fc.education_level,
    fc.learning_preference,
    fc.logistics_preferences,
    fc.interview_availability,
    fc.is_user_verified,
    fc.docverify_status_display,
    tc.total_count
  FROM filtered_candidates fc
  CROSS JOIN total_count_cte tc
  ORDER BY fc.velric_score DESC, fc.name ASC
  LIMIT page_limit
  OFFSET page_offset;
END;
$$;

-- Create indexes to improve performance
CREATE INDEX IF NOT EXISTS idx_users_is_recruiter ON users(is_recruiter) WHERE is_recruiter = false;
CREATE INDEX IF NOT EXISTS idx_survey_responses_user_id ON survey_responses(user_id);
CREATE INDEX IF NOT EXISTS idx_user_mission_user_status ON user_mission(user_id, status);
CREATE INDEX IF NOT EXISTS idx_mutated_missions_user_status ON mutated_missions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_docverify_documents_user_status ON docverify_documents(user_id, verification_status);

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_candidates_aggregated TO authenticated;
GRANT EXECUTE ON FUNCTION get_candidates_aggregated TO anon;
