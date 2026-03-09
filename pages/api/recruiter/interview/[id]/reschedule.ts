import type { NextApiRequest, NextApiResponse } from "next";
import { supabase } from "@/lib/supabaseClient";
import { updateZoomMeeting, getRecruiterZoomAccessToken } from "@/lib/zoom";
import { 
  sendRescheduleNotificationToCandidate, 
  sendRescheduleNotificationToRecruiter 
} from "@/lib/emailServiceBrevoAPI";

type RescheduleInterviewResponse =
  | {
      success: true;
      message: string;
      interview: {
        id: string;
        preferred_date: string;
        start_time: string;
        end_time: string;
        updated_at: string;
      };
    }
  | { 
      success: false; 
      error: string;
      availableSlots?: string[];
    };

// Helper functions
function normalizeTime(timeStr: string): string {
  // Convert "5:00 PM" or "17:00" to "17:00" format
  if (!timeStr) return "09:00";
  
  timeStr = timeStr.trim().toUpperCase();
  
  // Check if it's already in 24-hour format
  if (timeStr.includes(":") && !timeStr.includes("AM") && !timeStr.includes("PM")) {
    return timeStr;
  }
  
  // Parse 12-hour format
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/);
  if (!match) return "09:00";
  
  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const period = match[3];
  
  if (period === "PM" && hours !== 12) {
    hours += 12;
  } else if (period === "AM" && hours === 12) {
    hours = 0;
  }
  
  return `${hours.toString().padStart(2, "0")}:${minutes}`;
}

function getTimeSlots(startTime: string, endTime: string): string[] {
  // Generate time slots every hour between start and end times
  const slots: string[] = [];
  const start = normalizeTime(startTime);
  const end = normalizeTime(endTime);
  
  const [startHour, startMin] = start.split(":").map(Number);
  const [endHour, endMin] = end.split(":").map(Number);
  
  let currentHour = startHour;
  let currentMin = startMin;
  
  while (currentHour < endHour || (currentHour === endHour && currentMin < endMin)) {
    slots.push(`${currentHour.toString().padStart(2, "0")}:${currentMin.toString().padStart(2, "0")}`);
    
    // Increment by 1 hour
    currentHour += 1;
    if (currentHour >= endHour) break;
  }
  
  if (slots.length === 0) {
    slots.push(start);
  }
  
  return slots;
}

function generateSlotsFromDayPattern(dayPatterns: any[]): string[] {
  const slots: string[] = [];
  
  // Get today's date in the candidate's timezone (Asia/Kolkata)
  const formatter = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
  
  const [year, month, day] = formatter.format(new Date()).split('-').map(Number);
  const today = new Date(year, month - 1, day, 0, 0, 0, 0);
  
  // Reverse map: day number to day name (0 = Sunday, 1 = Monday, etc.)
  const dayNumberToName: { [key: number]: string } = {
    0: "sunday",
    1: "monday",
    2: "tuesday",
    3: "wednesday",
    4: "thursday",
    5: "friday",
    6: "saturday",
  };
  
  // Generate slots for next 30 days
  for (let i = 0; i < 30; i++) {
    const currentDate = new Date(today);
    currentDate.setDate(today.getDate() + i);
    
    const dayOfWeek = currentDate.getDay();
    const dayNameLower = dayNumberToName[dayOfWeek];
    
    // Check if this day is in the available patterns
    for (const pattern of dayPatterns) {
      const patternDay = pattern.day?.toLowerCase();
      
      if (patternDay === dayNameLower) {
        // This day is available
        const startTime = normalizeTime(pattern.startTime);
        const endTime = normalizeTime(pattern.endTime);
        const timeSlots = getTimeSlots(startTime, endTime);
        
        // Format date as YYYY-MM-DD
        const year = currentDate.getFullYear();
        const month = String(currentDate.getMonth() + 1).padStart(2, "0");
        const day = String(currentDate.getDate()).padStart(2, "0");
        const dateStr = `${year}-${month}-${day}`;
        
        timeSlots.forEach((time) => {
          slots.push(`${dateStr} ${time}`);
        });
        
        break;
      }
    }
  }
  
  return slots;
}

function generateDefaultTimeSlots(): string[] {
  const slots: string[] = [];
  const today = new Date();

  // Generate slots for next 7 business days
  for (let day = 1; day <= 14; day++) {
    const date = new Date(today);
    date.setDate(today.getDate() + day);

    // Skip weekends
    if (date.getDay() === 0 || date.getDay() === 6) continue;

    // Generate time slots: 9 AM, 11 AM, 2 PM, 4 PM
    const times = ["09:00", "11:00", "14:00", "16:00"];
    times.forEach((time) => {
      const dateStr = date.toISOString().split("T")[0];
      slots.push(`${dateStr} ${time}`);
    });
  }

  return slots;
}

function getUniqueDates(slots: string[]): string[] {
  const dates = new Set<string>();
  slots.forEach((slot) => {
    const date = slot.split(" ")[0];
    dates.add(date);
  });
  return Array.from(dates).slice(0, 5);
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<RescheduleInterviewResponse>
) {
  if (req.method !== "PUT") {
    res.setHeader("Allow", "PUT");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { id } = req.query;
    const { preferredDate, startTime, endTime, candidateId } = req.body;

    if (!id || typeof id !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid interview ID",
      });
    }

    if (!preferredDate || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        error: "Date, start time, and end time are required",
      });
    }

    // Validate date format (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(preferredDate)) {
      return res.status(400).json({
        success: false,
        error: "Invalid date format. Use YYYY-MM-DD",
      });
    }

    // Validate time format (HH:MM)
    const timeRegex = /^\d{2}:\d{2}$/;
    if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
      return res.status(400).json({
        success: false,
        error: "Invalid time format. Use HH:MM",
      });
    }

    // Validate that end time is after start time
    if (endTime <= startTime) {
      return res.status(400).json({
        success: false,
        error: "End time must be after start time",
      });
    }

    // If candidateId provided, check candidate availability
    if (candidateId) {
      try {
        // Fetch candidate's available slots using the same logic as candidate-availability endpoint
        const { data: surveyData } = await supabase
          .from("survey_responses")
          .select("metadata, interview_availability")
          .eq("user_id", candidateId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        let availableSlots: string[] = [];

        // First, try interview_availability column (day-based format)
        if (surveyData?.interview_availability && typeof surveyData.interview_availability === "object") {
          const availData = surveyData.interview_availability as any;
          if (availData.timeSlots && Array.isArray(availData.timeSlots)) {
            availableSlots = generateSlotsFromDayPattern(availData.timeSlots);
          }
        }

        // Fallback to metadata
        if (availableSlots.length === 0 && surveyData?.metadata && typeof surveyData.metadata === "object") {
          const metadata = surveyData.metadata as any;
          if (metadata.availability && Array.isArray(metadata.availability)) {
            const firstSlot = metadata.availability[0];
            if (typeof firstSlot === "string") {
              availableSlots = metadata.availability;
            } else if (firstSlot.day && typeof firstSlot.day === "string") {
              availableSlots = generateSlotsFromDayPattern(metadata.availability);
            }
          }
        }

        // If no slots found, generate default slots
        if (availableSlots.length === 0) {
          availableSlots = generateDefaultTimeSlots();
        }

        // Build the requested time slot string
        const requestedSlot = `${preferredDate} ${startTime}`;

        // Check if the requested slot is in available slots
        // Allow some flexibility - check if the date exists in any slot for that date
        const slotsForDate = availableSlots.filter((slot) =>
          slot.startsWith(preferredDate)
        );

        if (slotsForDate.length === 0) {
          return res.status(400).json({
            success: false,
            error: `No available slots on ${preferredDate}. Candidate's available dates: ${getUniqueDates(availableSlots).join(", ")}`,
            availableSlots,
          });
        }

        // Check if the time range fits within available times
        const hasConflict = !slotsForDate.some((slot) => {
          const [_, slotTime] = slot.split(" ");
          return slotTime === startTime;
        });

        if (hasConflict) {
          const availableTimes = slotsForDate
            .map((slot) => slot.split(" ")[1])
            .filter((v, i, a) => a.indexOf(v) === i);
          return res.status(400).json({
            success: false,
            error: `Time ${startTime} is not available on ${preferredDate}. Available times: ${availableTimes.join(", ")}`,
            availableSlots: slotsForDate,
          });
        }
      } catch (error) {
        console.error("Error checking availability:", error);
        // Continue with reschedule even if availability check fails
      }
    }

    // IMPORTANT: Fetch old interview data BEFORE updating, so we capture the old values for email notifications
    let oldDate = "";
    let oldTime = "";
    let oldEndTime = "";
    let oldGoogleMeetLink = "";
    
    try {
      const { data: oldInterviewData } = await supabase
        .from("interview_requests")
        .select("preferred_date, start_time, end_time, google_meet_link")
        .eq("id", id)
        .single();
      
      if (oldInterviewData) {
        oldDate = oldInterviewData.preferred_date || "";
        oldTime = oldInterviewData.start_time || "";
        oldEndTime = oldInterviewData.end_time || "";
        oldGoogleMeetLink = oldInterviewData.google_meet_link || "";
        console.log("[reschedule] Captured old interview data:", { oldDate, oldTime, oldEndTime, oldGoogleMeetLink });
      }
    } catch (err) {
      console.error("[reschedule] Could not fetch old interview data:", err);
    }

    // Update the interview request with new date and time range.
    // Set status to "pending" so the candidate receives a new accept/reject request.
    // interview_status must be one of the DB check constraint values; "scheduled" = waiting for candidate acceptance.
    const { data, error } = await supabase
      .from("interview_requests")
      .update({
        preferred_date: preferredDate,
        start_time: startTime,
        end_time: endTime,
        updated_at: new Date().toISOString(),
        status: "pending",
        interview_status: "scheduled",
      })
      .eq("id", id)
      .select("id, preferred_date, start_time, end_time, updated_at, candidate_id, recruiter_id, interview_type, google_meet_link")
      .single();

    if (error) {
      console.error("Error rescheduling interview:", error);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to reschedule interview",
      });
    }

    if (!data) {
      return res.status(404).json({
        success: false,
        error: "Interview not found",
      });
    }

    // Notify candidate so they see the new accept/reject request (inbox + request is pending)
    // Also update Zoom meeting and send email notifications
    const rowCandidateId = (data as any).candidate_id;
    const rowRecruiterId = (data as any).recruiter_id;

    // Fetch recruiter and candidate details for emails
    let recruiterName = "Recruiter";
    let recruiterEmail = "";
    let recruiterZoomUserId = "";
    let candidateName = "Candidate";
    let candidateEmail = "";
    let interviewType = (data as any).interview_type || "Technical";
    
    // Extract meeting ID from OLD google_meet_link (format: https://zoom.us/j/879788343347)
    let zoomMeetingId = "";
    if (oldGoogleMeetLink && oldGoogleMeetLink.includes("zoom.us")) {
      const match = oldGoogleMeetLink.match(/\/j\/(\d+)/);
      if (match && match[1]) {
        zoomMeetingId = match[1];
        console.log("[reschedule] Extracted Zoom meeting ID from OLD google_meet_link:", zoomMeetingId);
      }
    } else {
      console.log("[reschedule] No Zoom meeting link found. oldGoogleMeetLink:", oldGoogleMeetLink);
    }
    
    try {
      const { data: recruiter } = await supabase
        .from("users")
        .select("name, email, zoom_access_token, zoom_user_id")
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
    } catch (err) {
      console.error("[reschedule] Error fetching recruiter/candidate details:", err);
    }

    console.log("[reschedule] Notification details:", { 
      oldDate, 
      oldTime, 
      newDate: preferredDate, 
      newTime: startTime,
      candidateName, 
      recruiterName,
      interviewType,
      zoomMeetingId 
    });

    // Update Zoom meeting if it exists
    let updatedMeetLink = oldGoogleMeetLink;
    if (zoomMeetingId) {
      try {
        console.log("[reschedule] 🔄 Attempting to update Zoom meeting:", { zoomMeetingId, rowRecruiterId });

        const timeZone = typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : "UTC";

        // Create ISO 8601 datetime string for Zoom API with timezone
        // Zoom expects format like: "2024-01-15T10:00:00" (in the timezone provided)
        const startDateTime = `${preferredDate}T${startTime}:00`;

        // Calculate duration in minutes
        const [startHour, startMin] = startTime.split(":").map(Number);
        const [endHour, endMin] = endTime.split(":").map(Number);
        const duration = (endHour - startHour) * 60 + (endMin - startMin);

        console.log("[reschedule] Zoom meeting details:", { startDateTime, duration, timeZone });

        // Get recruiter's Zoom access token if available
        const tokenResult = await getRecruiterZoomAccessToken(rowRecruiterId);
        const recruiterAccessToken = tokenResult.accessToken || undefined;

        console.log("[reschedule] Zoom token status:", { 
          hasAccessToken: !!recruiterAccessToken,
          isConnected: tokenResult.connected,
          tokenError: tokenResult.error
        });

        if (!recruiterAccessToken && !tokenResult.connected) {
          console.warn("[reschedule] ⚠️  Recruiter Zoom account not connected, skipping Zoom update");
        } else {
          const updateResult = await updateZoomMeeting(
            zoomMeetingId,
            {
              startTime: startDateTime,
              duration: duration || 60,
              timezone: timeZone,
              description: `${interviewType} Interview with ${candidateName}`,
            },
            recruiterAccessToken,
            recruiterZoomUserId
          );

          if (updateResult.success) {
            console.log("[reschedule] ✅ Zoom meeting updated successfully");
            // Update the meet link from Zoom API response if available
            if (updateResult.joinUrl) {
              updatedMeetLink = updateResult.joinUrl;
              console.log("[reschedule] Updated meet link from Zoom API:", updatedMeetLink);
              
              // Update database with new Zoom meeting link
              const { error: updateLinkErr } = await supabase
                .from("interview_requests")
                .update({
                  google_meet_link: updatedMeetLink,
                })
                .eq("id", id);
              
              if (updateLinkErr) {
                console.error("[reschedule] Failed to update google_meet_link:", updateLinkErr);
              }
            }
          } else {
            console.error("[reschedule] Failed to update Zoom meeting:", updateResult.error);
          }
        }
      } catch (zoomErr) {
        console.error("[reschedule] Error updating Zoom meeting:", zoomErr);
      }
    } else {
      console.log("[reschedule] ℹ️ No Zoom meeting ID found in database");
    }

    // Create inbox notification for candidate
    const timeFmt = `${startTime}–${endTime}`;
    const dateFmt = preferredDate;
    
    try {
      const { error: inboxErr } = await supabase
        .from("candidate_inbox_messages")
        .insert([{
          candidate_id: rowCandidateId,
          recruiter_id: rowRecruiterId,
          recruiter_name: recruiterName,
          message_type: "system",
          title: "Interview rescheduled",
          message: `Your interview has been rescheduled to ${dateFmt} at ${timeFmt}. Please accept or reject the new time in your interview requests.`,
          is_read: false,
          created_at: new Date().toISOString(),
        }]);
      
      if (inboxErr) {
        console.error("[reschedule] Failed to create inbox message:", inboxErr);
      }
    } catch (notifyErr) {
      console.error("[reschedule] Error notifying candidate:", notifyErr);
    }

    // Send email notifications to both candidate and recruiter
    if (candidateEmail && recruiterEmail) {
      try {
        // Get recruiter's timezone for email
        const recruiterTz = typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : "UTC";

        // Send email to candidate
        const candidateEmailResult = await sendRescheduleNotificationToCandidate({
          candidateEmail,
          candidateName,
          recruiterName,
          interviewType,
          oldDate,
          oldTime,
          newDate: preferredDate,
          newTime: startTime,
          endTime,
          timezone: recruiterTz,
          meetLink: updatedMeetLink || undefined,
        });

        if (candidateEmailResult.success) {
          console.log("[reschedule] ✅ Email sent to candidate");
        } else {
          console.error("[reschedule] Failed to send candidate email:", candidateEmailResult.error);
        }

        // Send email to recruiter
        const recruiterEmailResult = await sendRescheduleNotificationToRecruiter({
          recruiterEmail,
          recruiterName,
          candidateName,
          candidateEmail,
          interviewType,
          oldDate,
          oldTime,
          newDate: preferredDate,
          newTime: startTime,
          endTime,
          timezone: recruiterTz,
          meetLink: updatedMeetLink || undefined,
        });

        if (recruiterEmailResult.success) {
          console.log("[reschedule] ✅ Email sent to recruiter");
        } else {
          console.error("[reschedule] Failed to send recruiter email:", recruiterEmailResult.error);
        }
      } catch (emailErr) {
        console.error("[reschedule] Error sending email notifications:", emailErr);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Interview rescheduled successfully",
      interview: {
        id: data.id,
        preferred_date: data.preferred_date,
        start_time: data.start_time,
        end_time: data.end_time,
        updated_at: data.updated_at,
      },
    });
  } catch (error: any) {
    console.error("Error in reschedule interview handler:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Internal server error",
    });
  }
}
