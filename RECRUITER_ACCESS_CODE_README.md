# Recruiter Access-Code Lockdown Feature

## 📋 Overview

This feature adds a 6-digit access code verification system for recruiters. After signing up via Google, recruiters must enter a valid access code before they can access the recruiter dashboard and related features.

## 🎯 Features

- ✅ **6-Digit Numeric Input** - Beautiful, user-friendly input with auto-focus and paste support
- ✅ **Backend Validation** - Secure validation via Supabase database
- ✅ **Rate Limiting** - Max 5 attempts per 15 minutes to prevent brute force
- ✅ **Audit Logging** - All verification attempts are logged for security
- ✅ **Persistent Verification** - Once verified, recruiters stay verified across sessions
- ✅ **Route Protection** - All recruiter routes are protected with the access code guard
- ✅ **Error States** - Clear feedback for invalid codes, rate limiting, and other errors

---

## 🗄️ Database Schema

### Tables Created

#### 1. `recruiter_access_codes`
Stores valid access codes with expiration and usage limits.

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `code` | VARCHAR(6) | 6-digit numeric code (unique) |
| `description` | TEXT | Description of the code |
| `is_active` | BOOLEAN | Whether the code is active |
| `max_uses` | INTEGER | Maximum uses (NULL = unlimited) |
| `current_uses` | INTEGER | Current usage count |
| `expires_at` | TIMESTAMP | Expiration date (NULL = never) |
| `created_at` | TIMESTAMP | Creation timestamp |

#### 2. `recruiter_access_verifications`
Tracks which recruiters have been verified.

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `user_id` | UUID | Reference to users table (unique) |
| `access_code_id` | UUID | Reference to access code used |
| `verified_at` | TIMESTAMP | Verification timestamp |
| `ip_address` | INET | IP address of verification |
| `user_agent` | TEXT | Browser user agent |

#### 3. `recruiter_access_attempts`
Audit log of all verification attempts.

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `user_id` | UUID | Reference to users table |
| `code_entered` | VARCHAR(6) | Code that was entered |
| `success` | BOOLEAN | Whether attempt was successful |
| `ip_address` | INET | IP address of attempt |
| `user_agent` | TEXT | Browser user agent |
| `attempted_at` | TIMESTAMP | Attempt timestamp |

---

## 🚀 Setup Instructions

### 1. Run Database Migrations

Execute the following SQL files in your Supabase SQL editor:

```bash
# 1. Create tables
migrations/create_recruiter_access_tables.sql

# 2. Seed initial access codes
migrations/seed_recruiter_access_codes.sql
```

### 2. Default Access Codes

After running the seed migration, the following codes will be available:

| Code | Description | Max Uses | Expires |
|------|-------------|----------|---------|
| `123456` | Primary access code | Unlimited | Never |
| `999888` | Backup access code | Unlimited | Never |
| `777666` | Temporary code | 100 | 30 days |

> ⚠️ **Important**: Change these codes in production!

### 3. Verify Installation

1. Sign up as a recruiter via Google OAuth
2. You should be redirected to `/recruiter/access-code`
3. Enter one of the access codes above
4. You should be redirected to the recruiter dashboard

---

## 📁 Files Created

### Database
- `migrations/create_recruiter_access_tables.sql` - Table creation
- `migrations/seed_recruiter_access_codes.sql` - Initial data

### Backend APIs
- `pages/api/recruiter/verify-access-code.ts` - Verification endpoint
- `pages/api/recruiter/check-verification.ts` - Status check endpoint

### Frontend Components
- `components/recruiter/AccessCodeInput.tsx` - 6-digit input component
- `components/recruiter/AccessCodeGuard.tsx` - Route protection wrapper
- `pages/recruiter/access-code.tsx` - Access code verification page

### Modified Files
- `pages/recruiter-dashboard.tsx` - Added AccessCodeGuard
- `pages/recruiter/candidates.tsx` - Added AccessCodeGuard
- `pages/recruiter/inbox.tsx` - Added AccessCodeGuard

---

## 🔌 API Endpoints

### POST `/api/recruiter/verify-access-code`

Verifies a 6-digit access code.

**Request Body:**
```json
{
  "userId": "uuid-string",
  "code": "123456"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Access verified successfully",
  "verifiedAt": "2025-12-16T12:00:00.000Z"
}
```

**Error Responses:**

- **400** - Invalid input
- **401** - Invalid access code
- **429** - Too many attempts (rate limited)
- **500** - Server error

### GET `/api/recruiter/check-verification?userId={uuid}`

Checks if a recruiter has been verified.

**Success Response (200):**
```json
{
  "verified": true,
  "verifiedAt": "2025-12-16T12:00:00.000Z"
}
```

---

## 🎨 UI Components

### AccessCodeInput

A beautiful 6-digit input component with:
- Individual input boxes for each digit
- Auto-focus to next box on input
- Backspace navigation
- Paste support (paste 6-digit code)
- Error states with shake animation
- Success states with checkmark

**Usage:**
```tsx
<AccessCodeInput
  onComplete={(code) => handleCodeSubmit(code)}
  error={hasError}
  disabled={isLoading}
/>
```

### AccessCodeGuard

Route protection wrapper that checks verification status.

**Usage:**
```tsx
<AccessCodeGuard>
  <YourProtectedComponent />
</AccessCodeGuard>
```

---

## 🔒 Security Features

### Rate Limiting
- Maximum 5 attempts per 15 minutes
- Tracked per user ID
- Returns lockout time on limit exceeded

### Audit Logging
- All attempts logged (success and failure)
- IP address and user agent captured
- Timestamps for compliance

### Code Management
- Codes can be expired
- Usage limits (optional)
- Can be deactivated without deletion
- Row Level Security (RLS) policies enabled

---

## 🧪 Testing Guide

### Manual Testing Checklist

- [ ] **Valid Code Flow**
  1. Sign up as recruiter
  2. Enter valid code (e.g., `123456`)
  3. Should redirect to recruiter dashboard
  4. Refresh page - should stay on dashboard

- [ ] **Invalid Code Flow**
  1. Sign up as recruiter
  2. Enter invalid code (e.g., `000000`)
  3. Should show error message
  4. Should show remaining attempts

- [ ] **Rate Limiting**
  1. Enter wrong code 5 times
  2. Should show lockout message
  3. Should display retry time
  4. Wait 15 minutes or clear attempts in DB
  5. Should allow retry

- [ ] **Persistence**
  1. Verify with valid code
  2. Close browser
  3. Open browser and navigate to recruiter dashboard
  4. Should not ask for code again

- [ ] **Route Protection**
  1. Try accessing `/recruiter-dashboard` without verification
  2. Should redirect to `/recruiter/access-code`
  3. Same for `/recruiter/candidates` and `/recruiter/inbox`

- [ ] **Mobile Responsive**
  1. Test on mobile device
  2. Input boxes should be properly sized
  3. Keyboard should show numeric keypad

---

## 🛠️ Admin Operations

### Add New Access Code

```sql
INSERT INTO recruiter_access_codes (code, description, is_active, max_uses, expires_at)
VALUES (
  '555444',  -- 6-digit code
  'New recruiter access code',
  true,
  NULL,  -- Unlimited uses
  NULL   -- Never expires
);
```

### Deactivate Access Code

```sql
UPDATE recruiter_access_codes
SET is_active = false
WHERE code = '123456';
```

### View All Verifications

```sql
SELECT 
  v.verified_at,
  u.name,
  u.email,
  c.code,
  c.description
FROM recruiter_access_verifications v
JOIN users u ON v.user_id = u.id
JOIN recruiter_access_codes c ON v.access_code_id = c.id
ORDER BY v.verified_at DESC;
```

### View Failed Attempts

```sql
SELECT 
  a.attempted_at,
  u.name,
  u.email,
  a.code_entered,
  a.ip_address
FROM recruiter_access_attempts a
LEFT JOIN users u ON a.user_id = u.id
WHERE a.success = false
ORDER BY a.attempted_at DESC
LIMIT 50;
```

### Clear Rate Limit for User

```sql
DELETE FROM recruiter_access_attempts
WHERE user_id = 'user-uuid-here'
AND attempted_at > NOW() - INTERVAL '15 minutes';
```

---

## 🐛 Troubleshooting

### Issue: "Too many attempts" even though I haven't tried

**Solution**: Clear recent attempts for the user:
```sql
DELETE FROM recruiter_access_attempts
WHERE user_id = 'your-user-id';
```

### Issue: Code not working even though it's in the database

**Check**:
1. Is the code active? `is_active = true`
2. Has it expired? `expires_at > NOW()` or `NULL`
3. Has it reached max uses? `current_uses < max_uses` or `max_uses IS NULL`

### Issue: Verification not persisting across sessions

**Check**:
1. Verify record exists in `recruiter_access_verifications`
2. Check browser console for API errors
3. Ensure `user_id` matches between localStorage and database

---

## 📊 Analytics Queries

### Total Verifications

```sql
SELECT COUNT(*) as total_verified_recruiters
FROM recruiter_access_verifications;
```

### Verification Success Rate

```sql
SELECT 
  COUNT(CASE WHEN success = true THEN 1 END) as successful,
  COUNT(CASE WHEN success = false THEN 1 END) as failed,
  ROUND(
    COUNT(CASE WHEN success = true THEN 1 END)::numeric / 
    COUNT(*)::numeric * 100, 
    2
  ) as success_rate_percent
FROM recruiter_access_attempts;
```

### Most Used Access Codes

```sql
SELECT 
  c.code,
  c.description,
  COUNT(v.id) as times_used
FROM recruiter_access_codes c
LEFT JOIN recruiter_access_verifications v ON c.id = v.access_code_id
GROUP BY c.id, c.code, c.description
ORDER BY times_used DESC;
```

---

## 🔄 Future Enhancements

- [ ] Admin panel for code management
- [ ] Email notifications on failed attempts
- [ ] Two-factor authentication option
- [ ] Temporary codes with auto-expiration
- [ ] Bulk code generation
- [ ] Integration with company domains
- [ ] Webhook notifications for verifications

---

## 📝 Notes

- The access code system is designed for frontend + backend security
- All sensitive operations are validated on the backend
- Rate limiting prevents brute force attacks
- Audit logs provide compliance and security monitoring
- The system is production-ready and scalable

---

**Created**: 2025-12-16  
**Version**: 1.0.0  
**Author**: Velric Team
