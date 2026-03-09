# Company Interview Pipeline Implementation

## Overview
Implemented a company-wide Interview Pipeline view for admin/creator role that aggregates all interviews scheduled by all team members in the company.

## Changes Made

### 1. **API Endpoint Update** (`/pages/api/recruiter/interview-pipeline.ts`)
- Added `companyWide` query parameter to support company-wide view
- When `companyWide=true`:
  - Fetches all recruiters in the same company
  - Retrieves interviews from all recruiters
  - Includes recruiter information in response
- Modified interview query to support multiple recruiter IDs using `.in()` operator
- Added recruiter information fetching for company-wide view
- Updated actions fetching to handle data from multiple recruiters
- Extended `InterviewPipelineItem` interface with `recruiter_id` and `recruiter_name` fields

### 2. **Component Update** (`/components/recruiter/InterviewPipelineTable.tsx`)
- Added `companyWide` prop to component
- Updated `InterviewPipelineItem` interface to include:
  - `recruiter_id?: string`
  - `recruiter_name?: string`
- Modified API call to include `companyWide` parameter and increased limit to 50 for company-wide view
- Updated component header titles to show "Company Interview Pipeline" when in company-wide mode
- Added "Recruiter" column to table header when `companyWide={true}`
- Added recruiter name cell in table rows for company-wide view
- Updated table `colSpan` calculation to account for recruiter column
- Modified useEffect dependency array to include `companyWide`

### 3. **Dashboard Integration** (`/pages/recruiter-dashboard.tsx`)
- Updated `InterviewPipelineTable` rendering to pass:
  ```tsx
  <InterviewPipelineTable 
    recruiterId={user?.recruiter_id || user?.id} 
    companyWide={user?.company_role === 'creator'}
  />
  ```
- Now conditionally shows company-wide view for users with `company_role === 'creator'`

## Features

### For Admin/Creator Users:
- ✅ See all interviews scheduled across their entire company
- ✅ View "X person interviewing Y candidate" with recruiter name visible
- ✅ View all interview details (date, time, candidate, position, stage, rating, etc.)
- ✅ See interviews from all company members in one unified pipeline
- ✅ Includes their own interviews in the company view

### For Other Users (Recruiter, Manager, Viewer):
- ✅ See only their own interviews (individual pipeline view)
- ✅ No changes to existing functionality

## Query Parameters

### `/api/recruiter/interview-pipeline`
- `recruiterId` (required): The ID of the user making the request
- `limit` (optional, default="20"): Number of records to return (increased to 50 for company-wide)
- `offset` (optional, default="0"): Pagination offset
- `companyWide` (optional, default="false"): Set to "true" to fetch company-wide data

## Data Flow

1. User with `company_role === 'creator'` renders recruiter dashboard
2. `InterviewPipelineTable` receives `companyWide={true}`
3. Component makes API call: `/api/recruiter/interview-pipeline?recruiterId=X&limit=50&companyWide=true`
4. API endpoint:
   - Fetches company_code for the user
   - Gets all recruiters in that company
   - Queries all interviews from all recruiters
   - Fetches recruiter names for each interview
   - Returns comprehensive interview data with recruiter information
5. Component displays company-wide pipeline with recruiter names visible

## Backward Compatibility
- Existing individual recruiter views remain unchanged
- Non-admin users still see only their own interviews
- API handles both individual and company-wide requests seamlessly

## Testing Recommendations
1. Test as admin/creator user - should see company-wide pipeline with recruiter names
2. Test as regular recruiter - should see only their own interviews
3. Test sorting and filtering with company-wide data
4. Verify recruiter names display correctly in company-wide view
5. Test pagination with multiple company members' interviews
