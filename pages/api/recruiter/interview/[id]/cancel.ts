import type { NextApiRequest, NextApiResponse } from "next";
import { supabase } from "@/lib/supabaseClient";
import { deleteZoomMeeting, getRecruiterZoomAccessToken } from "@/lib/zoom";
import { 
  sendCancellationNotificationToCandidate, 
  sendCancellationNotificationToRecruiter 
} from "@/lib/emailServiceBrevoAPI";

type CancelInterviewResponse =
  | {
      success: true;
      message: string;
      interview: {
        id: string;
        status: string;
        cancelled_at: string;
      };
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
    const { reason } = req.body;

    if (!id || typeof id !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid interview ID",
      });
    }

    // Fetch current interview details before cancelling
    const { data: currentInterview, error: fetchError } = await supabase
      .from("interview_requests")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !currentInterview) {
      return res.status(404).json({
        success: false,
        error: "Interview not found",
      });
    }

    // Check if interview is already cancelled
    if (currentInterview.interview_status === "cancelled") {
      return res.status(400).json({
        success: false,
        error: "Interview is already cancelled",
      });
    }

    // Update the interview request status to cancelled
    const { data: updatedInterview, error: updateError } = await supabase
      .from("interview_requests")
      .update({
        interview_status: "cancelled",
        status: "rejected",
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id, interview_status, candidate_id, recruiter_id")
      .single();

    if (updateError) {
      console.error("Error cancelling interview:", updateError);
      return res.status(500).json({
        success: false,
        error: updateError.message || "Failed to cancel interview",
      });
    }

    if (!updatedInterview) {
      return res.status(404).json({
        success: false,
        error: "Interview not found after update",
      });
    }

    const rowCandidateId = currentInterview.candidate_id;
    const rowRecruiterId = currentInterview.recruiter_id;
    
    // Fetch recruiter details early to get zoom_user_id for Zoom operations
    let recruiterName = "Recruiter";
    let recruiterEmail = "";
    let recruiterZoomUserId = "";
    let candidateName = "Candidate";
    let candidateEmail = "";
    let interviewType = "Technical";

    try {
      const { data: recruiter } = await supabase
        .from("users")
        .select("name, email, zoom_user_id")
        .eq("id", rowRecruiterId)
        .single();

      if (recruiter) {
        recruiterName = recruiter.name || "Recruiter";
        recruiterEmail = recruiter.email || "";
        recruiterZoomUserId = recruiter.zoom_user_id || "";
      }

      const { data: candidate } = await supabase
        .from("users")
        .select("name, email")
        .eq("id", rowCandidateId)
        .single();

      if (candidate) {
        candidateName = candidate.name || "Candidate";
        candidateEmail = candidate.email || "";
      }

      // Fetch interview type from the interview request
      interviewType = currentInterview.interview_type || "Technical";
    } catch (err) {
      console.error("[cancel] Error fetching recruiter/candidate details:", err);
    }
    
    // Extract meeting ID from google_meet_link (format: https://zoom.us/j/879788343347)
    let zoomMeetingId = "";
    const googleMeetLink = currentInterview.google_meet_link || "";
    if (googleMeetLink && googleMeetLink.includes("zoom.us")) {
      const match = googleMeetLink.match(/\/j\/(\d+)/);
      if (match && match[1]) {
        zoomMeetingId = match[1];
        console.log("[cancel] Extracted Zoom meeting ID from google_meet_link:", zoomMeetingId);
      }
    }

    // Delete Zoom meeting if it exists
    if (zoomMeetingId) {
      try {
        console.log("[cancel] 🗑️ Attempting to delete Zoom meeting:", { zoomMeetingId, rowRecruiterId });

        // Get recruiter's Zoom access token if available
        const tokenResult = await getRecruiterZoomAccessToken(rowRecruiterId);
        const recruiterAccessToken = tokenResult.accessToken || undefined;

        console.log("[cancel] Zoom token status:", { 
          hasAccessToken: !!recruiterAccessToken,
          isConnected: tokenResult.connected,
          tokenError: tokenResult.error
        });

        if (!recruiterAccessToken && !tokenResult.connected) {
          console.warn("[cancel] ⚠️  Recruiter Zoom account not connected, skipping Zoom deletion");
        } else {
          const deleteResult = await deleteZoomMeeting(
            zoomMeetingId,
            recruiterAccessToken,
            recruiterZoomUserId
          );

          if (deleteResult.success) {
            console.log("[cancel] ✅ Zoom meeting deleted successfully");

            // Clear the google_meet_link from database since meeting is deleted
            const { error: clearLinkErr } = await supabase
              .from("interview_requests")
              .update({
                google_meet_link: null,
              })
              .eq("id", id);
            
            if (clearLinkErr) {
              console.error("[cancel] Failed to clear google_meet_link:", clearLinkErr);
            } else {
              console.log("[cancel] Cleared google_meet_link from database");
            }
          } else {
            console.error("[cancel] Failed to delete Zoom meeting:", deleteResult.error);
          }
        }
      } catch (zoomErr) {
        console.error("[cancel] Error deleting Zoom meeting:", zoomErr);
      }
    } else {
      console.log("[cancel] ℹ️ No Zoom meeting ID found in database");
    }

    // Create inbox notification for candidate
    try {
      const { error: inboxErr } = await supabase
        .from("candidate_inbox_messages")
        .insert([{
          candidate_id: rowCandidateId,
          recruiter_id: rowRecruiterId,
          recruiter_name: recruiterName,
          message_type: "system",
          title: "Interview cancelled",
          message: `Your ${interviewType} interview with ${recruiterName} has been cancelled.${reason ? ` Reason: ${reason}` : ""}`,
          is_read: false,
          created_at: new Date().toISOString(),
        }]);

      if (inboxErr) {
        console.error("[cancel] Failed to create inbox message:", inboxErr);
      }
    } catch (notifyErr) {
      console.error("[cancel] Error notifying candidate via inbox:", notifyErr);
    }

    // Send email notifications to both candidate and recruiter
    if (candidateEmail && recruiterEmail) {
      try {
        const recruiterTz = typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : "UTC";

        // Send email to candidate
        const candidateEmailResult = await sendCancellationNotificationToCandidate({
          candidateEmail,
          candidateName,
          recruiterName,
          interviewType,
          interviewDate: currentInterview.preferred_date || "",
          interviewTime: currentInterview.start_time || "",
          reason: reason || undefined,
          timezone: recruiterTz,
        });

        if (candidateEmailResult.success) {
          console.log("[cancel] ✅ Email sent to candidate");
        } else {
          console.error("[cancel] Failed to send candidate email:", candidateEmailResult.error);
        }

        // Send email to recruiter
        const recruiterEmailResult = await sendCancellationNotificationToRecruiter({
          recruiterEmail,
          recruiterName,
          candidateName,
          candidateEmail,
          interviewType,
          interviewDate: currentInterview.preferred_date || "",
          interviewTime: currentInterview.start_time || "",
          reason: reason || undefined,
          timezone: recruiterTz,
        });

        if (recruiterEmailResult.success) {
          console.log("[cancel] ✅ Email sent to recruiter");
        } else {
          console.error("[cancel] Failed to send recruiter email:", recruiterEmailResult.error);
        }
      } catch (emailErr) {
        console.error("[cancel] Error sending email notifications:", emailErr);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Interview cancelled successfully",
      interview: {
        id: updatedInterview.id,
        status: updatedInterview.interview_status,
        cancelled_at: updatedInterview.cancelled_at,
      },
    });
  } catch (error: any) {
    console.error("Error in cancel interview handler:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Internal server error",
    });
  }
}
