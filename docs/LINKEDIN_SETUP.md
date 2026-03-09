# LinkedIn Auto-Upload Integration Setup Guide

This guide will help you set up the LinkedIn Auto-Upload Integration for Velric Wrapped.

## Overview

The LinkedIn integration allows users to automatically post their Velric Wrapped slides to LinkedIn with a single click, without manually downloading and uploading images.

## Features

- ✅ OAuth 2.0 authentication with LinkedIn
- ✅ Automatic image upload to LinkedIn
- ✅ Post creation with custom text
- ✅ Secure token storage in database
- ✅ Works on all desktop browsers (Arc, Chrome, Safari, Firefox)
- ✅ Fallback to existing Web Share API on mobile

## Prerequisites

1. A LinkedIn account
2. Access to LinkedIn Developer Portal
3. A company page on LinkedIn (required for creating apps)
4. Database access to run migrations

## Step 1: Create LinkedIn Developer App

### 1.1 Go to LinkedIn Developer Portal

Visit: https://www.linkedin.com/developers/apps

### 1.2 Create New App

Click "Create app" and fill in the following details:

- **App name**: Velric (or your preferred name)
- **LinkedIn Page**: Select your company page
  - If you don't have one, create it at: https://www.linkedin.com/company/setup/new/
- **App logo**: Upload Velric logo
- **Legal agreement**: Accept LinkedIn's API Terms of Use

### 1.3 Get App Credentials

After creating the app, go to the "Auth" tab:

1. Copy your **Client ID**
2. Copy your **Client Secret**
3. Save these for the next step

## Step 2: Configure OAuth Settings

### 2.1 Request API Products

In your LinkedIn app settings, go to the "Products" tab:

1. Request access to **"Share on LinkedIn"**
2. Request access to **"Sign In with LinkedIn using OpenID Connect"**
3. Wait for approval (usually instant for "Sign In with LinkedIn")

### 2.2 Add Redirect URLs

Go to the "Auth" tab and add the following redirect URLs:

**For development:**
```
http://localhost:3000/api/linkedin/auth/callback
```

**For production:**
```
https://velric.ai/api/linkedin/auth/callback
```

### 2.3 Configure OAuth Scopes

The app will request these scopes automatically:
- `openid` - OpenID Connect authentication
- `profile` - Read user profile
- `email` - Read email address
- `w_member_social` - Post on behalf of user

## Step 3: Update Environment Variables

### 3.1 Add to .env.local

Add the following environment variables to your `.env.local` file:

```bash
# LinkedIn OAuth Configuration
LINKEDIN_CLIENT_ID=your_client_id_from_step_1
LINKEDIN_CLIENT_SECRET=your_client_secret_from_step_1
LINKEDIN_REDIRECT_URI=http://localhost:3000/api/linkedin/auth/callback
```

### 3.2 For Production

Update the redirect URI for production:

```bash
LINKEDIN_REDIRECT_URI=https://velric.ai/api/linkedin/auth/callback
```

## Step 4: Run Database Migration

### 4.1 Execute Migration

Run the following SQL migration in your Supabase dashboard or via CLI:

```bash
psql -h your-supabase-host -U postgres -d postgres -f migrations/create_social_connections.sql
```

Or copy and paste the contents of `migrations/create_social_connections.sql` into the Supabase SQL editor.

### 4.2 Verify Migration

Check that the `user_social_connections` table was created:

```sql
SELECT * FROM user_social_connections LIMIT 1;
```

## Step 5: Test the Integration

### 5.1 Start Development Server

```bash
npm run dev
```

### 5.2 Test OAuth Flow

1. Go to http://localhost:3000/wrapped (or use `?demo=true` for demo mode)
2. Click the "SHARE" button
3. Click "Connect LinkedIn"
4. You should be redirected to LinkedIn
5. Authorize the app
6. You should be redirected back to the wrapped page
7. You should see "LinkedIn connected!" message

### 5.3 Test Sharing

1. Click "SHARE" button again
2. Click "Share to LinkedIn"
3. Wait for the image to be captured and uploaded
4. You should see a success message with a link to the post
5. Click the link to view your post on LinkedIn

## Step 6: Production Deployment

### 6.1 Update Environment Variables

In your production environment, set:

```bash
LINKEDIN_REDIRECT_URI=https://velric.ai/api/linkedin/auth/callback
```

### 6.2 Update LinkedIn App Settings

In the LinkedIn Developer Portal:

1. Go to your app's "Auth" tab
2. Ensure the production redirect URL is added
3. Verify the app is not in "Development" mode

### 6.3 Deploy

Deploy your application with the updated environment variables.

## Troubleshooting

### Error: "LinkedIn not connected"

**Solution**: The user needs to connect their LinkedIn account first. Click "Connect LinkedIn" in the share menu.

### Error: "LinkedIn token expired"

**Solution**: LinkedIn access tokens expire after 60 days. The user needs to reconnect their LinkedIn account.

### Error: "State mismatch"

**Solution**: This is a CSRF protection error. Clear cookies and try again. Ensure your redirect URI matches exactly.

### Error: "Image too large"

**Solution**: LinkedIn has a 5MB image size limit. The captured image is too large. Try reducing the viewport size or image quality.

### Error: "Missing LinkedIn OAuth configuration"

**Solution**: Ensure all environment variables are set correctly:
- `LINKEDIN_CLIENT_ID`
- `LINKEDIN_CLIENT_SECRET`
- `LINKEDIN_REDIRECT_URI`

### OAuth redirect not working

**Solution**:
1. Verify redirect URI in LinkedIn app matches your environment variable
2. Ensure no trailing slashes in URLs
3. Check that the app has the correct products enabled

## API Documentation

### Endpoints

#### GET /api/linkedin/auth/start
Initiates LinkedIn OAuth flow. Returns authorization URL.

**Authentication**: Required (Bearer token)

**Response**:
```json
{
  "success": true,
  "authUrl": "https://www.linkedin.com/oauth/v2/authorization?..."
}
```

#### GET /api/linkedin/auth/callback
OAuth callback endpoint. Handles authorization code exchange.

**Query Parameters**:
- `code`: Authorization code from LinkedIn
- `state`: CSRF protection token

**Response**: Redirects to `/wrapped?linkedin_connected=true`

#### GET /api/linkedin/status
Check if user has connected LinkedIn.

**Authentication**: Required (Bearer token)

**Response**:
```json
{
  "success": true,
  "connected": true,
  "username": "John Doe",
  "profileUrl": "https://www.linkedin.com/in/...",
  "connectedAt": "2024-01-01T00:00:00.000Z"
}
```

#### POST /api/linkedin/share
Share image to LinkedIn.

**Authentication**: Required (Bearer token)

**Request Body**:
```json
{
  "image": "data:image/png;base64,...",
  "text": "Check out my Velric Wrapped 2026! 🎉"
}
```

**Response**:
```json
{
  "success": true,
  "postId": "urn:li:share:7123456789",
  "postUrl": "https://www.linkedin.com/feed/update/..."
}
```

#### POST /api/linkedin/disconnect
Disconnect LinkedIn account.

**Authentication**: Required (Bearer token)

**Response**:
```json
{
  "success": true,
  "message": "LinkedIn disconnected successfully"
}
```

## Security Considerations

1. **Token Storage**: Access tokens are stored encrypted in the database
2. **CSRF Protection**: State parameter validates OAuth callback
3. **Token Expiry**: Tokens are checked for expiration before use
4. **HTTPS Only**: OAuth redirects only work with HTTPS in production
5. **Rate Limiting**: Consider adding rate limits to prevent abuse

## Cost Analysis

- **LinkedIn API**: Completely FREE with no usage limits
- **Infrastructure**: No additional costs (uses existing Next.js API routes)
- **Storage**: Minimal database storage for tokens and metadata

## Support

If you encounter issues:

1. Check the console logs for detailed error messages
2. Verify environment variables are set correctly
3. Ensure database migration was successful
4. Check LinkedIn Developer Portal for app status
5. Review the [LinkedIn API Documentation](https://learn.microsoft.com/en-us/linkedin/)

## Next Steps

After setting up LinkedIn integration, consider:

1. Adding rate limiting to prevent abuse
2. Creating a settings page for managing social connections
3. Adding analytics to track share metrics
4. Implementing similar integrations for Twitter/Instagram
5. Adding custom share text templates

## Resources

- [LinkedIn Developer Portal](https://www.linkedin.com/developers/)
- [LinkedIn OAuth 2.0 Documentation](https://learn.microsoft.com/en-us/linkedin/shared/authentication/authentication)
- [LinkedIn Posts API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api)
- [LinkedIn Share on LinkedIn](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/share-on-linkedin)
