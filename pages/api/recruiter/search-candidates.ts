import type { NextApiRequest, NextApiResponse } from "next";
import { supabase, USE_DUMMY } from "@/lib/supabaseClient";
import { withAuth } from "@/lib/apiAuth";
import { normalizeSearchCriteria } from "@/utils/normalizeSearchCriteria";
import OpenAI from "openai";

// Initialize OpenAI client
let openai: OpenAI | null = null;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

// Fuzzy matching utility function using Levenshtein distance
// Measures similarity between two strings (0 = no match, 1 = exact match)
const calculateStringSimilarity = (str1: string, str2: string): number => {
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();
  
  if (s1 === s2) return 1; // Exact match
  
  const longer = s1.length > s2.length ? s1 : s2;
  const shorter = s1.length > s2.length ? s2 : s1;
  
  if (longer.length === 0) return 1.0;
  
  const editDistance = getLevenshteinDistance(longer, shorter);
  return (longer.length - editDistance) / longer.length;
};

// Calculate Levenshtein distance between two strings
const getLevenshteinDistance = (s1: string, s2: string): number => {
  const costs: number[] = [];
  
  for (let i = 0; i <= s1.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= s2.length; j++) {
      if (i === 0) {
        costs[j] = j;
      } else if (j > 0) {
        let newValue = costs[j - 1];
        if (s1.charAt(i - 1) !== s2.charAt(j - 1)) {
          newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
        }
        costs[j - 1] = lastValue;
        lastValue = newValue;
      }
    }
    if (i > 0) costs[s2.length] = lastValue;
  }
  
  return costs[s2.length];
};

// Fuzzy match helper: checks if target string is similar to query (with typo tolerance)
// threshold: 0.7 = allows 30% difference (handles typos), 0.85 = stricter matching
const fuzzyMatch = (query: string, target: string, threshold: number = 0.75): boolean => {
  const similarity = calculateStringSimilarity(query, target);
  return similarity >= threshold;
};

// Fuzzy match in array: finds if any item in array is similar to query
const fuzzyMatchInArray = (query: string, targetArray: string[], threshold: number = 0.75): boolean => {
  return targetArray.some(item => fuzzyMatch(query, item, threshold));
};

/** Expand common role/industry synonyms so "swe", "software", "software engineer" return the same results. Whole-word, case-insensitive. */
function expandSearchSynonyms(text: string): string {
  if (!text || !text.trim()) return text;
  const synonyms: [RegExp, string][] = [
    [/\bswe\b/gi, "software engineering"],
    [/\bsoftware\s+engineer(s)?\b/gi, "software engineering"],
    [/\bsoftware\s+engineering\b/gi, "software engineering"],
    [/\bsoftware\s+enginner(s)?\b/gi, "software engineering"], // typo
    [/\bsofware\b/gi, "software engineering"], // typo
    [/\bsoftware\b/gi, "software engineering"],
    [/\bcs\b/gi, "computer science"],
  ];
  let out = text;
  for (const [re, replacement] of synonyms) {
    out = out.replace(re, replacement);
  }
  return out;
}

/** Closest Technology mission_focus options for "software engineering" style searches (survey options from getIndustryOptions('Technology')). */
const TECHNOLOGY_SOFTWARE_MISSION_FOCUS = [
  "Web Development (Frontend / Backend)",
  "Software Architecture & System Design",
];

/** Filler phrases to strip when detecting intent (e.g. "looking for software" -> "software"). */
const INTENT_FILLER_PHRASES = [
  "looking for",
  "need",
  "find",
  "want",
  "show me",
  "show",
  "get",
  "give me",
  "candidates in",
  "candidates for",
  "candidates",
  "hire",
  "searching for",
  "search for",
  "i'm looking for",
  "i am looking for",
  "we are looking for",
  "i need",
  "we need",
  "i want",
  "we want",
  "find me",
  "list",
  "who",
  "with",
  "please",
  "thanks",
  "thank you",
];

/** Other industry/role keywords – if present as primary intent, don’t treat as software-only. */
const OTHER_INTENT_KEYWORDS = [
  "finance",
  "marketing",
  "product manager",
  "pm ",
  " designer",
  "data scientist",
  "analyst",
  "sales",
  "hr ",
  "recruiter",
  "education",
  "accounting",
  "legal",
];

/** Normalize prompt to core intent: lowercase, single spaces, strip filler phrases. */
function normalizePromptIntent(text: string): string {
  let t = text.trim().toLowerCase().replace(/\s+/g, " ");
  for (const filler of INTENT_FILLER_PHRASES) {
    const re = new RegExp(`\\b${filler.replace(/\s+/g, "\\s+")}\\b`, "gi");
    t = t.replace(re, " ").replace(/\s+/g, " ").trim();
  }
  return t;
}

/** True when prompt intent is software-related and we have no other industry/role intent. */
function isSoftwareIntentPrompt(prompt: string): boolean {
  if (!prompt || !prompt.trim()) return false;
  const t = prompt.trim().toLowerCase();
  if (t.length > 120) return false;

  const core = normalizePromptIntent(prompt);
  if (!core || core.length > 60) return false;

  const softwareTerms = [
    "software",
    "swe",
    "software engineer",
    "software engineers",
    "software engineering",
    "sofware",
    "software enginner",
    "software enginners",
    "software dev",
    "software developer",
    "software developers",
    "dev",
    "developer",
    "developers",
    "tech",
  ];

  const hasSoftwareIntent = softwareTerms.some(
    (term) => core === term || core.startsWith(term + " ") || core.endsWith(" " + term) || core.includes(" " + term + " ")
  );
  if (!hasSoftwareIntent) return false;

  const hasOtherIntent = OTHER_INTENT_KEYWORDS.some(
    (kw) => core.includes(kw)
  );
  if (hasOtherIntent) return false;

  return true;
}

/** If prompt is software-intent and criteria have no industry/mission_focus, set Technology + software-engineering mission_focus so we only return related candidates. */
function mapSoftwareOnlyToSurveyCriteria(
  prompt: string,
  criteria: SearchCriteria
): void {
  if (
    !prompt ||
    (criteria.industries && criteria.industries.length > 0) ||
    (criteria.mission_focus && criteria.mission_focus.length > 0)
  )
    return;
  if (!isSoftwareIntentPrompt(prompt)) return;
  criteria.industries = ["Technology"];
  criteria.mission_focus = [...TECHNOLOGY_SOFTWARE_MISSION_FOCUS];
  console.log(
    "🔧 Mapped software-intent prompt to survey criteria: industries=Technology, mission_focus=",
    criteria.mission_focus
  );
}

interface SearchCriteria {
  name?: string;
  email?: string;
  industries?: string[];
  mission_focus?: string[];
  mission_subareas?: string[];
  strength_areas?: string[];
  skills?: string[];
  keywords?: string[];
  experience_level?: string;
  education_level?: string;
  learning_preference?: string;
  joining_availability?: string;
  min_velric_score?: number;
  min_missions_completed?: number;
  search_text?: string;
}

type SearchCandidatesResponse =
  | {
      success: true;
      candidates: Array<{
        id: string;
        name: string;
        email: string;
        velricScore?: number;
        missionsCompleted?: number;
        domain?: string;
        location?: string;
        profile_image?: string | null;
        matchReason?: string;
        industry?: string;
        mission_focus?: string[];
        mission_subareas?: string[];
        strength_areas?: string[];
        experience_summary?: string;
        education_level?: string;
        learning_preference?: string;
        joining_availability?: string;
        skills?: string[];
        graduation_year?: number | null;
        availability?: string | null;
      }>;
      searchCriteria?: SearchCriteria;
    }
  | { success: false; error: string };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SearchCandidatesResponse>
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { prompt } = req.body;

    console.log("📝 Received search prompt:", prompt);
    console.log("📝 Request body:", JSON.stringify(req.body, null, 2));

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      console.error("❌ Invalid prompt:", prompt);
      return res.status(400).json({
        success: false,
        error: "Search prompt is required",
      });
    }

    const searchPrompt = expandSearchSynonyms(prompt.trim());
    if (searchPrompt !== prompt.trim()) {
      console.log("📝 Expanded search synonyms:", searchPrompt);
    }

    // Require recruiter auth; restrict to company candidates when recruiter has a company
    const user = await withAuth(req, res);
    if (!user) return;
    if (!user.is_recruiter) {
      return res.status(403).json({
        success: false,
        error: "Forbidden. Recruiter access required.",
      });
    }
    const recruiterCompany = user.company?.trim() || null;
    const scope = (req.body?.scope as string)?.toLowerCase();
    // AI candidate search shows all candidates by default; pass scope: "company" to restrict to recruiter's company
    const scopeAll = scope !== "company";
    if (recruiterCompany) {
      if (scopeAll) {
        console.log("🔍 AI candidate search: showing all candidates (not filtering by company)");
      } else {
        console.log("🔍 Restricting search to company candidates:", recruiterCompany);
      }
    }

    // Step 0: Count total survey responses for context
    let totalSurveyResponses = 0;
    try {
      const { count, error: countError } = await supabase
        .from("survey_responses")
        .select("*", { count: "exact", head: true });
      
      totalSurveyResponses = count || 0;
      console.log(`📊 Total survey responses in database: ${totalSurveyResponses}`);
    } catch (err) {
      console.warn("⚠️ Could not fetch total survey count:", err);
    }

    // Step 1: Extract search criteria from prompt using ChatGPT
    let searchCriteria: SearchCriteria = {};
    
    if (!USE_DUMMY && openai) {
      try {
        console.log("🤖 Sending to ChatGPT for analysis...");
        
        const systemPrompt = `You are an advanced candidate search assistant. Your job is to understand what a recruiter is looking for and extract structured search criteria from their natural language prompt.

=== DATABASE SCHEMA & FIELD MAPPINGS ===

SURVEY FIELDS AVAILABLE (what recruiter can search on):
• industry (string) - User's main industry focus
  Valid values: ["Technology", "Finance", "Marketing", "Product Management", "Education"]
  
• mission_focus (array of strings) - Specific focus areas within industry
  Examples for Technology:
    - Web Development (Frontend / Backend)
    - Mobile App Development
    - Artificial Intelligence & Machine Learning
    - Data Science & Analytics
    - Cloud Computing & DevOps
    - Cybersecurity
    - Software Architecture & System Design
    - Blockchain & Web3
    - Internet of Things (IoT)
  Examples for Finance:
    - Financial Analysis & Modeling
    - Investment Banking
    - Corporate Finance
    - Risk Management
    - Accounting & Auditing
    - Wealth Management
    - Compliance & Regulatory Affairs
    - Consulting
  Examples for Marketing:
    - Digital Marketing
    - Content Marketing & Copywriting
    - Social Media Marketing
    - Growth Marketing
    - Brand Management
    - SEO & SEM
    - Performance Marketing
    - Market Research & Consumer Insights
    - Influencer & Community Marketing
  Examples for Product Management:
    - Product Strategy & Vision
    - User Research & Customer Discovery
    - Roadmapping & Prioritization
    - Agile & Scrum Methodologies
    - UX/UI Collaboration
    - Product Analytics
    - Go-To-Market Strategy
    - Stakeholder Management
    - Product Growth & Scaling
  Examples for Education:
    - Teaching & Instructional Design
    - Curriculum Development
    - Educational Technology (EdTech)
    - Assessment & Evaluation
    - Student Engagement Strategies
    - Online & Blended Learning
    - Academic Research
    - Training & Corporate Learning
    - Mentoring & Coaching

• mission_subareas (array of strings) - Detailed specializations (6 per mission_focus)
  Search for specific technical skills/specializations like:
    - React.js, Next.js, Vue.js, Angular (Frontend frameworks)
    - Node.js, Express, Django, FastAPI (Backend frameworks)
    - Python, JavaScript, Java, C++, C# (Programming languages)
    - AWS, Azure, GCP (Cloud platforms)
    - Docker, Kubernetes (Containerization)
    - Machine Learning, AI, Data Science
    - And 100+ other specializations

• strength_areas (array of strings) - Core competency strengths
  Values vary by industry, examples:
    TECHNOLOGY: Problem Solving, Coding & Debugging, System Design, Technical Communication, Learning New Technologies, Attention to Detail, Team Collaboration, Algorithmic Thinking, Performance Optimization
    FINANCE: Analytical & Quantitative Thinking, Financial Literacy, Risk Assessment, Decision Making, Attention to Accuracy, Data Interpretation, Ethical Judgment, Strategic Thinking, Client Communication
    MARKETING: Storytelling & Creativity, Data-Driven Decision Making, Persuasive Communication, Consumer Psychology, Campaign Planning, A/B Testing & Optimization, Trend Analysis, Brand Thinking, Collaboration
    PRODUCT MANAGEMENT: Leadership & Ownership, Strategic Thinking, User-Centric Mindset, Decision Making, Communication & Alignment, Problem Framing, Data Interpretation, Cross-Functional Collaboration, Prioritization
    EDUCATION: Communication & Explanation Skills, Empathy & Patience, Subject Matter Expertise, Lesson Planning, Adaptability, Mentoring Ability, Critical Thinking, Classroom Management, Continuous Learning

• education_level (string) - Educational background
  Valid values: ["High School", "Some College", "Bachelors Degree", "Masters Degree", "PhD", "Self-Taught", "Other"]

• year_of_graduation (number) - Year they graduated (1980-2040)

• joining_availability (string) - When they can start working
  Valid values: ["Immediately", "2 Weeks", "1 Month", "2+ Months"]

• learning_preference (string) - How they prefer to learn
  Valid values: ["Trial & Error Projects", "Reading & Study", "Balanced Approach"]

• experience_summary (text) - Long form description of their professional background
  Search this for keywords, technologies, frameworks, and domain knowledge

PERFORMANCE METRICS:
• velric_score (numeric 0-10) - Average score from missions completed
  IMPORTANT: When extracting score requirements:
  - "score > 5" → min_velric_score: 5
  - "score > 0" OR "velric score greater than 0" → min_velric_score: 0.1 (must be > 0, so use small positive)
  - "score >= 8" OR "at least 8" → min_velric_score: 8
  - "score = 0" OR "no score" → min_velric_score: 0 (or don't set this field)
  - "score < 5" → NOT SUPPORTED (we only filter for minimum, not maximum)
  - "high performing", "top performers" → min_velric_score: 7 (reasonable default for "high")
  Use in search with: "score > 5", "score >= 8", "high performing", "minimum score 6", "score greater than 0", etc.

• missions_completed (integer) - Count of completed missions
  Use in search with: "completed 5 missions", "10+ missions", "at least 3 missions", etc.

Total responses available: ${totalSurveyResponses}

=== SEARCH LOGIC ===

STEP 1 - IDENTIFY WHAT'S BEING SEARCHED:
1. Is recruiter looking for an industry? (Tech, Finance, Marketing, Product Mgmt, Education)
   → Use "industries" field
2. Is recruiter looking for specific mission focus areas? (e.g., "Frontend developers", "Data Scientists", "Product Managers")
   → Use "mission_focus" field
3. Is recruiter looking for specific skills/technologies? (e.g., "React", "Python", "AWS", "Machine Learning")
   → Use "mission_subareas" OR "skills" field (search in experience_summary)
4. Is recruiter looking for strength areas? (e.g., "Problem Solving", "Strategic Thinking", "Communication")
   → Use "strength_areas" field
5. Is recruiter looking for education level, availability, learning preference?
   → Use respective fields
6. Is recruiter looking for performance metrics? (score, missions completed)
   → Use "min_velric_score" or "min_missions_completed"

STEP 2 - CRITICAL DISTINCTIONS:
• "Product Management" (industry) vs "Product Manager" (skill/mission_focus)
  - "Find candidates in Product Management industry" → industries: ["Product Management"]
  - "Looking for Product Managers" → industries: ["Product Management"] OR mission_focus: ["Product Strategy & Vision"]
  - "PM with 5 years experience" → skills: ["Product Manager"] (if skill context)

• "Marketing person" → industries: ["Marketing"]
• "Marketing skills/techniques" → search in mission_focus or strength_areas

• Skills/Technologies are found in:
  1. mission_subareas (React, Python, AWS, Docker, etc.)
  2. experience_summary text search
  3. mission_focus if it contains the technology

STEP 3 - RETURN ONLY VALID JSON with these fields:
{
  "name": "exact name if mentioned" or null,
  "email": "email if mentioned" or null,
  "industries": ["Technology", "Finance", "Marketing", "Product Management", "Education"] or null,
  "mission_focus": ["Specific mission areas"] or null,
  "strength_areas": ["Core strengths being searched"] or null,
  "skills": ["technologies, frameworks, languages extracted from context"] or null,
  "keywords": ["important general keywords"] or null,
  "experience_level": "beginner|intermediate|advanced|senior" or null,
  "education_level": "High School|Some College|Bachelors Degree|Masters Degree|PhD|Self-Taught|Other" or null,
  "learning_preference": "Trial & Error Projects|Reading & Study|Balanced Approach" or null,
  "joining_availability": "Immediately|2 Weeks|1 Month|2+ Months" or null,
  "min_velric_score": minimum score (0-10) or null,
  "min_missions_completed": minimum count or null,
  "search_text": "fallback general search text" or null
}

=== EXAMPLES ===
• "Find candidates in Technology industry" → {"industries": ["Technology"]}
• "Show me Marketing people" → {"industries": ["Marketing"]}
• "Product Management professionals" → {"industries": ["Product Management"]}
• "React developers" → {"skills": ["React"], "mission_focus": ["Web Development (Frontend / Backend)"]}
• "Python and Machine Learning engineers" → {"skills": ["Python", "Machine Learning"], "mission_focus": ["Artificial Intelligence & Machine Learning"]}
• "Senior backend engineer in Finance" → {"industries": ["Finance"], "skills": ["Backend Development"], "experience_level": "senior"}
• "Candidates with score above 7" → {"min_velric_score": 7}
• "Velric score greater than 0" → {"min_velric_score": 0.1} (Must be > 0, so use 0.1)
• "Finance candidates with score > 0" → {"industries": ["Finance"], "min_velric_score": 0.1}
• "Score above 5" → {"min_velric_score": 5}
• "High performers who completed 10+ missions" → {"min_velric_score": 7, "min_missions_completed": 10}
• "Frontend developer in Tech with React and Next.js" → {"industries": ["Technology"], "mission_focus": ["Web Development (Frontend / Backend)"], "skills": ["React", "Next.js"]}
• "Data Scientists with ML experience" → {"mission_focus": ["Data Science & Analytics", "Artificial Intelligence & Machine Learning"], "skills": ["Machine Learning", "Data Science"]}
• "Product managers with strategic thinking" → {"industries": ["Product Management"], "strength_areas": ["Strategic Thinking", "Leadership & Ownership"]}
• "Masters graduates available immediately" → {"education_level": "Masters Degree", "joining_availability": "Immediately"}

Extract all relevant criteria. Use null for unmentioned fields. Focus on precision - only extract what the recruiter explicitly or clearly implicitly asked for.

=== HANDLING TYPOS & MISSPELLINGS ===

IMPORTANT: The system uses fuzzy matching to handle typos and misspellings. Even if the recruiter misspells something, the system will find approximate matches.

Examples of typos the system will handle:
• "Reactjs" → matches "React"
• "Pyton" → matches "Python"
• "Frontend developement" → matches "Frontend Development"
• "Machine Lerning" → matches "Machine Learning"
• "Technologyy" → matches "Technology"
• "Finace" → matches "Finance"
• "Data Scince" → matches "Data Science"
• "Product Managment" → matches "Product Management"
• "NextJS", "Next.JS" → matches "Next.js"

YOUR JOB: Extract the intended values cleanly (correct spelling), and the backend will handle fuzzy matching.

Examples:
• User says "I need a Pyton developer" → Extract {"skills": ["Python"]} (corrected)
• User says "React and Veu developers" → Extract {"skills": ["React", "Vue"]} (corrected)
• User says "Finace analysts" → Extract {"industries": ["Finance"]} (corrected)
• User says "Data sciance with ML" → Extract {"mission_focus": ["Data Science & Analytics"], "skills": ["Machine Learning"]} (corrected)

The backend will use fuzzy matching (75% similarity threshold) to match user input against database values even with typos.`;

        const completion = await openai.chat.completions.create({
          model: "gpt-4",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: searchPrompt },
          ],
          temperature: 0.2,
          max_tokens: 1000,
        });

        const response = completion.choices[0]?.message?.content;
        console.log("🤖 ChatGPT raw response:", response);

        if (response) {
          const cleaned = response
            .replace(/^```(?:json)?/gim, "")
            .replace(/```$/gm, "")
            .trim();
          
          const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
          const jsonText = jsonMatch ? jsonMatch[0] : cleaned;
          
          try {
            searchCriteria = JSON.parse(jsonText);
            
            // Post-processing: Handle "greater than 0" / "more than 0" velric score
            const promptLower = searchPrompt.toLowerCase();
            const wantsScoreAboveZero =
              promptLower.includes("greater than 0") ||
              promptLower.includes("> 0") ||
              promptLower.includes("more than 0");
            if (wantsScoreAboveZero) {
              const current = searchCriteria.min_velric_score;
              if (current === undefined || current === null || current === 0) {
                searchCriteria.min_velric_score = 0.1;
                console.log("🔧 Set min_velric_score = 0.1 for 'more/greater than 0' velric score");
              }
            }

            console.log("✅ Extracted search criteria:", JSON.stringify(searchCriteria, null, 2));

            // Normalize education_level: if it's an array, take the first element
            if (Array.isArray(searchCriteria.education_level)) {
              console.log("⚠️ education_level was an array, converting to single string:", searchCriteria.education_level);
              searchCriteria.education_level = searchCriteria.education_level[0] || null;
            }
          } catch (parseError) {
            console.error("❌ JSON parse error:", parseError);
            const keywords = searchPrompt.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
            searchCriteria = { keywords, search_text: searchPrompt };
            console.log("⚠️ Using fallback keyword extraction:", searchCriteria);
          }
        }
      } catch (aiError: any) {
        console.error("❌ ChatGPT API error:", aiError.message);
        const keywords = searchPrompt.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
        searchCriteria = { keywords, search_text: searchPrompt };
      }
    } else {
      console.log("⚠️ Using fallback keyword extraction");
      const keywords = searchPrompt.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      searchCriteria = { keywords, search_text: searchPrompt };
    }

     // Normalize criteria to exact survey/DB values (so prompt → keys/values matching survey form and candidates API)
     const normalized = normalizeSearchCriteria(searchCriteria);
     Object.assign(searchCriteria, normalized);
     if (Object.keys(normalized).length > 0) {
       console.log("✅ Normalized search criteria (survey/DB-aligned):", JSON.stringify(searchCriteria, null, 2));
     }

     // If user typed only software-related text (e.g. "software", "swe", "software engineer") with no other conditions,
     // map to Technology industry + closest mission_focus so we show the same data as for "swe".
     const originalPrompt = (typeof prompt === "string" && prompt.trim()) ? prompt.trim() : "";
     mapSoftwareOnlyToSurveyCriteria(originalPrompt, searchCriteria);

     // Step 2: Build optimized database query
     console.log("🔍 Building database query...");
     
     let userIds: string[] = [];
     
     // If searching by industry or mission_focus, fetch from survey_responses first to get ALL matching surveys
     if (searchCriteria.industries?.length || searchCriteria.mission_focus?.length) {
       console.log("🔍 Searching by industry/mission_focus - fetching from survey_responses first");
       
       // Fetch all survey responses (not limited by users table)
       const { data: allSurveys, error: surveyError } = await supabase
         .from("survey_responses")
         .select("user_id, industry, mission_focus");
       
       if (surveyError) {
         console.error("❌ Error fetching survey_responses:", surveyError);
       } else if (allSurveys && allSurveys.length > 0) {
         console.log(`📊 Found ${allSurveys.length} total survey responses in database`);
         
        // Filter by industry/mission_focus using fuzzy matching.
        // When BOTH industries and mission_focus are set, require BOTH to match (only show candidates that match the requested role).
        const hasIndustry = (searchCriteria.industries?.length ?? 0) > 0;
        const hasMissionFocus = (searchCriteria.mission_focus?.length ?? 0) > 0;
        const requireBoth = hasIndustry && hasMissionFocus;

        const matchingSurveys = allSurveys.filter(survey => {
          let industryMatch = false;
          let missionFocusMatch = false;

          if (hasIndustry && survey.industry) {
            industryMatch = searchCriteria.industries!.some(ind =>
              fuzzyMatch(ind, survey.industry, 0.78)
            );
          }
          if (hasMissionFocus && survey.mission_focus && Array.isArray(survey.mission_focus)) {
            missionFocusMatch = searchCriteria.mission_focus!.some(mf =>
              fuzzyMatchInArray(mf, survey.mission_focus as string[], 0.75)
            );
          }

          if (requireBoth) return industryMatch && missionFocusMatch;
          if (hasIndustry && hasMissionFocus === false) return industryMatch;
          if (hasMissionFocus && hasIndustry === false) return missionFocusMatch;
          return false;
        });
         
         console.log(`🎯 Found ${matchingSurveys.length} surveys matching industry/mission_focus criteria`);
         userIds = [...new Set(matchingSurveys.map(s => s.user_id).filter(Boolean))]; // Filter out null/empty values
         console.log(`👥 Unique users from matching surveys: ${userIds.length}`);
         
         // Validate that these users exist in the users table
         if (userIds.length > 0) {
           console.log(`🔍 Validating ${userIds.length} user IDs exist in users table...`);
           const { data: validUsers, error: validError } = await supabase
             .from("users")
             .select("id")
             .in("id", userIds)
             .eq("is_recruiter", false);
           
           if (validError) {
             console.error("❌ Error validating users:", validError);
           } else {
             const validUserIds = (validUsers || []).map(u => u.id);
             console.log(`✅ Validated ${validUserIds.length} users exist in users table`);
             userIds = validUserIds;
           }
         }
       }
     }
     
     // If no industry/mission_focus search or no matches, fall back to users table search
     if (userIds.length === 0) {
       console.log("🔍 Fetching users from users table");
       
       // Special case: if searching by education_level, mission_subareas, strength_areas, or joining_availability
       // These fields are in survey_responses, not users table. Must fetch surveys first
       if (searchCriteria.education_level || 
           (searchCriteria.mission_subareas && searchCriteria.mission_subareas.length > 0) ||
           (searchCriteria.strength_areas && searchCriteria.strength_areas.length > 0) ||
           searchCriteria.joining_availability) {
         console.log("🔍 Searching by education_level/mission_subareas/strength_areas/joining_availability - fetching all survey responses");
         
         // Fetch ALL survey responses to filter by education_level and other survey fields
         const { data: allSurveys, error: surveyError } = await supabase
           .from("survey_responses")
           .select("user_id, education_level, joining_availability, mission_subareas, strength_areas");
         
         if (surveyError) {
           console.error("❌ Error fetching survey_responses:", surveyError);
         } else if (allSurveys && allSurveys.length > 0) {
           console.log(`📊 Found ${allSurveys.length} total survey responses for education/joining/strength filtering`);
           
           // Filter by education_level and other survey fields
           const matchingSurveys = allSurveys.filter(survey => {
             // Check education_level
             if (searchCriteria.education_level && survey.education_level) {
               if (!fuzzyMatch(searchCriteria.education_level, survey.education_level, 0.70)) {
                 return false;
               }
             } else if (searchCriteria.education_level && !survey.education_level) {
               return false; // No education data but searching for specific education
             }
             
             // Check joining_availability
             if (searchCriteria.joining_availability && survey.joining_availability) {
               if (!fuzzyMatch(searchCriteria.joining_availability, survey.joining_availability, 0.75)) {
                 return false;
               }
             } else if (searchCriteria.joining_availability && !survey.joining_availability) {
               return false;
             }
             
             // Check mission_subareas
             if (searchCriteria.mission_subareas && searchCriteria.mission_subareas.length > 0) {
               const subAreasArray = Array.isArray(survey.mission_subareas) ? survey.mission_subareas : [];
               const matches = searchCriteria.mission_subareas.some(sa =>
                 subAreasArray.some((ss: string) => fuzzyMatch(sa, ss, 0.75))
               );
               if (!matches) return false;
             }
             
             // Check strength_areas
             if (searchCriteria.strength_areas && searchCriteria.strength_areas.length > 0) {
               const strengthAreasArray = Array.isArray(survey.strength_areas) ? survey.strength_areas : [];
               const matches = searchCriteria.strength_areas.some(sa =>
                 strengthAreasArray.some((ss: string) => fuzzyMatch(sa, ss, 0.75))
               );
               if (!matches) return false;
             }
             
             return true;
           });
           
           console.log(`🎯 Found ${matchingSurveys.length} surveys matching education/joining/strength criteria`);
           userIds = [...new Set(matchingSurveys.map(s => s.user_id).filter(Boolean))];
           console.log(`👥 Unique users from matching surveys: ${userIds.length}`);
           
           // Validate that these users exist in the users table
           if (userIds.length > 0) {
             console.log(`🔍 Validating ${userIds.length} user IDs exist in users table...`);
             const { data: validUsers, error: validError } = await supabase
               .from("users")
               .select("id")
               .in("id", userIds)
               .eq("is_recruiter", false);
             
             if (validError) {
               console.error("❌ Error validating users:", validError);
             } else {
               const validUserIds = (validUsers || []).map(u => u.id);
               console.log(`✅ Validated ${validUserIds.length} users exist in users table`);
               userIds = validUserIds;
             }
           }
         }
       }
       
       // If still no users found and we have name/email search, try users table
       if (userIds.length === 0 && (searchCriteria.name || searchCriteria.email)) {
         console.log("🔍 No survey matches, falling back to users table for name/email search");
         
         // Start with base query - fetch users first (candidates only; restrict by company when set)
         let query = supabase
           .from("users")
           .select("id, name, email, onboarded, profile_complete, profile_image")
           .eq("is_recruiter", false);

         if (recruiterCompany && !scopeAll) {
           query = query.eq("company", recruiterCompany);
         }

         // Apply name filter (exact or partial match)
         if (searchCriteria.name && searchCriteria.name.trim()) {
           const searchName = searchCriteria.name.trim();
           query = query.ilike("name", `%${searchName}%`);
           console.log("🔍 Filtering by name:", searchName);
         }

         // Apply email filter
         if (searchCriteria.email && searchCriteria.email.trim()) {
           query = query.ilike("email", `%${searchCriteria.email.trim()}%`);
           console.log("🔍 Filtering by email:", searchCriteria.email);
         }

         // Search across all users (not limited to onboarded/profile_complete)
         console.log("🔍 Searching across all users");

         const { data: users, error: dbError } = await query;

         if (dbError) {
           console.error("❌ Database error:", dbError);
           return res.status(500).json({
             success: false,
             error: dbError.message || "Failed to search candidates",
           });
         }

         console.log(`📊 Found ${users?.length || 0} users from database`);
         if (users && users.length > 0 && searchCriteria.name) {
           console.log("📋 Sample user names found:", users.slice(0, 5).map(u => u.name));
         }

         if (users && users.length > 0) {
           userIds = users.map((u) => u.id);
         }
       }
       
       // If still no users found, fetch ALL candidates (for general searches with no specific criteria)
       if (userIds.length === 0 && !searchCriteria.name && !searchCriteria.email && !searchCriteria.education_level && 
           !searchCriteria.joining_availability && !searchCriteria.mission_subareas && !searchCriteria.strength_areas) {
         console.log("🔍 No specific criteria, fetching all candidates");
         
         let query = supabase
           .from("users")
           .select("id, name, email, onboarded, profile_complete, profile_image")
           .eq("is_recruiter", false);

         if (recruiterCompany && !scopeAll) {
           query = query.eq("company", recruiterCompany);
         }

         const { data: users, error: dbError } = await query;

         if (dbError) {
           console.error("❌ Database error:", dbError);
           return res.status(500).json({
             success: false,
             error: dbError.message || "Failed to search candidates",
           });
         }

         console.log(`📊 Found ${users?.length || 0} total candidates`);
         if (users && users.length > 0) {
           userIds = users.map((u) => u.id);
         }
       }
     }

     // Return early if no users found
     if (userIds.length === 0) {
       console.log("📊 No users found, returning empty candidates");
       return res.status(200).json({
         success: true,
         candidates: [],
         searchCriteria,
       });
     }

     // Step 3: Fetch full user details for all matched user IDs
     console.log(`🔍 Fetching ${userIds.length} user profiles...`);
     let allUsers: any[] = [];
     const userBatchSize = 200;
     for (let i = 0; i < userIds.length; i += userBatchSize) {
       const batch = userIds.slice(i, i + userBatchSize);
       const { data: batchUsers, error: batchError } = await supabase
         .from("users")
         .select("id, name, email, onboarded, profile_complete, profile_image")
         .in("id", batch);
       
       if (batchError) {
         console.error(`Error fetching user batch ${i / userBatchSize + 1}:`, batchError);
       } else if (batchUsers) {
         allUsers = allUsers.concat(batchUsers);
       }
     }
     
     // Log users found vs users requested
     console.log(`📊 Found ${allUsers.length} user profiles`);
     const foundUserIds = new Set(allUsers.map(u => u.id).filter(Boolean)); // Filter out null/undefined
     
     // Filter for valid user IDs that are missing
     const missingUserIds = userIds
       .filter(Boolean) // Remove null/undefined values
       .filter(uid => !foundUserIds.has(uid));
     
     if (missingUserIds.length > 0) {
       console.log(`⚠️ ${missingUserIds.length} user(s) missing from users table (but have survey responses) - EXCLUDING from results`);
       console.log(`📝 Excluded user IDs: ${missingUserIds.slice(0, 5).join(", ")}${missingUserIds.length > 5 ? "..." : ""}`);
       
       // DO NOT create synthetic users - only return candidates that exist in both tables
       // This ensures data integrity and prevents orphaned records from being returned
     }
     
     console.log(`📊 Total users (including only valid users from users table): ${allUsers.length}`);
     if (allUsers.length === 0) {
       console.log("📊 No user profiles found, returning empty candidates");
       return res.status(200).json({
         success: true,
         candidates: [],
         searchCriteria,
       });
     }

     // Step 4: Fetch survey data for all users
     console.log(`🔍 Fetching survey data for ${userIds.length} users...`);
     
     // Fetch survey data in batches to avoid Supabase limits
     let surveyData: any[] = [];
     const batchSize = 200;
     for (let i = 0; i < userIds.length; i += batchSize) {
       const batch = userIds.slice(i, i + batchSize);
       const { data: batchData, error: batchError } = await supabase
         .from("survey_responses")
         .select("user_id, industry, mission_focus, mission_subareas, strength_areas, experience_summary, education_level, learning_preference, logistics_preferences, year_of_graduation, joining_availability")
         .in("user_id", batch);
       
       if (batchError) {
         console.error(`Error fetching survey data batch ${i / batchSize + 1}:`, batchError);
       } else if (batchData) {
         surveyData = surveyData.concat(batchData);
       }
     }

     console.log(`📊 Found ${surveyData?.length || 0} survey responses`);
     if (surveyData && surveyData.length > 0) {
       console.log("📋 Sample survey data:", surveyData.slice(0, 2).map(s => ({
         user_id: s.user_id,
         industry: s.industry,
         mission_focus: s.mission_focus,
         education_level: s.education_level,
       })));
       
       // Log sample experience summaries
       const withExperience = surveyData.filter(s => s.experience_summary);
       console.log(`📊 Users with experience_summary: ${withExperience.length}/${surveyData.length}`);
       if (withExperience.length > 0) {
         console.log("📝 Sample experience summaries:", withExperience.slice(0, 2).map(s => ({
           user_id: s.user_id,
           experience: (s.experience_summary || "").substring(0, 100) + "..."
         })));
       }

       // Log education level distribution
       const educationLevels = surveyData.map(s => s.education_level).filter(Boolean);
       const educationDistribution = new Map<string, number>();
       educationLevels.forEach(level => {
         educationDistribution.set(level, (educationDistribution.get(level) || 0) + 1);
       });
       console.log(`📊 Education level distribution (${educationLevels.length} total with education data):`, 
         Array.from(educationDistribution.entries()).map(([level, count]) => `${level}: ${count}`).join(", ")
       );
     }

     // Fetch V1 mission scores from user_mission (batch to avoid limits)
     let missionScores: any[] = [];
     for (let i = 0; i < userIds.length; i += batchSize) {
       const batch = userIds.slice(i, i + batchSize);
       const { data: batchScores, error: batchError } = await supabase
         .from("user_mission")
         .select("user_id, velric_score, status")
         .in("user_id", batch)
         .not("velric_score", "is", null);
       
       if (batchError) {
         console.error(`Error fetching mission scores batch ${i / batchSize + 1}:`, batchError);
       } else if (batchScores) {
         missionScores = missionScores.concat(batchScores);
       }
     }

     // Fetch V2 missions (batch to avoid limits)
     let userV2Missions: any[] = [];
     for (let i = 0; i < userIds.length; i += batchSize) {
       const batch = userIds.slice(i, i + batchSize);
       const { data: batchV2, error: batchError } = await supabase
         .from("mutated_missions")
         .select("id, user_id")
         .in("user_id", batch);
       
       if (batchError) {
         console.error(`Error fetching V2 missions batch ${i / batchSize + 1}:`, batchError);
       } else if (batchV2) {
         userV2Missions = userV2Missions.concat(batchV2);
       }
     }

     const v2MissionIds = userV2Missions?.map(m => m.id) || [];
     let v2Submissions: any[] = [];
     if (v2MissionIds.length > 0) {
       try {
         // Fetch all submissions and filter in memory to avoid large .in() query issues
         const { data, error } = await supabase
           .from("mission_submissions")
           .select("mutated_mission_id, final_score, attempt_number")
           .not("final_score", "is", null);
         
         if (error) {
           console.error("Error fetching V2 submissions:", error);
         } else {
           // Filter to only submissions for our mission IDs
           v2Submissions = (data || []).filter((sub: any) =>
             v2MissionIds.includes(sub.mutated_mission_id)
           );
         }
       } catch (err) {
         console.error("Error processing V2 submissions:", err);
       }
     }

     // Group V2 submissions by mission and get latest attempt
     const v2ScoresMap = new Map<string, number>();
     if (v2Submissions.length > 0) {
       const missionGroups = new Map<string, any[]>();
       v2Submissions.forEach((sub) => {
         if (!missionGroups.has(sub.mutated_mission_id)) {
           missionGroups.set(sub.mutated_mission_id, []);
         }
         missionGroups.get(sub.mutated_mission_id)!.push(sub);
       });

       missionGroups.forEach((submissions, missionId) => {
         const latest = submissions.sort((a, b) => b.attempt_number - a.attempt_number)[0];
         v2ScoresMap.set(missionId, latest.final_score);
       });
     }

     // Calculate velricScore for each user (combining V1 and V2) EARLY
     const missionScoreMap = new Map<
       string,
       { total: number; count: number; v1Count: number; v2Count: number; v3Count: number }
     >();

     // Add V1 scores
     (missionScores || []).forEach((mission: any) => {
       if (mission.velric_score === null || mission.velric_score === undefined) return;
       const numericGrade =
         typeof mission.velric_score === "number"
           ? mission.velric_score
           : parseFloat(mission.velric_score);
       if (isNaN(numericGrade)) return;
       const existing = missionScoreMap.get(mission.user_id) || { total: 0, count: 0, v1Count: 0, v2Count: 0, v3Count: 0 };
       missionScoreMap.set(mission.user_id, {
         total: existing.total + numericGrade,
         count: existing.count + 1,
         v1Count: existing.v1Count + 1,
         v2Count: existing.v2Count,
         v3Count: existing.v3Count,
       });
     });

     // Add V2 scores
     v2ScoresMap.forEach((score, missionId) => {
       const userV2Mission = userV2Missions?.find(m => m.id === missionId);
       if (!userV2Mission) return;
       const userId = userV2Mission.user_id;
       const existing = missionScoreMap.get(userId) || { total: 0, count: 0, v1Count: 0, v2Count: 0, v3Count: 0 };
       missionScoreMap.set(userId, {
         total: existing.total + score,
         count: existing.count + 1,
         v1Count: existing.v1Count,
         v2Count: existing.v2Count + 1,
         v3Count: existing.v3Count,
       });
     });

     // Fetch V3 problems with completed status (batch to avoid limits)
     let v3Problems: any[] = [];
     for (let i = 0; i < userIds.length; i += batchSize) {
       const batch = userIds.slice(i, i + batchSize);
       const { data: batchV3, error: batchError } = await supabase
         .from("v3_generated_problems")
         .select("id, user_id")
         .in("user_id", batch)
         .eq("status", "completed");
       
       if (batchError) {
         console.error(`Error fetching V3 problems batch ${i / batchSize + 1}:`, batchError);
       } else if (batchV3) {
         v3Problems = v3Problems.concat(batchV3);
       }
     }

     // Fetch ALL V3 submissions to include problems with submissions but not yet marked completed
     let v3Submissions: any[] = [];
     for (let i = 0; i < userIds.length; i += batchSize) {
       const batch = userIds.slice(i, i + batchSize);
       const { data: batchSubs, error: batchError } = await supabase
         .from("v3_submissions")
         .select("mission_id, user_id, final_score, attempt_number")
         .in("user_id", batch);
       
       if (batchError) {
         console.error(`Error fetching V3 submissions batch ${i / batchSize + 1}:`, batchError);
       } else if (batchSubs) {
         v3Submissions = v3Submissions.concat(batchSubs);
       }
     }

     // Build map of V3 submissions by user for counting unique problems
     const v3SubmissionsByUserMap = new Map<string, Set<string>>();
     v3Submissions.forEach((sub: any) => {
       if (!sub.user_id) return;
       if (!v3SubmissionsByUserMap.has(sub.user_id)) {
         v3SubmissionsByUserMap.set(sub.user_id, new Set());
       }
       v3SubmissionsByUserMap.get(sub.user_id)!.add(sub.mission_id);
     });

     // Group V3 submissions by problem and get latest attempt, add to score map
     if (v3Submissions.length > 0) {
       const problemGroups = new Map<string, any[]>();
       v3Submissions.forEach((sub) => {
         if (sub.final_score == null) return; // Only count scored submissions for average
         if (!problemGroups.has(sub.mission_id)) {
           problemGroups.set(sub.mission_id, []);
         }
         problemGroups.get(sub.mission_id)!.push(sub);
       });

       problemGroups.forEach((submissions, problemId) => {
         const latest = submissions.sort((a: any, b: any) => (b.attempt_number || 0) - (a.attempt_number || 0))[0];
         const userId = latest.user_id;
         const existing = missionScoreMap.get(userId) || { total: 0, count: 0, v1Count: 0, v2Count: 0, v3Count: 0 };
         missionScoreMap.set(userId, {
           total: existing.total + (latest.final_score || 0),
           count: existing.count + 1,
           v1Count: existing.v1Count,
           v2Count: existing.v2Count,
           v3Count: existing.v3Count + 1,
         });
       });
     }

     // Count completed missions per user EARLY (combining V1, V2, and V3)
     const completedMissionsMap = new Map<string, number>();
     // V1: Count missions with non-null velric_score (matching velricScoreCalculation.ts)
     (missionScores || []).forEach((mission: any) => {
       const existing = completedMissionsMap.get(mission.user_id) || 0;
       completedMissionsMap.set(mission.user_id, existing + 1);
     });
     // Add V2 completed missions to the count
     userV2Missions?.forEach((mission: any) => {
       const existing = completedMissionsMap.get(mission.user_id) || 0;
       completedMissionsMap.set(mission.user_id, existing + 1);
     });
     // V3: Count unique problems (completed + with submissions) per user
     const v3ProblemsByUser = new Map<string, Set<string>>();
     v3Problems?.forEach((problem: any) => {
       if (!v3ProblemsByUser.has(problem.user_id)) {
         v3ProblemsByUser.set(problem.user_id, new Set());
       }
       v3ProblemsByUser.get(problem.user_id)!.add(problem.id);
     });
     // Merge in submissions by user (catches problems with submissions but not marked completed)
     v3SubmissionsByUserMap.forEach((problemIds, userId) => {
       if (!v3ProblemsByUser.has(userId)) {
         v3ProblemsByUser.set(userId, new Set());
       }
       problemIds.forEach(id => v3ProblemsByUser.get(userId)!.add(id));
     });
     // Add V3 counts
     v3ProblemsByUser.forEach((problemIds, userId) => {
       const existing = completedMissionsMap.get(userId) || 0;
       completedMissionsMap.set(userId, existing + problemIds.size);
     });

     // Create a map of user_id to survey data
     const surveyMap = new Map(
       (surveyData || []).map((s) => [s.user_id, s])
     );

     // Log what industries are in the database
     const uniqueIndustries = [...new Set(
       (surveyData || []).map(s => s.industry).filter(Boolean)
     )];
     console.log("📊 Industries found in database:", uniqueIndustries);
     
     if (searchCriteria.industries) {
       console.log("🔍 Searching for industries:", searchCriteria.industries);
       console.log("🔍 Will match against database industries:", uniqueIndustries);
     }

     // Log velric score filter if specified
     if (searchCriteria.min_velric_score !== undefined && searchCriteria.min_velric_score !== null) {
       console.log(`🎯 Filtering for minimum velric score: ${searchCriteria.min_velric_score}`);
     }

     // Log missions completed filter if specified
     if (searchCriteria.min_missions_completed !== undefined && searchCriteria.min_missions_completed !== null) {
       console.log(`🎯 Filtering for minimum missions completed: ${searchCriteria.min_missions_completed}`);
     }

     // Log education level filter if specified
     if (searchCriteria.education_level) {
       console.log(`🎓 Filtering for education level: "${searchCriteria.education_level}"`);
     }

     // Log score distribution to understand what's available
     console.log("📊 Score distribution:");
     const scoreDistribution = allUsers.map(user => {
       const missionScore = missionScoreMap.get(user.id);
       const velricScore = missionScore && missionScore.count > 0 
         ? parseFloat((missionScore.total / missionScore.count).toFixed(1))
         : 0;
       const missionsCompleted = completedMissionsMap.get(user.id) || 0;
       return { velricScore, missionsCompleted };
     });
     
     const meetsScoreReq = scoreDistribution.filter(s => s.velricScore >= (searchCriteria.min_velric_score || 0)).length;
     const meetsMissionReq = scoreDistribution.filter(s => s.missionsCompleted >= (searchCriteria.min_missions_completed || 0)).length;
     const meetsBoth = scoreDistribution.filter(s => 
       (s.velricScore >= (searchCriteria.min_velric_score || 0)) && 
       (s.missionsCompleted >= (searchCriteria.min_missions_completed || 0))
     ).length;
     
     console.log(`  - Total users: ${allUsers.length}`);
     console.log(`  - Meet score requirement (>= ${searchCriteria.min_velric_score || 'N/A'}): ${meetsScoreReq}`);
     console.log(`  - Meet missions requirement (>= ${searchCriteria.min_missions_completed || 'N/A'}): ${meetsMissionReq}`);
     console.log(`  - Meet BOTH requirements: ${meetsBoth}`);

     // Helper function to extract skills from experience summary
     const extractSkillsFromExperience = (experienceSummary?: string): string[] => {
       if (!experienceSummary) return [];
       const commonSkills = [
         "React", "TypeScript", "JavaScript", "Python", "Node.js", "Java", "C++", "C#",
         "SQL", "MongoDB", "PostgreSQL", "AWS", "Docker", "Kubernetes", "Git",
         "HTML", "CSS", "Vue", "Angular", "Next.js", "Express", "Django", "Flask",
         "Machine Learning", "AI", "Data Science", "TensorFlow", "PyTorch",
         "Frontend", "Backend", "Full Stack", "DevOps", "Cloud", "Azure", "GCP"
       ];
       const foundSkills: string[] = [];
       const lowerSummary = experienceSummary.toLowerCase();
       commonSkills.forEach(skill => {
         if (lowerSummary.includes(skill.toLowerCase())) {
           foundSkills.push(skill);
         }
       });
       return foundSkills;
     };

     // Step 4: Score and rank candidates
     console.log("🎯 Scoring candidates...");
     
     let filteredByScore = 0;
     let filteredByMissions = 0;
     let foundKeywordMatches = 0;
     let foundTextMatches = 0;
     
     const scoredCandidates = allUsers
       .map((user: any) => {
         const survey = surveyMap.get(user.id);
         const missionScore = missionScoreMap.get(user.id);
         const averageVelric =
           missionScore && missionScore.count > 0
             ? missionScore.total / missionScore.count
             : null;
         const velricScore =
           averageVelric !== null ? parseFloat(averageVelric.toFixed(1)) : 0;
         const missionsCompleted = completedMissionsMap.get(user.id) || 0;
         
        let matchScore = 0;
        let matchReasons: string[] = [];

        // Check min_velric_score requirement (filter out if doesn't meet)
        if (searchCriteria.min_velric_score !== undefined && searchCriteria.min_velric_score !== null) {
          if (velricScore < searchCriteria.min_velric_score) {
            if (filteredByScore < 3) { // Log first few filtered candidates
              console.log(`  ❌ ${user.name}: Score ${velricScore} < ${searchCriteria.min_velric_score}`);
            }
            filteredByScore++;
            return null; // Skip candidate if doesn't meet minimum score
          }
          matchScore += 25; // Give points for meeting minimum score requirement
          matchReasons.push(`Score: ${velricScore} (min: ${searchCriteria.min_velric_score})`);
        }

        // Check min_missions_completed requirement (filter out if doesn't meet)
        if (searchCriteria.min_missions_completed !== undefined && searchCriteria.min_missions_completed !== null) {
          if (missionsCompleted < searchCriteria.min_missions_completed) {
            if (filteredByMissions < 3) { // Log first few filtered candidates
              console.log(`  ❌ ${user.name}: Missions ${missionsCompleted} < ${searchCriteria.min_missions_completed}`);
            }
            filteredByMissions++;
            return null; // Skip candidate if doesn't meet minimum missions
          }
          matchScore += 25; // Give points for meeting minimum missions requirement
          matchReasons.push(`Missions: ${missionsCompleted} (min: ${searchCriteria.min_missions_completed})`);
        }

        // Name matching (highest priority - 100 points, with typo tolerance)
        if (searchCriteria.name && searchCriteria.name.trim()) {
          const searchName = searchCriteria.name.trim();
          const userName = (user.name || "");
          
          const nameSimilarity = calculateStringSimilarity(searchName, userName);
          
          if (nameSimilarity >= 0.95) {
            matchScore += 100;
            matchReasons.push(`Exact name match: ${user.name}`);
          } else if (nameSimilarity >= 0.85) {
            matchScore += 90;
            matchReasons.push(`Close name match: ${user.name}`);
          } else if (nameSimilarity >= 0.75) {
            matchScore += 80;
            matchReasons.push(`Similar name: ${user.name}`);
          } else {
            // Fallback: check if all name parts are in the user's name
            const nameParts = searchName.toLowerCase().split(/\s+/);
            const userNameLower = userName.toLowerCase();
            if (nameParts.every(part => userNameLower.includes(part))) {
              matchScore += 70;
              matchReasons.push(`Partial name: ${user.name}`);
            }
          }
        }

        // Email matching (90 points, with typo tolerance)
        if (searchCriteria.email && searchCriteria.email.trim()) {
          const searchEmail = searchCriteria.email.trim();
          const userEmail = (user.email || "");
          
          const emailSimilarity = calculateStringSimilarity(searchEmail, userEmail);
          
          if (emailSimilarity >= 0.90) {
            matchScore += 90;
            matchReasons.push(`Email match: ${user.email}`);
          } else if (userEmail.includes(searchEmail)) {
            // Partial email match
            matchScore += 70;
            matchReasons.push(`Partial email match`);
          }
        }

        // If no survey data but name/email matched, return early
        if (!survey && matchScore > 0) {
          return {
            user,
            survey,
            matchScore,
            matchReasons,
            velricScore,
            missionsCompleted,
          };
        }

        // Skip if no survey data and no name/email match
        if (!survey) {
          if (searchCriteria.keywords || searchCriteria.search_text) {
            console.log(`⚠️ ${user.name}: skipped (no survey data to search)`);
          }
          return null;
        }

        // Industry matching (20 points, with typo tolerance)
        if (searchCriteria.industries && searchCriteria.industries.length > 0 && survey.industry) {
          const industryMatch = searchCriteria.industries.some((ind) =>
            fuzzyMatch(ind, survey.industry, 0.78) // 78% threshold for industry names
          );
          if (industryMatch) {
            matchScore += 20;
            matchReasons.push(`Industry: ${survey.industry}`);
            console.log(`✅ Industry match for ${user.name}: searching for "${searchCriteria.industries.join(', ')}" found "${survey.industry}"`);
          } else {
            console.log(`❌ No industry match for ${user.name}: searching for "${searchCriteria.industries.join(', ')}" but has "${survey.industry}"`);
          }
        } else if (searchCriteria.industries && searchCriteria.industries.length > 0) {
          console.log(`⚠️ No survey.industry for ${user.name}`);
        }

        // Mission focus matching (15 points each, with typo tolerance)
        if (searchCriteria.mission_focus && searchCriteria.mission_focus.length > 0) {
          const missionFocusArray = Array.isArray(survey.mission_focus) 
            ? survey.mission_focus 
            : [];
          
          const matches = searchCriteria.mission_focus.filter((mf) =>
            missionFocusArray.some((sf: string) =>
              fuzzyMatch(mf, sf, 0.75) // 75% threshold for mission focus
            )
          );
          
          if (matches.length > 0) {
            matchScore += matches.length * 15;
            matchReasons.push(`Focus: ${matches.join(", ")}`);
          }
        }

        // Strength areas matching (10 points each, with typo tolerance)
        if (searchCriteria.strength_areas && searchCriteria.strength_areas.length > 0) {
          const strengthAreasArray = Array.isArray(survey.strength_areas)
            ? survey.strength_areas
            : [];
          
          const matches = searchCriteria.strength_areas.filter((sa) =>
            strengthAreasArray.some((ss: string) =>
              fuzzyMatch(sa, ss, 0.75) // 75% threshold for strength areas
            )
          );
          
          if (matches.length > 0) {
            matchScore += matches.length * 10;
            matchReasons.push(`Strengths: ${matches.join(", ")}`);
          }
        }

        // Skills and keywords matching in experience_summary (5 points each, with fuzzy matching)
        const searchTerms = [
          ...(searchCriteria.skills || []),
          ...(searchCriteria.keywords || []),
        ];
        
        if (searchTerms.length > 0 && survey.experience_summary) {
          const experienceText: string = survey.experience_summary;
          const matches = searchTerms.filter((term: string) => {
            // Use fuzzy matching for skills - allow typos in skill names
            const words: string[] = experienceText.toLowerCase().split(/\W+/);
            return words.some((word: string) => fuzzyMatch(term, word, 0.73)); // 73% for word-level matching
          });
          
          if (matches.length > 0) {
            foundKeywordMatches++;
            matchScore += matches.length * 5;
            matchReasons.push(`Skills: ${matches.slice(0, 5).join(", ")}`);
            console.log(`✅ Keywords match for ${user.name}: found "${matches.join(', ')}" in experience`);
          }
        } else if (searchTerms.length > 0 && !survey.experience_summary) {
          console.log(`⚠️ ${user.name}: has no experience_summary`);
        }

        // General text search (3 points)
        if (searchCriteria.search_text && survey.experience_summary) {
          const searchText = searchCriteria.search_text.toLowerCase();
          const experienceText = survey.experience_summary.toLowerCase();
          
          if (experienceText.includes(searchText)) {
            foundTextMatches++;
            matchScore += 3;
            matchReasons.push(`Text match`);
            console.log(`✅ Text match for ${user.name}: found "${searchCriteria.search_text}" in experience`);
          }
        } else if (searchCriteria.search_text && !survey.experience_summary) {
          console.log(`⚠️ ${user.name}: has no experience_summary for text search`);
        }

        // Education level matching (10 points, with typo tolerance)
        // When education_level is the ONLY search criteria, it acts as a required hard filter
        // Otherwise it's optional and just scores points
        let hasOtherCriteria = !!(
          searchCriteria.name?.trim() ||
          searchCriteria.email?.trim() ||
          (searchCriteria.industries && searchCriteria.industries.length > 0) ||
          (searchCriteria.mission_focus && searchCriteria.mission_focus.length > 0) ||
          (searchCriteria.mission_subareas && searchCriteria.mission_subareas.length > 0) ||
          (searchCriteria.strength_areas && searchCriteria.strength_areas.length > 0) ||
          (searchCriteria.skills && searchCriteria.skills.length > 0) ||
          (searchCriteria.keywords && searchCriteria.keywords.length > 0) ||
          searchCriteria.experience_level ||
          searchCriteria.learning_preference ||
          searchCriteria.joining_availability ||
          searchCriteria.search_text
        );
        
        if (searchCriteria.education_level && survey.education_level) {
          if (fuzzyMatch(searchCriteria.education_level, survey.education_level, 0.70)) {
            matchScore += 10;
            matchReasons.push(`Education: ${survey.education_level}`);
            console.log(`  ✅ ${user.name}: Education match - searching for "${searchCriteria.education_level}" matched "${survey.education_level}"`);
          } else if (!hasOtherCriteria) {
            // Education is the ONLY search criteria and it doesn't match - hard filter
            console.log(`  ❌ ${user.name}: Education mismatch (SOLE criterion). Searching for "${searchCriteria.education_level}" but has "${survey.education_level}" (similarity < 0.70)`);
            return null;
          } else {
            // Has other criteria - log but don't filter
            console.log(`  ⚠️ ${user.name}: Education mismatch but has other criteria. Searching for "${searchCriteria.education_level}" but has "${survey.education_level}"`);
          }
        } else if (searchCriteria.education_level && !survey.education_level) {
          // No education data for this candidate
          if (!hasOtherCriteria) {
            // Education is the ONLY search criteria and user has no education data - hard filter
            console.log(`  ❌ ${user.name}: No education_level data (SOLE criterion - requires "${searchCriteria.education_level}")`);
            return null;
          } else {
            console.log(`  ⚠️ ${user.name}: No education_level data but has other criteria`);
          }
        }

        // Learning preference matching (5 points, with typo tolerance)
        if (searchCriteria.learning_preference && survey.learning_preference) {
          if (fuzzyMatch(searchCriteria.learning_preference, survey.learning_preference, 0.75)) {
            matchScore += 5;
            matchReasons.push(`Learning: ${survey.learning_preference}`);
          }
        }

        // Mission subareas matching (8 points each, with typo tolerance) - for specific technical skills
        if (searchCriteria.mission_subareas && searchCriteria.mission_subareas.length > 0) {
          const subAreasArray = Array.isArray(survey.mission_subareas)
            ? survey.mission_subareas
            : [];
          
          const matches = searchCriteria.mission_subareas.filter((sa) =>
            subAreasArray.some((ss: string) =>
              fuzzyMatch(sa, ss, 0.75) // 75% threshold for subareas
            )
          );
          
          if (matches.length > 0) {
            matchScore += matches.length * 8;
            matchReasons.push(`SubAreas: ${matches.join(", ")}`);
          }
        }

        // Joining availability matching (12 points, with typo tolerance)
        if (searchCriteria.joining_availability && survey.joining_availability) {
          if (fuzzyMatch(searchCriteria.joining_availability, survey.joining_availability, 0.75)) {
            matchScore += 12;
            matchReasons.push(`Available: ${survey.joining_availability}`);
          }
        }

        // Return only if there's a match
        if (matchScore > 0) {
          return {
            user,
            survey,
            matchScore,
            matchReasons,
            velricScore,
            missionsCompleted,
          };
        }

        return null;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => {
        // Primary sort: Velric score (high to low)
        if (b.velricScore !== a.velricScore) {
          return b.velricScore - a.velricScore;
        }
        // Tiebreaker: Match score (high to low)
        return b.matchScore - a.matchScore;
      });

    console.log(`✅ Found ${scoredCandidates.length} matching candidates`);
    if (filteredByScore > 0) {
      console.log(`  - Filtered out ${filteredByScore} by velric score`);
    }
    if (filteredByMissions > 0) {
      console.log(`  - Filtered out ${filteredByMissions} by missions completed`);
    }
    console.log(`📊 Search results summary:`);
    console.log(`  - Total candidates scored: ${allUsers.length}`);
    console.log(`  - Found keyword matches: ${foundKeywordMatches}`);
    console.log(`  - Found text matches: ${foundTextMatches}`);
    console.log(`  - Final candidates with matchScore > 0: ${scoredCandidates.length}`);

    // Step 4: Format response
    const candidates = scoredCandidates.map((item) => {
      const domain =
        item.survey?.mission_focus && Array.isArray(item.survey.mission_focus) && item.survey.mission_focus.length > 0
          ? item.survey.mission_focus[0]
          : undefined;

      // Extract location from logistics_preferences
      const location = item.survey?.logistics_preferences?.current_region || undefined;

      // For synthetic users (those created from survey data), try to extract name from experience or use fallback
      let displayName = item.user.name || "Unknown";
      if (item.user._isSynthetic && item.survey?.experience_summary) {
        // Try to extract first few words as a name if it's synthetic
        const firstLine = item.survey.experience_summary.split('\n')[0].substring(0, 50).trim();
        displayName = firstLine && firstLine.length > 2 ? firstLine : item.user.name;
      } else if (item.user._isSynthetic && !item.survey?.experience_summary) {
        // If synthetic and no experience summary, try to use user name if available
        displayName = item.user.name || `Candidate ${item.user.id.substring(0, 8)}`;
      }

      const candidate = {
        id: item.user.id,
        name: displayName || "Unknown",
        email: item.user.email,
        velricScore: item.velricScore,
        missionsCompleted: item.missionsCompleted,
        domain,
        location,
        profile_image: item.user.profile_image || null,
        matchReason: item.matchReasons.join(" • ") || "Match found",
        industry: item.survey?.industry,
        mission_focus: Array.isArray(item.survey?.mission_focus) 
          ? item.survey.mission_focus 
          : [],
        mission_subareas: Array.isArray(item.survey?.mission_subareas)
          ? item.survey.mission_subareas
          : [],
        strength_areas: Array.isArray(item.survey?.strength_areas)
          ? item.survey.strength_areas
          : [],
        experience_summary: item.survey?.experience_summary,
        education_level: item.survey?.education_level,
        learning_preference: item.survey?.learning_preference,
        joining_availability: item.survey?.joining_availability,
        skills: extractSkillsFromExperience(item.survey?.experience_summary),
        graduation_year: item.survey?.year_of_graduation || null,
        availability: item.survey?.joining_availability || null,
      };
      
      console.log(`📋 Formatted candidate:`, candidate.id, candidate.name, `(${candidate.email})`);
      return candidate;
    });

    console.log(`📊 Response will include ${candidates.length} formatted candidates`);
    
    // Handle dummy mode - use demo candidates
    if (USE_DUMMY) {
      console.log("⚠️ Using DUMMY mode - returning demo candidates");
      const { demoCandidates } = await import("@/data/demoCandidates");
      
      // Convert demo candidates to search format with match reasons
      const mockCandidates = demoCandidates.map((candidate, index) => ({
        id: candidate.id,
        name: candidate.name,
        email: candidate.email,
        velricScore: candidate.velricScore,
        missionsCompleted: candidate.missionsCompleted,
        domain: candidate.domain,
        location: candidate.location,
        profile_image: candidate.profile_image || null,
        matchReason: index === 0 
          ? "Strong skills match" 
          : index === 1 
          ? "Experience alignment"
          : "Profile match",
        industry: candidate.industry,
        mission_focus: candidate.mission_focus,
        strength_areas: candidate.strength_areas,
        experience_summary: candidate.experience_summary,
        education_level: candidate.education_level,
        learning_preference: candidate.learning_preference,
        skills: candidate.skills,
        graduation_year: candidate.graduation_year || null,
        availability: candidate.availability || null,
      }));

      // Filter based on search criteria if provided
      let filtered = mockCandidates;
      if (searchCriteria.name) {
        const nameLower = searchCriteria.name.toLowerCase();
        filtered = filtered.filter(c => 
          c.name.toLowerCase().includes(nameLower)
        );
      }
      if (searchCriteria.email) {
        const emailLower = searchCriteria.email.toLowerCase();
        filtered = filtered.filter(c => 
          c.email.toLowerCase().includes(emailLower)
        );
      }

      console.log(`📊 Returning ${filtered.length} demo candidates`);
      return res.status(200).json({
        success: true,
        candidates: filtered,
        searchCriteria,
      });
    }

    console.log(`✅ Returning ${candidates.length} real candidates`);
    
    // If no candidates found, try to find similar candidates as fallback
    if (candidates.length === 0) {
      console.log("📍 No exact matches found, looking for similar candidates...");
      
      // Get all scored candidates (including those below threshold) for similarity matching
      const allScored = allUsers
        .map((user: any) => {
          const survey = surveyMap.get(user.id);
          const missionScore = missionScoreMap.get(user.id);
          const averageVelric =
            missionScore && missionScore.count > 0
              ? missionScore.total / missionScore.count
              : null;
          const velricScore =
            averageVelric !== null ? parseFloat(averageVelric.toFixed(1)) : 0;
          const missionsCompleted = completedMissionsMap.get(user.id) || 0;
          
          let similarityScore = 0;
          let similarityReasons: string[] = [];
          
          // Check industry similarity (partial match, even if not exact)
          if (searchCriteria.industries?.length && survey?.industry) {
            const industryMatch = searchCriteria.industries.some((ind) =>
              fuzzyMatch(ind, survey.industry, 0.65) // Lower threshold (65%) for similarity
            );
            if (industryMatch) {
              similarityScore += 15;
              similarityReasons.push(`Similar Industry: ${survey.industry}`);
            }
          }
          
          // Check mission focus similarity (partial match)
          if (searchCriteria.mission_focus?.length && survey?.mission_focus) {
            const missionMatches = searchCriteria.mission_focus.filter((mf) =>
              (survey.mission_focus as string[]).some((sf: string) =>
                fuzzyMatch(mf, sf, 0.65) // Lower threshold (65%)
              )
            );
            if (missionMatches.length > 0) {
              similarityScore += missionMatches.length * 10;
              similarityReasons.push(`Partial Focus Match: ${missionMatches.slice(0, 2).join(", ")}`);
            }
          }
          
          // Check strength areas (partial match)
          if (searchCriteria.strength_areas?.length && survey?.strength_areas) {
            const strengthMatches = searchCriteria.strength_areas.filter((sa) =>
              (survey.strength_areas as string[]).some((ss: string) =>
                fuzzyMatch(sa, ss, 0.65) // Lower threshold (65%)
              )
            );
            if (strengthMatches.length > 0) {
              similarityScore += strengthMatches.length * 8;
              similarityReasons.push(`Relevant Strength: ${strengthMatches.slice(0, 2).join(", ")}`);
            }
          }
          
          // General high performers (helpful when no specific criteria matches)
          if (velricScore >= 5 && similarityScore === 0) {
            similarityScore += 5;
            similarityReasons.push(`High Performer (${velricScore} score)`);
          }
          
          return {
            user,
            survey,
            similarityScore,
            similarityReasons,
            velricScore,
            missionsCompleted,
          };
        })
        .filter((item): item is Exclude<typeof item, null> => item.similarityScore > 0)
        .sort((a, b) => {
          // Sort by similarity score first, then by velric score
          if (b.similarityScore !== a.similarityScore) {
            return b.similarityScore - a.similarityScore;
          }
          return b.velricScore - a.velricScore;
        })
        .slice(0, 10); // Return top 10 similar candidates
      
      if (allScored.length > 0) {
        console.log(`🔍 Found ${allScored.length} similar candidates as fallback`);
        
        // Format similar candidates
        const similarCandidates = allScored.map((item) => {
          const domain =
            item.survey?.mission_focus && Array.isArray(item.survey.mission_focus) && item.survey.mission_focus.length > 0
              ? item.survey.mission_focus[0]
              : undefined;
          const location = item.survey?.logistics_preferences?.current_region || undefined;
          
          let displayName = item.user.name || "Unknown";
          if (item.user._isSynthetic && item.survey?.experience_summary) {
            const firstLine = item.survey.experience_summary.split('\n')[0].substring(0, 50).trim();
            displayName = firstLine && firstLine.length > 2 ? firstLine : item.user.name;
          }
          
          return {
            id: item.user.id,
            name: displayName,
            email: item.user.email,
            velricScore: item.velricScore,
            missionsCompleted: item.missionsCompleted,
            domain,
            location,
            profile_image: item.user.profile_image || null,
            matchReason: `Similar: ${item.similarityReasons.join(" • ")}`,
            industry: item.survey?.industry,
            mission_focus: Array.isArray(item.survey?.mission_focus) ? item.survey.mission_focus : [],
            mission_subareas: Array.isArray(item.survey?.mission_subareas) ? item.survey.mission_subareas : [],
            strength_areas: Array.isArray(item.survey?.strength_areas) ? item.survey.strength_areas : [],
            experience_summary: item.survey?.experience_summary,
            education_level: item.survey?.education_level,
            learning_preference: item.survey?.learning_preference,
            joining_availability: item.survey?.joining_availability,
            skills: extractSkillsFromExperience(item.survey?.experience_summary),
            graduation_year: item.survey?.year_of_graduation || null,
            availability: item.survey?.joining_availability || null,
          };
        });
        
        console.log(`✅ Returning ${similarCandidates.length} similar candidates (no exact match found)`);
        return res.status(200).json({
          success: true,
          candidates: similarCandidates,
          searchCriteria,
        });
      }
    }
    
    return res.status(200).json({
      success: true,
      candidates,
      searchCriteria,
    });
  } catch (err: any) {
    console.error("❌ API error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}