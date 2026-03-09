-- Migration: Add category and language columns to mutated_missions
-- Description: Stores the blueprint's category and language on the mission
--              so the frontend can display correct values without JOIN
-- Author: Velric Team
-- Date: 2024-12-22

-- Add category column (frontend, backend, devops, etc.)
ALTER TABLE mutated_missions
ADD COLUMN IF NOT EXISTS category VARCHAR(50);

-- Add language column (JavaScript, Python, etc.)
ALTER TABLE mutated_missions
ADD COLUMN IF NOT EXISTS language VARCHAR(50);

-- Add indexes for filtering
CREATE INDEX IF NOT EXISTS idx_mutated_missions_category ON mutated_missions(category);
CREATE INDEX IF NOT EXISTS idx_mutated_missions_language ON mutated_missions(language);

-- Backfill existing missions from their blueprints
UPDATE mutated_missions mm
SET
    category = b.category,
    language = b.language
FROM blueprints b
WHERE mm.blueprint_id = b.id
AND (mm.category IS NULL OR mm.language IS NULL);

-- Add comments for documentation
COMMENT ON COLUMN mutated_missions.category IS 'Blueprint category: backend, frontend, devops, mobile, data';
COMMENT ON COLUMN mutated_missions.language IS 'Programming language: JavaScript, Python, Go, etc.';
