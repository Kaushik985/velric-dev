-- Migration: Create company_group_messages table for company-wide group chat
-- Purpose: Enable group messaging between all recruiters in the same company
-- Author: Claude Code
-- Date: 2026-02-28

-- Create company_group_messages table (group chat, not 1-to-1)
CREATE TABLE IF NOT EXISTS company_group_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  /* Company & Sender */
  company_code TEXT NOT NULL,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL, -- Denormalized for display
  sender_email TEXT NOT NULL, -- Denormalized for display
  
  /* Message Content */
  message TEXT NOT NULL,
  
  /* Metadata */
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  /* Constraints */
  CONSTRAINT company_group_messages_message_not_empty CHECK (LENGTH(TRIM(message)) > 0)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_company_group_messages_company ON company_group_messages(company_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_company_group_messages_sender ON company_group_messages(sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_company_group_messages_created ON company_group_messages(created_at DESC);

-- Add function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_company_group_messages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updated_at
CREATE TRIGGER trigger_update_company_group_messages_updated_at
  BEFORE UPDATE ON company_group_messages
  FOR EACH ROW
  EXECUTE PROCEDURE update_company_group_messages_updated_at();
