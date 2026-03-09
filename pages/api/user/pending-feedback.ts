import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { withAuth } from "@/lib/apiAuth";
import { cacheAside, CACHE_TTL, cacheValidators } from "@/lib/cache";

interface PendingFeedbackResponse {
  success: boolean;
  data?: {
    pendingFeedback: Array<{
      interviewRequestId: string;
      interviewType: string;
      context: string;
      scheduledEndTime: string;
      recruiterName?: string;
      candidateName?: string;
      daysSinceInterview: number;
    }>;
    count: number;
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<PendingFeedbackResponse>
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    // Authenticate user
    const user = await withAuth(req, res);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized",
      });
    }

    const userId = user.id;
    const isRecruiter = Boolean(user.is_recruiter);
    
    // Use cache-aside pattern for pending feedback (short TTL since status can change)
    const pendingFeedbackData = await cacheAside(
      'pending-feedback',
      `${userId}:${isRecruiter}`,
      async () => {
        const supabase = getPooledSupabaseClient();

        console.log(`[Pending Feedback DEBUG] User: ${userId}, IsRecruiter: ${isRecruiter}`);

        // Determine which interviews need feedback from this user
        // Fetch all relevant fields including date/time fields to calculate end time
        let interviewQuery = supabase
          .from("interview_requests")
          .select(`
            id,
            interview_type,
            context,
            scheduled_end_time,
            preferred_date,
            preferred_time,
            start_time,
            end_time,
            interview_status,
            recruiter:users!interview_requests_recruiter_id_fkey(id, name),
            candidate:users!interview_requests_candidate_id_fkey(id, name)
          `);

        // Filter based on user role
        if (isRecruiter) {
          interviewQuery = interviewQuery.eq("recruiter_id", userId);
          console.log(`[Pending Feedback DEBUG] Filtering for recruiter: ${userId}`);
        } else {
          interviewQuery = interviewQuery.eq("candidate_id", userId);
          console.log(`[Pending Feedback DEBUG] Filtering for candidate: ${userId}`);
        }

        // Only get interviews that are not already completed/cancelled
        interviewQuery = interviewQuery.in("interview_status", [
          "accepted",
          "scheduled",
          "in-progress",
          "awaiting-feedback",
        ]);

        const { data: allInterviews, error: interviewsError } = await interviewQuery;

        console.log(`[Pending Feedback DEBUG] Found ${allInterviews?.length || 0} total interviews`);
        
        if (interviewsError) {
          console.error("[Pending Feedback] Error fetching interviews:", interviewsError);
          // Return empty data on error instead of sending response
          return {
            pendingFeedback: [],
            count: 0,
          };
        }

        if (!allInterviews || allInterviews.length === 0) {
          console.log(`[Pending Feedback DEBUG] No interviews found`);
          return {
            pendingFeedback: [],
            count: 0,
          };
        }

    // Calculate end time for each interview and filter by time
    const now = new Date();
    console.log(`[Pending Feedback DEBUG] Current time: ${now.toISOString()}`);
    
    const interviews = allInterviews.filter((interview: any) => {
      let endTime: Date | null = null;

      // Priority 1: Use scheduled_end_time if available
      if (interview.scheduled_end_time) {
        endTime = new Date(interview.scheduled_end_time);
        console.log(`[Pending Feedback DEBUG] Interview ${interview.id}: Using scheduled_end_time: ${endTime.toISOString()}`);
      }
      // Priority 2: Calculate from end_time + preferred_date
      else if (interview.end_time && interview.preferred_date) {
        const [hours, minutes] = interview.end_time.split(':').map(Number);
        endTime = new Date(`${interview.preferred_date}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`);
        console.log(`[Pending Feedback DEBUG] Interview ${interview.id}: Calculated from end_time + preferred_date: ${endTime.toISOString()}`);
      }
      // Priority 3: Calculate from preferred_time + preferred_date (assume 1 hour duration)
      else if (interview.preferred_time && interview.preferred_date) {
        const [hours, minutes] = interview.preferred_time.split(':').map(Number);
        endTime = new Date(`${interview.preferred_date}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`);
        // Add 1 hour default duration
        endTime.setHours(endTime.getHours() + 1);
        console.log(`[Pending Feedback DEBUG] Interview ${interview.id}: Calculated from preferred_time + preferred_date (1hr default): ${endTime.toISOString()}`);
      }
      // Priority 4: Calculate from start_time + preferred_date (assume 1 hour duration)
      else if (interview.start_time && interview.preferred_date) {
        const [hours, minutes] = interview.start_time.split(':').map(Number);
        endTime = new Date(`${interview.preferred_date}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`);
        // Add 1 hour default duration
        endTime.setHours(endTime.getHours() + 1);
        console.log(`[Pending Feedback DEBUG] Interview ${interview.id}: Calculated from start_time + preferred_date (1hr default): ${endTime.toISOString()}`);
      }

      if (!endTime) {
        console.log(`[Pending Feedback DEBUG] Interview ${interview.id}: Cannot calculate end time, skipping`);
        return false;
      }

      const hasPassed = endTime < now;
      console.log(`[Pending Feedback DEBUG] Interview ${interview.id}: End time ${endTime.toISOString()} has passed: ${hasPassed}`);
      return hasPassed;
    });

    console.log(`[Pending Feedback DEBUG] Found ${interviews?.length || 0} interviews that passed end time`);
    if (interviews && interviews.length > 0) {
      console.log(`[Pending Feedback DEBUG] Interview details:`, interviews.map((i: any) => ({
        id: i.id,
        status: i.interview_status,
        scheduled_end_time: i.scheduled_end_time,
        preferred_date: i.preferred_date,
        preferred_time: i.preferred_time,
        end_time: i.end_time,
        interview_type: i.interview_type,
      })));
    }

        if (!interviews || interviews.length === 0) {
          console.log(`[Pending Feedback DEBUG] No interviews found that need feedback`);
          return {
            pendingFeedback: [],
            count: 0,
          };
        }

    // Check which interviews already have feedback from this user
    const interviewIds = interviews.map((i: any) => i.id);
    console.log(`[Pending Feedback DEBUG] Checking feedback for interview IDs:`, interviewIds);
    
    const { data: existingFeedback, error: feedbackError } = await supabase
      .from("interview_feedback")
      .select("interview_request_id")
      .eq("submitted_by_user_id", userId)
      .in("interview_request_id", interviewIds);

    if (feedbackError) {
      console.error("[Pending Feedback] Error checking existing feedback:", feedbackError);
    }

    console.log(`[Pending Feedback DEBUG] Existing feedback from user:`, existingFeedback);

    const submittedFeedbackIds = new Set(
      (existingFeedback || []).map((f: any) => f.interview_request_id)
    );

    console.log(`[Pending Feedback DEBUG] Submitted feedback IDs:`, Array.from(submittedFeedbackIds));

    // Filter out interviews where user already submitted feedback
    const pendingInterviews = interviews.filter(
      (interview: any) => !submittedFeedbackIds.has(interview.id)
    );

    console.log(`[Pending Feedback DEBUG] Pending interviews after filtering: ${pendingInterviews.length}`);

        // Format response
        const pendingFeedback = pendingInterviews.map((interview: any) => {
      // Calculate end time (same logic as above)
      let endTime: Date;
      if (interview.scheduled_end_time) {
        endTime = new Date(interview.scheduled_end_time);
      } else if (interview.end_time && interview.preferred_date) {
        const [hours, minutes] = interview.end_time.split(':').map(Number);
        endTime = new Date(`${interview.preferred_date}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`);
      } else if (interview.preferred_time && interview.preferred_date) {
        const [hours, minutes] = interview.preferred_time.split(':').map(Number);
        endTime = new Date(`${interview.preferred_date}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`);
        endTime.setHours(endTime.getHours() + 1);
      } else if (interview.start_time && interview.preferred_date) {
        const [hours, minutes] = interview.start_time.split(':').map(Number);
        endTime = new Date(`${interview.preferred_date}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`);
        endTime.setHours(endTime.getHours() + 1);
      } else {
        // Fallback to current time (shouldn't happen due to filter above)
        endTime = new Date();
      }

      const now = new Date();
      const daysSince = Math.floor(
        (now.getTime() - endTime.getTime()) / (1000 * 60 * 60 * 24)
      );

      return {
        interviewRequestId: interview.id,
        interviewType: interview.interview_type,
        context: interview.context,
        scheduledEndTime: interview.scheduled_end_time || endTime.toISOString(),
        recruiterName: interview.recruiter?.name || null,
        candidateName: interview.candidate?.name || null,
        daysSinceInterview: daysSince,
      };
    });

        // Update interview status to "awaiting-feedback" if not already set
        const interviewsToUpdate = pendingInterviews.filter(
          (interview: any) => interview.interview_status !== "awaiting-feedback"
        );

        if (interviewsToUpdate.length > 0) {
          const idsToUpdate = interviewsToUpdate.map((i: any) => i.id);
          await supabase
            .from("interview_requests")
            .update({ interview_status: "awaiting-feedback" })
            .in("id", idsToUpdate);
        }

        return {
          pendingFeedback,
          count: pendingFeedback.length,
        };
      },
      CACHE_TTL.INTERVIEW_DATA, // 5 minutes TTL
      {
        // Validate cached data has pendingFeedback array - if not, refetch from DB
        validator: cacheValidators.isValidPendingFeedback,
      }
    );

    return res.status(200).json({
      success: true,
      data: pendingFeedbackData,
    });
  } catch (err: any) {
    console.error("[Pending Feedback] Error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Server error",
    });
  }
}

