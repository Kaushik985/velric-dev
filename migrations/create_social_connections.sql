-- Create user_social_connections table for LinkedIn (and future social media integrations)
-- This table stores OAuth tokens and metadata for social media connections

CREATE TABLE IF NOT EXISTS user_social_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform VARCHAR(50) NOT NULL, -- 'linkedin', 'twitter', 'instagram'

  -- OAuth tokens
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_expires_at BIGINT,

  -- Platform-specific IDs
  platform_user_id TEXT NOT NULL,
  platform_username TEXT,
  platform_profile_url TEXT,

  -- Metadata
  scopes TEXT[], -- Array of granted scopes
  connected_at TIMESTAMP DEFAULT NOW(),
  last_used_at TIMESTAMP,
  is_active BOOLEAN DEFAULT TRUE,

  -- Constraints
  UNIQUE(user_id, platform),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_social_connections_user_platform
  ON user_social_connections(user_id, platform);

-- Index for active connections
CREATE INDEX IF NOT EXISTS idx_social_connections_active
  ON user_social_connections(user_id, platform, is_active)
  WHERE is_active = TRUE;

-- Enable Row Level Security
ALTER TABLE user_social_connections ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (for re-running migration)
DROP POLICY IF EXISTS "Users can view own social connections" ON user_social_connections;
DROP POLICY IF EXISTS "Users can insert own social connections" ON user_social_connections;
DROP POLICY IF EXISTS "Users can update own social connections" ON user_social_connections;
DROP POLICY IF EXISTS "Users can delete own social connections" ON user_social_connections;

-- RLS Policies
CREATE POLICY "Users can view own social connections"
  ON user_social_connections FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own social connections"
  ON user_social_connections FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own social connections"
  ON user_social_connections FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own social connections"
  ON user_social_connections FOR DELETE
  USING (auth.uid() = user_id);

-- Add comment for documentation
COMMENT ON TABLE user_social_connections IS 'Stores social media OAuth connections for users (LinkedIn, Twitter, Instagram, etc.)';
