# Velric Wrapped - Implementation Plan

## 📋 Project Overview

Create a "Wrapped" experience (similar to Spotify Wrapped, LinkedIn Wrapped) for Velric users that showcases their achievements, growth, and personality over the past year.

**Goal**: Increase user engagement, celebrate achievements, and create shareable content that drives organic growth.

---

## 🎯 Core Features

### 1. Dashboard Banner
- Prominent call-to-action banner on user dashboard
- "See Your Velric 2024 Wrapped 🎉"
- Animated entrance with gradient background
- Dismissable (stores preference in localStorage)
- Only shows if user has activity (missions > 0)

### 2. Wrapped Slideshow Experience
- 10 animated slides telling user's year story
- Keyboard navigation (← → arrows, spacebar)
- Mouse/touch navigation (click/tap zones)
- Swipe gestures for mobile
- Progress bar indicator
- Smooth Framer Motion transitions

### 3. Data-Driven Insights
- Real metrics from user's actual activity
- Personality archetype determination
- AI-generated personalized commentary (optional)
- Comparative stats (percentile, rankings)

### 4. Shareable Output
- Final summary card optimized for sharing
- Social media ready dimensions
- Copy-to-clipboard functionality
- Download as image (future enhancement)

---

## 📊 Available Data (from Database)

### User Profile Data
- `created_at` - Account age
- `name` - User name
- `profile_complete` - Completeness %
- `tools_skills` - Skills array
- `work_experience` - Experience level
- `survey_completed_at` - Survey completion

### Mission Data (V1)
- Total missions: completed, in_progress, submitted
- `velric_score` - Score per mission
- `grade` - 0-100 grade
- `difficulty` - Beginner/Intermediate/Advanced
- `code_language` - Programming language used
- `started_at`, `submitted_at`, `completed_at` - Timestamps
- `tab_switch_count` - Activity metric
- `feedback` - Feedback received
- Skills learned (via mission_skills junction)

### Mission Data (V2 - Mutated Missions)
- Blueprint-based missions
- `attempt_count` - Number of attempts
- `tests_passed` - Boolean pass/fail
- `tests_succeeded`, `tests_failed` - Test counts
- `final_score` - 0-10 score
- `letter_grade` - A+, A, A-, B+, B, etc.
- `velric_score_delta` - Score change
- `execution_time_ms` - Completion time
- `ai_feedback` - AI analysis

### Analytics Data
- Profile views (monthly count)
- Score growth (30-day comparison)
- Percentile rank (user's position vs all users)
- Quick stats (score growth, completeness, views)

### Interview Data
- Interview requests received
- Interview feedback ratings (1-5):
  - Technical skills
  - Communication skills
  - Cultural fit
  - Overall rating
- Recommendation (strong-yes to strong-no)
- Completion status

### Temporal Data
- All timestamps available for pattern analysis:
  - Day of week distribution
  - Hour of day distribution
  - Month distribution
  - Activity streaks

---

## 🎬 Slide-by-Slide Breakdown

### Slide 1: Intro - "Your Year at Velric"
**Visual**: Large "2024 WRAPPED" title with animated entrance
**Data Shown**:
- "Hey [Name], what a year it's been!"
- Member since: [created_at formatted]
- Active for: [X days/months]
- Teaser: "Let's see what you accomplished..."

**Animation**: Title falls in with spring effect, text fades in sequentially

---

### Slide 2: The Numbers - "Your Impact"
**Visual**: Big bold numbers with kinetic background shapes
**Data Shown**:
- Total missions completed (V1 + V2)
- Current Velric Score (large, centered)
- Percentile rank: "Top X% of all users!"
- Score growth: "+X% from last period"

**Animation**: Numbers count up with spring animation

**Calculation**:
```sql
-- Total missions
SELECT COUNT(*) FROM user_mission WHERE user_id = ? AND status = 'completed'
UNION ALL
SELECT COUNT(*) FROM mutated_missions WHERE user_id = ? AND status = 'passed'

-- Velric score (from API)
-- Percentile (from API)
-- Score growth (from API)
```

---

### Slide 3: Mission Mastery - "The Grind"
**Visual**: Mission cards with difficulty badges
**Data Shown**:
- V1 missions completed: [count]
- V2 missions passed: [count]
- Average grade: [X/100 or letter grade]
- Best grade achieved: [A+]
- Difficulty breakdown:
  - Beginner: X missions
  - Intermediate: Y missions
  - Advanced: Z missions
- "You completed a mission every X days!"

**Animation**: Cards flip in, difficulty bars fill

**Calculation**:
```sql
-- V1 missions by difficulty
SELECT difficulty, COUNT(*)
FROM user_mission um
JOIN missions m ON um.mission_id = m.id
WHERE um.user_id = ? AND um.status = 'completed'
GROUP BY difficulty

-- V2 pass rate
SELECT
  COUNT(*) as total,
  SUM(CASE WHEN tests_passed THEN 1 ELSE 0 END) as passed
FROM mission_submissions
WHERE user_id = ?

-- Average grade
SELECT AVG(grade) FROM user_mission WHERE user_id = ? AND grade IS NOT NULL
```

---

### Slide 4: Skills & Languages - "You Leveled Up"
**Visual**: Skill tag cloud with size based on usage
**Data Shown**:
- Programming languages used: [JavaScript, Python, Go]
- Top 5 skills learned: [React, Node.js, SQL, Docker, Git]
- Categories mastered: [Frontend, Backend, DevOps]
- Frameworks explored: [Next.js, Express, FastAPI]
- "You're becoming a [polyglot/specialist]!"

**Animation**: Skills pop in with stagger effect

**Calculation**:
```sql
-- Languages used
SELECT DISTINCT code_language, COUNT(*) as count
FROM user_mission
WHERE user_id = ? AND code_language IS NOT NULL
GROUP BY code_language
ORDER BY count DESC

-- Skills learned
SELECT s.name, COUNT(*) as count
FROM user_mission um
JOIN mission_skills ms ON um.mission_id = ms.mission_id
JOIN skills s ON ms.skill_id = s.id
WHERE um.user_id = ? AND um.status = 'completed'
GROUP BY s.name
ORDER BY count DESC
LIMIT 5
```

---

### Slide 5: The Challenge - "Testing Your Limits"
**Visual**: Trophy/medal icons with stats
**Data Shown**:
- Hardest difficulty attempted: [Advanced]
- V2 test pass rate: [85%]
- Average attempts to pass: [2.3 tries]
- Fastest mission completion: [23 minutes]
- Longest mission time: [4 hours 12 minutes]
- Total time invested: [87 hours]
- "You're not afraid of a challenge!"

**Animation**: Stats reveal with progress bars

**Calculation**:
```sql
-- Pass rate
SELECT
  COUNT(*) * 100.0 / COUNT(DISTINCT mutated_mission_id) as pass_rate
FROM mission_submissions
WHERE user_id = ?

-- Completion times
SELECT
  MIN(EXTRACT(EPOCH FROM (completed_at - started_at))/60) as fastest_minutes,
  MAX(EXTRACT(EPOCH FROM (completed_at - started_at))/60) as longest_minutes,
  SUM(EXTRACT(EPOCH FROM (completed_at - started_at))/3600) as total_hours
FROM user_mission
WHERE user_id = ? AND started_at IS NOT NULL AND completed_at IS NOT NULL
```

---

### Slide 6: Your Influence - "Getting Noticed"
**Visual**: Eye icon with radiating waves
**Data Shown**:
- Profile views this month: [X views]
- Interview requests received: [Y requests]
- Profile completeness: [95%]
- Average interview rating: [4.5/5 stars]
  - Technical skills: 4.7/5
  - Communication: 4.8/5
  - Overall recommendation: "Strong Yes"
- "People are paying attention!"

**Animation**: Numbers pulse, stars fill

**Calculation**:
```sql
-- Profile views (from API)

-- Interview requests
SELECT COUNT(*) FROM interview_requests WHERE candidate_id = ?

-- Interview ratings
SELECT
  AVG(technical_skills_rating) as tech_avg,
  AVG(communication_skills_rating) as comm_avg,
  AVG(overall_rating) as overall_avg
FROM interview_feedback
WHERE interview_request_id IN (
  SELECT id FROM interview_requests WHERE candidate_id = ?
)
```

---

### Slide 7: Your Rhythm - "When You Shine"
**Visual**: Clock/calendar heat map
**Data Shown**:
- Most active month: [October - 15 missions]
- Busiest day of week: [Tuesday]
- Peak activity time: [9pm - 11pm]
- Time distribution:
  - Morning (6am-12pm): 20%
  - Afternoon (12pm-6pm): 30%
  - Evening (6pm-10pm): 35%
  - Night (10pm-6am): 15%
- Weekday vs Weekend: [70% / 30%]
- "You're a [night owl/early bird/weekend warrior]!"

**Animation**: Clock hands rotate, bars fill

**Calculation**:
```sql
-- Activity by month
SELECT
  DATE_TRUNC('month', completed_at) as month,
  COUNT(*) as count
FROM user_mission
WHERE user_id = ? AND completed_at IS NOT NULL
GROUP BY month
ORDER BY count DESC
LIMIT 1

-- Activity by day of week
SELECT
  EXTRACT(DOW FROM completed_at) as day_of_week,
  COUNT(*) as count
FROM user_mission
WHERE user_id = ? AND completed_at IS NOT NULL
GROUP BY day_of_week
ORDER BY count DESC

-- Activity by hour
SELECT
  EXTRACT(HOUR FROM completed_at) as hour,
  COUNT(*) as count
FROM user_mission
WHERE user_id = ? AND completed_at IS NOT NULL
GROUP BY hour
ORDER BY count DESC
```

---

### Slide 8: The Journey - "Your Growth Story"
**Visual**: Line chart showing score progression
**Data Shown**:
- Starting score: [45]
- Current score: [78]
- Growth: [+73%]
- Biggest score jump: [June: +15 points]
- Month-by-month score progression (line chart)
- "From rookie to rockstar!"

**Animation**: Line draws from left to right, points pop in

**Calculation**:
```sql
-- Monthly score progression
SELECT
  DATE_TRUNC('month', completed_at) as month,
  AVG(velric_score) as avg_score
FROM user_mission
WHERE user_id = ? AND velric_score IS NOT NULL AND completed_at IS NOT NULL
GROUP BY month
ORDER BY month ASC

-- Calculate growth
-- First month score vs latest month score
```

---

### Slide 9: Your Archetype - "The Personality"
**Visual**: Large emoji + archetype name with traits
**Data Shown**:
- Personality archetype (one of 10):
  - 🚀 **The Speedrunner**: Fast completion times
  - 🎯 **The Perfectionist**: High grades (avg > 90)
  - 🔥 **The Grinder**: Most missions completed
  - 💻 **The Polyglot**: 3+ languages used
  - 🧪 **The Debugger**: High test pass rate (>90%)
  - 🌙 **The Night Owl**: Most activity 10pm-6am
  - 📈 **The Climber**: Highest score growth %
  - ⭐ **The Elite**: Top 10% percentile
  - 🎓 **The Learner**: Most diverse skills (10+)
  - 💼 **The Recruiter Magnet**: High profile views

- Traits (3-4 descriptors):
  - "Lightning fast completions"
  - "Night owl tendencies"
  - "Code quality obsessed"
  - "Always learning"

- AI-generated roast/compliment:
  - "You completed 47 missions but still can't fix that one typo in your bio. Classic developer move!"

**Animation**: Emoji rotates in with scale, traits fade in with stagger

**Archetype Scoring Logic**:
```javascript
// Calculate scores for each archetype
const scores = {
  speedrunner: avgCompletionTime < 45 ? 10 : 0,
  perfectionist: avgGrade > 90 ? 10 : 0,
  grinder: totalMissions > 50 ? 10 : 0,
  polyglot: uniqueLanguages >= 3 ? 10 : 0,
  debugger: testPassRate > 90 ? 10 : 0,
  nightOwl: nightTimeActivity > 40 ? 10 : 0,
  climber: scoreGrowth > 50 ? 10 : 0,
  elite: percentile <= 10 ? 10 : 0,
  learner: uniqueSkills >= 10 ? 10 : 0,
  recruiterMagnet: profileViews > 100 ? 10 : 0
};

// Winner is highest score
const archetype = Object.keys(scores).reduce((a, b) =>
  scores[a] > scores[b] ? a : b
);
```

---

### Slide 10: The Finale - "Your 2024 in a Card"
**Visual**: Shareable summary card (Instagram story format)
**Data Shown**:
- Large headline: "Completed [47] missions"
- Secondary stats:
  - "Earned [78] Velric Score"
  - "Learned [12] new skills"
  - "Top [5]% of users"
- Motivational tagline: "Here's to crushing 2025 🚀"
- Share buttons:
  - Twitter
  - LinkedIn
  - Copy link
  - Download image (future)

**Animation**: Card scales in, confetti burst

---

## 🏗️ Technical Architecture

### File Structure
```
velric/
├── pages/
│   └── wrapped.tsx                    # Main wrapped route
├── components/
│   ├── dashboard/
│   │   └── WrappedBanner.tsx         # Dashboard banner CTA
│   └── wrapped/
│       ├── WrappedContainer.tsx      # Main slideshow container
│       ├── ProgressBar.tsx           # Progress indicator
│       ├── Navigation.tsx            # Keyboard/swipe handlers
│       ├── slides/
│       │   ├── IntroSlide.tsx        # Slide 1
│       │   ├── NumbersSlide.tsx      # Slide 2
│       │   ├── MissionSlide.tsx      # Slide 3
│       │   ├── SkillsSlide.tsx       # Slide 4
│       │   ├── ChallengeSlide.tsx    # Slide 5
│       │   ├── InfluenceSlide.tsx    # Slide 6
│       │   ├── RhythmSlide.tsx       # Slide 7
│       │   ├── JourneySlide.tsx      # Slide 8
│       │   ├── ArchetypeSlide.tsx    # Slide 9
│       │   └── FinaleSlide.tsx       # Slide 10
│       └── shared/
│           ├── SlideLayout.tsx       # Reusable slide wrapper
│           ├── AnimatedNumber.tsx    # Count-up animation
│           └── KineticBackground.tsx # Animated shapes
├── store/
│   └── wrapped-store.ts              # Zustand state management
├── lib/
│   └── wrapped/
│       ├── analysis.ts               # Data aggregation logic
│       ├── archetype.ts              # Personality calculation
│       └── utils.ts                  # Helper functions
├── pages/api/
│   └── wrapped/
│       ├── analysis.ts               # GET wrapped data
│       └── generate-insights.ts      # POST AI insights (optional)
└── types/
    └── wrapped.ts                    # TypeScript interfaces
```

### State Management (Zustand)
```typescript
// store/wrapped-store.ts
interface WrappedStore {
  // Data
  analysis: WrappedAnalysis | null;
  aiInsights: AIInsights | null;

  // UI State
  currentSlide: number;
  totalSlides: number;
  isLoading: boolean;
  error: string | null;

  // Actions
  setAnalysis: (data: WrappedAnalysis) => void;
  setAIInsights: (data: AIInsights) => void;
  nextSlide: () => void;
  prevSlide: () => void;
  goToSlide: (index: number) => void;
  reset: () => void;
}
```

### TypeScript Interfaces
```typescript
// types/wrapped.ts
export interface WrappedAnalysis {
  user: {
    name: string;
    memberSince: string;
    daysActive: number;
  };

  overview: {
    totalMissions: number;
    velricScore: number;
    percentile: number;
    scoreGrowth: number;
  };

  missions: {
    v1Completed: number;
    v2Passed: number;
    avgGrade: number;
    bestGrade: string;
    difficulties: {
      beginner: number;
      intermediate: number;
      advanced: number;
    };
  };

  skills: {
    languages: Array<{ name: string; count: number }>;
    topSkills: Array<{ name: string; count: number }>;
    categories: string[];
    frameworks: string[];
  };

  challenges: {
    passRate: number;
    avgAttempts: number;
    fastestCompletion: number;
    longestCompletion: number;
    totalHours: number;
  };

  influence: {
    profileViews: number;
    interviewRequests: number;
    profileCompleteness: number;
    avgRating: number;
    ratings: {
      technical: number;
      communication: number;
      overall: number;
    };
  };

  rhythm: {
    mostActiveMonth: { month: string; count: number };
    busiestDay: string;
    peakHour: string;
    timeDistribution: {
      morning: number;
      afternoon: number;
      evening: number;
      night: number;
    };
    weekdayVsWeekend: { weekday: number; weekend: number };
  };

  journey: {
    startingScore: number;
    currentScore: number;
    growthPercentage: number;
    monthlyScores: Array<{ month: string; score: number }>;
    biggestJump: { month: string; increase: number };
  };

  archetype: {
    type: string;
    emoji: string;
    traits: string[];
    description: string;
  };
}

export interface AIInsights {
  intro: string;
  overview: string;
  missions: string;
  skills: string;
  challenges: string;
  influence: string;
  rhythm: string;
  journey: string;
  archetype: {
    roast: string;
    prediction: string;
  };
  finale: {
    headline: string;
    caption: string;
    hashtags: string[];
  };
}
```

---

## 🎨 Design System

### Color Palette

**Option A: Spotify-Inspired (Bold & Dark)**
- Primary: `#1DB954` (Spotify Green)
- Accent 1: `#FF00FE` (Magenta)
- Accent 2: `#FF5733` (Orange-Red)
- Background: `#000000` (Black)
- Text: `#FFFFFF` (White)

**Option B: Velric Brand (Purple/Blue)**
- Primary: `#8B5CF6` (Purple-500)
- Accent 1: `#3B82F6` (Blue-500)
- Accent 2: `#06B6D4` (Cyan-500)
- Background: `#0F172A` (Slate-900)
- Text: `#F8FAFC` (Slate-50)

**Recommendation**: Use Option B (Velric Brand) for consistency with existing dashboard

### Typography
- Font: Inter (existing Velric font) or Otilito Sans (for wrapped-specific boldness)
- Sizes: Large viewport-relative (text-6xl to text-9xl for impact)
- Weight: Heavy use of font-bold and font-black
- Letter spacing: Tracking-tight to tracking-wide for emphasis

### Animation Timings
- Slide transitions: 500ms ease-out
- Element stagger: 100-200ms delays
- Spring animations: stiffness 150, damping 15
- Number count-ups: 1000-2000ms duration

### Layout
- Full-screen slides: `h-screen w-screen`
- Centered content: Flexbox with justify-center items-center
- Padding: Responsive (p-4 md:p-8 lg:p-12)
- z-index layering for background effects

---

## 🔌 API Endpoints

### GET `/api/wrapped/analysis`
**Purpose**: Fetch all wrapped data for authenticated user

**Request**:
```typescript
GET /api/wrapped/analysis?year=2024
Authorization: Bearer {token}
```

**Response**:
```typescript
{
  success: true,
  data: WrappedAnalysis,
  generatedAt: "2024-12-15T10:30:00Z"
}
```

**Implementation**:
1. Authenticate user
2. Query missions (V1 + V2)
3. Query analytics data
4. Query interview data
5. Calculate temporal patterns
6. Determine personality archetype
7. Return aggregated analysis

**Performance Considerations**:
- Cache results for 24 hours
- Use database indexes on user_id, created_at, completed_at
- Paginate large datasets if needed

---

### POST `/api/wrapped/generate-insights` (Optional - AI Enhancement)
**Purpose**: Generate AI-powered personalized insights using Claude API

**Request**:
```typescript
POST /api/wrapped/generate-insights
Authorization: Bearer {token}
Content-Type: application/json

{
  analysis: WrappedAnalysis
}
```

**Response**:
```typescript
{
  success: true,
  insights: AIInsights
}
```

**Implementation**:
1. Authenticate user
2. Send analysis summary to Claude API
3. Use custom system prompt for Velric context
4. Parse JSON response
5. Return insights

**System Prompt Template**:
```
You are a witty, encouraging career coach reviewing a user's Velric year-in-review.
Context: Velric is a platform where users complete coding missions to improve skills.

User Data:
- Completed {X} missions
- Velric score: {Y}
- Top skills: {skills}
- Archetype: {archetype}

Generate personalized, encouraging insights with a touch of humor. Be specific to their data.
Tone: Professional yet friendly, motivating, slightly playful.

Return JSON with the following structure:
{
  "intro": "...",
  "overview": "...",
  "missions": "...",
  ...
}
```

**Fallback**: If API fails, use template-based insights generated client-side

---

## 📱 User Flow

### Entry Points
1. **Dashboard Banner**: Persistent banner on dashboard (dismissable)
2. **Navigation Menu**: "My Wrapped" link in sidebar/profile dropdown
3. **Direct URL**: `/wrapped` route

### Navigation Flow
```
Dashboard → Click "See Your Wrapped" → Wrapped Page (Slide 1)
  ↓
Slide 1 (Intro)
  ↓
Slide 2 (Numbers) ← → Navigate with arrows/clicks/swipes
  ↓
Slide 3 (Missions)
  ↓
... (slides 4-9)
  ↓
Slide 10 (Finale) → Share → Back to Dashboard
```

### Exit Points
- Close button (X) in top-right → Returns to dashboard
- Share complete → Returns to dashboard
- Browser back button → Returns to previous page

---

## 🧪 Testing Strategy

### Unit Tests
- Archetype calculation logic
- Data aggregation functions
- Date/time formatting utilities
- Animation timing calculations

### Integration Tests
- API endpoint responses
- Data fetching and error handling
- State management (Zustand store)

### E2E Tests (Playwright/Cypress)
- Full slideshow navigation
- Keyboard shortcuts
- Mobile swipe gestures
- Share functionality
- Banner display/dismiss

### Visual Regression Tests
- Screenshot comparison for each slide
- Responsive layout validation

---

## 🚀 Implementation Phases

### Phase 1: Foundation (Days 1-2)
- [ ] Create file structure
- [ ] Set up Zustand store
- [ ] Define TypeScript interfaces
- [ ] Create API endpoint `/api/wrapped/analysis`
- [ ] Test data aggregation logic

### Phase 2: Banner Component (Day 2)
- [ ] Create `WrappedBanner.tsx`
- [ ] Add to `user-dashboard.tsx`
- [ ] Implement dismiss functionality
- [ ] Add localStorage persistence
- [ ] Test on dashboard

### Phase 3: Wrapped Page Shell (Day 3)
- [ ] Create `/pages/wrapped.tsx` route
- [ ] Create `WrappedContainer.tsx` with navigation
- [ ] Implement `ProgressBar.tsx`
- [ ] Add keyboard/swipe handlers
- [ ] Set up slide transitions (Framer Motion)

### Phase 4: Slides 1-5 (Days 4-5)
- [ ] Build Slide 1: Intro
- [ ] Build Slide 2: Numbers
- [ ] Build Slide 3: Missions
- [ ] Build Slide 4: Skills
- [ ] Build Slide 5: Challenges
- [ ] Add animations for each

### Phase 5: Slides 6-10 (Days 6-7)
- [ ] Build Slide 6: Influence
- [ ] Build Slide 7: Rhythm
- [ ] Build Slide 8: Journey (with chart)
- [ ] Build Slide 9: Archetype
- [ ] Build Slide 10: Finale (shareable card)
- [ ] Add animations for each

### Phase 6: Polish & Animations (Day 8)
- [ ] Refine all transitions
- [ ] Add kinetic background effects
- [ ] Optimize animation performance
- [ ] Add loading states
- [ ] Error handling

### Phase 7: AI Insights (Optional - Day 9)
- [ ] Create `/api/wrapped/generate-insights` endpoint
- [ ] Integrate Claude API
- [ ] Add AI insights to slides
- [ ] Implement fallback templates

### Phase 8: Testing & Launch (Day 10)
- [ ] Write unit tests
- [ ] E2E testing
- [ ] Mobile responsiveness check
- [ ] Performance optimization
- [ ] Deploy to staging
- [ ] User acceptance testing
- [ ] Deploy to production

---

## 🎯 Success Metrics

### User Engagement
- % of users who click the banner
- % of users who complete all 10 slides
- Average time spent on wrapped page
- Bounce rate per slide

### Viral Potential
- Number of shares (Twitter, LinkedIn)
- Click-through rate from shared cards
- New user signups from shared links

### Technical Performance
- Page load time (target: < 2s)
- Animation frame rate (target: 60fps)
- API response time (target: < 500ms)
- Error rate (target: < 1%)

---

## ❓ Open Questions & Decisions

### 1. Design Direction
- **Question**: Use Spotify-inspired bold/dark design or adapt to Velric's purple/blue theme?
- **Recommendation**: Velric purple/blue for brand consistency
- **Decision**: [ ] To be confirmed

### 2. AI Insights
- **Question**: Integrate Claude API for personalized insights or use templates?
- **Recommendation**: Start with templates, add AI as Phase 7 enhancement
- **Decision**: [ ] To be confirmed

### 3. Timeframe
- **Question**: Show "2024 Wrapped" (all-time) or "Last 12 Months" (rolling)?
- **Recommendation**: "2024 Wrapped" for now, add year selector later
- **Decision**: [ ] To be confirmed

### 4. Sharing
- **Question**: Which social platforms to support for sharing?
- **Recommendation**: Twitter, LinkedIn, Copy Link (start simple)
- **Decision**: [ ] To be confirmed

### 5. Access Timing
- **Question**: When should wrapped be available? Year-round or December only?
- **Recommendation**: Year-round access, but heavy promotion in December
- **Decision**: [ ] To be confirmed

### 6. Minimum Activity Threshold
- **Question**: Should users with < X missions see wrapped?
- **Recommendation**: Minimum 3 completed missions for meaningful data
- **Decision**: [ ] To be confirmed

### 7. Chart Library
- **Question**: Which library for Slide 8 journey chart?
- **Options**: Recharts, Chart.js, D3.js, or custom SVG
- **Recommendation**: Recharts (React-friendly, simple)
- **Decision**: [ ] To be confirmed

---

## 📚 Dependencies & Tools

### New Dependencies to Install
```bash
npm install framer-motion        # Animations
npm install recharts             # Charts (for journey slide)
npm install zustand              # State management (if not already installed)
npm install date-fns             # Date formatting
npm install @anthropic-ai/sdk    # Claude API (optional for AI insights)
```

### Existing Dependencies to Leverage
- React/Next.js (already in project)
- Tailwind CSS (styling)
- TypeScript (type safety)
- Supabase/Postgres (database)

---

## 🔒 Privacy & Security

### Data Handling
- All wrapped data is personal and user-specific
- No sharing of individual metrics with other users
- Percentile calculations are anonymous (no user identification)

### API Security
- Require authentication for `/api/wrapped/*` endpoints
- Validate user owns the data being requested
- Rate limit to prevent abuse (max 10 requests/minute)

### Sharing
- Shareable cards contain only summary stats (no PII)
- No email or personal info in shared content
- Share links are public but non-indexed

---

## 🐛 Known Limitations & Future Enhancements

### Current Limitations
- Only shows current year data (not historical years)
- No comparison to previous years
- Manual sharing only (no auto-post)
- No download as image functionality

### Future Enhancements (v2)
- [ ] Year selector (2023, 2024, 2025)
- [ ] Year-over-year comparison slides
- [ ] Download wrapped as image/PDF
- [ ] Auto-post to social media
- [ ] Email summary to user
- [ ] Team/company wrapped (for recruiters)
- [ ] Animated video export (MP4)
- [ ] Leaderboard (opt-in, anonymous)

---

## 📝 Notes & References

### Reference Implementation
- Bank Wrapped project: `/Users/MAC/Documents/projects/work/frontend/bank-wrapped`
- Key learnings:
  - Client-side processing for privacy
  - 10 slides is optimal for storytelling
  - Personality archetypes are highly engaging
  - AI insights add personalization
  - Kinetic animations elevate experience

### Design Inspiration
- Spotify Wrapped (music)
- LinkedIn Year in Review (professional)
- GitHub Octoverse (developer)
- Duolingo Year in Review (learning)

### Velric Context
- Dashboard location: `pages/user-dashboard.tsx`
- Existing banner pattern: `components/dashboard/PendingFeedbackBanner.tsx`
- Color scheme: Purple/Blue theme
- User base: Developers/candidates completing coding missions

---

## ✅ Next Steps

1. **Review this plan** with team/stakeholders
2. **Make decisions** on open questions (design, AI, timeframe)
3. **Set up development environment** (install dependencies)
4. **Start Phase 1**: Create foundation and API endpoint
5. **Iterate quickly**: Build banner → test → build slides → test
6. **Launch**: Deploy to production before end of year

---

**Document Version**: 1.0
**Created**: 2024-01-13
**Author**: Claude (with Velric team)
**Status**: Planning - Awaiting Approval
