# DocVerify V1: Academic Transcript Verification Implementation

## Overview

This document describes the V1 implementation of Academic Transcript verification for the DocVerify system. The implementation extends the existing DocVerify API to support automated verification of academic transcripts (PDF format only).

## Scope (V1)

- **Document Type**: Academic Transcripts only
- **Format**: PDF only
- **Verification Focus**: Document authenticity (NOT government identity or biometric verification)
- **Data Extraction**: Best-effort extraction of name, institution, GPA (optional)

## Implementation Details

### 1. Verification Service (`lib/docverifyService.ts`)

The core verification logic is implemented in `lib/docverifyService.ts` with the following functions:

#### `extractTextFromPDFBuffer(pdfBuffer: Buffer): Promise<string>`
- Extracts text from PDF using `pdf-parse` library
- Server-side processing (not client-side)

#### `extractTranscriptData(pdfText: string, documentUrl?: string): Promise<ExtractedTranscriptData>`
- Uses OpenAI GPT-4o-mini to extract structured data:
  - Candidate Name
  - Institution Name
  - GPA (optional, may be missing)
- Best-effort extraction: Missing fields don't fail verification
- Returns extraction confidence (0.0-1.0)

#### `checkDocumentAuthenticity(pdfBuffer: Buffer, pdfText: string, documentUrl?: string): Promise<AuthenticityCheckResult>`
- Performs document-level authenticity checks:
  - **Tampering Detection**: Looks for signs of editing, overlays, manipulation
  - **Layout & Format Consistency**: Checks against known transcript patterns
  - **Document Validity**: Verifies PDF is not corrupted and is readable
- Returns status: `verified`, `suspicious`, or `failed`
- Uses OpenAI for text analysis (Vision API can be added in V2)

#### `fuzzyNameMatch(extractedName: string | undefined, userProfileName: string): { matched: boolean; confidence: number }`
- Performs fuzzy name matching (soft validation, non-blocking)
- Handles:
  - Exact matches
  - Partial matches (one name contains the other)
  - Word-level matching (handles middle names, initials)
- Does NOT block user if mismatch detected
- Returns match confidence (0.0-1.0)

#### `checkDuplicateProfiles(extractedName: string | undefined, institutionName: string | undefined, currentUserId: string): Promise<{ potentialDuplicates: string[]; flagged: boolean }>`
- Checks for potential duplicate profiles using:
  - Extracted name + institution name
- Performs fuzzy matching on both fields
- Flags for review but does NOT block account creation

#### `verifyAcademicTranscript(pdfBuffer: Buffer, userId: string, userProfileName: string, documentId: string, documentUrl?: string): Promise<VerificationResult>`
- Main verification function that orchestrates all checks
- Returns complete verification result including:
  - Extracted data
  - Authenticity result
  - Name match result
  - Duplicate check result
  - Overall status (`verified`, `suspicious`, `failed`, `pending`)

### 2. Upload API Updates (`pages/api/docverify/upload.ts`)

#### Changes:
1. **PDF-Only Validation for Academic Transcripts**:
   - Academic transcripts (`documentType === 'academic'`) must be PDF only
   - Other document types still support PDF, JPG, PNG (backward compatibility)

2. **Automatic Verification Trigger**:
   - When an academic transcript (PDF) is uploaded, verification is triggered automatically
   - Verification runs synchronously during upload (can be made async in V2)

3. **Enhanced Document Storage**:
   - Stores complete verification results in `docverify_data.documents[]`:
     - `extractedData`: Name, institution, GPA, confidence
     - `authenticityResult`: Status, confidence, explanation, checks
     - `nameMatch`: Match result and confidence
     - `duplicateCheck`: Potential duplicates and flag status
     - `aiResult`: UI-compatible result format

4. **Status Mapping**:
   - `verified` → `verificationStatus: 'verified'`, `docverify_status: 'completed'`
   - `suspicious` → `verificationStatus: 'flagged'`, `docverify_status: 'flagged'`
   - `failed` → `verificationStatus: 'flagged'`, `docverify_status: 'flagged'`

### 3. Recruiter Candidates API Updates (`pages/api/recruiter/candidates.ts`)

#### Changes:
1. **Added `docverifyStatus` Field**:
   - New optional field in `Candidate` interface
   - Values: `'Verified'`, `'Pending'`, `'Flagged'`, or `null`

2. **Status Mapping**:
   - `completed` → `'Verified'`
   - `flagged` or `'suspicious'` → `'Flagged'`
   - `in_progress` or `'pending'` → `'Pending'`
   - `not_started` or `'skipped'` → `null` (not shown to recruiters)

3. **Database Query**:
   - Now fetches `docverify_status` and `docverify_data` from `users` table
   - Maps internal status to recruiter-facing status

### 4. Status API Updates (`pages/api/docverify/status.ts`)

#### Changes:
1. **Extended Response Interface**:
   - Added optional fields to document objects:
     - `extractedData`: Extracted transcript data
     - `authenticityResult`: Authenticity check results
     - `nameMatch`: Name matching results
     - `duplicateCheck`: Duplicate detection results

## Data Flow

```
1. USER UPLOADS ACADEMIC TRANSCRIPT (PDF)
   ↓
2. UPLOAD API VALIDATES (PDF-only for academic)
   ↓
3. FILE STORED IN SUPABASE STORAGE
   ↓
4. VERIFICATION TRIGGERED (synchronous)
   ├─ Extract text from PDF
   ├─ Extract structured data (OpenAI)
   ├─ Check authenticity (OpenAI)
   ├─ Perform name matching (fuzzy)
   └─ Check for duplicates
   ↓
5. RESULTS STORED IN DATABASE
   ├─ Document metadata + verification results
   └─ Overall status updated
   ↓
6. RESPONSE RETURNED TO USER
   ↓
7. RECRUITERS SEE STATUS IN CANDIDATES API
   ├─ Verified: Green badge
   ├─ Pending: Yellow badge
   └─ Flagged: Red badge
```

## Status Definitions

### Document-Level Status
- **`verified`**: No major issues detected, document appears authentic
- **`suspicious`**: Anomalies detected but not conclusively fraudulent
- **`failed`**: Clearly invalid or manipulated document
- **`pending`**: Verification not yet completed

### Recruiter-Facing Status
- **`Verified`**: Document verified successfully
- **`Pending`**: Verification in progress
- **`Flagged`**: Document needs attention (suspicious or failed)
- **`null`**: No verification started or skipped

## V1 Limitations & Future Enhancements

### Current Limitations (V1):
1. **Synchronous Processing**: Verification runs during upload (may be slow for large PDFs)
2. **Text-Only Analysis**: Vision API not used (can be added in V2)
3. **No Background Jobs**: All processing happens in request handler
4. **Single Document Type**: Only academic transcripts supported
5. **Best-Effort Extraction**: Missing GPA doesn't fail verification

### Future Enhancements (V2+):
1. **Async Processing**: Background jobs/queues for verification
2. **Vision API Integration**: Image-based authenticity checks
3. **Multiple Document Types**: Financial documents, identity documents
4. **Biometric Verification**: Face matching, ID verification
5. **Institution Verification**: Direct API integration with universities
6. **Real-time Updates**: WebSocket notifications for verification status

## API Response Examples

### Upload Response (with verification)
```json
{
  "success": true,
  "data": {
    "documentId": "doc_1234567890_abc123",
    "filename": "transcript.pdf",
    "url": "https://...",
    "status": "verified",
    "verificationResult": {
      "overallStatus": "verified",
      "nameMatch": true
    }
  }
}
```

### Recruiter Candidates Response
```json
{
  "success": true,
  "candidates": [
    {
      "id": "user_123",
      "name": "John Doe",
      "docverifyStatus": "Verified",
      ...
    }
  ]
}
```

### Status API Response
```json
{
  "success": true,
  "data": {
    "status": "completed",
    "documents": [
      {
        "id": "doc_123",
        "type": "academic",
        "filename": "transcript.pdf",
        "verificationStatus": "verified",
        "extractedData": {
          "candidateName": "John Doe",
          "institutionName": "MIT",
          "gpa": 3.8,
          "extractionConfidence": 0.95
        },
        "authenticityResult": {
          "status": "verified",
          "confidence": 0.92,
          "explanation": "Document appears authentic"
        },
        "nameMatch": {
          "matched": true,
          "confidence": 1.0,
          "userProfileName": "John Doe",
          "extractedName": "John Doe"
        }
      }
    ]
  }
}
```

## Error Handling

- **PDF Extraction Failure**: Returns `failed` status with error explanation
- **OpenAI API Failure**: Returns `suspicious` status (doesn't block upload)
- **Name Mismatch**: Flags internally but doesn't block user
- **Duplicate Detection**: Flags for review but doesn't block account

## Security Considerations

1. **File Validation**: PDF-only for academic transcripts, size limits (10MB)
2. **Authentication**: All endpoints require authentication via `withAuth`
3. **Data Privacy**: Verification results stored in user's own `docverify_data` field
4. **Non-Blocking**: Verification failures don't prevent document upload

## Testing Recommendations

1. **Unit Tests**: Test fuzzy name matching, duplicate detection logic
2. **Integration Tests**: Test full verification flow with sample PDFs
3. **Error Cases**: Test corrupted PDFs, missing fields, API failures
4. **Performance**: Test with large PDFs, measure processing time

## Dependencies

- `pdf-parse`: Server-side PDF text extraction
- `openai`: GPT-4o-mini for data extraction and authenticity checks
- `@supabase/supabase-js`: Database and storage operations

## Migration Notes

- No database migration required (uses existing `docverify_status` and `docverify_data` columns)
- Backward compatible: Non-academic documents still work as before
- Existing documents without verification results remain `pending`

