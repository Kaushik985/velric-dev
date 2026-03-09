-- migrations/add_zoom_oauth_to_users.sql
-- Add Zoom OAuth credential columns to users table for recruiter Zoom account integration

ALTER TABLE users ADD COLUMN IF NOT EXISTS zoom_access_token TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS zoom_refresh_token TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS zoom_token_expires_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS zoom_connected BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS zoom_user_id VARCHAR(255);

-- Add comment explaining the columns
COMMENT ON COLUMN users.zoom_access_token IS 'OAuth access token for recruiter''s Zoom account';
COMMENT ON COLUMN users.zoom_refresh_token IS 'OAuth refresh token to get new access tokens when expired';
COMMENT ON COLUMN users.zoom_token_expires_at IS 'Timestamp when zoom_access_token expires (typically 1 hour from issue)';
COMMENT ON COLUMN users.zoom_connected IS 'Flag indicating if recruiter has connected their Zoom account';
COMMENT ON COLUMN users.zoom_user_id IS 'Zoom user ID from Zoom OAuth response';

-- Optional: Create index on zoom_connected for faster queries
CREATE INDEX IF NOT EXISTS idx_users_zoom_connected ON users(zoom_connected);
