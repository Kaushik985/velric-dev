import type { NextApiRequest, NextApiResponse } from "next";
import { USE_DUMMY } from "@/lib/supabaseClient";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { withAuth } from "@/lib/apiAuth";
import { demoCandidates } from "@/data/demoCandidates";
import { cacheAside, CACHE_TTL, cacheValidators } from "@/lib/cache";
import { getIndustryOptions } from "@/utils/surveyValidation";
import { INDUSTRIES } from "@/data/surveyConstants";

// MSM department codes that roll up to the main "msm" company
const MSM_DEPARTMENTS = ["msm", "msm-finance", "msm-productmanagement", "msm-marketing", "msm-technology", "msm-education"];

/**
 * Resolves the recruiter's company with a 3-level fallback:
 * 1. users.company (already on the auth user)
 * 2. recruiter_survey_responses.company_name (recruiter's own survey)
 * 3. Company creator's users.company (via shared company_code)
 */
async function resolveRecruiterCompany(
  userId: string,
  userCompany: string | null | undefined,
  supabase: ReturnType<typeof getPooledSupabaseClient>
): Promise<string | null> {
  if (userCompany?.trim()) return userCompany.trim();

  // Fallback 1: recruiter_survey_responses.company_name
  const { data: recruiterSurvey } = await supabase
    .from("recruiter_survey_responses")
    .select("company_name")
    .eq("user_id", userId)
    .maybeSingle();

  if (recruiterSurvey?.company_name?.trim()) {
    return recruiterSurvey.company_name.trim();
  }

  // Fallback 2: find the creator of the same company via company_code
  const { data: recruiterProfile } = await supabase
    .from("users")
    .select("company_code")
    .eq("id", userId)
    .maybeSingle();

  if (recruiterProfile?.company_code) {
    const { data: creator } = await supabase
      .from("users")
      .select("company")
      .eq("company_code", recruiterProfile.company_code)
      .eq("company_role", "creator")
      .maybeSingle();

    if (creator?.company?.trim()) {
      return creator.company.trim();
    }
  }

  return null;
}

interface Candidate {
  id: string;
  name: string;
  email: string;
  onboarded: boolean;
  profile_complete: boolean;
  velricScore?: number;
  missionsCompleted?: number;
  domain?: string;
  location?: string;
  industry?: string;
  mission_focus?: string[];
  strength_areas?: string[];
  experience_summary?: string;
  education_level?: string;
  learning_preference?: string;
  level?: string;
  skills?: string[];
  clusters?: string[];
  profile_image?: string | null;
  logistics_preferences?: {
    current_region?: string;
    current_country?: string;
    current_state?: string;
    current_city?: string;
    legal_authorized_work?: string;
    requires_sponsorship?: string;
    relocation_openness?: string;
    work_preference?: string;
    legal_work_regions?: string[];
    sponsorship_consideration?: string;
    sponsorship_regions?: string[];
    relocation_regions?: string;
    remote_work_international?: string;
  };
  interview_availability?: {
    timeSlots?: Array<{ day: string; startTime: string; endTime: string }>;
    timezone?: string;
  };
  // DocVerify V1: Verification status for recruiters
  docverifyStatus?: 'Verified' | 'Pending' | 'Flagged' | null;
  isUserVerified?: boolean;
}

type CandidatesResponse =
  | {
      success: true;
      candidates: Candidate[];
      total: number;
      /** Set when recruiter has a company; frontend uses this to show Company vs All toggle */
      recruiterCompany?: string | null;
      /** For MSM main recruiters, return available department filters */
      availableDepartments?: string[];
      pagination?: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
        hasNext: boolean;
        hasPrev: boolean;
      };
    }
  | { success: false; error: string };

/**
 * Aggregates candidates with their survey responses
 * Combines user data, mission scores, survey responses, and verification status
 * Returns candidates in the standardized format matching the API response structure
 */
function aggregateCandidatesWithSurveyResponses(
  users: Array<{
    id: string;
    name: string | null;
    email: string;
    onboarded: boolean;
    profile_complete: boolean;
    profile_image: string | null;
    docverify_status: string | null;
  }>,
  surveyMap: Map<string, any>,
  missionScoreMap: Map<string, { total: number; count: number }>,
  completedMissionsMap: Map<string, number>,
  userVerifiedMap: Map<string, boolean>
): Candidate[] {
  return users.map((user) => {
    const survey = surveyMap.get(user.id);
    const missionScore = missionScoreMap.get(user.id);
    
    // Calculate velric score
    const averageVelric =
      missionScore && missionScore.count > 0
        ? missionScore.total / missionScore.count
        : null;
    // Use Math.floor to match velricScoreCalculation.ts (floors instead of rounding)
    const velricScore =
      averageVelric !== null ? Math.floor(averageVelric * 10) / 10 : 0;
    const missionsCompleted = completedMissionsMap.get(user.id) || 0;

    // Extract domain from mission_focus
    const domain =
      survey?.mission_focus && Array.isArray(survey.mission_focus) && survey.mission_focus.length > 0
        ? survey.mission_focus[0]
        : null;

    // Build clusters from industry, mission_focus, and strength_areas
    const clusters = new Set<string>();
    if (survey?.industry) clusters.add(survey.industry);
    if (survey?.mission_focus && Array.isArray(survey.mission_focus)) {
      survey.mission_focus.forEach((item: string) => clusters.add(item));
    }
    if (survey?.strength_areas && Array.isArray(survey.strength_areas)) {
      survey.strength_areas.forEach((item: string) => clusters.add(item));
    }

    // Determine verification status
    const hasVerifiedDocuments = userVerifiedMap.get(user.id) === true;
    const docverifyStatusInternal = user.docverify_status;
    
    let docverifyStatus: 'Verified' | 'Pending' | 'Flagged' | null = null;
    const isUserVerified = hasVerifiedDocuments || docverifyStatusInternal === 'completed';
    
    if (isUserVerified) {
      docverifyStatus = 'Verified';
    } else if (docverifyStatusInternal === 'flagged' || docverifyStatusInternal === 'suspicious') {
      docverifyStatus = 'Flagged';
    } else if (docverifyStatusInternal === 'in_progress' || docverifyStatusInternal === 'pending') {
      docverifyStatus = 'Pending';
    }

    // Extract location from logistics_preferences
    const location = survey?.logistics_preferences?.current_region || null;

    // Return candidate with all aggregated data and survey responses
    return {
      id: user.id,
      name: user.name || "Unknown",
      email: user.email || "",
      onboarded: user.onboarded || false,
      profile_complete: user.profile_complete || false,
      velricScore,
      missionsCompleted,
      domain: domain || undefined,
      location: location || undefined,
      industry: survey?.industry || undefined,
      mission_focus: survey?.mission_focus || undefined,
      strength_areas: survey?.strength_areas || undefined,
      experience_summary: survey?.experience_summary || undefined,
      education_level: survey?.education_level || undefined,
      learning_preference: survey?.learning_preference || undefined,
      level: survey?.level || undefined,
      skills: extractSkillsFromExperience(survey?.experience_summary) || undefined,
      clusters: clusters.size > 0 ? Array.from(clusters) : undefined,
      profile_image: user.profile_image || null,
      logistics_preferences: survey?.logistics_preferences || undefined,
      interview_availability: survey?.interview_availability || undefined,
      docverifyStatus,
      isUserVerified,
    };
  });
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CandidatesResponse>
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    console.log('[Candidates API] Request received:', {
      method: req.method,
      query: req.query,
      url: req.url
    });
    
    // Parse pagination from query params (allow up to 1000 for export)
    const page = parseInt((req.query.page as string) || '1', 10);
    const isExport = req.query.export === '1';
    const limit = isExport
      ? Math.min(parseInt((req.query.limit as string) || '1000', 10), 1000)
      : Math.min(parseInt((req.query.limit as string) || '10', 10), 100);
    const offset = (page - 1) * limit;
    
    const {
      search,
      domain,
      minScore,
      maxScore,
      specializations,
      skillClusters,
      location,
      remoteWork,
      sponsorship,
      citizenship,
      minExperience,
      maxExperience,
      educationLevel,
      minGraduationYear,
      maxGraduationYear,
      seniority,
      availability,
      savedIds: savedIdsParam,
      ids: idsParam,
    } = req.query;

    const savedIdsArray =
      savedIdsParam && typeof savedIdsParam === "string"
        ? savedIdsParam
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean)
        : [];

    const exportIdsArray =
      isExport && idsParam && typeof idsParam === "string"
        ? idsParam
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean)
        : [];

    // Handle dummy mode - use demo candidates
    if (USE_DUMMY) {
      // Convert demo candidates to API format
      const mockCandidates: Candidate[] = demoCandidates.map(candidate => ({
        id: candidate.id,
        name: candidate.name,
        email: candidate.email,
        onboarded: candidate.onboarded,
        profile_complete: candidate.profile_complete,
        velricScore: candidate.velricScore,
        missionsCompleted: candidate.missionsCompleted,
        domain: candidate.domain,
        location: candidate.location,
        industry: candidate.industry,
        mission_focus: candidate.mission_focus,
        strength_areas: candidate.strength_areas,
        experience_summary: candidate.experience_summary,
        education_level: candidate.education_level,
        learning_preference: candidate.learning_preference,
        skills: candidate.skills,
        clusters: candidate.clusters,
        profile_image: candidate.profile_image || null,
        docverifyStatus: null,
        isUserVerified: false,
      }));

      let filtered = mockCandidates;

      // Apply search filter (name only)
      if (search && typeof search === "string") {
        const searchLower = search.toLowerCase();
        filtered = filtered.filter((c) => c.name.toLowerCase().includes(searchLower));
      }

      // Saved candidates filter
      if (savedIdsArray.length > 0) {
        const savedSet = new Set(savedIdsArray);
        filtered = filtered.filter((c) => savedSet.has(c.id));
      }

      // Apply domain filter
      if (domain && typeof domain === "string" && domain !== "All") {
        filtered = filtered.filter((c) => c.domain === domain);
      }

      // Apply score filter
      if (minScore) {
        const min = parseFloat(minScore as string);
        filtered = filtered.filter((c) => (c.velricScore || 0) >= min);
      }
      if (maxScore) {
        const max = parseFloat(maxScore as string);
        filtered = filtered.filter((c) => (c.velricScore || 10) <= max);
      }

      // Sort candidates by Velric Score (descending - higher scores first)
      filtered.sort((a, b) => {
        const aScore = a.velricScore || 0;
        const bScore = b.velricScore || 0;
        return bScore - aScore;
      });

      const totalPages = Math.ceil(filtered.length / limit);
      
      return res.status(200).json({
        success: true,
        candidates: filtered.slice(offset, offset + limit),
        total: filtered.length,
        pagination: {
          page,
          limit,
          total: filtered.length,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      });
    }

    // Require recruiter auth; restrict to company candidates when recruiter has a company
    const user = await withAuth(req, res);
    if (!user) return;
    if (!user.is_recruiter) {
      res.status(403).json({ success: false, error: "Forbidden. Recruiter access required." });
      return;
    }
    const supabase = getPooledSupabaseClient();

    // Resolve recruiter company with fallback chain (users.company → survey → creator)
    const recruiterCompany = await resolveRecruiterCompany(user.id, user.company, supabase);
    const scope = (req.query.scope as string)?.toLowerCase();
    const companyDepartmentOuter = (req.query.companyDepartment as string)?.toLowerCase();
    const scopeAll = scope === "all" || scope === "saved"; // saved tab shows candidates from any source
    
    // Determine if this is an MSM recruiter for response
    const isMsmMainRecruiter = recruiterCompany?.toLowerCase() === "msm";
    const outerAvailableDepartments = isMsmMainRecruiter && !scopeAll ? MSM_DEPARTMENTS : undefined;
    
    console.log('[Candidates API] Handler params:', { recruiterCompany, scope, companyDepartmentOuter, scopeAll, isMsmMainRecruiter });
    
    if (recruiterCompany) {
      if (scopeAll) {
        console.log('[Candidates API] Company recruiter chose "All candidates" – not filtering by company');
      } else {
        console.log('[Candidates API] Restricting to company candidates:', recruiterCompany);
      }
    }

    console.log('[Candidates API] Using database-level filtering with optimized queries');

    // Pass resolved company so getCandidatesList uses it for filtering
    const userWithResolvedCompany = { ...user, company: recruiterCompany };
    const searchResults = await getCandidatesList(req, userWithResolvedCompany, supabase);

    const totalPages = Math.ceil(searchResults.total / limit);
    console.log('[Candidates API] Returning results:', {
      candidatesCount: searchResults.candidates.length,
      total: searchResults.total,
      page,
      limit,
      totalPages,
    });
    return res.status(200).json({
      success: true,
      candidates: searchResults.candidates,
      total: searchResults.total,
      recruiterCompany: recruiterCompany || null,
      ...(outerAvailableDepartments && { availableDepartments: outerAvailableDepartments }),
      pagination: {
        page,
        limit,
        total: searchResults.total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    });
  } catch (err: any) {
    console.error("/api/recruiter/candidates error:", err);
    console.error("Error stack:", err.stack);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}

/**
 * Shared candidate list logic: runs DB queries with same filters as GET /api/recruiter/candidates.
 * Used by the list API and by the export API (no internal HTTP call).
 */
export async function getCandidatesList(
  req: NextApiRequest,
  user: { id: string; company?: string | null },
  supabase: ReturnType<typeof getPooledSupabaseClient>
): Promise<{ candidates: Candidate[]; total: number }> {
  const page = parseInt((req.query.page as string) || "1", 10);
  const isExport = req.query.export === "1";
  const limit = isExport
    ? Math.min(parseInt((req.query.limit as string) || "1000", 10), 1000)
    : Math.min(parseInt((req.query.limit as string) || "10", 10), 100);
  const offset = (page - 1) * limit;

  const {
    search,
    domain,
    minScore,
    maxScore,
    specializations,
    skillClusters,
    location,
    remoteWork,
    sponsorship,
    citizenship,
    minExperience,
    maxExperience,
    educationLevel,
    minGraduationYear,
    maxGraduationYear,
    seniority,
    availability,
    savedIds: savedIdsParam,
    ids: idsParam,
    // Hiring constraints (when recruiter has saved constraints — filter to matching candidates only)
    constraintLocation,
    constraintRelocationRequired,
    constraintVisaSponsorshipAllowed,
    constraintWorkPreference,
  } = req.query;

  const savedIdsArray =
    savedIdsParam && typeof savedIdsParam === "string"
      ? savedIdsParam.split(",").map((id) => id.trim()).filter(Boolean)
      : [];
  const exportIdsArray =
    isExport && idsParam && typeof idsParam === "string"
      ? idsParam.split(",").map((id) => id.trim()).filter(Boolean)
      : [];

  // Resolve company with fallback chain (users.company → recruiter survey → creator)
  const resolvedCompany = await resolveRecruiterCompany(user.id, user.company, supabase);
  const recruiterCompany = resolvedCompany?.toLowerCase() || null;
  const scope = (req.query.scope as string)?.toLowerCase();
  const companyDepartment = (req.query.companyDepartment as string)?.toLowerCase();
  const scopeAll = scope === "all" || scope === "saved";
  
  // Determine if this is an MSM recruiter (main company "msm" can see all departments)
  const isMsmMainRecruiter = recruiterCompany === "msm";
  const isMsmDepartmentRecruiter = recruiterCompany && MSM_DEPARTMENTS.includes(recruiterCompany) && recruiterCompany !== "msm";
  
  console.log('[Candidates API getCandidatesList] recruiterCompany:', recruiterCompany, '(resolved from:', user.company, ')', 'companyDepartment:', companyDepartment, 'scope:', scope, 'scopeAll:', scopeAll, 'isMsmMainRecruiter:', isMsmMainRecruiter);
  
  // Determine which companies to query for company-scoped filtering
  let companiesToQuery: string[] = recruiterCompany ? [recruiterCompany] : [];
  let availableDepartments: string[] | undefined;
  
  if (!scopeAll && recruiterCompany) {
    if (isMsmMainRecruiter) {
      // MSM main recruiter can see all departments
      availableDepartments = MSM_DEPARTMENTS;
      
      if (companyDepartment && MSM_DEPARTMENTS.includes(companyDepartment)) {
        // Filter by specific department
        companiesToQuery = [companyDepartment];
        console.log('[Candidates API] MSM filtering by department:', companyDepartment, 'companiesToQuery:', companiesToQuery);
      } else {
        // Show all MSM users
        companiesToQuery = MSM_DEPARTMENTS;
        console.log('[Candidates API] MSM showing all departments, companiesToQuery:', companiesToQuery);
      }
    } else if (isMsmDepartmentRecruiter) {
      // MSM department recruiter can only see their own department
      companiesToQuery = [recruiterCompany];
    }
  }

  // Step 1: Run all independent data fetches in parallel (scores, missions, completed, saved IDs, filters)
  const savedPromise =
          scope === "saved"
            ? supabase
                .from("recruiter_saved_candidates")
                .select("candidate_id")
                .eq("recruiter_id", user.id)
            : Promise.resolve({ data: null as { candidate_id: string }[] | null, error: null });
        // Add high limits to ensure all data is fetched (Supabase default is 1000)
        const v1ScoresPromise = supabase
          .from("user_mission")
          .select("user_id, velric_score")
          .not("velric_score", "is", null)
          .limit(50000);
        const v2MissionsPromise = supabase
          .from("mutated_missions")
          .select("id, user_id")
          .limit(50000);
        const v1CompletedPromise = supabase
          .from("user_mission")
          .select("user_id")
          .in("status", ["completed", "graded"])
          .limit(50000);
        const v3ProblemsPromise = supabase
          .from("v3_generated_problems")
          .select("id, user_id")
          .eq("status", "completed")
          .limit(50000);
        
        // Also fetch V3 submissions to catch problems with submissions but not yet marked completed
        // Add high limit to ensure all submissions are fetched (Supabase default is 1000)
        const v3SubmissionsPromise = supabase
          .from("v3_submissions")
          .select("mission_id, user_id, final_score, attempt_number")
          .limit(50000);

        const seniorityPromise: Promise<{ ids: string[] | null }> =
          seniority && typeof seniority === "string"
            ? (async () => {
                const seniorityMapping: { [key: string]: string } = {
                  Beginner: "Developing",
                  Intermediate: "Proficient",
                  Professional: "Expert",
                };
                const seniorityList = seniority
                  .split(",")
                  .map((s) => s.trim())
                  .map((s) => seniorityMapping[s] || s)
                  .filter(Boolean);
                if (seniorityList.length === 0) return { ids: null };
                const { data: seniorityUsers, error: seniorityError } = await supabase
                  .from("survey_responses")
                  .select("user_id, level")
                  .in("level", seniorityList);
                if (seniorityError) {
                  console.error("Error filtering by seniority/level:", seniorityError);
                  return { ids: [] };
                }
                if (!seniorityUsers || seniorityUsers.length === 0) return { ids: [] };
                return { ids: seniorityUsers.map((su: any) => su.user_id) };
              })()
            : Promise.resolve({ ids: null });

        const domainPromise: Promise<{ ids: string[] | null }> =
          domain && typeof domain === "string" && domain !== "All"
            ? (async () => {
                const domainList = domain.split(",").map((d) => d.trim());
                const industryFilters: string[] = [];
                const missionFocusFilters: string[] = [];
                const allMissionFocusOptions: string[] = [];
                INDUSTRIES.forEach((ind: string) => {
                  allMissionFocusOptions.push(...getIndustryOptions(ind));
                });
                domainList.forEach((d: string) => {
                  if (INDUSTRIES.includes(d as (typeof INDUSTRIES)[number])) {
                    industryFilters.push(d);
                  } else if (allMissionFocusOptions.includes(d)) {
                    missionFocusFilters.push(d);
                  } else {
                    const matchingIndustry = INDUSTRIES.find((ind: string) => ind.toLowerCase() === d.toLowerCase());
                    if (matchingIndustry) industryFilters.push(matchingIndustry);
                    else {
                      const matchingMission = allMissionFocusOptions.find((opt: string) => opt.toLowerCase() === d.toLowerCase());
                      if (matchingMission) missionFocusFilters.push(matchingMission);
                    }
                  }
                });
                let surveyQuery = supabase
                  .from("survey_responses")
                  .select("user_id, industry, mission_focus");
                if (industryFilters.length > 0) surveyQuery = surveyQuery.in("industry", industryFilters);
                const { data: surveyUsers, error: surveyFilterError } = await surveyQuery;
                if (surveyFilterError) {
                  console.error("Error filtering by industry/mission_focus:", surveyFilterError);
                  return { ids: [] };
                }
                if (!surveyUsers || surveyUsers.length === 0) return { ids: [] };
                const matchedIds = new Set<string>();
                surveyUsers.forEach((su: any) => {
                  if (industryFilters.length > 0 && industryFilters.includes(su.industry)) matchedIds.add(su.user_id);
                  if (missionFocusFilters.length > 0 && su.mission_focus && Array.isArray(su.mission_focus)) {
                    const hasMatch = missionFocusFilters.some((mfFilter) =>
                      su.mission_focus.some((mf: string) => mf === mfFilter || mf.toLowerCase() === mfFilter.toLowerCase())
                    );
                    if (hasMatch) matchedIds.add(su.user_id);
                  }
                });
                return { ids: Array.from(matchedIds) };
              })()
            : Promise.resolve({ ids: null });

        const [savedRes, v1ScoresRes, v2MissionsRes, v1CompletedRes, v3ProblemsRes, v3SubmissionsRes, seniorityResult, domainResult] = await Promise.all([
          savedPromise,
          v1ScoresPromise,
          v2MissionsPromise,
          v1CompletedPromise,
          v3ProblemsPromise,
          v3SubmissionsPromise,
          seniorityPromise,
          domainPromise,
        ]);

        let effectiveSavedIdsArray = savedIdsArray;
        if (scope === "saved") {
          if (savedRes.error) console.error("[Candidates API] Error loading saved candidates:", savedRes.error);
          else effectiveSavedIdsArray = (savedRes.data || []).map((r: { candidate_id: string }) => r.candidate_id);
        }

        const v1Scores = v1ScoresRes.data;
        const v2Missions = v2MissionsRes.data;
        const v1Completed = v1CompletedRes.data;
        const v3Problems = v3ProblemsRes.data;
        const v3SubmissionsList = v3SubmissionsRes.data || [];
        if (v1ScoresRes.error) console.error("Error fetching V1 mission scores:", v1ScoresRes.error);
        if (v2MissionsRes.error) console.error("Error fetching V2 missions:", v2MissionsRes.error);
        if (v1CompletedRes.error) console.error("Error fetching V1 completed missions:", v1CompletedRes.error);
        if (v3ProblemsRes.error) console.error("Error fetching V3 problems:", v3ProblemsRes.error);
        if (v3SubmissionsRes.error) console.error("Error fetching V3 submissions:", v3SubmissionsRes.error);

        // Build map of V3 submissions by user_id to include problems with submissions
        const v3SubmissionsByUserMap = new Map<string, Set<string>>();
        v3SubmissionsList.forEach((sub: any) => {
          if (!sub.user_id) return;
          if (!v3SubmissionsByUserMap.has(sub.user_id)) {
            v3SubmissionsByUserMap.set(sub.user_id, new Set());
          }
          v3SubmissionsByUserMap.get(sub.user_id)!.add(sub.mission_id);
        });

        const seniorityFilteredUserIds = seniorityResult.ids;
        let domainFilteredUserIds: string[] | null = domainResult.ids;

        if (seniorityFilteredUserIds && seniorityFilteredUserIds.length === 0) {
          return { candidates: [], total: 0 };
        }
        if (domainFilteredUserIds && domainFilteredUserIds.length === 0) {
          return { candidates: [], total: 0 };
        }

        const v2MissionIds = (v2Missions || []).map((m: any) => m.id);
        // Store both score and userId from mission_submissions (user_id from submission is authoritative)
        const v2ScoresMap = new Map<string, { score: number; userId: string }>();

        if (v2MissionIds.length > 0) {
          try {
            const { data: v2Submissions, error: v2SubmissionsError } = await supabase
              .from("mission_submissions")
              .select("mutated_mission_id, user_id, final_score, attempt_number")
              .not("final_score", "is", null)
              .limit(50000);
            if (v2SubmissionsError) console.error("Error fetching V2 submissions:", v2SubmissionsError);
            else if (v2Submissions) {
              // Group by (user_id, mutated_mission_id) to get latest attempt per user per mission
              const userMissionSubmissionsMap = new Map<string, any>();
              v2Submissions.forEach((sub: any) => {
                if (!sub.user_id) return;
                const key = `${sub.user_id}:${sub.mutated_mission_id}`;
                const existing = userMissionSubmissionsMap.get(key);
                if (!existing || sub.attempt_number > existing.attempt_number) {
                  userMissionSubmissionsMap.set(key, sub);
                }
              });
              userMissionSubmissionsMap.forEach((submission: any, key: string) => {
                const score = typeof submission.final_score === "number" ? submission.final_score : Number(submission.final_score);
                if (!Number.isNaN(score)) {
                  v2ScoresMap.set(key, { score, userId: submission.user_id });
                }
              });
            }
          } catch (err: any) {
            console.error("Error processing V2 submissions:", err);
          }
        }

        const missionScoreMap = new Map<string, { total: number; count: number }>();
        (v1Scores || []).forEach((mission: any) => {
          if (mission.velric_score == null) return;
          const numericGrade = typeof mission.velric_score === "number" ? mission.velric_score : parseFloat(mission.velric_score);
          if (isNaN(numericGrade)) return;
          const existing = missionScoreMap.get(mission.user_id) || { total: 0, count: 0 };
          missionScoreMap.set(mission.user_id, { total: existing.total + numericGrade, count: existing.count + 1 });
        });
        // Add V2 scores using user_id from mission_submissions
        v2ScoresMap.forEach(({ score, userId }) => {
          const existing = missionScoreMap.get(userId) || { total: 0, count: 0 };
          missionScoreMap.set(userId, { total: existing.total + score, count: existing.count + 1 });
        });

        // Build V3 scores map from already-fetched submissions
        // Group by mission_id and keep the latest attempt for each
        const v3ScoresMap = new Map<string, { score: number; userId: string }>();
        const v3SubmissionsGrouped = new Map<string, any[]>();
        v3SubmissionsList.forEach((sub: any) => {
          if (sub.final_score == null) return;
          if (!v3SubmissionsGrouped.has(sub.mission_id)) {
            v3SubmissionsGrouped.set(sub.mission_id, []);
          }
          v3SubmissionsGrouped.get(sub.mission_id)!.push(sub);
        });
        v3SubmissionsGrouped.forEach((submissions, problemId) => {
          // Sort by attempt_number desc and get the latest
          const sorted = submissions.sort((a: any, b: any) => (b.attempt_number || 0) - (a.attempt_number || 0));
          const latest = sorted[0];
          const score = typeof latest.final_score === "number" ? latest.final_score : Number(latest.final_score);
          if (!Number.isNaN(score)) {
            v3ScoresMap.set(problemId, { score, userId: latest.user_id });
          }
        });

        // Add V3 scores to missionScoreMap
        v3ScoresMap.forEach(({ score, userId }) => {
          const existing = missionScoreMap.get(userId) || { total: 0, count: 0 };
          missionScoreMap.set(userId, { total: existing.total + score, count: existing.count + 1 });
        });

        const completedMissionsMap = new Map<string, number>();
        // V1: Count missions with non-null velric_score (matching velricScoreCalculation.ts)
        (v1Scores || []).forEach((mission: any) => {
          const existing = completedMissionsMap.get(mission.user_id) || 0;
          completedMissionsMap.set(mission.user_id, existing + 1);
        });
        // V2: Count missions with final_score using user_id from mission_submissions
        v2ScoresMap.forEach(({ userId }) => {
          const existing = completedMissionsMap.get(userId) || 0;
          completedMissionsMap.set(userId, existing + 1);
        });
        // V3: Count unique problems (completed + with submissions) per user
        // First, build a combined set per user
        const v3ProblemsByUser = new Map<string, Set<string>>();
        (v3Problems || []).forEach((problem: any) => {
          if (!v3ProblemsByUser.has(problem.user_id)) {
            v3ProblemsByUser.set(problem.user_id, new Set());
          }
          v3ProblemsByUser.get(problem.user_id)!.add(problem.id);
        });
        // Merge in submissions by user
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

        // Step 2: Build base query with database-level filters (using parallel results)
        let usersQuery = supabase
          .from("users")
          .select("id, name, email, onboarded, profile_complete, profile_image, docverify_status")
          .eq("is_recruiter", false);

        console.log('[Candidates API] Building query - recruiterCompany:', recruiterCompany, 'scopeAll:', scopeAll, 'companiesToQuery:', companiesToQuery);
        
        if (recruiterCompany && !scopeAll && companiesToQuery.length > 0) {
          console.log('[Candidates API] APPLYING company filter with .in("company", companiesToQuery):', companiesToQuery);
          usersQuery = usersQuery.in("company", companiesToQuery);
        } else {
          console.log('[Candidates API] NOT applying company filter');
        }

        if (domainFilteredUserIds && domainFilteredUserIds.length > 0) {
          const intersection =
            seniorityFilteredUserIds && seniorityFilteredUserIds.length > 0
              ? domainFilteredUserIds.filter((id) => seniorityFilteredUserIds!.includes(id))
              : domainFilteredUserIds;
          if (intersection.length === 0) return { candidates: [], total: 0 };
          usersQuery = usersQuery.in("id", intersection);
        } else if (seniorityFilteredUserIds && seniorityFilteredUserIds.length > 0) {
          usersQuery = usersQuery.in("id", seniorityFilteredUserIds);
        }

        // Apply score filter at database level
        if (minScore || maxScore) {
          const min = minScore ? parseFloat(minScore as string) : 0;
          const max = maxScore ? parseFloat(maxScore as string) : 10;
          const isDefaultRange = min === 0 && max === 10;
          
          if (!isDefaultRange) {
            const filteredUserIds: string[] = [];
            missionScoreMap.forEach((scoreData, userId) => {
              const avgScore = scoreData.count > 0 ? scoreData.total / scoreData.count : 0;
              if (avgScore >= min && avgScore <= max) {
                filteredUserIds.push(userId);
              }
            });
            
            if (min === 0) {
              // Include users with no missions (score = 0)
              const allUserIds = new Set(filteredUserIds);
              // We'll need to get users without scores separately
            } else if (filteredUserIds.length > 0) {
              // Apply intersections with domain and/or seniority filters
              let finalUserIds = filteredUserIds;
              
              if (domainFilteredUserIds) {
                finalUserIds = finalUserIds.filter(id => domainFilteredUserIds!.includes(id));
              }
              if (seniorityFilteredUserIds) {
                finalUserIds = finalUserIds.filter(id => seniorityFilteredUserIds!.includes(id));
              }
              if (finalUserIds.length === 0) {
                return {
                  candidates: [],
                  total: 0,
                };
              }
              
              usersQuery = usersQuery.in("id", finalUserIds);
            } else {
              return {
                candidates: [],
                total: 0,
              };
            }
          }
        }

        // Step 4: Apply search filter at database level (name only)
        if (search && typeof search === "string" && search.trim()) {
          const searchTerm = search.trim();
          usersQuery = usersQuery.ilike("name", `%${searchTerm}%`);
        }

        // When recruiter requests saved candidates only, restrict to those user IDs (from DB when scope=saved)
        if (effectiveSavedIdsArray.length > 0) {
          usersQuery = usersQuery.in("id", effectiveSavedIdsArray);
        } else if (exportIdsArray.length > 0) {
          // When export requests specific IDs only, restrict to those
          usersQuery = usersQuery.in("id", exportIdsArray);
        }

        // Step 5: Fetch users (single request to avoid "fetch failed" from multiple sequential Supabase calls)
        const hasComplexFilters = skillClusters || specializations || location || 
                                  remoteWork || sponsorship || citizenship || minExperience || 
                                  maxExperience || educationLevel || minGraduationYear || 
                                  maxGraduationYear || seniority || availability ||
                                  (search && typeof search === "string" && search.trim());
        
        const hasDbLevelFilter = Boolean(domainFilteredUserIds || seniorityFilteredUserIds);
        // When requesting saved candidates only (or export with specific IDs), fetch enough to cover all
        const fetchLimit =
          effectiveSavedIdsArray.length > 0
            ? Math.max(effectiveSavedIdsArray.length, limit)
            : exportIdsArray.length > 0
              ? Math.max(exportIdsArray.length, limit)
              : hasDbLevelFilter
                ? 2000
                : scopeAll && hasComplexFilters
                  ? 5000
                  : hasComplexFilters
                    ? limit * 2
                    : 1000;

        const { data: users, error: usersError } = await usersQuery
          .order("created_at", { ascending: false })
          .limit(fetchLimit);

        console.log('[Candidates API] Query returned', users?.length || 0, 'users');

        if (usersError) {
          throw new Error(usersError.message || "Failed to fetch candidates");
        }

        if (!users || users.length === 0) {
          return {
            candidates: [],
            total: 0,
          };
        }

        // Step 6 & 7: Get survey data and DocVerify in parallel (each batches sequentially to avoid overflow)
        const userIds = users.map((u) => u.id);
        const batchSize = 200;
        const surveyColumns = "user_id,industry,mission_focus,strength_areas,experience_summary,education_level,learning_preference,level,logistics_preferences,interview_availability,year_of_graduation,created_at";

        const [surveyData, docverifyDocuments] = await Promise.all([
          (async () => {
            const out: any[] = [];
            for (let i = 0; i < userIds.length; i += batchSize) {
              const batch = userIds.slice(i, i + batchSize);
              const { data, error } = await supabase
                .from("survey_responses")
                .select(surveyColumns)
                .in("user_id", batch)
                .order("created_at", { ascending: false });
              if (error) console.error(`Error fetching survey batch ${i / batchSize + 1}:`, error);
              else if (data) out.push(...data);
            }
            return out;
          })(),
          (async () => {
            const out: any[] = [];
            for (let i = 0; i < userIds.length; i += batchSize) {
              const batch = userIds.slice(i, i + batchSize);
              const { data, error } = await supabase
                .from("docverify_documents")
                .select("user_id, verification_status")
                .in("user_id", batch);
              if (error) console.error(`Error fetching docverify batch ${i / batchSize + 1}:`, error);
              else if (data) out.push(...data);
            }
            return out;
          })(),
        ]);

        // Create maps for efficient lookups
        const surveyMap = new Map<string, any>();
        if (surveyData && surveyData.length > 0) {
          surveyData.forEach((s: any) => {
            if (!surveyMap.has(s.user_id)) {
              surveyMap.set(s.user_id, s);
            }
          });
        }
        
        const userVerifiedMap = new Map<string, boolean>();
        (docverifyDocuments || []).forEach((doc: any) => {
          if (doc.verification_status === 'verified') {
            userVerifiedMap.set(doc.user_id, true);
          }
        });

        // Step 8: Build candidates with aggregated data
        let candidates: Candidate[] = aggregateCandidatesWithSurveyResponses(
          users,
          surveyMap,
          missionScoreMap,
          completedMissionsMap,
          userVerifiedMap
        );

        // Step 9: Apply remaining filters that require survey data (database-level where possible)
        // These filters need survey data, so we apply them after fetching
        
        // Skill Clusters filter - check experience_summary or strength_areas
        if (skillClusters && typeof skillClusters === "string") {
          const clusterList = skillClusters.split(",").map((s) => s.trim().toLowerCase());
          candidates = candidates.filter((c) => {
            if (c.experience_summary) {
              const expLower = c.experience_summary.toLowerCase();
              if (clusterList.some(cluster => expLower.includes(cluster))) return true;
            }
            if (c.strength_areas && Array.isArray(c.strength_areas)) {
              const strengthLower = c.strength_areas.map((sa: string) => sa.toLowerCase());
              if (clusterList.some(cluster => strengthLower.some(sa => sa.includes(cluster)))) return true;
            }
            return false;
          });
        }

        // Specialization filter - mission_focus
        if (specializations && typeof specializations === "string") {
          const specializationList = specializations.split(",").map((s) => s.trim().toLowerCase());
          candidates = candidates.filter((c) => {
            if (!c.mission_focus || !Array.isArray(c.mission_focus)) return false;
            return specializationList.some((spec) =>
              c.mission_focus!.some((mf) => mf.toLowerCase().includes(spec))
            );
          });
        }

        // Location filter
        if (location && typeof location === "string") {
          const locationList = location.split(",").map((l) => l.trim().toLowerCase());
          candidates = candidates.filter((c) => {
            const candidateLocation = (c.location || c.logistics_preferences?.current_region || "").toLowerCase();
            if (!candidateLocation) return false;
            return locationList.some((loc) => candidateLocation.includes(loc) || loc.includes(candidateLocation));
          });
        }

        // Remote Work filter (new work_preference: remote/open_to_all, or legacy remote_work_international)
        if (remoteWork && typeof remoteWork === "string") {
          const remoteWorkList = remoteWork.split(",").map((r) => r.trim());
          candidates = candidates.filter((c) => {
            const lp = c.logistics_preferences;
            const workPref = lp?.work_preference;
            const legacyRemote = lp?.remote_work_international;
            const effectiveRemote = workPref === "remote" || workPref === "open_to_all" ? "yes" : workPref === "on_site" ? "no" : legacyRemote;
            if (effectiveRemote === undefined || effectiveRemote === null || effectiveRemote === "") return false;
            return remoteWorkList.includes(effectiveRemote);
          });
        }

        // Sponsorship filter (new requires_sponsorship or legacy sponsorship_consideration)
        if (sponsorship && typeof sponsorship === "string") {
          const sponsorshipList = sponsorship.split(",").map((s) => s.trim());
          candidates = candidates.filter((c) => {
            const lp = c.logistics_preferences;
            const sponsorPref = lp?.requires_sponsorship ?? lp?.sponsorship_consideration;
            if (!sponsorPref) return false;
            return sponsorshipList.includes(sponsorPref);
          });
        }

        // Citizenship filter (legal_work_regions or current_region when legal_authorized_work is yes)
        if (citizenship && typeof citizenship === "string") {
          const citizenshipList = citizenship.split(",").map((cit) => cit.trim().toLowerCase());
          candidates = candidates.filter((c) => {
            const lp = c.logistics_preferences;
            let legalRegions: string[] = lp?.legal_work_regions ?? [];
            if (legalRegions.length === 0 && lp?.legal_authorized_work === "yes" && lp?.current_region) {
              legalRegions = [lp.current_region];
            }
            if (legalRegions.length === 0) return false;
            return citizenshipList.some((cit) =>
              legalRegions.some((region: string) =>
                region.toLowerCase().includes(cit) || cit.includes(region.toLowerCase())
              )
            );
          });
        }

        // Years of Experience filter
        if (minExperience || maxExperience) {
          const minExp = minExperience ? parseInt(minExperience as string, 10) : 0;
          const maxExp = maxExperience ? parseInt(maxExperience as string, 10) : 50;
          candidates = candidates.filter((c) => {
            if (!c.experience_summary) return true;
            const expSummary = c.experience_summary.toLowerCase();
            const yearsMatch = expSummary.match(/(\d+)\+?\s*(?:year|yr)/);
            if (yearsMatch) {
              const years = parseInt(yearsMatch[1], 10);
              return years >= minExp && years <= maxExp;
            }
            return true;
          });
        }

        // Education Level filter (normalize "+" to space so "Bachelors+Degree" matches DB "Bachelors Degree")
        if (educationLevel && typeof educationLevel === "string") {
          const educationList = educationLevel
            .split(",")
            .map((e) => e.trim().replace(/\+/g, " ").toLowerCase());
          
          console.log('[Candidates API] Education level filter applied:', { educationList, candidateCount: candidates.length });
          
          const beforeCount = candidates.length;
          candidates = candidates.filter((c) => {
            if (!c.education_level) {
              return false;
            }
            // Case-insensitive match
            const candidateEducationLower = c.education_level.trim().toLowerCase();
            return educationList.includes(candidateEducationLower);
          });
          
          console.log('[Candidates API] Education level filter results:', { beforeCount, afterCount: candidates.length, filtered: beforeCount - candidates.length });
          
          // Log sample of candidates that were filtered out for debugging
          if (candidates.length === 0 && beforeCount > 0) {
            const sampleEducationLevels = new Set<string>();
            for (let i = 0; i < Math.min(10, beforeCount); i++) {
              const c = users[i];
              const survey = surveyMap.get(c.id);
              if (survey?.education_level) sampleEducationLevels.add(survey.education_level);
            }
            console.log('[Candidates API] Sample education levels in DB (from first 10 users):', Array.from(sampleEducationLevels));
            console.log('[Candidates API] Looking for education levels:', educationList);
          }
        }

        // Graduation Year filter (using year_of_graduation from survey_responses)
        if (minGraduationYear || maxGraduationYear) {
          const minYear = minGraduationYear ? parseInt(minGraduationYear as string, 10) : 2000;
          const maxYear = maxGraduationYear ? parseInt(maxGraduationYear as string, 10) : new Date().getFullYear();
          candidates = candidates.filter((c) => {
            // Get graduation year from survey data
            const survey = surveyMap.get(c.id);
            if (!survey || !survey.year_of_graduation) return false;
            
            const graduationYear = parseInt(survey.year_of_graduation as string, 10);
            if (isNaN(graduationYear)) return false;
            
            return graduationYear >= minYear && graduationYear <= maxYear;
          });
        }

        // Availability filter
        if (availability && typeof availability === "string") {
          const availabilityList = availability.split(",").map((a) => a.trim());
          candidates = candidates.filter((c) => {
            const interviewAvail = c.interview_availability;
            if (!interviewAvail || !interviewAvail.timeSlots || interviewAvail.timeSlots.length === 0) {
              return availabilityList.includes("2+ months");
            }
            return interviewAvail.timeSlots.length > 0;
          });
        }

        // Seniority filter (already filtered at database level by survey_responses.level, but keep as safety check)
        // Note: Seniority is filtered at database level using the level column from survey_responses table
        if (seniority && typeof seniority === "string") {
          const seniorityMapping: { [key: string]: string } = {
            'Beginner': 'Developing',
            'Intermediate': 'Proficient',
            'Professional': 'Expert'
          };
          
          const seniorityList = seniority
            .split(",")
            .map((s) => s.trim())
            .map((s) => seniorityMapping[s] || s)
            .filter(Boolean);
          
          // Additional safety check: filter by level column from survey_responses
          candidates = candidates.filter((c) => {
            if (!c.level) return false;
            return seniorityList.includes(c.level);
          });
        }

        // Search filter - by name only
        if (search && typeof search === "string" && search.trim()) {
          const searchLower = search.trim().toLowerCase();
          const searchTerms = searchLower.split(/\s+/).filter(Boolean);
          candidates = candidates.filter((c) => {
            if (!c.name || typeof c.name !== 'string') return false;
            const nameLower = c.name.toLowerCase();
            if (searchTerms.length <= 1) return nameLower.includes(searchLower);
            return searchTerms.every((term) => nameLower.includes(term));
          });
        }

        // Hiring constraints filter — only uses params present in recruiter constraints:
        // constraintLocation, constraintRelocationRequired, constraintVisaSponsorshipAllowed.
        // Reads from candidate survey logistics_preferences (snake_case). When params not sent, no constraint filtering.
        const getLogistics = (c: Candidate) => c.logistics_preferences || {};
        const getCurrentRegion = (c: Candidate) => {
          const loc = c.location ?? getLogistics(c).current_region ?? getLogistics(c).currentRegion;
          return typeof loc === "string" ? loc : "";
        };
        const getRelocationOpenness = (c: Candidate) => {
          const lp = getLogistics(c);
          return lp.relocation_openness ?? lp.relocationOpenness ?? "";
        };
        const getSponsorshipRegions = (c: Candidate): string[] => {
          const lp = getLogistics(c);
          const r = lp.sponsorship_regions ?? lp.sponsorshipRegions;
          return Array.isArray(r) ? r : r ? [String(r)] : [];
        };
        const getSponsorshipConsideration = (c: Candidate) => {
          const lp = getLogistics(c);
          return lp.requires_sponsorship ?? lp.sponsorship_consideration ?? lp.sponsorshipConsideration ?? "";
        };
        const getWorkPreference = (c: Candidate) => (getLogistics(c).work_preference ?? "").toLowerCase();

        const hasLocationConstraint =
          constraintLocation && typeof constraintLocation === "string" && String(constraintLocation).trim().length > 0;
        const constraintLocLower = hasLocationConstraint ? String(constraintLocation).trim().toLowerCase() : "";

        // Determine recruiter work preference early — location and sponsorship filters need it
        const workPrefConstraint =
          constraintWorkPreference && typeof constraintWorkPreference === "string"
            ? String(constraintWorkPreference).trim().toLowerCase()
            : "";
        const roleRequiresPhysicalPresence = workPrefConstraint === "on_site" || workPrefConstraint === "hybrid";

        if (constraintLocLower) {
          candidates = candidates.filter((c) => {
            const workPref = getWorkPreference(c);
            // When the role doesn't require physical presence, remote-capable candidates can work from anywhere
            if (!roleRequiresPhysicalPresence && (workPref === "remote" || workPref === "open_to_all")) return true;

            const candidateLocation = getCurrentRegion(c).toLowerCase();

            if (candidateLocation && (candidateLocation.includes(constraintLocLower) || constraintLocLower.includes(candidateLocation))) return true;

            // For physical-presence roles, candidates willing to relocate can still qualify
            if (roleRequiresPhysicalPresence) {
              const rel = getRelocationOpenness(c);
              if (["yes", "internationally", "anywhere", "only_some", "depends"].includes(rel)) return true;
              if (rel === "within_country") {
                const candidateCountry = (getLogistics(c).current_country || "").toLowerCase();
                const constraintParts = constraintLocLower.split(",").map(p => p.trim());
                const constraintCountry = constraintParts[constraintParts.length - 1] || "";
                if (candidateCountry && constraintCountry && candidateCountry === constraintCountry) return true;
              }
            }

            return false;
          });
        }
        if (constraintRelocationRequired === "true") {
          candidates = candidates.filter((c) => {
            const rel = getRelocationOpenness(c);
            return rel === "yes" || rel === "within_country" || rel === "internationally" || rel === "anywhere" || rel === "only_some" || rel === "depends";
          });
        }
        if (constraintVisaSponsorshipAllowed === "false") {
          candidates = candidates.filter((c) => {
            const consideration = getSponsorshipConsideration(c);
            const regions = getSponsorshipRegions(c);
            const notRequired = regions.includes("not_required");
            if (notRequired) return true;
            if (consideration === "no") return true;

            const workPref = getWorkPreference(c);
            // Only bypass for remote-capable candidates when the role doesn't require physical presence
            if (!roleRequiresPhysicalPresence && (workPref === "remote" || workPref === "open_to_all")) return true;

            if (constraintLocLower) {
              const candidateLocation = getCurrentRegion(c).toLowerCase();
              if (candidateLocation && (candidateLocation.includes(constraintLocLower) || constraintLocLower.includes(candidateLocation))) {
                return true;
              }
            }
            return false;
          });
        }

        // Work preference constraint: recruiter preference vs candidate survey work_preference.
        // Recruiter "open_to_all" matches candidates who chose any of on_site, hybrid, remote, open_to_all.
        // Other recruiter values match candidate same value or candidate "open_to_all".
        if (workPrefConstraint) {
          const recruiterPref = workPrefConstraint as "on_site" | "hybrid" | "remote" | "open_to_all";
          candidates = candidates.filter((c) => {
            const cp = (getLogistics(c).work_preference ?? "").toLowerCase();
            if (!cp) return recruiterPref === "open_to_all";
            if (recruiterPref === "open_to_all") {
              return ["on_site", "hybrid", "remote", "open_to_all"].includes(cp);
            }
            return cp === recruiterPref || cp === "open_to_all";
          });
        }

        // Saved candidates filter (recruiter's bookmarked IDs; already applied at query when scope=saved)
        if (effectiveSavedIdsArray.length > 0) {
          const savedSet = new Set(effectiveSavedIdsArray);
          candidates = candidates.filter((c) => savedSet.has(c.id));
        }

        // Sort candidates by Velric Score (descending - higher scores first)
        candidates.sort((a, b) => {
          const aScore = a.velricScore || 0;
          const bScore = b.velricScore || 0;
          return bScore - aScore;
        });

        // Get total count before pagination
        const totalCount = candidates.length;
        
        // Apply pagination to filtered and sorted results
        const paginatedCandidates = candidates.slice(offset, offset + limit);

        return {
          candidates: paginatedCandidates,
          total: totalCount,
        };
}

// Helper function to extract skills from experience summary
function extractSkillsFromExperience(experience?: string): string[] {
  if (!experience) return [];

  // Common tech skills to look for
  const commonSkills = [
    "React",
    "TypeScript",
    "JavaScript",
    "Node.js",
    "Python",
    "Java",
    "C++",
    "Vue",
    "Angular",
    "Next.js",
    "Express",
    "Django",
    "Flask",
    "MongoDB",
    "PostgreSQL",
    "MySQL",
    "AWS",
    "Docker",
    "Kubernetes",
    "Git",
    "HTML",
    "CSS",
    "Tailwind",
    "Bootstrap",
  ];

  const experienceLower = experience.toLowerCase();
  const foundSkills = commonSkills.filter((skill) =>
    experienceLower.includes(skill.toLowerCase())
  );

  return foundSkills;
}

function candidateDomainAlias(domain?: string): string | undefined {
  if (!domain) return undefined;
  const key = domain.toLowerCase();
  const map: Record<string, string> = {
    frontend: "Technology & Software",
    "frontend development": "Technology & Software",
    "full stack": "Technology & Software",
    backend: "Technology & Software",
    "backend development": "Technology & Software",
    "data science": "Data Science & Analytics",
    "data analytics": "Data Science & Analytics",
    "data engineering": "Data Science & Analytics",
    marketing: "Marketing & Advertising",
    "growth marketing": "Marketing & Advertising",
    "product management": "Product Management",
    finance: "Finance & Banking",
    "investment banking": "Finance & Banking",
    healthcare: "Healthcare & Medical",
    education: "Education & Learning",
    design: "Design & Creative",
    ecommerce: "E-commerce & Retail",
    "e-commerce": "E-commerce & Retail",
    startup: "Startup Founder",
  };
  return map[key];
}

