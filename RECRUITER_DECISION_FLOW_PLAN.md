# Recruiter Decision Flow - Complete Implementation Plan

## 📋 Task Overview

**Manager's Request:**
> "Send offer reject candidate flow completed. On the candidate dashboard, we want to get rid of the settings page and replace with inbox so all requests go there. When recruiter updates a status, that change must occur in candidate profile as well - they will get message in inbox section."

## 🎯 Goals

1. **Complete the recruiter decision flow** - Save decisions to database
2. **Remove settings page** - Replace with inbox in navigation
3. **Candidate inbox integration** - Candidates receive recruiter decision messages
4. **Two-way sync** - Recruiter actions → Database → Candidate inbox

---

## 📊 Current State Analysis

### ✅ Already Implemented (Frontend Only)
- `RecruiterDecisionModal.tsx` - UI for 3 decision types (offer/reject/second-interview)
- Decision buttons on candidate cards
- Modal forms with validation
- Success notifications

### 📁 Existing Infrastructure
- **Recruiter Inbox:** `pages/recruiter/inbox.tsx` - Shows interview requests
- **Settings Page:** `pages/recruiter/settings.tsx` - Placeholder page (to be removed)
- **Navigation:** `components/recruiter/RecruiterNavbar.tsx` - Has settings tab
- **No Candidate Inbox Yet** - Need to create

---

## 🗄️ Database Schema Design

### New Table: `recruiter_decisions`
Stores all recruiter decisions (offer/reject/second-interview)

```sql
CREATE TABLE recruiter_decisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recruiter_id TEXT NOT NULL,
  candidate_id TEXT NOT NULL,
  decision_type TEXT NOT NULL CHECK (decision_type IN ('offer', 'reject', 'second-interview')),
  
  -- Offer fields
  job_title TEXT,
  salary TEXT,
  start_date DATE,
  offer_details TEXT,
  
  -- Reject fields
  rejection_reason TEXT,
  feedback TEXT,
  
  -- Second interview fields
  interview_date DATE,
  interview_time TIME,
  interview_type TEXT,
  interview_notes TEXT,
  
  -- Metadata
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_recruiter_decisions_candidate ON recruiter_decisions(candidate_id);
CREATE INDEX idx_recruiter_decisions_recruiter ON recruiter_decisions(recruiter_id);
CREATE INDEX idx_recruiter_decisions_created ON recruiter_decisions(created_at DESC);
```

### New Table: `candidate_inbox_messages`
Stores inbox messages for candidates

```sql
CREATE TABLE candidate_inbox_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id TEXT NOT NULL,
  message_type TEXT NOT NULL CHECK (message_type IN ('offer', 'rejection', 'interview_request', 'system')),
  
  -- Message content
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  
  -- Related data
  recruiter_id TEXT,
  recruiter_name TEXT,
  decision_id UUID REFERENCES recruiter_decisions(id) ON DELETE CASCADE,
  
  -- Metadata
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_candidate_inbox_candidate ON candidate_inbox_messages(candidate_id);
CREATE INDEX idx_candidate_inbox_read ON candidate_inbox_messages(is_read);
CREATE INDEX idx_candidate_inbox_created ON candidate_inbox_messages(created_at DESC);
```

---

## 🔧 Implementation Steps

### Step 1: Database Migration ✅
**File:** `migrations/create_recruiter_decisions_and_inbox.sql`
- Create `recruiter_decisions` table
- Create `candidate_inbox_messages` table
- Add RLS policies (if needed)
- Add indexes for performance

### Step 2: API Endpoint - Save Recruiter Decision ✅
**File:** `pages/api/recruiter/candidate-decision.ts`

**Functionality:**
1. Receive decision data from frontend
2. Validate input
3. Insert into `recruiter_decisions` table
4. Create corresponding inbox message in `candidate_inbox_messages`
5. Return success/error

**Request Body:**
```typescript
{
  candidateId: string;
  candidateName: string;
  type: 'offer' | 'reject' | 'second-interview';
  data: {
    // Offer
    jobTitle?: string;
    salary?: string;
    startDate?: string;
    offerDetails?: string;
    
    // Reject
    rejectionReason?: string;
    feedback?: string;
    
    // Second Interview
    interviewDate?: string;
    interviewTime?: string;
    interviewType?: string;
    interviewNotes?: string;
  }
}
```

### Step 3: Update RecruiterDecisionModal ✅
**File:** `pages/recruiter/candidates.tsx`

**Changes:**
- Uncomment API call in `handleDecisionConfirm`
- Call `/api/recruiter/candidate-decision`
- Handle errors properly
- Show success/error notifications

### Step 4: Remove Settings Page ✅
**Files to modify:**
- `components/recruiter/RecruiterNavbar.tsx` - Remove settings tab
- Delete or repurpose `pages/recruiter/settings.tsx`

**Changes in RecruiterNavbar:**
```typescript
const tabs = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/recruiter-dashboard" },
  { id: "candidates", label: "Candidates", icon: Search, path: "/recruiter/candidates" },
  { id: "inbox", label: "Inbox", icon: Inbox, path: "/recruiter/inbox" },
  // REMOVE: { id: "settings", label: "Settings", icon: Settings, path: "/recruiter/settings" },
];
```

### Step 5: Create Candidate Inbox Page ✅
**File:** `pages/inbox.tsx` (candidate inbox, not recruiter)

**Functionality:**
- Fetch messages from `candidate_inbox_messages` for logged-in candidate
- Display messages grouped by type (offers, rejections, interviews)
- Mark messages as read
- Show unread count badge
- Beautiful UI matching Velric design

**Features:**
- Filter by message type
- Sort by date
- Mark as read/unread
- Delete messages
- Responsive design

### Step 6: API Endpoint - Fetch Candidate Messages ✅
**File:** `pages/api/candidate/inbox-messages.ts`

**Functionality:**
1. Get candidate ID from request
2. Fetch messages from `candidate_inbox_messages`
3. Join with `recruiter_decisions` for full details
4. Return sorted by date (newest first)

### Step 7: API Endpoint - Mark Message as Read ✅
**File:** `pages/api/candidate/mark-message-read.ts`

**Functionality:**
1. Receive message ID
2. Update `is_read = true`
3. Return success

### Step 8: Add Inbox Link to Candidate Navigation ✅
**File:** `components/dashboard/Navbar.tsx` or equivalent

**Changes:**
- Add inbox icon with unread count badge
- Link to `/inbox`

---

## 🧪 Testing Checklist

### Recruiter Flow
- [ ] Click "Send Offer" on candidate card
- [ ] Fill form and submit
- [ ] Verify data saved to `recruiter_decisions` table
- [ ] Verify message created in `candidate_inbox_messages` table
- [ ] Repeat for "Reject Candidate"
- [ ] Repeat for "Request Second Interview"

### Candidate Flow
- [ ] Login as candidate
- [ ] Navigate to inbox page
- [ ] See recruiter decision messages
- [ ] Click message to view details
- [ ] Mark as read
- [ ] Verify unread count updates

### Navigation
- [ ] Verify settings tab removed from recruiter navbar
- [ ] Verify inbox tab works
- [ ] Verify candidate has inbox link

---

## 📦 Files to Create

1. `migrations/create_recruiter_decisions_and_inbox.sql`
2. `pages/api/recruiter/candidate-decision.ts`
3. `pages/api/candidate/inbox-messages.ts`
4. `pages/api/candidate/mark-message-read.ts`
5. `pages/inbox.tsx` (candidate inbox page)

## 📝 Files to Modify

1. `pages/recruiter/candidates.tsx` - Update `handleDecisionConfirm` to call API
2. `components/recruiter/RecruiterNavbar.tsx` - Remove settings tab
3. `pages/recruiter/settings.tsx` - Delete or repurpose
4. Candidate navbar component - Add inbox link

---

## 🎨 UI/UX Considerations

### Inbox Message Card Design
- **Offer:** Green accent, show job title and salary
- **Rejection:** Red accent, show reason (if provided)
- **Interview:** Blue accent, show date and time
- **Unread:** Bold text, colored dot indicator
- **Read:** Normal text, gray

### Message Details
- Recruiter name and photo
- Full decision details
- Timestamp
- Action buttons (if applicable)

---

## 🚀 Priority Order

1. **Database Migration** (Foundation)
2. **API Endpoint - Save Decision** (Core functionality)
3. **Update RecruiterDecisionModal** (Connect frontend to backend)
4. **Remove Settings Page** (Quick win)
5. **Create Candidate Inbox Page** (Main feature)
6. **API Endpoints - Fetch/Read Messages** (Support inbox)
7. **Add Inbox to Candidate Nav** (Discoverability)
8. **Testing** (Validation)

---

## ⚠️ Important Notes

- Use TEXT for user IDs (not UUID) - matches existing schema
- Handle Supabase connection timeouts gracefully
- Add proper error handling and logging
- Use mock APIs if Supabase is slow (for testing)
- Follow existing Velric design patterns
- Ensure responsive design
- Add loading states everywhere

---

**Status:** Ready to implement
**Estimated Time:** 2-3 hours for complete implementation
