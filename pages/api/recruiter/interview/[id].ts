import type { NextApiRequest, NextApiResponse } from "next";
import { supabase } from "@/lib/supabaseClient";

type CancelInterviewResponse =
  | {
      success: true;
      message: string;
    }
  | { 
      success: false; 
      error: string;
    };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CancelInterviewResponse>
) {
  if (req.method !== "DELETE") {
    res.setHeader("Allow", "DELETE");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { id } = req.query;

    if (!id || typeof id !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid interview ID",
      });
    }

    // Fetch interview details before delete so we can notify the candidate
    const { data: interview, error: fetchError } = await supabase
      .from("interview_requests")
      .select("id, candidate_id, recruiter_id, preferred_date, interview_type, stage_name")
      .eq("id", id)
      .single();

    if (!fetchError && interview) {
      const candidateId = (interview as any).candidate_id;
      const recruiterId = (interview as any).recruiter_id;
      if (candidateId && recruiterId) {
        try {
          const { data: recruiter } = await supabase
            .from("users")
            .select("name")
            .eq("id", recruiterId)
            .single();
          const recruiterName = recruiter?.name || "Recruiter";
          const preferredDate = (interview as any).preferred_date;
          const interviewLabel = (interview as any).stage_name || (interview as any).interview_type || "Interview";
          const dateText = preferredDate
            ? ` scheduled for ${preferredDate}`
            : "";
          const { error: inboxErr } = await supabase
            .from("candidate_inbox_messages")
            .insert([{
              candidate_id: candidateId,
              recruiter_id: recruiterId,
              recruiter_name: recruiterName,
              message_type: "system",
              title: "Interview cancelled",
              message: `Your ${interviewLabel}${dateText} has been cancelled.`,
              is_read: false,
              created_at: new Date().toISOString(),
            }]);
          if (inboxErr) {
            console.error("[cancel-interview] Failed to create inbox message:", inboxErr);
          }
        } catch (notifyErr) {
          console.error("[cancel-interview] Error notifying candidate:", notifyErr);
        }
      }
    }

    // Delete the interview request
    const { error } = await supabase
      .from("interview_requests")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Error deleting interview:", error);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to delete interview",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Interview cancelled successfully",
    });
  } catch (error: any) {
    console.error("Error in cancel interview handler:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Internal server error",
    });
  }
}
