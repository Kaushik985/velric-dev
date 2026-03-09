-- Migration: Add Row Level Security (RLS) policies for user_mission table
-- This migration enables RLS and creates policies to allow users to manage their own submissions

-- Enable Row Level Security on user_mission table
ALTER TABLE user_mission ENABLE ROW LEVEL SECURITY;

-- Policy: Allow users to INSERT their own submissions
-- Users can only insert rows where user_id matches their authenticated user ID
CREATE POLICY "Users can insert their own submissions"
ON user_mission
FOR INSERT
TO authenticated
WITH CHECK (auth.uid()::text = user_id::text);

-- Policy: Allow users to UPDATE their own submissions
-- Users can only update rows where user_id matches their authenticated user ID
CREATE POLICY "Users can update their own submissions"
ON user_mission
FOR UPDATE
TO authenticated
USING (auth.uid()::text = user_id::text)
WITH CHECK (auth.uid()::text = user_id::text);

-- Policy: Allow users to SELECT their own submissions
-- Users can only view rows where user_id matches their authenticated user ID
CREATE POLICY "Users can view their own submissions"
ON user_mission
FOR SELECT
TO authenticated
USING (auth.uid()::text = user_id::text);

-- Policy: Allow service role to perform all operations
-- Service role automatically bypasses RLS, but this policy ensures explicit access
-- Note: Service role operations bypass RLS by default, but this is here for clarity
CREATE POLICY "Service role has full access"
ON user_mission
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Note: If your application uses a custom authentication system (not Supabase Auth),
-- you may need to either:
-- 1. Use the service role key for backend operations (recommended)
-- 2. Create a function that validates user_id and use it in policies
-- 3. Temporarily disable RLS for development (NOT recommended for production)
--
-- To use service role key, update your Supabase client creation:
-- const supabase = createClient(url, serviceRoleKey, { auth: { persistSession: false } });

