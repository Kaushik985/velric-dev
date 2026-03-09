-- Migration: Add multi-task submission columns to user_mission table
-- These columns store individual task responses for non-technical missions
-- Task 1 uses the existing submission_text column
-- Tasks 2-4 use these new columns

-- Add task_two column for storing Task 2 response
ALTER TABLE user_mission 
ADD COLUMN IF NOT EXISTS task_two TEXT;

-- Add task_three column for storing Task 3 response
ALTER TABLE user_mission 
ADD COLUMN IF NOT EXISTS task_three TEXT;

-- Add task_four column for storing Task 4 response
ALTER TABLE user_mission 
ADD COLUMN IF NOT EXISTS task_four TEXT;

-- Add comments for documentation
COMMENT ON COLUMN user_mission.task_two IS 'Task 2 response text for non-technical missions';
COMMENT ON COLUMN user_mission.task_three IS 'Task 3 response text for non-technical missions';
COMMENT ON COLUMN user_mission.task_four IS 'Task 4 response text for non-technical missions';
