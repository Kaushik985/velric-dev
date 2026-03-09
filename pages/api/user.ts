import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import {
  sendSuccess,
  validateMethod,
  handleApiError,
  HttpStatus,
  type ApiResponse,
} from "@/lib/apiResponse";
import { cacheAside, CACHE_TTL, cacheValidators } from "@/lib/cache";

const supabase = getPooledSupabaseClient();

type UserData = {
  id: string;
  email: string;
  name: string;
  onboarded: boolean;
  created_at: string;
  updated_at: string | null;
  survey_completed_at: string | null;
  profile_complete: boolean;
  profile_image: string | null;
  tour_completed?: boolean;
  isUserVerified?: boolean;
  role?: string | null;
  bio?: string | null;
  company?: string | null;
  company_code?: string | null;
  company_role?: string | null;
  company_approval_status?: string | null;
  tools_skills?: any;
  work_experience?: any;
  location?: string | null;
  timezone?: string | null;
  position_preferences?: any;
  linkedin_url?: string | null;
};

type GetUserResponse = ApiResponse<UserData>;

/**
 * GET /api/user
 * Returns the authenticated user's data based on the token
 * No userId parameter needed - user is identified from the token
 * 
 * Headers:
 *   Authorization: Bearer <token>
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<GetUserResponse>
) {
  if (!validateMethod(req, res, ["GET"])) {
    return;
  }

  try {
    // Authenticate request using token
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    // Use cache-aside pattern for user data (short TTL since profile can change)
    const userData = await cacheAside(
      'user',
      user.id,
      async () => {
        if (!supabase) {
          // Fallback to authenticated user data if supabase is not available
          return {
            id: user.id,
            email: user.email,
            name: user.name || "",
            onboarded: user.onboarded,
            created_at: user.created_at,
            updated_at: user.created_at,
            survey_completed_at: user.survey_completed_at,
            profile_complete: user.profile_complete,
            profile_image: user.profile_image,
            tour_completed: user.tour_completed ?? false,
            isUserVerified: false,
          };
        }

        // Fetch full user data from database
        const { data: fullUserData, error: userError } = await supabase
          .from("users")
          .select("*")
          .eq("id", user.id)
          .single();

        if (userError || !fullUserData) {
          // Fallback to authenticated user data if database fetch fails
          return {
            id: user.id,
            email: user.email,
            name: user.name || "",
            onboarded: user.onboarded,
            created_at: user.created_at,
            updated_at: user.created_at,
            survey_completed_at: user.survey_completed_at,
            profile_complete: user.profile_complete,
            profile_image: user.profile_image,
            tour_completed: user.tour_completed ?? false,
            isUserVerified: false,
          };
        }

        // Merge recruiter survey data for name/linkedin/company (company comes from recruiter_survey_responses)
        const raw = fullUserData as any;
        if (raw.is_recruiter) {
          const { data: survey } = await supabase
            .from("recruiter_survey_responses")
            .select("full_name, job_title, linkedin_profile_url, company_name")
            .eq("user_id", user.id)
            .maybeSingle();
          if (survey) {
            if (!raw.name?.trim() && survey.full_name) raw.name = survey.full_name;
            if (!raw.linkedin_url?.trim() && survey.linkedin_profile_url) raw.linkedin_url = survey.linkedin_profile_url;
            if (!raw.company?.trim() && survey.company_name) raw.company = survey.company_name;
          }

          // Fallback: if still no company, resolve from company creator via shared company_code
          if (!raw.company?.trim() && raw.company_code) {
            const { data: creator } = await supabase
              .from("users")
              .select("company")
              .eq("company_code", raw.company_code)
              .eq("company_role", "creator")
              .maybeSingle();
            if (creator?.company?.trim()) {
              raw.company = creator.company.trim();
            }
          }
        }

        // Check if user has verified documents
        let isUserVerified = false;
        try {
          const [{ data: userDataFromDB }, { data: documents }] = await Promise.all([
            supabase.from("users").select("docverify_status").eq("id", user.id).single(),
            supabase.from("docverify_documents").select("verification_status").eq("user_id", user.id)
          ]);
          
          const hasVerified = (documents || []).some((doc: any) => doc.verification_status === 'verified');
          isUserVerified = hasVerified || userDataFromDB?.docverify_status === 'completed';
        } catch (error) {
          isUserVerified = false;
        }

        // Derive role from is_recruiter when role column is null (users table uses is_recruiter)
        const role = raw.role ?? (raw.is_recruiter ? "recruiter" : "candidate");

        return {
          id: raw.id,
          email: raw.email,
          name: raw.name || "",
          onboarded: raw.onboarded,
          created_at: raw.created_at,
          updated_at: raw.updated_at || raw.created_at,
          survey_completed_at: raw.survey_completed_at,
          profile_complete: raw.profile_complete,
          profile_image: raw.profile_image,
          tour_completed: raw.tour_completed ?? false,
          role,
          bio: raw.bio ?? null,
          company: raw.company ?? null,
          company_code: raw.company_code ?? null,
          company_role: raw.company_role ?? null,
          company_approval_status: raw.company_approval_status ?? null,
          tools_skills: raw.tools_skills ?? null,
          work_experience: raw.work_experience ?? null,
          location: raw.location ?? null,
          timezone: raw.timezone ?? null,
          position_preferences: raw.position_preferences ?? null,
          linkedin_url: raw.linkedin_url ?? null,
          isUserVerified,
        };
      },
      CACHE_TTL.USER_PROFILE_SHORT,
      {
        validator: cacheValidators.isValidUser,
        skipCache: req.query.skipCache === "true",
      }
    );

    // Return authenticated user's data
    sendSuccess(
      res,
      undefined,
      HttpStatus.OK,
      undefined,
      {
        user: userData,
      }
    );
  } catch (err: any) {
    handleApiError(res, err, "Failed to fetch user data");
  }
}

