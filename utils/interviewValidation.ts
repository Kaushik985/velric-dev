import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

/**
 * Get count of completed interviews between a recruiter and candidate
 */
export async function getCompletedInterviewCount(
  recruiterId: string,
  candidateId: string
): Promise<number> {
  const supabase = getPooledSupabaseClient();

  try {
    const { count, error } = await supabase
      .from("interview_completion_tracking")
      .select("*", { count: "exact", head: true })
      .eq("recruiter_id", recruiterId)
      .eq("candidate_id", candidateId)
      .eq("completion_status", "completed");

    if (error) {
      console.error("[Interview Validation] Error fetching completed count:", error);
      return 0;
    }

    return count || 0;
  } catch (err) {
    console.error("[Interview Validation] Error:", err);
    return 0;
  }
}

/**
 * Check if recruiter can send an offer to candidate
 * Requirement: At least one completed interview
 */
export async function canSendOffer(
  recruiterId: string,
  candidateId: string
): Promise<{ canSend: boolean; reason?: string; completedCount: number }> {
  const completedCount = await getCompletedInterviewCount(recruiterId, candidateId);

  if (completedCount === 0) {
    return {
      canSend: false,
      reason: "You must complete at least one interview before sending an offer",
      completedCount: 0,
    };
  }

  return {
    canSend: true,
    completedCount,
  };
}

/**
 * Check if recruiter can request a second round interview
 * Requirement: First round (round_number = 1) must be completed
 */
export async function canRequestSecondRound(
  recruiterId: string,
  candidateId: string
): Promise<{ canRequest: boolean; reason?: string }> {
  const supabase = getPooledSupabaseClient();

  try {
    // Check if first round is completed
    const { data: firstRound, error } = await supabase
      .from("interview_completion_tracking")
      .select("*")
      .eq("recruiter_id", recruiterId)
      .eq("candidate_id", candidateId)
      .eq("round_number", 1)
      .eq("completion_status", "completed")
      .maybeSingle();

    if (error && error.code !== "PGRST116") {
      console.error("[Interview Validation] Error checking first round:", error);
      return {
        canRequest: false,
        reason: "Error checking interview status",
      };
    }

    if (!firstRound) {
      return {
        canRequest: false,
        reason: "You must complete the first interview round before requesting a second round",
      };
    }

    return {
      canRequest: true,
    };
  } catch (err) {
    console.error("[Interview Validation] Error:", err);
    return {
      canRequest: false,
      reason: "Error validating interview rounds",
    };
  }
}

/**
 * Check if recruiter can send a rejection to candidate
 * Requirement: All scheduled interviews must be completed or cancelled (no pending interviews)
 */
export async function canSendRejection(
  recruiterId: string,
  candidateId: string
): Promise<{ canSend: boolean; reason?: string; pendingInterviews: number }> {
  const supabase = getPooledSupabaseClient();

  try {
    // Check for pending or scheduled interviews
    const { data: pendingInterviews, error } = await supabase
      .from("interview_requests")
      .select("id, interview_status")
      .eq("recruiter_id", recruiterId)
      .eq("candidate_id", candidateId)
      .in("interview_status", ["pending", "accepted", "scheduled", "in-progress", "awaiting-feedback"]);

    if (error) {
      console.error("[Interview Validation] Error checking pending interviews:", error);
      // Allow rejection if check fails (don't block on errors)
      return {
        canSend: true,
        pendingInterviews: 0,
      };
    }

    if (pendingInterviews && pendingInterviews.length > 0) {
      return {
        canSend: false,
        reason: `You have ${pendingInterviews.length} pending interview(s). Complete or cancel them before sending a rejection`,
        pendingInterviews: pendingInterviews.length,
      };
    }

    return {
      canSend: true,
      pendingInterviews: 0,
    };
  } catch (err) {
    console.error("[Interview Validation] Error:", err);
    // Allow rejection if check fails (don't block on errors)
    return {
      canSend: true,
      pendingInterviews: 0,
    };
  }
}

/**
 * Get all validation statuses for a recruiter-candidate pair
 * Useful for UI to determine which actions to show/hide
 */
export async function getActionPermissions(
  recruiterId: string,
  candidateId: string
): Promise<{
  canSendOffer: boolean;
  canSendRejection: boolean;
  canRequestSecondRound: boolean;
  completedInterviews: number;
  pendingInterviews: number;
  reasons: {
    offer?: string;
    rejection?: string;
    secondRound?: string;
  };
}> {
  const offerCheck = await canSendOffer(recruiterId, candidateId);
  const rejectionCheck = await canSendRejection(recruiterId, candidateId);
  const secondRoundCheck = await canRequestSecondRound(recruiterId, candidateId);

  return {
    canSendOffer: offerCheck.canSend,
    canSendRejection: rejectionCheck.canSend,
    canRequestSecondRound: secondRoundCheck.canRequest,
    completedInterviews: offerCheck.completedCount,
    pendingInterviews: rejectionCheck.pendingInterviews,
    reasons: {
      offer: offerCheck.reason,
      rejection: rejectionCheck.reason,
      secondRound: secondRoundCheck.reason,
    },
  };
}
