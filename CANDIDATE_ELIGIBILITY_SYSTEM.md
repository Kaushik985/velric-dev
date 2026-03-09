# Candidate Eligibility & Permission System

## Overview
This system enforces business rules for scheduling interviews and making hiring decisions based on candidate qualifications (missions completed and Velric score).

## Business Rules

### Schedule Interview Button
**Enabled when:**
- Candidate has completed at least 1 mission
- Candidate has a Velric score > 0
- No pending/active interviews exist for this candidate+recruiter

**Disabled with tooltip when:**
- "Candidate has not completed any missions yet" (missionsCompleted = 0)
- "Candidate has 0 Velric score. They need to complete missions to get a score." (velricScore = 0)
- "You have X pending interview request(s) with this candidate" (existing active interview)

### Send Offer Button
**Enabled when:**
- Candidate has completed at least 1 mission
- Candidate has a Velric score > 0
- Candidate has a pending/completed interview

**Disabled with tooltip when:**
- "Candidate has not completed any missions yet"
- "Candidate needs a Velric score before receiving offers"
- "Interview the candidate first before sending an offer"

### Request 2nd Round Button
**Enabled when:**
- Candidate has completed at least 1 mission
- Candidate has a Velric score > 0
- Candidate has a pending/completed interview

**Disabled with tooltip when:**
- "Candidate has not completed any missions yet"
- "Candidate needs a Velric score before second round"
- "Interview the candidate first before requesting second round"

### Send Rejection Button
**Enabled when:**
- Candidate has a pending/completed interview

**Disabled with tooltip when:**
- "Interview the candidate first before sending a rejection"

## Technical Implementation

### Backend: `/api/recruiter/candidates/batch-status`

**Request:**
```typescript
POST /api/recruiter/candidates/batch-status
{
  recruiterId: string,
  candidateIds: string[],
  candidatesData: {
    [candidateId]: {
      velricScore: number,
      missionsCompleted: number
    }
  }
}
```

**Response:**
```typescript
{
  success: true,
  data: {
    interviews: {
      [candidateId]: Array<InterviewRequest>
    },
    eligibility: {
      [candidateId]: {
        canSchedule: boolean,
        reason?: string  // Only present when canSchedule is false
      }
    },
    permissions: {
      [candidateId]: {
        canSendOffer: boolean,
        canSendRejection: boolean,
        canRequestSecondRound: boolean,
        reasons: {
          offer?: string,      // Only present when canSendOffer is false
          rejection?: string,  // Only present when canSendRejection is false
          secondRound?: string // Only present when canRequestSecondRound is false
        }
      }
    }
  }
}
```

### Frontend: `pages/recruiter/candidates.tsx`

**State Management:**
- `candidateInterviewRequests`: Map of candidate ID → interview requests array
- `candidateEligibility`: Map of candidate ID → scheduling eligibility
- `actionPermissions`: Map of candidate ID → action permissions
- `isLoadingBatchStatus`: Boolean for loading skeleton animations

**Data Flow:**
1. Candidates loaded from `/api/recruiter/candidates` (includes velricScore, missionsCompleted)
2. Frontend builds `candidatesData` object from loaded candidates
3. Batch status endpoint called with `recruiterId`, `candidateIds`, and `candidatesData`
4. Response data converted to Maps and stored in state
5. UI renders buttons based on eligibility/permissions with loading skeletons

**Performance Optimization:**
- **Before:** N+1 queries (20+ API calls for 20 candidates)
- **After:** 2 API calls total (1 for candidates, 1 for batch status)
- **Improvement:** ~95% reduction in API calls

## Example Scenarios

### Scenario 1: New Candidate (0 missions, 0 score)
- Schedule Interview: ❌ Disabled ("Candidate has not completed any missions yet")
- Send Offer: ❌ Disabled ("Candidate has not completed any missions yet")
- Request 2nd Round: ❌ Disabled ("Candidate has not completed any missions yet")
- Send Rejection: ❌ Disabled ("Interview the candidate first before sending a rejection")

### Scenario 2: Candidate with Missions (4 missions, 2.5 score, no interview)
- Schedule Interview: ✅ Enabled
- Send Offer: ❌ Disabled ("Interview the candidate first before sending an offer")
- Request 2nd Round: ❌ Disabled ("Interview the candidate first before requesting second round")
- Send Rejection: ❌ Disabled ("Interview the candidate first before sending a rejection")

### Scenario 3: Candidate with Pending Interview (4 missions, 2.5 score, 1 pending interview)
- Schedule Interview: ❌ Disabled ("You have 1 pending interview request(s) with this candidate")
- Send Offer: ✅ Enabled
- Request 2nd Round: ✅ Enabled
- Send Rejection: ✅ Enabled

## UI/UX Features

### Loading Skeletons
While batch status is loading, buttons show pulsing gray placeholders:
```tsx
{isLoadingBatchStatus ? (
  <div className="h-10 w-full bg-gray-200 rounded-lg animate-pulse" />
) : (
  <button disabled={!canSchedule}>Schedule Interview</button>
)}
```

### Tooltips
Disabled buttons show helpful tooltips explaining why the action is unavailable:
```tsx
<div title={eligibility.reason}>
  <button disabled={!eligibility.canSchedule}>
    Schedule Interview
  </button>
</div>
```

### Default State
All permissions default to `false` to prevent flash of enabled buttons during loading.

## Testing Checklist

- [ ] Candidate with 0 missions shows all buttons disabled with correct tooltips
- [ ] Candidate with missions but no score shows schedule button disabled
- [ ] Candidate with missions and score shows schedule button enabled
- [ ] After scheduling interview, schedule button becomes disabled
- [ ] After scheduling interview, decision buttons (Offer/2nd Round/Reject) become enabled
- [ ] Buttons show loading skeletons while batch data loads
- [ ] Tooltips show clear, actionable messages
- [ ] Performance: Only 2 API calls on page load (candidates + batch status)
