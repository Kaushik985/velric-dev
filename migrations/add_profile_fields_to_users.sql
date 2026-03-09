-- Migration: Add location, timezone, and position preferences to users table
-- Purpose: Enhance user profiles with location data and work preferences
-- Author: Claude Code
-- Date: 2026-01-08

-- Add location field
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS location TEXT;

-- Add timezone field
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS timezone TEXT;

-- Add position preferences as array
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS position_preferences TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Create index for location-based searches
CREATE INDEX IF NOT EXISTS idx_users_location ON users(location) WHERE location IS NOT NULL;

-- Add comments for documentation
COMMENT ON COLUMN users.location IS 'User location (city, country format): e.g., "Manchester, UK"';
COMMENT ON COLUMN users.timezone IS 'User timezone: e.g., "UTC+1 (BST)", "America/New_York"';
COMMENT ON COLUMN users.position_preferences IS 'Array of position preferences: ["remote", "hybrid", "on-site", "full-time", "part-time", "contract"]';
