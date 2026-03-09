-- Migration: Add type and language columns to missions table
-- This migration adds support for distinguishing technical vs non-technical missions
-- and storing the programming language for technical missions

-- Add type column to store mission type ('technical' or 'non-technical')
ALTER TABLE missions
ADD COLUMN IF NOT EXISTS type VARCHAR(50) CHECK (type IN ('technical', 'non-technical'));

-- Add language column to store the primary programming language for technical missions
ALTER TABLE missions
ADD COLUMN IF NOT EXISTS language VARCHAR(50);

-- Create index on type for faster filtering
CREATE INDEX IF NOT EXISTS idx_missions_type 
ON missions(type);

-- Create index on language for faster filtering
CREATE INDEX IF NOT EXISTS idx_missions_language 
ON missions(language);

-- Add comments to document the columns
COMMENT ON COLUMN missions.type IS 'Mission type: technical (requires code editor) or non-technical (text input only)';
COMMENT ON COLUMN missions.language IS 'Primary programming language for technical missions (e.g., python, javascript, java, typescript, etc.)';

