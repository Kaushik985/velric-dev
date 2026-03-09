import type { NextApiRequest, NextApiResponse } from "next";
import { USE_DUMMY } from "@/lib/supabaseClient";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { getPooledAnonClient } from "@/lib/pooledAnonClient";
import { getPooledServiceClient } from "@/lib/pooledServiceClient";
import { demoCandidates } from "@/data/demoCandidates";
import { withAuth } from "@/lib/apiAuth";

type GetSurveyResponse =
  | {
      success: true;
      surveyData: {
        full_name: string;
        education_level: string;
        industry: string;
        mission_focus: string[];
        strength_areas: string[];
        learning_preference: string;
        portfolio: any;
        resume_json: any; // Supports JSONB format
        experience_summary: string | null;
        platform_connections: any;
        metadata: any;
        created_at: string;
      } | null;
    }
  | { success: false; error: string };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<GetSurveyResponse>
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

    const authenticatedUserId = user.id;
    const isRecruiter = user.is_recruiter;
    
    // Get userId from URL parameter (for recruiters viewing candidate profiles)
    // or use authenticated user's ID (for users viewing their own survey)
    const urlUserId = req.query.userId as string | undefined;
    
    // Determine which userId to use:
    // - If recruiter and urlUserId provided, use urlUserId (viewing candidate)
    // - Otherwise, use authenticated user's ID (viewing own survey)
    const targetUserId = (isRecruiter && urlUserId) ? urlUserId : authenticatedUserId;
    
    // Security check: Non-recruiters can only view their own survey
    if (!isRecruiter && urlUserId && urlUserId !== authenticatedUserId) {
      console.warn('[Survey GET by userId] Unauthorized access attempt:', {
        authenticatedUserId,
        requestedUserId: urlUserId,
        isRecruiter,
      });
      return res.status(403).json({
        success: false,
        error: "Forbidden. You can only access your own survey data.",
      });
    }
    
    // Use pooled server-side client with service role key (bypasses RLS)
    const supabase = getPooledSupabaseClient();
    // Use pooled anon client for authenticated requests
    // Supabase automatically uses Bearer token from Authorization header in request
    // RLS policies enforce row-level security based on token user
    const authenticatedSupabase = getPooledAnonClient();
    
    console.log('[Survey GET by userId] Fetching survey:', {
      targetUserId,
      authenticatedUserId,
      isRecruiter,
      urlUserId,
    });

    // Handle dummy mode - check for demo candidates
    if (USE_DUMMY) {
      // Check if this is a demo candidate
      if (targetUserId.startsWith("demo_")) {
        const demoCandidate = demoCandidates.find(c => c.id === targetUserId);
        if (demoCandidate) {
          return res.status(200).json({
            success: true,
            surveyData: {
              full_name: demoCandidate.name,
              education_level: demoCandidate.education_level || "Bachelor's Degree",
              industry: demoCandidate.industry || "Technology & Software",
              mission_focus: demoCandidate.mission_focus || [],
              strength_areas: demoCandidate.strength_areas || [],
              learning_preference: demoCandidate.learning_preference || "Hands-on Projects",
              portfolio: null,
              resume_json: null,
              experience_summary: demoCandidate.experience_summary || null,
              platform_connections: {},
              metadata: {},
              logistics_preferences: demoCandidate.logistics_preferences || null,
              interview_availability: demoCandidate.interview_availability || null,
              created_at: new Date().toISOString(),
            },
          });
        }
      }
      
      // Fallback for other dummy requests
      const mockSurveyData = {
        full_name: "Demo User",
        education_level: "Bachelor's Degree",
        industry: "Technology",
        mission_focus: ["Backend Development", "Data Analytics"],
        strength_areas: ["Problem Solving", "Technical Implementation"],
        learning_preference: "Hands-on Projects",
        portfolio: null,
        resume_json: null,
        experience_summary: null,
        platform_connections: {},
        metadata: {},
        created_at: new Date().toISOString(),
      };

      return res.status(200).json({
        success: true,
        surveyData: mockSurveyData,
      });
    }

    // Fetch survey data from survey_responses table
    // Use authenticated client to ensure we get the correct user's survey
    const { data: surveyData, error: dbError } = await authenticatedSupabase
      .from("survey_responses")
      .select("*")
      .eq("user_id", targetUserId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    
    console.log('[Survey GET by userId] Query result:', {
      targetUserId,
      authenticatedUserId,
      found: !!surveyData,
      surveyUserId: surveyData?.user_id,
      error: dbError?.message,
    });

    if (dbError) {
      console.error("Supabase survey_responses fetch error:", dbError);
      
      // Handle not found error - return null instead of error
      if (dbError.code === "PGRST116") {
        return res.status(200).json({
          success: true,
          surveyData: null,
        });
      }

      return res.status(500).json({
        success: false,
        error: dbError.message || "Failed to fetch survey data",
      });
    }

    // Return survey data (can be null if no survey found)
    return res.status(200).json({
      success: true,
      surveyData: surveyData || null,
    });
  } catch (err: any) {
    console.error("/api/survey/[userId] error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}

