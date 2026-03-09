# Debug Profile Image Issue

## Step 1: Check Browser Console
Open browser console (F12) and run:

```javascript
// Check localStorage
const user = JSON.parse(localStorage.getItem('velric_user'));
console.log('User in localStorage:', user);
console.log('Has profile_image?', user?.profile_image);
```

**Expected:** Should see `profile_image` field with a URL or `null`

---

## Step 2: Check Database Directly

### In Supabase Dashboard:

1. **Check users table:**
   - Go to: Table Editor → `users`
   - Find your user row (by email)
   - Look at `profile_image` column
   - **Is there a URL?** If NO → headshot wasn't saved to users table

2. **Check survey_responses table:**
   - Go to: Table Editor → `survey_responses`
   - Find your survey response
   - Look at `headshot` column (JSONB)
   - **Does it have a URL?** If NO → headshot wasn't saved during survey

---

## Step 3: Test API Endpoint

In browser console, run:

```javascript
// Get current token
const token = localStorage.getItem('velric_token');

// Call user API
fetch('/api/user', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
})
.then(r => r.json())
.then(data => {
  console.log('API Response:', data);
  console.log('Profile Image from API:', data.data?.user?.profile_image);
});
```

**Expected:** Should see `profile_image` in the response

---

## Step 4: Check Profile Page

On the profile page, open console and run:

```javascript
// Check what the profile page received
console.log('Profile page user data:', window);
```

---

## Common Issues & Fixes:

### Issue 1: Headshot not in database
**Symptom:** `users.profile_image` is NULL in database
**Fix:** Need to complete survey again with headshot upload

### Issue 2: localStorage doesn't have profile_image
**Symptom:** localStorage user object missing `profile_image` field
**Fix:** Logout and login again to refresh localStorage

### Issue 3: API not returning profile_image
**Symptom:** `/api/user` response doesn't include `profile_image`
**Fix:** Check server logs, verify database has the field

---

## Quick Fix Script

If database has the image but localStorage doesn't, run this in console:

```javascript
// Fetch fresh user data
const token = localStorage.getItem('velric_token');
fetch('/api/user', {
  headers: { 'Authorization': `Bearer ${token}` }
})
.then(r => r.json())
.then(data => {
  if (data.success && data.data?.user) {
    const currentUser = JSON.parse(localStorage.getItem('velric_user'));
    currentUser.profile_image = data.data.user.profile_image;
    localStorage.setItem('velric_user', JSON.stringify(currentUser));
    console.log('✅ Updated localStorage with profile_image');
    location.reload();
  }
});
```
