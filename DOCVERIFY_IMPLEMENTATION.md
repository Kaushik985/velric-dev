# DocVerify Document Verification Flow - Implementation Guide

## 📋 Overview

DocVerify is an AI-assisted document verification system that allows candidates to verify their academic, financial, and identity documents. The system is **completely optional** and **non-blocking**, ensuring users can continue using the platform even if they skip verification.

## 🎯 User Flow

```
1. USER SIGNS UP
   └─ Completes signup form
   └─ Redirected to dashboard

2. POST-SIGNUP CTA APPEARS
   └─ Full-width onboarding CTA shown
   └─ Options: "Start Document Verification" or "Skip for Now"
   └─ CTA only shows once (tracked in localStorage)

3. USER CHOOSES:
   A) "Start Document Verification"
      └─ Navigates to /docverify page
      └─ Can upload documents
      └─ Status: 'in_progress'
   
   B) "Skip for Now"
      └─ CTA dismissed
      └─ Status: 'skipped' (stored in backend)
      └─ User continues to dashboard normally
      └─ No blocking modals or restrictions

4. PERSISTENT SIDEBAR ACCESS
   └─ "Document Verification" always visible in sidebar
   └─ User can access anytime, even if skipped
   └─ Shows current verification status

5. DOCVERIFY PAGE
   └─ Displays current status
   └─ Allows document upload (PDF, JPG, PNG)
   └─ Shows verification results
   └─ Non-blocking - user can navigate away anytime
```

## 📁 File Structure

```
velric/
├── components/
│   └── dashboard/
│       ├── DocVerifyCTA.tsx          # Post-signup CTA component
│       └── Sidebar.tsx               # ✅ Modified: Added DocVerify nav item
├── pages/
│   ├── docverify.tsx                 # ✅ New: Main DocVerify page
│   ├── user-dashboard.tsx            # ✅ Modified: Added DocVerifyCTA
│   └── api/
│       └── docverify/
│           ├── status.ts             # ✅ New: GET status
│           ├── skip.ts               # ✅ New: POST skip
│           ├── upload.ts             # ✅ New: POST upload document
│           └── documents/
│               └── [id].ts           # ✅ New: DELETE document
└── migrations/
    └── add_docverify_schema.sql      # ✅ New: Database migration
```

## 🔄 State Management

### Backend States (stored in `users.docverify_status`)

| Status | Description | When Set |
|--------|-------------|----------|
| `not_started` | Default state, no action taken | Initial state |
| `skipped` | User clicked "Skip for Now" | User skips CTA |
| `in_progress` | Documents uploaded, verification pending | First document uploaded |
| `completed` | All documents verified successfully | AI verification complete |
| `flagged` | Some documents need attention | AI flags suspicious documents |

### Frontend State Flow

```
not_started → [CTA shown] → skipped OR in_progress
skipped → [User clicks sidebar] → in_progress
in_progress → [AI processes] → completed OR flagged
```

## 🛠️ API Endpoints

### 1. GET `/api/docverify/status`
Returns current verification status and documents.

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "in_progress",
    "documents": [
      {
        "id": "doc_1234567890_abc123",
        "type": "academic",
        "filename": "transcript.pdf",
        "uploadedAt": "2024-01-01T00:00:00Z",
        "verificationStatus": "pending",
        "aiResult": {
          "confidence": 0.95,
          "result": "likely_genuine",
          "explanation": "Document appears authentic"
        }
      }
    ],
    "lastUpdated": "2024-01-01T00:00:00Z"
  }
}
```

### 2. POST `/api/docverify/skip`
Marks verification as skipped.

**Response:**
```json
{
  "success": true,
  "message": "Document verification skipped"
}
```

### 3. POST `/api/docverify/upload`
Uploads a document for verification.

**Request:** `multipart/form-data`
- `file`: PDF, JPG, or PNG (max 10MB)
- `documentType`: "academic" | "financial" | "identity"

**Response:**
```json
{
  "success": true,
  "data": {
    "documentId": "doc_1234567890_abc123",
    "filename": "transcript.pdf",
    "status": "pending"
  }
}
```

### 4. DELETE `/api/docverify/documents/[id]`
Removes a document from verification.

**Response:**
```json
{
  "success": true,
  "message": "Document removed successfully"
}
```

## 🗄️ Database Schema

### Migration: `migrations/add_docverify_schema.sql`

Adds to `users` table:
- `docverify_status` (VARCHAR): Status enum
- `docverify_data` (JSONB): Document metadata and AI results

**Example `docverify_data` structure:**
```json
{
  "documents": [
    {
      "id": "doc_1234567890_abc123",
      "type": "academic",
      "filename": "transcript.pdf",
      "uploadedAt": "2024-01-01T00:00:00Z",
      "verificationStatus": "pending",
      "aiResult": {
        "confidence": 0.95,
        "result": "likely_genuine",
        "explanation": "Document appears authentic based on AI analysis"
      }
    }
  ],
  "lastUpdated": "2024-01-01T00:00:00Z",
  "skippedAt": null
}
```

## 🎨 UI Components

### 1. DocVerifyCTA Component
- **Location:** `components/dashboard/DocVerifyCTA.tsx`
- **Shows:** After signup, before user sees dashboard
- **Behavior:** 
  - Only shows once (tracked in localStorage)
  - Checks backend status before showing
  - Can be dismissed with "Skip for Now"
  - Navigates to `/docverify` on "Start"

### 2. DocVerify Page
- **Location:** `pages/docverify.tsx`
- **Features:**
  - Status display with icons
  - File upload (drag & drop or click)
  - Document list with verification results
  - Remove documents
  - Info section explaining benefits

### 3. Sidebar Navigation
- **Location:** `components/dashboard/Sidebar.tsx`
- **Added:** "Document Verification" nav item
- **Icon:** Shield
- **Route:** `/docverify`
- **Always visible** for candidates (non-blocking)

## 🔒 Non-Blocking Principles

1. **No Forced Modals:** CTA can be dismissed and won't reappear
2. **No Route Blocking:** User can access all features regardless of verification status
3. **Optional Sidebar:** Always accessible but never required
4. **Graceful Degradation:** If API fails, CTA still works (localStorage fallback)

## 🚀 Deployment Checklist

1. ✅ Run database migration: `migrations/add_docverify_schema.sql`
2. ✅ Verify API endpoints are accessible
3. ✅ Test file upload functionality
4. ✅ Verify sidebar navigation appears
5. ✅ Test skip flow (should not block user)
6. ✅ Test CTA appears only once per user

## 🔮 Future Enhancements

- [ ] Real file storage (S3, Supabase Storage)
- [ ] AI verification integration
- [ ] Multiple document types (academic, financial, identity)
- [ ] Re-verification flow
- [ ] Verification badges on profile
- [ ] Admin verification review panel

## 📝 Notes

- All file uploads are currently stored as metadata only (no actual file storage implemented)
- AI verification results are placeholder structure (ready for integration)
- Status is stored in `users` table for simplicity (can be moved to separate table if needed)
- CTA visibility is controlled by localStorage + backend status for optimal UX

