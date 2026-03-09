# MSM Unify Company Attribution System

## Overview
A URL-based company attribution system that allows partners like MSM to share a branded link and track users who sign up through their referral.

## Implementation Summary

### 1. MSM Unify Redirect Page
**File**: [pages/msm-unify.tsx](pages/msm-unify.tsx)

- Creates a redirect page at `https://velric.ai/msm-unify`
- Checks if user is already logged in:
  - If logged in: Redirects to their respective dashboard
  - If not logged in: Redirects to `/signup?company=msm`
- The `company=msm` parameter is passed through the signup flow

### 2. Signup Flow Updates

**File**: [pages/signup.tsx](pages/signup.tsx)

Changes made:
- Added `company` state to capture URL parameter from query string
- Extracts `company` parameter from URL: `router.query.company`
- Passes `company` parameter to:
  - Google signup: Added to callback URL
  - Email/password signup: Sent in API request body

**File**: [pages/api/auth/signup.ts](pages/api/auth/signup.ts)

Changes made:
- Extracts `company` parameter from request body
- Adds `company` field to user record before insertion
- Only sets company if provided and not empty
- Logs company attribution for tracking

### 3. Login Flow Updates

**File**: [pages/login.tsx](pages/login.tsx)

Changes made:
- Added `company` state to capture URL parameter from query string
- Extracts `company` parameter from URL: `router.query.company`
- Passes `company` parameter to:
  - Google login: Added to callback URL
  - Email/password login: Sent in API request body

**File**: [pages/api/auth/login.ts](pages/api/auth/login.ts)

Changes made:
- Extracts `company` parameter from request body
- Updates user record with company if:
  - Company parameter is provided
  - User doesn't already have a company assigned
- Handles both OAuth and email/password login flows
- Includes error handling for missing company column (backwards compatible)

## How It Works

### User Flow
1. MSM shares link: `https://velric.ai/msm-unify`
2. User clicks link → redirected to signup with `?company=msm` parameter
3. User signs up (via email/password or Google)
4. Company field in `users` table is automatically set to `msm`
5. Company value is available for analytics and foreign key relationships

### URL Parameter Propagation
- `/msm-unify` → `/signup?company=msm` (or `/user-dashboard` if already logged in)
- Signup → `/auth/callback?mode=signup&company=msm` (for OAuth)
- Login → `/auth/callback?mode=login&company=msm` (for OAuth)

## Database Integration

The `company` column in the `users` table acts as a foreign key for:
- `survey_responses` - Track which company's user completed surveys
- `mutated_missions` - Associate custom missions with company users
- `mission_submissions` - Track submissions from company users
- `user_mission` - Link user missions to company context
- `missions` - Filter missions by company

## Future Enhancements

1. **Custom MSM URL**: Update the URL from `/msm-unify` to a custom vanity URL
2. **Company Analytics**: Add dashboard showing signup counts per company
3. **Multiple Company Support**: Extend system for multiple partner companies
4. **Company Settings**: Allow partners to customize landing pages, terms, etc.
5. **Attribution Tracking**: Create detailed analytics for each company's performance

## Testing

### Test signup with company parameter:
```
https://velric.ai/msm-unify
↓
Fill signup form and create account
↓
Verify in database: users.company = 'msm'
```

### Test login with existing company-affiliated user:
```
https://velric.ai/msm-unify
↓
Log in with email/password
↓
Redirects to dashboard (company field not updated if already set)
```

### Direct signup with company parameter:
```
https://velric.ai/signup?company=msm
↓
Create account
↓
users.company = 'msm'
```

## Notes

- Company assignment only happens on signup/login when the parameter is provided
- Existing users are not reassigned if they already have a company value
- The system is backwards compatible - missing company column won't break login/signup
- All company values are logged for auditing and analytics purposes
