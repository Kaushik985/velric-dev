-- Migration: Add zoom_meeting_id to interview_requests table
-- Purpose: Store Zoom meeting ID for updating/cancelling meetings
-- Date: 2026-02-26

ALTER TABLE interview_requests
  ADD COLUMN IF NOT EXISTS zoom_meeting_id VARCHAR(255);

-- Add index for quick lookups
CREATE INDEX IF NOT EXISTS idx_interview_requests_zoom_meeting_id 
  ON interview_requests(zoom_meeting_id) 
  WHERE zoom_meeting_id IS NOT NULL;

-- Add comment for documentation
COMMENT ON COLUMN interview_requests.zoom_meeting_id IS 'Zoom meeting ID for updating/deleting the meeting';
