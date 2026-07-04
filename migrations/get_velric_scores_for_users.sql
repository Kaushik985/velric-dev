-- Migration: Batch velric-score helper for the recruiter roles dashboard (P0 §1)
-- Purpose: Return the aggregated Velric score (V1 user_mission + V2 mission_submissions,
--          same math as get_candidates_aggregated) and completed-mission count for a
--          specific set of users in one call, so GET /api/recruiter/roles avoids
--          per-candidate score queries.
-- Date: 2026-07-04

CREATE OR REPLACE FUNCTION get_velric_scores_for_users(p_user_ids TEXT[])
RETURNS TABLE (
  user_id TEXT,
  velric_score DECIMAL(4,1),
  missions_completed INTEGER
)
LANGUAGE plpgsql
AS $fn$
BEGIN
  RETURN QUERY
  WITH
  v1_scores AS (
    SELECT um.user_id::text AS uid, um.velric_score::DECIMAL(4,1) AS score
    FROM user_mission um
    WHERE um.velric_score IS NOT NULL
      AND um.user_id::text = ANY(p_user_ids)
  ),
  v2_scores AS (
    SELECT mm.user_id::text AS uid, ms.final_score::DECIMAL(4,1) AS score
    FROM mutated_missions mm
    INNER JOIN LATERAL (
      SELECT final_score
      FROM mission_submissions
      WHERE mutated_mission_id = mm.id
        AND final_score IS NOT NULL
      ORDER BY attempt_number DESC
      LIMIT 1
    ) ms ON true
    WHERE mm.status IN ('passed', 'failed')
      AND mm.user_id::text = ANY(p_user_ids)
  ),
  all_scores AS (
    SELECT uid, score FROM v1_scores
    UNION ALL
    SELECT uid, score FROM v2_scores
  ),
  score_agg AS (
    SELECT uid,
           ROUND((SUM(score)::DECIMAL / COUNT(*)::DECIMAL)::NUMERIC, 1) AS avg_score
    FROM all_scores
    GROUP BY uid
  ),
  v1_completed AS (
    SELECT um.user_id::text AS uid, COUNT(*) AS cnt
    FROM user_mission um
    WHERE um.status IN ('completed', 'graded')
      AND um.user_id::text = ANY(p_user_ids)
    GROUP BY um.user_id::text
  ),
  v2_completed AS (
    SELECT mm.user_id::text AS uid, COUNT(*) AS cnt
    FROM mutated_missions mm
    WHERE mm.status IN ('passed', 'failed')
      AND mm.user_id::text = ANY(p_user_ids)
    GROUP BY mm.user_id::text
  )
  SELECT
    u.uid,
    COALESCE(s.avg_score, 0)::DECIMAL(4,1),
    (COALESCE(c1.cnt, 0) + COALESCE(c2.cnt, 0))::INTEGER
  FROM (SELECT DISTINCT unnest(p_user_ids) AS uid) u
  LEFT JOIN score_agg s ON s.uid = u.uid
  LEFT JOIN v1_completed c1 ON c1.uid = u.uid
  LEFT JOIN v2_completed c2 ON c2.uid = u.uid;
END;
$fn$;

COMMENT ON FUNCTION get_velric_scores_for_users IS
  'Batch Velric score + completed-mission count for a set of user ids; same aggregation math as get_candidates_aggregated.';
