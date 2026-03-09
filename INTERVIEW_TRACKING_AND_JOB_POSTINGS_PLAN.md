Here’s the plan for the Interview Tracking & Job Postings feature:

1. Job Postings 
Internal Only: Recruiters can create postings visible only to admins/recruiters (not public).

Details: Includes title, description, requirements, and salary range.

2. Interview Scheduling 
Link to Job: Recruiters must select a specific job posting when requesting a meeting.

Candidate View: Candidates see the role details, recruiter profile, and company info before accepting.

Prerequisite: Recruiters can only interview users who have completed a mission.

3. Interview Types
Recruiters can specify the round: Behavioral, Technical, Final Round, etc.

4. Post-Interview Feedback
Both parties receive feedback forms to confirm the meeting happened.

System tracks ratings, feedback, and no-shows (for both recruiter and candidate).

5. Action Restrictions (Crucial!)
To ensure a fair process, the system will enforce these rules:

Offers: Can ONLY be sent after at least one interview is completed.

Rejections: Can ONLY be sent after all scheduled rounds are finished.

Follow-ups: Second rounds can ONLY be requested after the first is marked complete.

Goal: Prevents offers/rejections to candidates who haven't been interviewed yet.

6. Completion Tracking
The system logs completed interactions to unlock the offer/rejection buttons.

No-shows do not count as completed interactions and will be flagged.

# Interview Tracking & Job Postings Implementation Plan

## 📋 Problem Statement

Currently, recruiters can send job offers and rejections to **any candidate** without having conducted an interview. This creates an unprofessional flow where recruiters can make decisions about candidates they've never interacted with.

### Current Issues:
1. ❌ No interview completion tracking
2. ❌ No restrictions on sending offers/rejections
3. ❌ No job posting system (recruiters can't specify which role they're hiring for)
4. ❌ Candidates don't see recruiter profile when receiving interview requests
5. ❌ No way to track if interviews actually happened or if there were no-shows

---

## 🎯 Core Requirements

### 1. Interview Tracking System
- Track when interviews are **completed** (both parties attended)
- Track **no-shows** (candidate or recruiter didn't show up)
- Unlock actions based on interview completion status
- Collect feedback from both parties after interviews

### 2. Internal Job Postings
- Recruiters can create **internal job postings** (visible only to recruiters/admins, not public)
- When scheduling interviews or sending requests, candidates see:
  - The specific **job posting** details
  - The **recruiter/company profile**
- When sending offers, recruiters **select which job posting** they're hiring for

### 3. Action Restrictions
- **Send Offer**: Only after at least one interview is completed
- **Send Rejection**: Only after all interactions are done
- **Request Second Round**: Only after first interview is completed
- Recruiters can only perform these actions with candidates they've actually interviewed

### 4. Candidate Profile Enhancements
- Add previous work experience section
- Show recruiter profile when candidates receive interview requests
- Link to job posting details in interview requests

---

## 🔍 Interview Tracking Mechanism

### How to Know Who Joined & Get Feedback

#### **Approach 1: Hybrid System (Recommended)**
Combine automated detection with manual confirmation and feedback forms.

##### **A. Interview Status Tracking**

**Status Flow:**
```
scheduled → accepted → in-progress → completed/no-show → feedback-collected
```

**Status Definitions:**
- `scheduled`: Interview request created, waiting for candidate acceptance
- `accepted`: Candidate accepted the interview request
- `in-progress`: Interview time has started (within scheduled time window)
- `completed`: Both parties confirmed attendance (via feedback form)
- `no-show-candidate`: Recruiter confirmed, candidate didn't show
- `no-show-recruiter`: Candidate confirmed, recruiter didn't show
- `no-show-both`: Neither party showed up
- `cancelled`: Interview was cancelled before scheduled time

##### **B. Attendance Detection Methods**

**1. Manual Confirmation (Primary Method)**
- After interview scheduled time window ends, trigger feedback forms
- Both recruiter and candidate receive feedback forms
- Forms include:
  - **Attendance confirmation**: "Did the interview take place?" (Yes/No)
  - **If Yes**: Full feedback form
  - **If No**: Reason selection (no-show, technical issues, rescheduled, etc.)

**2. Meeting Link Tracking (Secondary/Supporting)**
- Track if meeting link was clicked/accessed
- Store timestamp when each party accesses the meeting link
- Use as supporting evidence (not primary determinant)

**3. Calendar Integration (Future Enhancement)**
- Integrate with Zoom/Google Meet APIs to detect actual meeting participation
- Check meeting attendance records via API
- Mark as "completed" if both parties joined according to meeting platform

##### **C. Feedback Collection System**

**Post-Interview Feedback Forms:**

**For Recruiters:**
```
1. Did the interview take place? (Required)
   - Yes, completed successfully
   - No, candidate didn't show
   - No, technical issues
   - No, rescheduled

2. If completed:
   - Overall rating (1-5 stars)
   - Technical skills assessment
   - Communication skills
   - Cultural fit
   - Strengths
   - Areas for improvement
   - Recommendation (Strong Yes / Yes / Maybe / No / Strong No)
   - Notes/Additional comments

3. If no-show:
   - Reason (if known)
   - Will you reschedule? (Yes/No)
```

**For Candidates:**
```
1. Did the interview take place? (Required)
   - Yes, completed successfully
   - No, recruiter didn't show
   - No, technical issues
   - No, rescheduled

2. If completed:
   - Overall experience (1-5 stars)
   - Interviewer professionalism
   - Clarity of role/company
   - Interest level in the role (1-5)
   - Feedback on interview process
   - Additional comments

3. If no-show:
   - Reason (if known)
   - Would you like to reschedule? (Yes/No)
```

##### **D. Automatic Status Updates**

**Timeline-Based Triggers:**
- **At interview start time**: Status changes to `in-progress`
- **After interview end time + 1 hour**: Send feedback forms to both parties
- **After 24 hours without feedback**: Send reminder
- **After 48 hours without feedback**: Auto-mark based on available data:
  - If meeting link was accessed by both → `completed` (pending feedback)
  - If only one party accessed → `no-show-[party]`
  - If neither accessed → `no-show-both`

**Feedback-Based Updates:**
- If both parties confirm attendance → Status: `completed`
- If recruiter confirms, candidate says no-show → Status: `no-show-candidate`
- If candidate confirms, recruiter says no-show → Status: `no-show-recruiter`
- If both say no-show → Status: `no-show-both`

---

## 🗄️ Database Schema Changes

### **1. New Table: `job_postings`**

```sql
CREATE TABLE IF NOT EXISTS job_postings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recruiter_id TEXT NOT NULL,
  
  /* Job Details */
  job_title TEXT NOT NULL,
  job_description TEXT,
  department TEXT,
  location TEXT,
  employment_type TEXT CHECK (employment_type IN ('full-time', 'part-time', 'contract', 'internship')),
  salary_range TEXT,
  required_skills TEXT[], -- Array of skills
  preferred_skills TEXT[],
  
  /* Status */
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'closed', 'draft')),
  
  /* Metadata */
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  closed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_job_postings_recruiter ON job_postings(recruiter_id);
CREATE INDEX idx_job_postings_status ON job_postings(status);
```

### **2. Modify Table: `interview_requests`**

**Add new columns:**
```sql
ALTER TABLE interview_requests 
  ADD COLUMN IF NOT EXISTS job_posting_id UUID REFERENCES job_postings(id),
  ADD COLUMN IF NOT EXISTS interview_status TEXT DEFAULT 'scheduled' 
    CHECK (interview_status IN ('scheduled', 'accepted', 'in-progress', 'completed', 'no-show-candidate', 'no-show-recruiter', 'no-show-both', 'cancelled')),
  ADD COLUMN IF NOT EXISTS scheduled_start_time TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS scheduled_end_time TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS actual_start_time TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS actual_end_time TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS recruiter_joined_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS candidate_joined_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS round_number INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS previous_interview_id UUID REFERENCES interview_requests(id);
```

### **3. New Table: `interview_feedback`**

```sql
CREATE TABLE IF NOT EXISTS interview_feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  interview_request_id UUID NOT NULL REFERENCES interview_requests(id) ON DELETE CASCADE,
  
  /* Who submitted feedback */
  submitted_by_user_id TEXT NOT NULL, -- recruiter_id or candidate_id
  submitted_by_type TEXT NOT NULL CHECK (submitted_by_type IN ('recruiter', 'candidate')),
  
  /* Attendance Confirmation */
  interview_took_place BOOLEAN NOT NULL,
  no_show_reason TEXT, -- If interview_took_place = false
  
  /* Feedback (only if interview_took_place = true) */
  overall_rating INTEGER CHECK (overall_rating >= 1 AND overall_rating <= 5),
  technical_skills_rating INTEGER,
  communication_skills_rating INTEGER,
  cultural_fit_rating INTEGER,
  strengths TEXT,
  areas_for_improvement TEXT,
  recommendation TEXT CHECK (recommendation IN ('strong-yes', 'yes', 'maybe', 'no', 'strong-no')),
  notes TEXT,
  
  /* Candidate-specific feedback */
  interviewer_professionalism_rating INTEGER,
  role_clarity_rating INTEGER,
  interest_level INTEGER CHECK (interest_level >= 1 AND interest_level <= 5),
  
  /* Metadata */
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_interview_feedback_interview ON interview_feedback(interview_request_id);
CREATE INDEX idx_interview_feedback_submitted_by ON interview_feedback(submitted_by_user_id);
CREATE UNIQUE INDEX idx_interview_feedback_unique ON interview_feedback(interview_request_id, submitted_by_user_id);
```

### **4. Modify Table: `recruiter_decisions`**

**Add new columns:**
```sql
ALTER TABLE recruiter_decisions
  ADD COLUMN IF NOT EXISTS job_posting_id UUID REFERENCES job_postings(id),
  ADD COLUMN IF NOT EXISTS interview_request_id UUID REFERENCES interview_requests(id),
  ADD COLUMN IF NOT EXISTS requires_interview_completion BOOLEAN DEFAULT true;
```

### **5. New Table: `interview_completion_tracking`**

**Tracks which recruiters have completed interviews with which candidates:**
```sql
CREATE TABLE IF NOT EXISTS interview_completion_tracking (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recruiter_id TEXT NOT NULL,
  candidate_id TEXT NOT NULL,
  interview_request_id UUID NOT NULL REFERENCES interview_requests(id),
  round_number INTEGER NOT NULL DEFAULT 1,
  completion_status TEXT NOT NULL CHECK (completion_status IN ('completed', 'no-show-candidate', 'no-show-recruiter', 'no-show-both')),
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(recruiter_id, candidate_id, round_number)
);

CREATE INDEX idx_interview_completion_recruiter_candidate ON interview_completion_tracking(recruiter_id, candidate_id);
CREATE INDEX idx_interview_completion_status ON interview_completion_tracking(completion_status);
```

### **6. Modify Table: `users` (for candidate profiles)**

**Add work experience fields:**
```sql
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS work_experience JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS linkedin_url TEXT,
  ADD COLUMN IF NOT EXISTS tools_skills TEXT[]; -- Array of tools/skills

-- work_experience JSON structure:
-- [
--   {
--     "company": "Company Name",
--     "position": "Job Title",
--     "startDate": "2020-01",
--     "endDate": "2022-12" or null,
--     "description": "Job description",
--     "current": false
--   }
-- ]
```

---

## 🔄 User Flows

### **Flow 1: Creating Job Posting**

```
1. Recruiter navigates to "Job Postings" section in dashboard
2. Clicks "Create New Job Posting"
3. Fills out form:
   - Job Title (required)
   - Job Description
   - Department
   - Location
   - Employment Type (dropdown)
   - Salary Range
   - Required Skills (multi-select or tags)
   - Preferred Skills
4. Saves as "Draft" or "Active"
5. Job posting appears in recruiter's job postings list
```

### **Flow 2: Scheduling Interview with Job Posting**

```
1. Recruiter views candidate profile
2. Clicks "Schedule Interview"
3. In interview form:
   - Selects job posting from dropdown (required)
   - Fills other interview details (type, date, time, etc.)
4. When candidate receives notification:
   - Shows recruiter profile (company, name, etc.)
   - Shows job posting details (title, description, etc.)
   - Shows interview details
5. Interview request is linked to job posting
```

### **Flow 3: Interview Completion & Feedback**

```
1. Interview scheduled for specific date/time
2. At interview start time:
   - Status changes to "in-progress"
   - Meeting link is accessible
3. After interview end time + 1 hour:
   - System sends feedback form to recruiter
   - System sends feedback form to candidate
4. Both parties fill out feedback:
   - Confirm attendance
   - Provide ratings/feedback
5. Once both feedback forms submitted:
   - Status updates to "completed" or "no-show-[party]"
   - Interview completion record created
   - Actions unlocked for recruiter (offer, rejection, second round)
```

### **Flow 4: Sending Offer (Restricted)**

```
1. Recruiter views candidate profile
2. Clicks "Send Offer"
3. System checks:
   - Has recruiter completed at least one interview with this candidate?
   - If NO → Show error: "You must complete at least one interview before sending an offer"
   - If YES → Proceed
4. Offer form:
   - Select job posting (required) - dropdown shows active postings
   - Fill offer details (salary, start date, etc.)
5. Candidate receives offer with:
   - Job posting details
   - Recruiter profile
   - Offer details
```

### **Flow 5: Sending Rejection (Restricted)**

```
1. Recruiter views candidate profile
2. Clicks "Send Rejection"
3. System checks:
   - Has recruiter completed all interactions with this candidate?
   - If NO → Show error: "You can only send rejections after completing all interview rounds"
   - If YES → Proceed
4. Rejection form:
   - Select reason
   - Add feedback (optional)
5. Candidate receives rejection notice
```

### **Flow 6: Requesting Second Round (Restricted)**

```
1. Recruiter views candidate profile
2. Clicks "Request Second Round Interview"
3. System checks:
   - Has recruiter completed first interview with this candidate?
   - If NO → Show error: "You must complete the first interview before requesting a second round"
   - If YES → Proceed
4. Second round form:
   - Select job posting (if different from first)
   - Schedule interview details
5. New interview request created with round_number = 2
```

---

## 🛠️ Implementation Plan

### **Phase 1: Database & Schema (Day 1)**

1. ✅ Create migration files:
   - `create_job_postings_table.sql`
   - `add_interview_tracking_to_interview_requests.sql`
   - `create_interview_feedback_table.sql`
   - `create_interview_completion_tracking_table.sql`
   - `add_job_posting_to_recruiter_decisions.sql`
   - `add_work_experience_to_users.sql`

2. ✅ Run migrations on development database

3. ✅ Update TypeScript types to match new schema

### **Phase 2: Job Postings System (Day 1-2)**

1. ✅ Create API endpoints:
   - `POST /api/recruiter/job-postings` - Create job posting
   - `GET /api/recruiter/job-postings` - List recruiter's job postings
   - `GET /api/recruiter/job-postings/[id]` - Get single job posting
   - `PUT /api/recruiter/job-postings/[id]` - Update job posting
   - `DELETE /api/recruiter/job-postings/[id]` - Delete/close job posting

2. ✅ Create UI components:
   - `JobPostingsList.tsx` - List view of job postings
   - `CreateJobPostingModal.tsx` - Form to create/edit job posting
   - `JobPostingCard.tsx` - Display job posting details
   - `JobPostingSelector.tsx` - Dropdown for selecting job posting

3. ✅ Add "Job Postings" section to recruiter dashboard

4. ✅ Update interview scheduling form to include job posting selection

5. ✅ Update interview request display to show job posting details

### **Phase 3: Interview Tracking System (Day 2-3)**

1. ✅ Create API endpoints:
   - `POST /api/interview/[requestId]/feedback` - Submit feedback
   - `GET /api/interview/[requestId]/feedback` - Get feedback (for both parties)
   - `PUT /api/interview/[requestId]/status` - Update interview status
   - `GET /api/recruiter/interview-completion-status/[candidateId]` - Check if recruiter can perform actions

2. ✅ Create feedback form components:
   - `InterviewFeedbackForm.tsx` - Main feedback form
   - `RecruiterFeedbackForm.tsx` - Recruiter-specific fields
   - `CandidateFeedbackForm.tsx` - Candidate-specific fields

3. ✅ Implement automatic status updates:
   - Cron job or scheduled function to check interview times
   - Update status based on time windows
   - Send feedback form notifications

4. ✅ Create interview status tracking logic:
   - Check completion status before allowing actions
   - Update `interview_completion_tracking` table

### **Phase 4: Action Restrictions (Day 3)**

1. ✅ Update `candidate-decision.ts` API:
   - Add validation checks before allowing offer/rejection/second-round
   - Query `interview_completion_tracking` to verify eligibility
   - Return appropriate error messages

2. ✅ Update UI components:
   - `RecruiterDecisionModal.tsx` - Add disabled states with tooltips
   - `CandidateProfile.tsx` - Show action buttons conditionally
   - Add visual indicators for locked actions

3. ✅ Create helper functions:
   - `canSendOffer(recruiterId, candidateId)` - Check eligibility
   - `canSendRejection(recruiterId, candidateId)` - Check eligibility
   - `canRequestSecondRound(recruiterId, candidateId)` - Check eligibility

### **Phase 5: Candidate Profile Enhancements (Day 3)**

1. ✅ Update user profile:
   - Add work experience section
   - Add LinkedIn URL field
   - Add tools/skills section

2. ✅ Update interview request display:
   - Show recruiter profile when candidate receives request
   - Show job posting details
   - Show company information

3. ✅ Update survey form (if needed):
   - Modify last question to collect structured work experience
   - Or add separate work experience form

### **Phase 6: Testing & Bug Fixes (Day 4)**

1. ✅ Test all flows:
   - Create job posting
   - Schedule interview with job posting
   - Complete interview and submit feedback
   - Try to send offer before interview (should fail)
   - Send offer after interview (should succeed)
   - Test no-show scenarios
   - Test second round flow

2. ✅ Fix any bugs or edge cases

3. ✅ Update documentation

---

## 🔐 Security & Validation

### **Validation Rules:**

1. **Job Posting Validation:**
   - Job title is required
   - Recruiter can only edit/delete their own job postings

2. **Interview Feedback Validation:**
   - Only recruiter or candidate can submit feedback for their own interviews
   - Cannot submit feedback before interview scheduled time
   - Cannot submit duplicate feedback (one per party per interview)

3. **Action Restriction Validation:**
   - All checks must be done server-side (never trust client)
   - Cache completion status for performance (with TTL)

4. **Interview Status Validation:**
   - Cannot change status from `completed` back to `scheduled`
   - Status transitions must follow valid flow

---

## 📊 Analytics & Reporting

### **New Metrics to Track:**

1. **Interview Completion Rate:**
   - % of scheduled interviews that were completed
   - % of no-shows by party (candidate vs recruiter)

2. **Time to Feedback:**
   - Average time between interview end and feedback submission

3. **Action Unlock Rate:**
   - % of completed interviews that lead to offers
   - % of completed interviews that lead to rejections
   - % of completed interviews that lead to second rounds

4. **Job Posting Performance:**
   - Number of interviews per job posting
   - Number of offers per job posting
   - Conversion rate per job posting

---

## 🚀 Future Enhancements

1. **Automated Meeting Detection:**
   - Integrate Zoom/Google Meet APIs to automatically detect attendance
   - Auto-mark interviews as completed if both parties joined

2. **Interview Reminders:**
   - Send reminders 24 hours before interview
   - Send reminders 1 hour before interview

3. **Rescheduling Flow:**
   - Allow candidates/recruiters to request rescheduling
   - Track rescheduling history

4. **Interview Analytics Dashboard:**
   - Visualize interview completion rates
   - Show no-show trends
   - Display feedback ratings over time

5. **Bulk Actions:**
   - Allow recruiters to schedule multiple interviews at once
   - Bulk send feedback requests

---

## ❓ Open Questions

1. **Feedback Deadline:**
   - How long should we wait for feedback before auto-marking?
   - Should there be a hard deadline (e.g., 7 days)?

2. **No-Show Handling:**
   - Should no-shows count as "completed interactions" for action unlocking?
   - Or should only successful interviews unlock actions?

3. **Second Round Logic:**
   - Can recruiters request unlimited second rounds?
   - Or should there be a maximum (e.g., 3 rounds)?

4. **Job Posting Lifecycle:**
   - Can recruiters edit active job postings?
   - What happens to interviews linked to closed job postings?

5. **Work Experience Collection:**
   - Should we update the survey form to collect structured experience?
   - Or add a separate profile section for work experience?

---

## 📝 Notes

- All interview tracking must be **server-side validated**
- Feedback forms should be **mobile-friendly**
- Consider **email notifications** for feedback requests
- **Caching** interview completion status for performance
- **Audit logs** for all status changes and actions

---

**Last Updated:** January 5, 2026  
**Status:** Planning Phase  
**Estimated Timeline:** 3-4 days development + 1 day testing

