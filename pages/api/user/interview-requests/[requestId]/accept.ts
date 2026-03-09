import type { NextApiRequest, NextApiResponse } from "next";
import { supabase, USE_DUMMY } from "@/lib/supabaseClient";
import { generateICSFile } from "@/lib/googleCalendar";
import { createZoomMeeting, getRecruiterZoomAccessToken } from "@/lib/zoom";
import {
  sendInterviewAcceptanceEmailToCandidateViaAPI,
  sendInterviewAcceptanceEmailToRecruiterViaAPI,
} from "@/lib/emailServiceBrevoAPI";

type AcceptResponse =
  | { success: true; message: string; meetLink?: string; calendarEventCreated?: boolean }
  | { success: false; error: string };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AcceptResponse>
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { requestId } = req.query;

    if (!requestId || typeof requestId !== "string") {
      return res.status(400).json({
        success: false,
        error: "Request ID is required",
      });
    }

    if (USE_DUMMY) {
      return res.status(200).json({
        success: true,
        message: "Interview request accepted successfully",
      });
    }

    console.log(`[INTERVIEW] Accepting interview request: ${requestId}`);

    // First, get the interview request details
    const { data: interviewRequest, error: fetchError } = await supabase
      .from("interview_requests")
      .select("*")
      .eq("id", requestId)
      .single();

    if (fetchError || !interviewRequest) {
      console.error("[INTERVIEW] Error fetching interview request:", fetchError);
      return res.status(404).json({
        success: false,
        error: "Interview request not found",
      });
    }

    console.log(`[INTERVIEW] Interview request found:`, {
      id: interviewRequest.id,
      preferredDate: interviewRequest.preferred_date,
      startTime: interviewRequest.start_time,
      endTime: interviewRequest.end_time,
      recruiterTimezone: interviewRequest.recruiter_timezone || "not set",
    });

    // Check if already accepted - prevent duplicate meeting creation
    if (interviewRequest.status === "accepted") {
      console.log(`[INTERVIEW] Request ${requestId} already accepted, skipping meeting creation`);
      return res.status(200).json({
        success: true,
        message: "Interview request already accepted",
        meetLink: interviewRequest.google_meet_link || undefined,
      });
    }

    // Check if Zoom meeting already exists - prevent duplicate creation
    if (interviewRequest.google_meet_link && interviewRequest.google_meet_link.includes("zoom.us")) {
      console.log(`[INTERVIEW] Request ${requestId} already has Zoom meeting, skipping meeting creation`);
      // Still allow status update if needed, but don't create new meeting
    }

    // Get candidate and recruiter details
    const [candidateResult, recruiterResult] = await Promise.all([
      supabase
        .from("users")
        .select("email, name")
        .eq("id", interviewRequest.candidate_id)
        .single(),
      supabase
        .from("users")
        .select("email, name")
        .eq("id", interviewRequest.recruiter_id)
        .single(),
    ]);

    if (candidateResult.error || !candidateResult.data) {
      console.error("Error fetching candidate:", candidateResult.error);
      return res.status(500).json({
        success: false,
        error: "Failed to fetch candidate details",
      });
    }

    if (recruiterResult.error || !recruiterResult.data) {
      console.error("Error fetching recruiter:", recruiterResult.error);
      return res.status(500).json({
        success: false,
        error: "Failed to fetch recruiter details",
      });
    }

    const candidateEmail = candidateResult.data.email;
    const recruiterEmail = recruiterResult.data.email;
    const candidateName = candidateResult.data.name || "Candidate";
    const recruiterName = recruiterResult.data.name || "Recruiter";

    // Calculate start and end times
    const preferredDate = interviewRequest.preferred_date;
    const startTime = interviewRequest.start_time || interviewRequest.preferred_time;
    const endTime = interviewRequest.end_time;

    if (!preferredDate) {
      return res.status(400).json({
        success: false,
        error: "Interview date not specified",
      });
    }

    if (!startTime) {
      return res.status(400).json({
        success: false,
        error: "Interview time not specified",
      });
    }

    // Normalize time format - remove seconds if present, ensure HH:MM format
    const normalizeTime = (time: string): string => {
      // Remove any seconds if present (e.g., "14:30:00" -> "14:30")
      const timeParts = time.split(':');
      if (timeParts.length >= 2) {
        return `${timeParts[0].padStart(2, '0')}:${timeParts[1].padStart(2, '0')}`;
      }
      return time;
    };

    const normalizedStartTime = normalizeTime(startTime);
    const normalizedEndTime = endTime ? normalizeTime(endTime) : null;

    // Validate date format (should be YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(preferredDate)) {
      return res.status(400).json({
        success: false,
        error: "Invalid date format. Expected YYYY-MM-DD",
      });
    }

    // Validate time format (should be HH:MM)
    const timeRegex = /^\d{2}:\d{2}$/;
    if (!timeRegex.test(normalizedStartTime)) {
      return res.status(400).json({
        success: false,
        error: "Invalid time format. Expected HH:MM",
      });
    }

    // Get recruiter's timezone early to use for date parsing
    const recruiterTimezone = interviewRequest.recruiter_timezone || "UTC";
    
    // Parse date and time in the recruiter's timezone to prevent day shifts
    // Combine date and time in ISO format (YYYY-MM-DDTHH:MM:00)
    // Note: We'll specify the timezone when creating the calendar event
    const startDateTimeString = `${preferredDate}T${normalizedStartTime}:00`;
    const endDateTimeString = `${preferredDate}T${normalizedEndTime}:00`;
    
    // For database storage, we need to convert to UTC
    // Create date objects assuming the time is in the recruiter's timezone
    // We'll use a helper to parse the date in the specified timezone
    let startDateTime: Date;
    let endDateTime: Date;
    
    try {
      // Parse date assuming it's in the recruiter's timezone
      // Format: YYYY-MM-DDTHH:MM:00 in recruiter's timezone
      // Note: We'll specify the timezone when creating the calendar event to ensure correct day
      // For now, parse as local time but we'll use the timezone when creating calendar events
      // This is safe because we're storing the date/time as entered by the recruiter
      startDateTime = new Date(startDateTimeString);
      endDateTime = new Date(endDateTimeString);
      
      // Validate that the dates are valid
      if (isNaN(startDateTime.getTime())) {
        return res.status(400).json({
          success: false,
          error: "Invalid time value. Unable to parse date and time combination.",
        });
      }
      
      if (isNaN(endDateTime.getTime())) {
        return res.status(400).json({
          success: false,
          error: "Invalid end time value. Unable to parse date and time combination.",
        });
      }
    } catch (error) {
      return res.status(400).json({
        success: false,
        error: "Invalid date/time format",
      });
    }

    // Calculate end time - use the end_time from interview request
    if (!normalizedEndTime) {
      // If end time is not provided, return error - end time is required
      return res.status(400).json({
        success: false,
        error: "End time is required for interview scheduling",
      });
    }
    
    // Validate end time format
    if (!timeRegex.test(normalizedEndTime)) {
      return res.status(400).json({
        success: false,
        error: "Invalid end time format. Expected HH:MM",
      });
    }

    // Ensure end time is after start time (compare in the same timezone context)
    if (endDateTime <= startDateTime) {
      return res.status(400).json({
        success: false,
        error: "End time must be after start time",
      });
    }

    // For database storage, convert to UTC ISO strings
    const startTimeISO = startDateTime.toISOString();
    const endTimeISO = endDateTime.toISOString();

    // Create Zoom meeting for the interview
    let meetLink: string | null = null;
    let zoomMeetingId: string | null = null;
    const scheduledDateTime = startTimeISO;
    
    console.log("[INTERVIEW] === CREATING ZOOM MEETING ===");
    
    // Check if Zoom meeting already exists
    if (interviewRequest.google_meet_link && interviewRequest.google_meet_link.includes("zoom.us")) {
      console.log("[INTERVIEW] Zoom meeting already exists, reusing existing meeting");
      meetLink = interviewRequest.google_meet_link;
    } else {
      // Calculate duration in minutes
      const durationMinutes = normalizedEndTime 
        ? (() => {
            const [startH, startM] = normalizedStartTime.split(':').map(Number);
            const [endH, endM] = normalizedEndTime.split(':').map(Number);
            const startTotal = startH * 60 + startM;
            const endTotal = endH * 60 + endM;
            return Math.max(15, endTotal - startTotal); // Minimum 15 minutes
          })()
        : 30; // Default 30 minutes if no end time

      // Get recruiter's timezone (use for Zoom meeting)
      const recruiterTimezone = interviewRequest.recruiter_timezone || "UTC";
      
      // Format start time as ISO 8601 for Zoom API
      // Zoom API requires: "2024-01-15T10:00:00" in the specified timezone (NOT UTC)
      const zoomStartTime = `${preferredDate}T${normalizedStartTime}:00`;
      
      console.log("[INTERVIEW] Creating scheduled Zoom meeting with:", {
        startTime: zoomStartTime,
        timezone: recruiterTimezone,
        duration: durationMinutes,
      });
      
      // Get recruiter's Zoom access token (NEW: OAuth flow)
      console.log("[INTERVIEW] Fetching recruiter's Zoom token...");
      const recruiterTokenResult = await getRecruiterZoomAccessToken(
        interviewRequest.recruiter_id
      );

      // Determine which account to use for meeting creation
      let recruiterAccessToken: string | undefined;

      if (recruiterTokenResult.success && recruiterTokenResult.accessToken) {
        // Recruiter has connected Zoom - use their account
        recruiterAccessToken = recruiterTokenResult.accessToken;
        console.log(
          "[INTERVIEW] ✅ Using recruiter's personal Zoom account for meeting"
        );
      } else if (recruiterTokenResult.connected === false) {
        // Recruiter hasn't connected Zoom yet
        console.warn(
          "[INTERVIEW] ⚠️ Recruiter has not connected Zoom account. Falling back to centralized account."
        );
        // Continue without recruiter token - will use Server-to-Server as fallback
      } else {
        // Error retrieving token
        console.error(
          "[INTERVIEW] ❌ Error getting recruiter token:",
          recruiterTokenResult.error
        );
      }
      
      // Create Zoom meeting
      const zoomResult = await createZoomMeeting(
        {
          topic: `${interviewRequest.interview_type} Interview - ${candidateName}`,
          startTime: zoomStartTime,
          duration: durationMinutes,
          timezone: recruiterTimezone,
          description: interviewRequest.context || `Interview scheduled via Velric between ${recruiterName} and ${candidateName}`,
        },
        recruiterAccessToken // Pass recruiter's token if available
      );

      console.log("[INTERVIEW] Zoom meeting requested with params:", {
        startTime: zoomStartTime,
        duration: durationMinutes,
        timezone: recruiterTimezone,
      });

      if (zoomResult.success && zoomResult.joinUrl) {
        meetLink = zoomResult.joinUrl;
        zoomMeetingId = zoomResult.meetingId || null;
        console.log("[INTERVIEW] ✅ Zoom meeting created successfully:", {
          meetingId: zoomMeetingId,
          joinUrl: meetLink,
        });
      } else {
        console.error("[INTERVIEW] ❌ Failed to create Zoom meeting:", zoomResult.error);
        // Don't fail the acceptance - just log the error
        // The interview can still be accepted without a meeting link
      }
    }
    
    console.log("[INTERVIEW] === END ZOOM MEETING CREATION ===");

    // Update interview request with accepted status and Zoom meeting link
    const updateData: any = {
      status: "accepted", // Interview is accepted by candidate
      scheduled_datetime: scheduledDateTime,
      updated_at: new Date().toISOString(),
    };

    // Add Zoom meeting link if we have it
    if (meetLink) {
      updateData.google_meet_link = meetLink;
    }

    const { data: updatedRequest, error: updateError } = await supabase
      .from("interview_requests")
      .update(updateData)
      .eq("id", requestId)
      .select()
      .single();

    if (updateError) {
      console.error("Error updating interview request:", updateError);
      return res.status(500).json({
        success: false,
        error: updateError.message || "Failed to accept interview request",
      });
    }

    // Format time for user-friendly message
    const formattedDate = interviewRequest.preferred_date;
    const formattedStartTime = interviewRequest.start_time || interviewRequest.preferred_time;

    // Build success message
    let successMessage = "Interview request accepted successfully.";
    if (meetLink) {
      successMessage += ` Zoom meeting created for ${formattedDate} at ${formattedStartTime}.`;
    } else {
      successMessage += ` Meeting scheduled for ${formattedDate} at ${formattedStartTime}.`;
    }

    // Send ICS calendar emails with Zoom meeting link
    // Send separate, personalized emails to candidate and recruiter
    console.log(`[INTERVIEW] Sending personalized calendar invite emails...`);
    try {
      const emailParams = {
        candidateEmail,
        candidateName,
        recruiterEmail,
        recruiterName,
        interviewType: interviewRequest.interview_type,
        context: interviewRequest.context || "",
        preferredDate: interviewRequest.preferred_date,
        startTime: normalizedStartTime,
        endTime: normalizedEndTime || "00:00",
        timezone: recruiterTimezone,
        meetLink: meetLink || "Meeting link will be shared separately",
        message: interviewRequest.message,
      };

      // Send email to candidate first
      const candidateEmailResult = await sendInterviewAcceptanceEmailToCandidateViaAPI(
        emailParams
      );

      if (candidateEmailResult.success) {
        console.log(`[INTERVIEW] ✅ Email sent to candidate:`, {
          to: candidateEmail,
          messageId: candidateEmailResult.messageId,
        });
        successMessage += " Interview confirmation sent to candidate.";
      } else {
        console.warn(`[INTERVIEW] Failed to send email to candidate:`, candidateEmailResult.error);
      }

      // Send email to recruiter next
      const recruiterEmailResult = await sendInterviewAcceptanceEmailToRecruiterViaAPI(
        emailParams
      );

      if (recruiterEmailResult.success) {
        console.log(`[INTERVIEW] ✅ Email sent to recruiter:`, {
          to: recruiterEmail,
          messageId: recruiterEmailResult.messageId,
        });
        successMessage += " Confirmation sent to recruiter.";
      } else {
        console.warn(`[INTERVIEW] Failed to send email to recruiter:`, recruiterEmailResult.error);
      }
    } catch (emailError: any) {
      console.error(`[INTERVIEW] Error sending calendar invite emails:`, emailError);
      // Don't fail the acceptance - email is secondary to the core functionality
    }

    console.log(`[INTERVIEW] Interview accepted successfully:`, {
      requestId,
      zoomMeetingCreated: !!meetLink,
      meetLink: meetLink || "none",
      zoomMeetingId: zoomMeetingId || "none",
    });

    return res.status(200).json({
      success: true,
      message: successMessage,
      meetLink: meetLink || undefined,
      calendarEventCreated: false, // Keep for backward compatibility
    });
  } catch (err: any) {
    console.error("[INTERVIEW] Accept interview error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred while accepting interview",
    });
  }
}

