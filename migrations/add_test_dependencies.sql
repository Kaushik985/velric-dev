-- Migration: Add test_dependencies column to blueprints and mutated_missions
-- Description: Adds support for blueprint-specific test dependencies
-- Date: 2024-12-19
-- Run this after the initial V2 schema migration

-- Add test_dependencies to blueprints table
ALTER TABLE blueprints
ADD COLUMN IF NOT EXISTS test_dependencies JSONB DEFAULT '{}'::jsonb;

-- Add test_dependencies to mutated_missions table
ALTER TABLE mutated_missions
ADD COLUMN IF NOT EXISTS test_dependencies JSONB DEFAULT '{}'::jsonb;

-- Add comment for documentation
COMMENT ON COLUMN blueprints.test_dependencies IS 'JSON object of npm package dependencies needed to run tests, e.g., {"react": "^18.2.0"}';
COMMENT ON COLUMN mutated_missions.test_dependencies IS 'JSON object of npm package dependencies needed to run tests, copied from blueprint';
