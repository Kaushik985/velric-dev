-- Create a PostgreSQL function to calculate velric score and filter users by score range
-- This function aggregates V1 and V2 mission scores to calculate average velric score
-- and returns user_ids that fall within the specified min/max score range

CREATE OR REPLACE FUNCTION get_users_by_velric_score_range(
  min_score DECIMAL DEFAULT 0,
  max_score DECIMAL DEFAULT 10
)
RETURNS TABLE (
  user_id TEXT,
  velric_score DECIMAL(4,1)
) 
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  WITH v1_scores AS (
    -- Get V1 mission scores (from user_mission table)
    SELECT 
      um.user_id,
      um.velric_score::DECIMAL(4,1) AS score
    FROM user_mission um
    WHERE um.velric_score IS NOT NULL
  ),
  v2_scores AS (
    -- Get V2 mission scores (latest submission per mission from mission_submissions)
    -- Use a subquery to get the latest submission per mission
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
    -- Combine V1 and V2 scores
    SELECT user_id, score FROM v1_scores
    UNION ALL
    SELECT user_id, score FROM v2_scores
  ),
  user_velric_scores AS (
    -- Calculate average velric score per user
    SELECT 
      user_id,
      CASE 
        WHEN COUNT(*) > 0 THEN ROUND((SUM(score)::DECIMAL / COUNT(*)::DECIMAL)::NUMERIC, 1)
        ELSE 0::DECIMAL(4,1)
      END AS velric_score
    FROM all_scores
    GROUP BY user_id
  )
  -- Filter by score range and return user_ids
  SELECT 
    uvs.user_id,
    uvs.velric_score
  FROM user_velric_scores uvs
  WHERE uvs.velric_score >= min_score
    AND uvs.velric_score <= max_score
  ORDER BY uvs.velric_score DESC;
END;
$$;

-- Create index to improve performance
CREATE INDEX IF NOT EXISTS idx_user_mission_velric_score ON user_mission(user_id, velric_score) WHERE velric_score IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_mission_submissions_final_score ON mission_submissions(mutated_mission_id, attempt_number DESC, final_score) WHERE final_score IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_mutated_missions_user_status ON mutated_missions(user_id, status) WHERE status IN ('passed', 'failed');

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_users_by_velric_score_range TO authenticated;
GRANT EXECUTE ON FUNCTION get_users_by_velric_score_range TO anon;
