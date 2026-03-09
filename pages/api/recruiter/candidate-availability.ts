import type { NextApiRequest, NextApiResponse } from "next";
import { supabase, USE_DUMMY } from "@/lib/supabaseClient";

type CandidateAvailabilityResponse =
  | {
      success: true;
      timeSlots: string[];
    }
  | { success: false; error: string };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CandidateAvailabilityResponse>
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      });
    }

    // Handle dummy mode
    if (USE_DUMMY) {
      const defaultSlots = generateDefaultTimeSlots();
      return res.status(200).json({
        success: true,
        timeSlots: defaultSlots,
      });
    }

    // Fetch user's survey data to get availability preferences
    const { data: surveyData } = await supabase
      .from("survey_responses")
      .select("user_id, metadata, interview_availability")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let timeSlots: string[] = [];
    let hasExplicitlySetAvailability = false;

    // First, try to get from interview_availability column
    if (surveyData?.interview_availability && typeof surveyData.interview_availability === "object") {
      const availData = surveyData.interview_availability as any;
      
      // Check if timeSlots array exists and has actual slots (not empty)
      if (availData.timeSlots && Array.isArray(availData.timeSlots) && availData.timeSlots.length > 0) {
        timeSlots = generateSlotsFromDayPattern(availData.timeSlots);
        hasExplicitlySetAvailability = true;
      }
    }

    // Fallback to metadata if needed
    if (timeSlots.length === 0 && surveyData?.metadata && typeof surveyData.metadata === "object") {
      const metadata = surveyData.metadata as any;
      
      // Handle new format: {"timezone": "...", "timeSlots": [{"day": "Monday", "startTime": "09:00", "endTime": "17:00"}]}
      if (metadata.timeSlots && Array.isArray(metadata.timeSlots) && metadata.timeSlots.length > 0) {
        const firstSlot = metadata.timeSlots[0];
        if (firstSlot.day && typeof firstSlot.day === "string") {
          // This is the new day-based format
          timeSlots = generateSlotsFromDayPattern(metadata.timeSlots);
          hasExplicitlySetAvailability = true;
        } else if (typeof firstSlot === "string") {
          // This is the old format (array of "YYYY-MM-DD HH:MM" strings)
          timeSlots = metadata.timeSlots;
          hasExplicitlySetAvailability = true;
        }
      }
      // Fallback to old availability field
      else if (metadata.availability && Array.isArray(metadata.availability) && metadata.availability.length > 0) {
        const firstSlot = metadata.availability[0];
        if (typeof firstSlot === "string") {
          timeSlots = metadata.availability;
          hasExplicitlySetAvailability = true;
        } else if (firstSlot.day && typeof firstSlot.day === "string") {
          timeSlots = generateSlotsFromDayPattern(metadata.availability);
          hasExplicitlySetAvailability = true;
        }
      } else if (metadata.preferred_times && Array.isArray(metadata.preferred_times) && metadata.preferred_times.length > 0) {
        timeSlots = metadata.preferred_times;
        hasExplicitlySetAvailability = true;
      }
    }

    // If candidate has survey data but NO availability slots set, return empty array (don't generate defaults)
    // Only generate default slots if NO survey data exists at all
    if (timeSlots.length === 0 && !surveyData) {
      console.log(`[AVAILABILITY] No survey data found for user ${userId}, generating default slots`);
      timeSlots = generateDefaultTimeSlots();
    } else if (timeSlots.length === 0 && surveyData && !hasExplicitlySetAvailability) {
      console.log(`[AVAILABILITY] Candidate ${userId} has survey data but no availability slots set - returning empty array`);
      // Return empty array - candidate hasn't set their availability yet
    }

    return res.status(200).json({
      success: true,
      timeSlots: timeSlots, // Return slots (or empty array if candidate hasn't set availability)
    });
  } catch (err: any) {
    console.error("/api/recruiter/candidate-availability error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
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
    // Fallback: return at least the start time
    slots.push(start);
  }
  
  return slots;
}

function generateSlotsFromDayPattern(dayPatterns: any[]): string[] {
  const slots: string[] = [];
  
  // Get today's date in the candidate's timezone (Asia/Calcutta)
  // Create formatter to get dates in the user's actual timezone
  const formatter = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata', // Using the IANA timezone name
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
    
    // Use getDay() for the day of week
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
        
        break; // Found a match, move to next date
      }
    }
  }
  
  return slots;
}

