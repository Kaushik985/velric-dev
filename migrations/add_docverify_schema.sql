-- Migration: Add DocVerify document verification support
-- Adds columns to users table for DocVerify status and data

-- Add DocVerify status column to users table
ALTER TABLE users
ADD COLUMN IF NOT EXISTS docverify_status VARCHAR(50) DEFAULT 'not_started' 
  CHECK (docverify_status IN ('not_started', 'skipped', 'in_progress', 'completed', 'flagged'));

-- Add DocVerify data column (JSONB for flexible document storage)
ALTER TABLE users
ADD COLUMN IF NOT EXISTS docverify_data JSONB DEFAULT '{}'::jsonb;

-- Create index for efficient queries on DocVerify status
CREATE INDEX IF NOT EXISTS idx_users_docverify_status 
ON users(docverify_status) 
WHERE docverify_status IS NOT NULL;

-- Add comments for documentation
COMMENT ON COLUMN users.docverify_status IS 'Document verification status: not_started, skipped, in_progress, completed, flagged';
COMMENT ON COLUMN users.docverify_data IS 'JSONB field storing document metadata, uploads, and AI verification results';

-- Example docverify_data structure:
-- {
--   "documents": [
--     {
--       "id": "doc_1234567890_abc123",
--       "type": "academic",
--       "filename": "transcript.pdf",
--       "uploadedAt": "2024-01-01T00:00:00Z",
--       "verificationStatus": "pending",
--       "aiResult": {
--         "confidence": 0.95,
--         "result": "likely_genuine",
--         "explanation": "Document appears authentic based on AI analysis"
--       }
--     }
--   ],
--   "lastUpdated": "2024-01-01T00:00:00Z",
--   "skippedAt": null
-- }

