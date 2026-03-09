-- migrations/add_headshot_to_survey.sql
-- Adds headshot column to survey_responses_new table and creates storage bucket

-- Add headshot column to store headshot file information
ALTER TABLE public.survey_responses_new 
ADD COLUMN IF NOT EXISTS headshot JSONB;

-- Comment on the column
COMMENT ON COLUMN public.survey_responses_new.headshot IS 'Stores headshot image information including file name and URL';

-- Create storage bucket for portfolio uploads (if it doesn't exist)
-- This bucket will store both resumes and headshots
INSERT INTO storage.buckets (id, name, public)
VALUES ('portfolio_uploads', 'portfolio_uploads', true)
ON CONFLICT (id) DO NOTHING;

-- Note: Storage policies need to be created through Supabase Dashboard
-- Go to Storage > portfolio_uploads > Policies
-- Or use the Supabase Dashboard SQL Editor to create policies manually
