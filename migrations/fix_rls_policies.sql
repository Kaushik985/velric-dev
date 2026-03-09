-- Fix: Add service role policies for API access
-- Run this if you're getting "permission denied" errors

-- Allow service role to bypass RLS (for API endpoints)
-- This allows your API endpoints to read/write without RLS restrictions

-- Option 1: Disable RLS temporarily for testing (EASIEST FOR TESTING)
ALTER TABLE recruiter_access_codes DISABLE ROW LEVEL SECURITY;
ALTER TABLE recruiter_access_verifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE recruiter_access_attempts DISABLE ROW LEVEL SECURITY;

-- Option 2: Add policies for service role (RECOMMENDED FOR PRODUCTION)
-- Uncomment below if you want to use RLS policies instead

-- Drop existing policies if they exist
-- DROP POLICY IF EXISTS "Allow authenticated to read verifications" ON recruiter_access_verifications;
-- DROP POLICY IF EXISTS "Allow authenticated to insert verifications" ON recruiter_access_verifications;
-- DROP POLICY IF EXISTS "Allow authenticated to read attempts" ON recruiter_access_attempts;
-- DROP POLICY IF EXISTS "Allow authenticated to insert attempts" ON recruiter_access_attempts;
-- DROP POLICY IF EXISTS "Allow authenticated to read codes" ON recruiter_access_codes;
-- DROP POLICY IF EXISTS "Allow authenticated to update codes" ON recruiter_access_codes;

-- Create new policies
-- CREATE POLICY "Allow authenticated to read verifications" 
-- ON recruiter_access_verifications 
-- FOR SELECT 
-- TO authenticated
-- USING (true);

-- CREATE POLICY "Allow authenticated to insert verifications" 
-- ON recruiter_access_verifications 
-- FOR INSERT 
-- TO authenticated
-- WITH CHECK (true);

-- CREATE POLICY "Allow authenticated to read attempts" 
-- ON recruiter_access_attempts 
-- FOR SELECT 
-- TO authenticated
-- USING (true);

-- CREATE POLICY "Allow authenticated to insert attempts" 
-- ON recruiter_access_attempts 
-- FOR INSERT 
-- TO authenticated
-- WITH CHECK (true);

-- CREATE POLICY "Allow authenticated to read codes" 
-- ON recruiter_access_codes 
-- FOR SELECT 
-- TO authenticated
-- USING (is_active = true);

-- CREATE POLICY "Allow authenticated to update codes" 
-- ON recruiter_access_codes 
-- FOR UPDATE 
-- TO authenticated
-- USING (is_active = true)
-- WITH CHECK (is_active = true);
