-- Migration: Create users table with TEXT id (compatible with existing app)
-- This fixes the foreign key constraint error in recruiter_access_verifications

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create users table with TEXT id to match application's user ID format
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255),
    is_recruiter BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);
CREATE INDEX IF NOT EXISTS idx_users_is_recruiter ON users(is_recruiter);

-- Create updated_at trigger function if it doesn't exist
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at column
DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Add comment for documentation
COMMENT ON TABLE users IS 'Application users - supports both regular users and recruiters';
COMMENT ON COLUMN users.id IS 'User ID as TEXT to support various ID formats (e.g., test-recruiter-001, user_123)';
COMMENT ON COLUMN users.is_recruiter IS 'Flag to identify recruiter accounts';

-- Insert a test recruiter user for development
INSERT INTO users (id, email, name, is_recruiter) 
VALUES ('test-recruiter-001', 'recruiter@test.com', 'Test Recruiter', true)
ON CONFLICT (id) DO NOTHING;
