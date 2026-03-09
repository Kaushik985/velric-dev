import type { NextApiRequest, NextApiResponse } from "next";
import { supabase, USE_DUMMY } from "@/lib/supabaseClient";
import { withAuth } from "@/lib/apiAuth";
import { cacheAside, CACHE_TTL, cacheValidators } from "@/lib/cache";

type InterviewRequest = {
  id: string;
  recruiter_id: string;
  recruiter_name?: string;
  recruiter_email?: string;
  interview_type: string;
  context: string;
  duration?: number; // Optional for backward compatibility
  preferred_date: string;
  preferred_time: string;
  start_time?: string | null;
  end_time?: string | null;
  message: string | null;
  status: string;
  interview_status?: string | null;
  google_meet_link?: string | null;
  created_at: string;
};

type InterviewRequestsResponse =
  | {
      success: true;
      interviewRequests: Array<{
        id: string;
        recruiter_id: string;
        recruiter_name?: string;
        recruiter_email?: string;
        interview_type: string;
        context: string;
        duration?: number; // Optional for backward compatibility
        preferred_date: string;
        preferred_time: string;
        start_time?: string | null;
        end_time?: string | null;
        message: string | null;
        status: string;
        interview_status?: string | null;
        google_meet_link?: string | null;
        recruiter_timezone?: string | null; // Timezone of recruiter when scheduling
        created_at: string;
      }>;
      count: number;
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
 * GET /api/user/interview-requests
 * Returns the authenticated user's interview requests based on the token
 * No userId parameter needed - user is identified from the token
 * 
 * Headers:
 *   Authorization: Bearer <token>
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<InterviewRequestsResponse>
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const userId = user.id;

    // Pagination parameters
    const page = parseInt((req.query.page as string) || "1", 10);
    const limit = parseInt((req.query.limit as string) || "10", 10);
    const offset = (page - 1) * limit;

    // Use cache-aside pattern for interview requests (short TTL since status can change)
    const cacheKey = `interview-requests:${userId}:${page}:${limit}`;
    const interviewRequestsData = await cacheAside(
      'interview-requests',
      cacheKey,
      async () => {
        if (USE_DUMMY) {
      const mockRequests: InterviewRequest[] = [
        {
          id: "interview_1",
          recruiter_id: "recruiter_1",
          recruiter_name: "John Doe",
          recruiter_email: "john@example.com",
          interview_type: "Technical",
          context: "Senior Frontend Developer position",
          preferred_date: "2025-01-20",
          preferred_time: "14:00",
          start_time: "14:00",
          end_time: "15:00",
          message: "Looking forward to discussing your experience",
          status: "pending",
          created_at: new Date().toISOString(),
        },
      ];

          return {
            interviewRequests: mockRequests,
            count: mockRequests.length,
          };
        }

        // Fetch interview requests for the authenticated candidate with pagination
        // Include job posting details and recruiter info
        // Exclude no-show interviews (both "no-show" and "no-show-both")
        const { data: interviewRequests, error } = await supabase
          .from("interview_requests")
          .select(`
            *,
            job_posting:job_postings (
              id,
              job_title,
              job_description,
              department,
              location,
              employment_type,
              salary_range,
              required_skills,
              preferred_skills
            ),
            recruiter:users!interview_requests_recruiter_id_fkey (
              id,
              name,
              email,
              company,
              profile_image,
              bio,
              verification_status
            )
          `)
          .eq("candidate_id", userId)
          .not("interview_status", "in", '("no-show","no-show-both")')
          .order("created_at", { ascending: false })
          .range(offset, offset + limit - 1);

        console.log(`[Interview Requests DEBUG] Fetched ${interviewRequests?.length || 0} requests for user ${userId}`);
        if (interviewRequests && interviewRequests.length > 0) {
          console.log(`[Interview Requests DEBUG] Request details:`, interviewRequests.map((r: any) => ({
            id: r.id,
            status: r.status,
            interview_status: r.interview_status,
            scheduled_end_time: r.scheduled_end_time,
            preferred_date: r.preferred_date,
            preferred_time: r.preferred_time,
          })));
        }

        if (error) {
          console.error("Error fetching interview requests:", error);
          throw new Error(error.message || "Failed to fetch interview requests");
        }

        // Map requests with full details
        const requestsWithRecruiterInfo = (interviewRequests || []).map((request) => {
      return {
        id: request.id,
        recruiter_id: request.recruiter_id,
        recruiter_name: request.recruiter?.name || null,
        recruiter_email: request.recruiter?.email || null,
        recruiter_company: request.recruiter?.company || null,
        recruiter_profile_image: request.recruiter?.profile_image || null,
        recruiter_bio: request.recruiter?.bio || null,
        recruiter_verification_status: request.recruiter?.verification_status || null,
        interview_type: request.interview_type,
        context: request.context,
        duration: request.duration || undefined,
        preferred_date: request.preferred_date,
        preferred_time: request.preferred_time,
        start_time: request.start_time || null,
        end_time: request.end_time || null,
        message: request.message,
        status: request.status,
        interview_status: request.interview_status || null,
        google_meet_link: request.google_meet_link || null,
        recruiter_timezone: request.recruiter_timezone || null,
        created_at: request.created_at,
        // Job posting details
        job_posting: request.job_posting ? {
          id: request.job_posting.id,
          job_title: request.job_posting.job_title,
          job_description: request.job_posting.job_description,
          department: request.job_posting.department,
          location: request.job_posting.location,
          employment_type: request.job_posting.employment_type,
          salary_range: request.job_posting.salary_range,
          required_skills: request.job_posting.required_skills,
          preferred_skills: request.job_posting.preferred_skills,
        } : null,
        };
      });

      return {
        interviewRequests: requestsWithRecruiterInfo,
        count: requestsWithRecruiterInfo.length,
      };
    },
    CACHE_TTL.INTERVIEW_DATA, // 5 minutes TTL
    {
      // Validate cached data has interviewRequests array - if not, refetch from DB
      validator: cacheValidators.isValidInterviewRequests,
    }
  );

    return res.status(200).json({
      success: true,
      interviewRequests: interviewRequestsData.interviewRequests,
      count: interviewRequestsData.count,
    });
  } catch (err: any) {
    console.error("/api/user/interview-requests error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}

