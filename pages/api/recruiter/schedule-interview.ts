import type { NextApiRequest, NextApiResponse } from "next";
import { supabase, USE_DUMMY } from "@/lib/supabaseClient";
import { computeNextStage } from '@/lib/interviewStages';
import { transitionCandidateStatus } from '@/lib/status/statusService';

type ScheduleInterviewResponse =
  | {
      success: true;
      interviewRequest: {
        id: string;
        candidate_id: string;
        recruiter_id: string;
        interview_type: string;
        context: string;
        preferred_date: string;
        preferred_time: string;
        start_time?: string;
        end_time?: string;
        message: string | null;
        status: string;
        created_at: string;
      };
      message: string;
    }
  | { 
      success: false; 
      error: string;
      requiresMission?: boolean;
      hasPendingRequest?: boolean;
      existingRequestId?: string;
      availability?: string | null;
      requestedDay?: string;
      requestedTime?: string;
      availableTimesOnDay?: string;
      nearestAvailableDay?: string;
    };

// Helper functions for day-based availability
function normalizeTime(timeStr: string): string {
  if (!timeStr) return "09:00";
  
  timeStr = timeStr.trim().toUpperCase();
  
  if (timeStr.includes(":") && !timeStr.includes("AM") && !timeStr.includes("PM")) {
    return timeStr;
  }
  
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
  const slots: string[] = [];
  const start = normalizeTime(startTime);
  const end = normalizeTime(endTime);
  
  const [startHour, startMin] = start.split(":").map(Number);
  const [endHour, endMin] = end.split(":").map(Number);
  
  let currentHour = startHour;
  let currentMin = startMin;
  
  while (currentHour < endHour || (currentHour === endHour && currentMin < endMin)) {
    slots.push(`${currentHour.toString().padStart(2, "0")}:${currentMin.toString().padStart(2, "0")}`);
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
  
  const formatter = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
  
  const [year, month, day] = formatter.format(new Date()).split('-').map(Number);
  const today = new Date(year, month - 1, day, 0, 0, 0, 0);
  
  const dayNumberToName: { [key: number]: string } = {
    0: "sunday",
    1: "monday",
    2: "tuesday",
    3: "wednesday",
    4: "thursday",
    5: "friday",
    6: "saturday",
  };
  
  for (let i = 0; i < 30; i++) {
    const currentDate = new Date(today);
    currentDate.setDate(today.getDate() + i);
    
    const dayOfWeek = currentDate.getDay();
    const dayNameLower = dayNumberToName[dayOfWeek];
    
    for (const pattern of dayPatterns) {
      const patternDay = pattern.day?.toLowerCase();
      
      if (patternDay === dayNameLower) {
        const startTime = normalizeTime(pattern.startTime);
        const endTime = normalizeTime(pattern.endTime);
        const timeSlots = getTimeSlots(startTime, endTime);
        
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

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ScheduleInterviewResponse>
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    // Get recruiter ID from request (should be from authenticated session)
    // For now, we'll get it from the request body or try to extract from auth
    const {
      candidateId,
      candidateName,
      candidateEmail,
      interviewType,
      context,
      preferredDate,
      preferredTime,
      startTime,
      endTime,
      message,
      jobPostingId,
      recruiterTimezone, // Recruiter's timezone for correct calendar event creation
    } = req.body;

    // Log incoming request for debugging
    console.log(`[INTERVIEW] Schedule request received:`, {
      candidateId,
      interviewType,
      preferredDate,
      startTime,
      endTime,
      recruiterTimezone: recruiterTimezone || "not provided",
    });

    // Validation
    if (!candidateId) {
      return res.status(400).json({
        success: false,
        error: "Candidate ID is required",
      });
    }

    if (!interviewType || !context || !preferredDate || (!preferredTime && !startTime)) {
      return res.status(400).json({
        success: false,
        error: "All required fields must be provided",
      });
    }

    // Validate that both startTime and endTime are provided together
    if (startTime && !endTime) {
      return res.status(400).json({
        success: false,
        error: "End time is required when start time is provided",
      });
    }

    if (endTime && !startTime) {
      return res.status(400).json({
        success: false,
        error: "Start time is required when end time is provided",
      });
    }

    // Validate time range if provided
    if (startTime && endTime) {
      const timeRegex = /^\d{2}:\d{2}$/;
      if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
        return res.status(400).json({
          success: false,
          error: "Invalid time format. Use HH:MM",
        });
      }
    }

    // CRITICAL BUSINESS RULE: Check if candidate has completed at least one mission
    // Recruiters can only interview candidates who have completed missions
    // Check both V1 (user_mission) and V2 (mutated_missions) missions
    if (!USE_DUMMY) {
      // Check V1 missions (user_mission table)
      const { data: v1CompletedMission, error: v1Error } = await supabase
        .from('user_mission')
        .select('id')
        .eq('user_id', candidateId)
        .in('status', ['completed', 'graded'])
        .limit(1)
        .maybeSingle();

      // Check V2 missions (mutated_missions table)
      const { data: v2CompletedMission, error: v2Error } = await supabase
        .from('mutated_missions')
        .select('id')
        .eq('user_id', candidateId)
        .in('status', ['passed', 'failed'])
        .limit(1)
        .maybeSingle();

      // Check for errors (excluding "no rows found" which is expected)
      if (v1Error && v1Error.code !== 'PGRST116') {
        console.error('[INTERVIEW] Error checking V1 mission completion:', v1Error);
      }
      if (v2Error && v2Error.code !== 'PGRST116') {
        console.error('[INTERVIEW] Error checking V2 mission completion:', v2Error);
      }

      // If neither V1 nor V2 missions found, block the interview
      if (!v1CompletedMission && !v2CompletedMission) {
        console.log(`[INTERVIEW] Mission prerequisite failed for candidate: ${candidateId} (no V1 or V2 missions found)`);
        return res.status(403).json({
          success: false,
          error: 'This candidate has not completed any missions yet. Candidates must complete at least one mission before they can be scheduled for an interview.',
          requiresMission: true,
        });
      }

      console.log(`[INTERVIEW] Mission prerequisite passed for candidate: ${candidateId} (V1: ${!!v1CompletedMission}, V2: ${!!v2CompletedMission})`);
    }

    // Get recruiter ID from request headers or body
    // In production, this should come from the authenticated session
    const recruiterId = req.body.recruiterId || req.headers["x-recruiter-id"];

    // CRITICAL BUSINESS RULE: Check if there's already a pending/active interview request
    // Prevent duplicate interview requests for the same recruiter-candidate pair (and same job if provided)
    if (!USE_DUMMY && recruiterId) {
      let duplicateQuery = supabase
        .from('interview_requests')
        .select('id, status, interview_status, job_posting_id, stage_name')
        .eq('recruiter_id', recruiterId)
        .eq('candidate_id', candidateId)
        .in('status', ['pending', 'accepted', 'scheduled'])
        .in('interview_status', ['pending', 'accepted', 'scheduled', 'in-progress', 'awaiting-feedback']);

      // If a job posting is provided, check for existing interviews for this specific job
      if (jobPostingId) {
        duplicateQuery = duplicateQuery.eq('job_posting_id', jobPostingId);
      }

      const { data: existingRequest, error: existingError } = await duplicateQuery
        .limit(1)
        .maybeSingle();

      if (existingError && existingError.code !== 'PGRST116') {
        console.error('[INTERVIEW] Error checking existing requests:', existingError);
      } else if (existingRequest) {
        const stageName = existingRequest.stage_name ? ` (${existingRequest.stage_name})` : '';
        const statusText = existingRequest.status === 'pending' 
          ? 'a pending interview request'
          : existingRequest.interview_status === 'awaiting-feedback'
          ? 'a completed interview awaiting your feedback'
          : 'an active interview';
        
        console.log(`[INTERVIEW] Duplicate request blocked for candidate: ${candidateId}, job: ${jobPostingId || 'none'}`);
        return res.status(409).json({
          success: false,
          error: `You already have ${statusText} with this candidate${stageName}. Please complete or cancel the existing interview before scheduling a new one.`,
          hasPendingRequest: true,
          existingRequestId: existingRequest.id,
        });
      }
    }

    if (!recruiterId && !USE_DUMMY) {
      // Try to get from localStorage equivalent (in real app, use session/auth)
      return res.status(401).json({
        success: false,
        error: "Recruiter authentication required",
      });
    }

    // Handle dummy mode
    if (USE_DUMMY) {
      const mockInterviewRequest = {
        id: `interview_${Date.now()}`,
      candidate_id: candidateId,
      recruiter_id: recruiterId || "recruiter_1",
      interview_type: interviewType,
      context: context,
      preferred_date: preferredDate,
      preferred_time: preferredTime || startTime,
      start_time: startTime || preferredTime,
      end_time: endTime || null,
      message: message || null,
      status: "pending",
      job_posting_id: jobPostingId || null,
      created_at: new Date().toISOString(),
    };

      return res.status(201).json({
        success: true,
        interviewRequest: mockInterviewRequest,
        message: "Interview request created successfully",
      });
    }

    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    const timeRegex = /^\d{2}:\d{2}$/;

    if (!dateRegex.test(preferredDate)) {
      return res.status(400).json({
        success: false,
        error: "Invalid date format. Use YYYY-MM-DD",
      });
    }

    // Validate preferredTime if provided (for backward compatibility)
    if (preferredTime && !timeRegex.test(preferredTime)) {
      return res.status(400).json({
        success: false,
        error: "Invalid time format. Use HH:MM",
      });
    }

    // Helper function to convert 12-hour format (with AM/PM) to 24-hour format
    const convertTo24Hour = (time: string): string => {
      const upperTime = time.toUpperCase().trim();
      const hasAM = upperTime.includes('AM');
      const hasPM = upperTime.includes('PM');
      
      if (!hasAM && !hasPM) {
        // Already in 24-hour format
        const parts = time.trim().split(':');
        if (parts.length >= 2) {
          return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
        }
        return time;
      }
      
      // Extract time part (remove AM/PM)
      const timePart = upperTime.replace(/\s*(AM|PM)/i, '').trim();
      const parts = timePart.split(':');
      
      if (parts.length < 2) return time;
      
      let hours = parseInt(parts[0], 10);
      const minutes = parseInt(parts[1], 10);
      
      if (isNaN(hours) || isNaN(minutes)) return time;
      
      // Convert 12-hour to 24-hour
      if (hasPM && hours !== 12) {
        hours += 12;
      } else if (hasAM && hours === 12) {
        hours = 0;
      }
      
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    };

    // Helper function to normalize time format (used in multiple places)
    const normalizeTime = (time: string): string => {
      return convertTo24Hour(time);
    };

    // Helper function to convert time to minutes
    const timeToMinutes = (time: string): number => {
      const normalized = normalizeTime(time);
      const [hours, minutes] = normalized.split(':').map(Number);
      return hours * 60 + minutes;
    };

    // Check candidate's interview availability - do this FIRST, regardless of whether times are provided
    // This ensures we catch candidates who haven't set availability before trying to schedule
    const { data: candidateSurvey, error: surveyError } = await supabase
      .from("survey_responses")
      .select("interview_availability, metadata")
      .eq("user_id", candidateId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (surveyError && surveyError.code !== 'PGRST116') {
      console.error("[INTERVIEW] Error fetching candidate survey:", surveyError);
    }

    let availableSlots: string[] = [];
    
    // Get availability from interview_availability column (day-based format)
    const interviewAvailability = candidateSurvey?.interview_availability;
    
    // Check if timeSlots array exists and has actual slots (not empty)
    if (interviewAvailability?.timeSlots && 
        Array.isArray(interviewAvailability.timeSlots) && 
        interviewAvailability.timeSlots.length > 0) {
      availableSlots = generateSlotsFromDayPattern(interviewAvailability.timeSlots);
    }
    
    // Check if we have availability slots - if not, candidate hasn't set their availability
    // This covers both cases: missing interview_availability data or empty timeSlots array
    if (availableSlots.length === 0) {
      console.log(`[INTERVIEW] No availability slots for candidate ${candidateId}. Survey data:`, {
        hasSurvey: !!candidateSurvey,
        hasInterviewAvailability: !!interviewAvailability,
        timeSlotsCount: interviewAvailability?.timeSlots?.length || 0,
      });
      
      return res.status(400).json({
        success: false,
        error: "Sorry! This candidate hasn't set any interview time slots yet. Please contact them directly to schedule an interview.",
        availability: null,
        requiresContactDirectly: true,
      });
    }

    // Continue with checking specific date/time availability if times are provided
    const finalStartTime = startTime || preferredTime;
    const finalEndTime = endTime;
    
    if (finalStartTime && finalEndTime) {
      // Check if the requested date and time is in available slots
      const normalizedRequestedStart = normalizeTime(finalStartTime);
      const normalizedRequestedEnd = normalizeTime(finalEndTime);
      
      const slotsForDate = availableSlots.filter((slot) =>
        slot.startsWith(preferredDate)
      );
      
      if (slotsForDate.length === 0) {
        // Get unique dates from available slots
        const availableDates = Array.from(new Set(
          availableSlots.map(slot => slot.split(" ")[0])
        )).slice(0, 5);
        
        return res.status(400).json({
          success: false,
          error: `No available slots on ${preferredDate}. Candidate's available dates: ${availableDates.join(", ")}`,
          availability: availableDates.join(", "),
          requestedDay: preferredDate,
        });
      }
    }

    // Check if candidate already has an accepted interview at the same time using optimized database query
    if (finalStartTime && finalEndTime) {
      // Reuse normalizeTime function from above
      const normalizedRequestedStart = normalizeTime(finalStartTime);
      const normalizedRequestedEnd = normalizeTime(finalEndTime);
      
      // Use PostgreSQL RPC function to check for time overlaps directly in the database
      // This is more efficient than fetching all records and checking in JavaScript
      // Two time ranges overlap if: (start1 < end2) AND (start2 < end1)
      const { data: conflictingInterview, error: checkError } = await supabase
        .rpc('check_interview_time_conflict', {
          p_candidate_id: candidateId,
          p_preferred_date: preferredDate,
          p_requested_start_time: normalizedRequestedStart,
          p_requested_end_time: normalizedRequestedEnd
        });

      if (checkError) {
        // If RPC function doesn't exist, fall back to optimized query
        console.log(`[INTERVIEW] RPC function not available, using fallback query:`, checkError.message);
        
        // Fallback: Use optimized query that fetches only necessary data
        // PostgreSQL will handle the time comparison efficiently
        const { data: existingInterviews, error: fallbackError } = await supabase
          .from("interview_requests")
          .select("id, start_time, end_time, interview_type, status")
          .eq("candidate_id", candidateId)
          .eq("preferred_date", preferredDate)
          .in("status", ["pending", "accepted", "scheduled"])
          .in("interview_status", ["pending", "accepted", "scheduled", "in-progress"])
          .not("start_time", "is", null)
          .not("end_time", "is", null)
          .limit(10); // Limit to prevent fetching too many records

        if (fallbackError) {
          console.error("[INTERVIEW] Error checking for existing interviews:", fallbackError);
          // Continue with creation if check fails (don't block on check errors)
        } else if (existingInterviews && existingInterviews.length > 0) {
          // Helper function to convert time to minutes
          const timeToMinutes = (time: string): number => {
            const [hours, minutes] = time.split(':').map(Number);
            return hours * 60 + minutes;
          };
          
          // Quick overlap check in memory (only for the limited results)
          const requestedStartMinutes = timeToMinutes(normalizedRequestedStart);
          const requestedEndMinutes = timeToMinutes(normalizedRequestedEnd);
          
          for (const existing of existingInterviews) {
            const existingStartMinutes = timeToMinutes(normalizeTime(existing.start_time));
            const existingEndMinutes = timeToMinutes(normalizeTime(existing.end_time));
            
            // Check overlap: (start1 < end2) AND (start2 < end1)
            if (requestedStartMinutes < existingEndMinutes && existingStartMinutes < requestedEndMinutes) {
              const existingStart = normalizeTime(existing.start_time);
              const existingEnd = normalizeTime(existing.end_time);
              const interviewType = existing.interview_type || "Interview";
              const statusLabel = existing.status === "pending" ? "pending" : "scheduled";
              
              console.log(`[INTERVIEW] Time conflict detected:`, {
                candidateId,
                requestedTime: `${normalizedRequestedStart} - ${normalizedRequestedEnd}`,
                existingTime: `${existingStart} - ${existingEnd}`,
                existingStatus: existing.status,
              });
              
              const dateObj = new Date(preferredDate + 'T00:00:00');
              const formattedDate = dateObj.toLocaleDateString('en-US', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              });
              
              return res.status(409).json({
                success: false,
                error: `Candidate is not available for this time. They already have a ${statusLabel} ${interviewType.toLowerCase()} interview from ${existingStart} to ${existingEnd} on ${formattedDate}.`,
              });
            }
          }
        }
      } else if (conflictingInterview && conflictingInterview.length > 0) {
        // Conflict found via RPC - format the error message
        const conflict = conflictingInterview[0];
        const existingStart = normalizeTime(conflict.start_time);
        const existingEnd = normalizeTime(conflict.end_time);
        const interviewType = conflict.interview_type || "Interview";
        
        console.log(`[INTERVIEW] Time conflict detected via RPC:`, {
          candidateId,
          requestedTime: `${normalizedRequestedStart} - ${normalizedRequestedEnd}`,
          existingTime: `${existingStart} - ${existingEnd}`,
        });
        
        const dateObj = new Date(preferredDate + 'T00:00:00');
        const formattedDate = dateObj.toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        });
        
        return res.status(409).json({
          success: false,
          error: `Candidate is not available for this time. They already have an accepted ${interviewType.toLowerCase()} interview scheduled from ${existingStart} to ${existingEnd} on ${formattedDate}.`,
        });
      }
    }

    // Fetch recruiter email and company_code before creating interview request
    const { data: recruiterData, error: recruiterError } = await supabase
      .from("users")
      .select("email, company_code")
      .eq("id", recruiterId)
      .single();

    if (recruiterError) {
      console.error("[INTERVIEW] Error fetching recruiter email:", recruiterError);
      return res.status(500).json({
        success: false,
        error: "Failed to fetch recruiter information",
      });
    }

    const recruiterEmail = recruiterData?.email;
    const recruiterCompanyCode = recruiterData?.company_code;

    // Helper function to extract email domain
    const getEmailDomain = (email: string): string => {
      const parts = email.split('@');
      return parts.length > 1 ? parts[1].toLowerCase() : '';
    };

    const currentRecruiterDomain = getEmailDomain(recruiterEmail || '');

    // Check if candidate has already received an interview request from same organization
    // Use company_code as primary check, fallback to email domain
    if (!USE_DUMMY && (recruiterCompanyCode || currentRecruiterDomain)) {
      const { data: existingRequests, error: checkError } = await supabase
        .from('interview_requests')
        .select('recruiter_email, recruiter_id, created_at, "Company_code"')
        .eq('candidate_id', candidateId)
        .neq('recruiter_id', recruiterId) // Exclude current recruiter
        .in('status', ['pending', 'accepted', 'scheduled'])
        .limit(10); // Fetch up to 10 to check companies

      if (checkError && checkError.code !== 'PGRST116') {
        console.error('[INTERVIEW] Error checking existing requests:', checkError);
        // Don't block on this check - continue with creation
      } else if (existingRequests && existingRequests.length > 0) {
        // Check if any existing request is from same company (by code or domain) and within 30 days
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days in milliseconds
        
        for (const existing of existingRequests) {
          const existingDomain = getEmailDomain(existing.recruiter_email || '');
          const existingCompanyCode = existing.Company_code;
          
          // Check if same company by code (primary check)
          const isSameCompanyByCode = recruiterCompanyCode && existingCompanyCode && recruiterCompanyCode === existingCompanyCode;
          
          // Check if same company by email domain (fallback check)
          const isSameCompanyByDomain = currentRecruiterDomain && existingDomain && existingDomain === currentRecruiterDomain;
          
          if (isSameCompanyByCode || isSameCompanyByDomain) {
            const existingRequestDate = new Date(existing.created_at);
            
            // Check if the existing request is within the last 30 days
            if (existingRequestDate > thirtyDaysAgo) {
              // Calculate remaining days
              const timeElapsed = Date.now() - existingRequestDate.getTime();
              const daysElapsed = Math.floor(timeElapsed / (24 * 60 * 60 * 1000));
              const remainingDays = 30 - daysElapsed;
              
              const checkType = isSameCompanyByCode ? `company code (${recruiterCompanyCode})` : `domain (${currentRecruiterDomain})`;
              console.log(`[INTERVIEW] Duplicate organization request: candidate ${candidateId} already has pending request from same ${checkType} created on ${existing.created_at}. Remaining days: ${remainingDays}`);
              return res.status(409).json({
                success: false,
                error: `This candidate has already been sent an interview request by another recruiter from your organization. You can send the request after ${remainingDays} day(s).`,
                isDuplicateDomain: true,
                existingRecruiterEmail: existing.recruiter_email,
                existingRequestDate: existing.created_at,
                remainingDays: remainingDays,
              });
            } else {
              // Request is older than 30 days, allow new request
              const checkType = isSameCompanyByCode ? `company code` : `domain`;
              console.log(`[INTERVIEW] Previous organization request by ${checkType} is older than 30 days (${existing.created_at}), allowing new request`);
            }
          }
        }
      }
    }

    // Create interview request record
    // Note: id, created_at, and updated_at are auto-generated by the database
    const interviewRequestData: any = {
      candidate_id: candidateId,
      recruiter_id: recruiterId,
      recruiter_email: recruiterEmail, // Add recruiter email as foreign key
      interview_type: interviewType,
      context: context.trim(),
      preferred_date: preferredDate,
      preferred_time: preferredTime || startTime, // Use startTime if preferredTime not provided
      start_time: startTime || preferredTime, // Use preferredTime if startTime not provided (backward compatibility)
      end_time: endTime || null,
      message: message?.trim() || null,
      status: "pending",
      recruiter_timezone: recruiterTimezone || null, // Store recruiter's timezone for calendar event creation
      Company_code: recruiterCompanyCode || null, // Store company code for duplication checks
    };

    console.log(`[INTERVIEW] Creating interview request with timezone: ${recruiterTimezone || "not set"}, recruiter_email: ${recruiterEmail}`);

    // Add job_posting_id if provided
    if (jobPostingId) {
      interviewRequestData.job_posting_id = jobPostingId;
    }

    // If a job posting is provided, compute or apply stage info
    try {
      let stageIndex: number | null = null;
      let stageName: string | null = null;
      let isFinal = false;

      // If client provided override index, use it (0-based expected)
      const overrideIdx = req.body.override_stage_index;
      if (overrideIdx !== undefined && overrideIdx !== null && Number.isInteger(overrideIdx)) {
        // Fetch job to map to stage name
        const { data: job } = await supabase.from('job_postings').select('interview_stages').eq('id', jobPostingId).single();
        const stages = job?.interview_stages || [];
        stageIndex = Number(overrideIdx);
        stageName = stages[stageIndex] || null;
        isFinal = stageIndex === (stages.length ? stages.length - 1 : stageIndex);
      } else {
        // Compute using helper
        try {
          const next = await computeNextStage(candidateId, jobPostingId);
          if (!(next as any).error) {
            stageIndex = (next as any).nextStageIndex;
            stageName = (next as any).nextStageName;
            isFinal = (next as any).isFinal;
          }
        } catch (e) {
          console.warn('[INTERVIEW] computeNextStage failed', e);
        }
      }

      if (stageIndex !== null && stageIndex !== undefined) {
        interviewRequestData.current_stage = stageIndex + 1; // stored as 1-based
        interviewRequestData.stage_name = stageName;
        interviewRequestData.is_final_stage = !!isFinal;
      }
    } catch (err) {
      console.error('[INTERVIEW] Error computing stage info', err);
    }

    // STEP 1: Send congratulatory message to candidate BEFORE creating interview request
    // This notifies them they've been selected for the next stage
    try {
      // Fetch recruiter details
      const { data: recruiterData } = await supabase
        .from("users")
        .select("name, email")
        .eq("id", recruiterId)
        .single();

      const recruiterName = recruiterData?.name || "Recruiter";

      // Fetch job posting details if provided
      let jobPostingTitle = null;
      if (jobPostingId) {
        const { data: jobData } = await supabase
          .from("job_postings")
          .select("job_title")
          .eq("id", jobPostingId)
          .single();
        jobPostingTitle = jobData?.job_title;
      }

      // Construct congratulatory message
      const stageName = interviewRequestData.stage_name || interviewType;
      const messageTitle = `🎉 Congratulations! You've been selected for ${stageName}`;

      let messageBody = `Great news! We're impressed with your performance and would like to move you forward in our interview process.\n\n`;

      if (jobPostingTitle) {
        messageBody += `**Position**: ${jobPostingTitle}\n`;
      }
      messageBody += `**Next Stage**: ${stageName}\n\n`;
      messageBody += `You'll receive an interview request shortly with the proposed date and time. Please review and confirm your availability.\n\n`;
      messageBody += `Best regards,\n${recruiterName}`;

      // Create inbox message
      const { error: inboxError } = await supabase
        .from("candidate_inbox_messages")
        .insert([{
          candidate_id: candidateId,
          recruiter_id: recruiterId,
          recruiter_name: recruiterName,
          message_type: "system", // Use 'system' for stage advancement notifications
          title: messageTitle,
          message: messageBody,
          is_read: false,
          created_at: new Date().toISOString(),
        }]);

      if (inboxError) {
        console.error("[INTERVIEW] Failed to create inbox message:", inboxError);
        // Don't block interview request creation if message fails - log and continue
      } else {
        console.log(`[INTERVIEW] Sent stage advancement notification to candidate ${candidateId}`);
      }
    } catch (msgErr) {
      console.error("[INTERVIEW] Error creating advancement message:", msgErr);
      // Don't block interview request creation - continue
    }

    // STEP 2: Create interview request
    const { data: interviewRequest, error: dbError } = await supabase
      .from("interview_requests")
      .insert([interviewRequestData])
      .select()
      .single();

    if (dbError) {
      console.error("[INTERVIEW] Supabase insert error:", dbError);
      return res.status(500).json({
        success: false,
        error: dbError.message || "Failed to create interview request",
      });
    }

    console.log(`[INTERVIEW] Interview request created successfully:`, {
      id: interviewRequest.id,
      candidateId,
      recruiterTimezone: recruiterTimezone || "not set",
      preferredDate,
      startTime: startTime || preferredTime,
      endTime,
    });

    // Calendar events will be created when candidate accepts the interview request
    // Do NOT create calendar events here - wait for candidate acceptance

    // Upsert candidate_job_progress if job_posting_id present and current_stage set
    try {
      if (interviewRequest && interviewRequest.job_posting_id && interviewRequest.current_stage) {
        const upsertObj: any = {
          candidate_id: interviewRequest.candidate_id,
          job_posting_id: interviewRequest.job_posting_id,
          recruiter_id: interviewRequest.recruiter_id,
          current_stage: interviewRequest.current_stage,
          max_stage_reached: interviewRequest.current_stage,
          last_interview_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        const { data: progress, error: progressError } = await supabase
          .from('candidate_job_progress')
          .upsert(upsertObj, { onConflict: 'candidate_id,job_posting_id' })
          .select()
          .single();

        if (progressError) {
          console.error('[INTERVIEW] progress upsert error', progressError);
        }

        // Scheduling an interview moves the candidate to the interview stage.
        // The interview request itself notifies the candidate, so the generic
        // status inbox message is skipped.
        const transition = await transitionCandidateStatus({
          candidateId: interviewRequest.candidate_id,
          jobPostingId: interviewRequest.job_posting_id,
          toStatus: 'moved_to_interview',
          actorId: interviewRequest.recruiter_id,
          actorType: 'recruiter',
          recruiterId: interviewRequest.recruiter_id,
          httpServer: (res as any).socket?.server,
          skipInbox: true,
        });
        if (!transition.ok) {
          console.error('[INTERVIEW] status transition failed:', transition.error);
        }
      }
    } catch (e) {
      console.error('[INTERVIEW] upsert progress unexpected error', e);
    }

    return res.status(201).json({
      success: true,
      interviewRequest: {
        id: interviewRequest.id,
        candidate_id: interviewRequest.candidate_id,
        recruiter_id: interviewRequest.recruiter_id,
        interview_type: interviewRequest.interview_type,
        context: interviewRequest.context,
        preferred_date: interviewRequest.preferred_date,
        preferred_time: interviewRequest.preferred_time,
        start_time: interviewRequest.start_time || null,
        end_time: interviewRequest.end_time || null,
        message: interviewRequest.message,
        status: interviewRequest.status, // Keep as pending until candidate accepts
        created_at: interviewRequest.created_at,
      },
      message: "Interview request created successfully. Calendar events will be created when candidate accepts.",
    });
  } catch (err: any) {
    console.error("/api/recruiter/schedule-interview error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}

