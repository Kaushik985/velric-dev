-- Migration: Add timer tracking to missions
-- This adds time_limit and deadline tracking to user_missions table

-- Add time_limit_minutes to missions table (how long users have to complete)
ALTER TABLE missions
ADD COLUMN IF NOT EXISTS time_limit_minutes INTEGER DEFAULT 60;

-- Add deadline tracking to user_mission table
ALTER TABLE user_mission
ADD COLUMN IF NOT EXISTS deadline TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS time_expired BOOLEAN DEFAULT false;

-- Create index for efficient queries on expired missions
CREATE INDEX IF NOT EXISTS idx_user_mission_deadline 
ON user_mission(deadline) WHERE deadline IS NOT NULL AND status = 'in_progress';

CREATE INDEX IF NOT EXISTS idx_user_mission_time_expired 
ON user_mission(time_expired) WHERE time_expired = false;

-- Add comments for documentation
COMMENT ON COLUMN missions.time_limit_minutes IS 'Time limit in minutes for completing this mission';
COMMENT ON COLUMN user_mission.deadline IS 'Timestamp when the mission time expires (set when mission starts)';
COMMENT ON COLUMN user_mission.time_expired IS 'Flag indicating if the mission time has expired';

-- Update existing missions with default time limits based on difficulty
UPDATE missions 
SET time_limit_minutes = CASE 
    WHEN difficulty = 'Beginner' THEN 30
    WHEN difficulty = 'Intermediate' THEN 60
    WHEN difficulty = 'Advanced' THEN 120
    ELSE 60
END
WHERE time_limit_minutes IS NULL;
