/**
 * Zoom OAuth Integration
 * 
 * Supports two authentication flows:
 * 1. Server-to-Server OAuth (centralized account) - legacy, for backward compatibility
 * 2. Recruiter User OAuth (personal account) - NEW, creates meetings in recruiter's account
 */

import { supabase } from "./supabaseClient";

interface ZoomTokenCache {
  accessToken: string;
  expiresAt: number; // Unix timestamp in seconds
}

// In-memory token cache
let tokenCache: ZoomTokenCache | null = null;

/**
 * Fetch Zoom access token using Server-to-Server OAuth
 * Uses account_credentials grant type
 * 
 * @returns Promise with access token or error
 */
export async function getZoomAccessToken(): Promise<{ success: boolean; accessToken?: string; error?: string }> {
  try {
    // Check if we have a valid cached token
    if (tokenCache && tokenCache.expiresAt > Date.now() / 1000 + 60) {
      // Token is still valid (with 60 second buffer)
      return { success: true, accessToken: tokenCache.accessToken };
    }

    const accountId = process.env.ZOOM_ACCOUNT_ID;
    const clientId = process.env.ZOOM_CLIENT_ID;
    const clientSecret = process.env.ZOOM_CLIENT_SECRET;

    if (!accountId || !clientId || !clientSecret) {
      return {
        success: false,
        error: "Zoom credentials not configured. Please set ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, and ZOOM_CLIENT_SECRET environment variables.",
      };
    }

    // Create Basic Auth header
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

    // Request access token
    const response = await fetch(`https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${accountId}`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Zoom] Token fetch error:", response.status, errorText);
      return {
        success: false,
        error: `Failed to fetch Zoom access token: ${response.status} ${errorText}`,
      };
    }

    const data = await response.json();

    if (!data.access_token) {
      return {
        success: false,
        error: "No access token in Zoom response",
      };
    }

    // Cache the token
    // Zoom tokens typically expire in 1 hour (3600 seconds)
    const expiresIn = data.expires_in || 3600;
    tokenCache = {
      accessToken: data.access_token,
      expiresAt: Math.floor(Date.now() / 1000) + expiresIn - 60, // Subtract 60 seconds as buffer
    };

    console.log("[Zoom] ✅ Access token fetched and cached");
    return { success: true, accessToken: data.access_token };
  } catch (error: any) {
    console.error("[Zoom] Error fetching access token:", error);
    return {
      success: false,
      error: error.message || "Unknown error fetching Zoom access token",
    };
  }
}

/**
 * Get meeting details by meeting ID
 * 
 * @param meetingId Zoom meeting ID
 * @returns Promise with meeting details or error
 */
export async function getZoomMeeting(meetingId: string): Promise<{
  success: boolean;
  meeting?: {
    id: string;
    joinUrl: string;
    startUrl?: string;
    password?: string;
  };
  error?: string;
}> {
  try {
    const tokenResult = await getZoomAccessToken();
    if (!tokenResult.success || !tokenResult.accessToken) {
      return {
        success: false,
        error: tokenResult.error || "Failed to get Zoom access token",
      };
    }

    const response = await fetch(`https://api.zoom.us/v2/meetings/${meetingId}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${tokenResult.accessToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        success: false,
        error: `Failed to get Zoom meeting: ${response.status} ${errorText}`,
      };
    }

    const meeting = await response.json();

    return {
      success: true,
      meeting: {
        id: meeting.id.toString(),
        joinUrl: meeting.join_url,
        startUrl: meeting.start_url || undefined,
        password: meeting.password || undefined,
      },
    };
  } catch (error: any) {
    console.error("[Zoom] Error getting meeting:", error);
    return {
      success: false,
      error: error.message || "Unknown error getting Zoom meeting",
    };
  }
}

/**
 * NEW: Refresh recruiter's Zoom access token if expired
 * 
 * @param recruiterId User ID of recruiter
 * @param refreshToken Refresh token from OAuth
 * @returns New access token or error
 */
async function refreshRecruiterZoomToken(
  recruiterId: string,
  refreshToken: string
): Promise<{ success: boolean; accessToken?: string; error?: string }> {
  try {
    const clientId = process.env.ZOOM_CLIENT_ID;
    const clientSecret = process.env.ZOOM_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      return {
        success: false,
        error: "Zoom credentials not configured",
      };
    }

    // Request new access token using refresh token
    const response = await fetch("https://zoom.us/oauth/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }).toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        "[Zoom] Token refresh failed:",
        response.status,
        errorText
      );
      return {
        success: false,
        error: `Failed to refresh token: ${response.status}`,
      };
    }

    const data = await response.json();

    if (!data.access_token) {
      return {
        success: false,
        error: "No access token in refresh response",
      };
    }

    // Update database with new tokens
    const expiresAt = new Date(
      Date.now() + (data.expires_in || 3600) * 1000
    ).toISOString();

    const { error: updateError } = await supabase
      .from("users")
      .update({
        zoom_access_token: data.access_token,
        zoom_refresh_token: data.refresh_token || refreshToken, // Keep old if not provided
        zoom_token_expires_at: expiresAt,
      })
      .eq("id", recruiterId);

    if (updateError) {
      console.error("[Zoom] Failed to update refreshed tokens:", updateError);
      return {
        success: false,
        error: "Failed to store refreshed token",
      };
    }

    console.log("[Zoom] ✅ Token refreshed for recruiter:", recruiterId);
    return { success: true, accessToken: data.access_token };
  } catch (error: any) {
    console.error("[Zoom] Error refreshing token:", error);
    return {
      success: false,
      error: error.message || "Unknown error refreshing token",
    };
  }
}

/**
 * NEW: Get recruiter's Zoom access token from database
 * Automatically refreshes if expired
 * 
 * @param recruiterId User ID of recruiter
 * @returns Access token or error
 */
export async function getRecruiterZoomAccessToken(
  recruiterId: string
): Promise<{
  success: boolean;
  accessToken?: string;
  connected?: boolean;
  error?: string;
}> {
  try {
    // Fetch recruiter's zoom credentials from database
    const { data: recruiter, error: fetchError } = await supabase
      .from("users")
      .select("zoom_access_token, zoom_refresh_token, zoom_token_expires_at, zoom_connected")
      .eq("id", recruiterId)
      .single();

    if (fetchError || !recruiter) {
      console.error("[Zoom] Recruiter not found:", fetchError);
      return {
        success: false,
        connected: false,
        error: "Recruiter not found",
      };
    }

    // Check if Zoom is connected
    if (!recruiter.zoom_connected) {
      return {
        success: false,
        connected: false,
        error: "Recruiter has not connected Zoom account",
      };
    }

    // Check if token exists
    if (!recruiter.zoom_access_token || !recruiter.zoom_refresh_token) {
      return {
        success: false,
        connected: false,
        error: "Zoom tokens not found in database",
      };
    }

    // Check if token is expired
    const expiresAt = new Date(recruiter.zoom_token_expires_at).getTime();
    const now = Date.now();
    const bufferMs = 60 * 1000; // 60 second buffer

    if (now + bufferMs > expiresAt) {
      // Token expired or about to expire - refresh it
      console.log("[Zoom] Token expired, refreshing...");
      const refreshResult = await refreshRecruiterZoomToken(
        recruiterId,
        recruiter.zoom_refresh_token
      );

      if (!refreshResult.success || !refreshResult.accessToken) {
        return {
          success: false,
          connected: true,
          error: refreshResult.error || "Failed to refresh token",
        };
      }

      return {
        success: true,
        accessToken: refreshResult.accessToken,
        connected: true,
      };
    }

    // Token still valid
    return {
      success: true,
      accessToken: recruiter.zoom_access_token,
      connected: true,
    };
  } catch (error: any) {
    console.error("[Zoom] Error getting recruiter access token:", error);
    return {
      success: false,
      error: error.message || "Unknown error",
    };
  }
}

/**
 * NEW: Disconnect recruiter's Zoom account
 * Removes access token and refresh token from database
 * 
 * @param recruiterId User ID of recruiter
 * @returns Success or error
 */
export async function disconnectRecruiterZoom(
  recruiterId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from("users")
      .update({
        zoom_access_token: null,
        zoom_refresh_token: null,
        zoom_token_expires_at: null,
        zoom_connected: false,
        zoom_user_id: null,
      })
      .eq("id", recruiterId);

    if (error) {
      console.error("[Zoom] Failed to disconnect:", error);
      return {
        success: false,
        error: "Failed to disconnect Zoom account",
      };
    }

    console.log("[Zoom] ✅ Zoom disconnected for recruiter:", recruiterId);
    return { success: true };
  } catch (error: any) {
    console.error("[Zoom] Error disconnecting:", error);
    return {
      success: false,
      error: error.message || "Unknown error disconnecting",
    };
  }
}

/**
 * Create a Zoom scheduled meeting
 * Updated to support both Server-to-Server and Recruiter OAuth
 * 
 * @param params Meeting parameters
 * @param recruiterAccessToken Optional recruiter's access token (uses their account if provided)
 * @returns Promise with meeting details or error
 */
export async function createZoomMeeting(
  params: {
    topic: string;
    startTime: string; // ISO 8601 format (e.g., "2024-01-15T10:00:00")
    duration: number; // Duration in minutes
    timezone: string; // IANA timezone (e.g., "America/New_York")
    description?: string;
  },
  recruiterAccessToken?: string
): Promise<{
  success: boolean;
  meetingId?: string;
  joinUrl?: string;
  startUrl?: string;
  password?: string;
  error?: string;
}> {
  try {
    let accessToken: string;
    let account = "Server-to-Server";

    // Determine which token to use
    if (recruiterAccessToken) {
      accessToken = recruiterAccessToken;
      account = "Recruiter Personal";
    } else {
      // Fall back to Server-to-Server OAuth
      const tokenResult = await getZoomAccessToken();
      if (!tokenResult.success || !tokenResult.accessToken) {
        return {
          success: false,
          error: tokenResult.error || "Failed to get Zoom access token",
        };
      }
      accessToken = tokenResult.accessToken;
    }

    console.log(`[Zoom] Creating meeting using ${account} account...`);

    // Prepare meeting settings
    const meetingData = {
      topic: params.topic || "Interview",
      type: 2, // Scheduled meeting (not instant)
      start_time: params.startTime, // Format: "2024-01-15T10:00:00"
      duration: params.duration || 60, // minutes
      timezone: params.timezone || "UTC",
      agenda: params.description || "",
      settings: {
        waiting_room: true,         // ✅ Show waiting room: participants must wait to be admitted
        join_before_host: false,    // ✅ Don't allow joining until host joins
        participant_video: true,
        host_video: true,
        mute_upon_entry: false,
        auto_recording: "none",
        meeting_authentication: false,
        approval_type: 0,           // No approval needed
      },
    };

    console.log(`[Zoom] Meeting request data:`, {
      topic: meetingData.topic,
      type: meetingData.type,
      start_time: meetingData.start_time,
      duration: meetingData.duration,
      timezone: meetingData.timezone,
    });

    // Create meeting
    const response = await fetch("https://api.zoom.us/v2/users/me/meetings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(meetingData),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `[Zoom] Meeting creation error (${account}):`,
        response.status,
        errorText
      );

      let errorMessage = `Failed to create Zoom meeting: ${response.status}`;
      try {
        const errorData = JSON.parse(errorText);
        errorMessage = errorData.message || errorMessage;
      } catch {
        errorMessage += ` ${errorText}`;
      }

      return {
        success: false,
        error: errorMessage,
      };
    }

    const meeting = await response.json();

    console.log(`[Zoom] Meeting creation response:`, {
      id: meeting.id,
      type: meeting.type,
      start_time: meeting.start_time,
      duration: meeting.duration,
      timezone: meeting.timezone,
      status: meeting.status,
      join_url: meeting.join_url?.substring(0, 50) + "...",
    });

    if (!meeting.id || !meeting.join_url) {
      return {
        success: false,
        error: "Invalid response from Zoom API - missing meeting ID or join URL",
      };
    }

    console.log(`[Zoom] ✅ Meeting created (${account}):`, meeting.id);

    return {
      success: true,
      meetingId: meeting.id.toString(),
      joinUrl: meeting.join_url,
      startUrl: meeting.start_url || undefined,
      password: meeting.password || undefined,
    };
  } catch (error: any) {
    console.error("[Zoom] Error creating meeting:", error);
    return {
      success: false,
      error: error.message || "Unknown error creating Zoom meeting",
    };
  }
}

/**
 * Update a Zoom scheduled meeting
 * Can be used to reschedule or update meeting details
 * 
 * @param meetingId Zoom meeting ID to update
 * @param params Updated meeting parameters
 * @param recruiterAccessToken Optional recruiter's access token (uses their account if provided)
 * @returns Promise with success status or error
 */
export async function updateZoomMeeting(
  meetingId: string,
  params: {
    topic?: string;
    startTime?: string; // ISO 8601 format
    duration?: number; // Duration in minutes
    timezone?: string; // IANA timezone
    description?: string;
  },
  recruiterAccessToken?: string,
  recruiterZoomUserId?: string
): Promise<{
  success: boolean;
  meetingId?: string;
  joinUrl?: string;
  error?: string;
}> {
  try {
    let accessToken: string;
    let account = "Server-to-Server";

    // Determine which token to use
    if (recruiterAccessToken) {
      accessToken = recruiterAccessToken;
      account = "Recruiter Personal";
    } else {
      // Fall back to Server-to-Server OAuth
      const tokenResult = await getZoomAccessToken();
      if (!tokenResult.success || !tokenResult.accessToken) {
        return {
          success: false,
          error: tokenResult.error || "Failed to get Zoom access token",
        };
      }
      accessToken = tokenResult.accessToken;
    }

    console.log(`[Zoom] Updating meeting ${meetingId} using ${account} account...`);

    // Prepare update data
    const updateData: any = {
      settings: {
        waiting_room: true,
        join_before_host: false,
        participant_video: true,
        host_video: true,
        mute_upon_entry: false,
        auto_recording: "none",
        meeting_authentication: false,
        approval_type: 0,
      },
    };

    if (params.topic) updateData.topic = params.topic;
    if (params.startTime) updateData.start_time = params.startTime;
    if (params.duration) updateData.duration = params.duration;
    if (params.timezone) updateData.timezone = params.timezone;
    if (params.description) updateData.agenda = params.description;

    console.log(`[Zoom] Update request data:`, {
      topic: updateData.topic,
      start_time: updateData.start_time,
      duration: updateData.duration,
      timezone: updateData.timezone,
    });

    // Build endpoint URL - use direct /meetings endpoint for both OAuth types
    // User OAuth token is authorized for their own meetings
    const endpoint = `https://api.zoom.us/v2/meetings/${meetingId}`;
    
    console.log(`[Zoom] Using endpoint: ${endpoint}`);

    // Update meeting - use PATCH for all OAuth types
    const httpMethod = "PATCH";
    const response = await fetch(endpoint, {
      method: httpMethod,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updateData),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `[Zoom] Meeting update error (${account}):`,
        response.status,
        errorText
      );

      let errorMessage = `Failed to update Zoom meeting: ${response.status}`;
      try {
        const errorData = JSON.parse(errorText);
        errorMessage = errorData.message || errorMessage;
      } catch {
        errorMessage += ` ${errorText}`;
      }

      return {
        success: false,
        error: errorMessage,
      };
    }

    console.log(`[Zoom] ✅ Meeting updated (${account}):`, meetingId);

    // Fetch updated meeting details to get the join URL
    const getMeetingEndpoint = `https://api.zoom.us/v2/meetings/${meetingId}`;

    const getMeetingResponse = await fetch(getMeetingEndpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });

    let joinUrl: string | undefined;
    if (getMeetingResponse.ok) {
      const meeting = await getMeetingResponse.json();
      joinUrl = meeting.join_url;
      console.log(`[Zoom] Retrieved updated meeting join URL:`, joinUrl);
    }

    return {
      success: true,
      meetingId: meetingId,
      joinUrl: joinUrl,
    };
  } catch (error: any) {
    console.error("[Zoom] Error updating meeting:", error);
    return {
      success: false,
      error: error.message || "Unknown error updating Zoom meeting",
    };
  }
}

/**
 * Delete a Zoom scheduled meeting
 * Used when cancelling an interview
 * 
 * @param meetingId Zoom meeting ID to delete
 * @param recruiterAccessToken Optional recruiter's access token (uses their account if provided)
 * @returns Promise with success status or error
 */
export async function deleteZoomMeeting(
  meetingId: string,
  recruiterAccessToken?: string,
  recruiterZoomUserId?: string
): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    let accessToken: string;
    let account = "Server-to-Server";

    // Determine which token to use
    if (recruiterAccessToken) {
      accessToken = recruiterAccessToken;
      account = "Recruiter Personal";
    } else {
      // Fall back to Server-to-Server OAuth
      const tokenResult = await getZoomAccessToken();
      if (!tokenResult.success || !tokenResult.accessToken) {
        return {
          success: false,
          error: tokenResult.error || "Failed to get Zoom access token",
        };
      }
      accessToken = tokenResult.accessToken;
    }

    console.log(`[Zoom] Deleting meeting ${meetingId} using ${account} account...`);

    // Build endpoint URL - use direct /meetings endpoint for both OAuth types
    // User OAuth token is authorized for their own meetings
    const endpoint = `https://api.zoom.us/v2/meetings/${meetingId}`;

    console.log(`[Zoom] Using endpoint: ${endpoint}`);

    // Delete meeting
    const response = await fetch(endpoint, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `[Zoom] Meeting deletion error (${account}):`,
        response.status,
        errorText
      );

      let errorMessage = `Failed to delete Zoom meeting: ${response.status}`;
      try {
        const errorData = JSON.parse(errorText);
        errorMessage = errorData.message || errorMessage;
      } catch {
        errorMessage += ` ${errorText}`;
      }

      return {
        success: false,
        error: errorMessage,
      };
    }

    console.log(`[Zoom] ✅ Meeting deleted (${account}):`, meetingId);

    return {
      success: true,
    };
  } catch (error: any) {
    console.error("[Zoom] Error deleting meeting:", error);
    return {
      success: false,
      error: error.message || "Unknown error deleting Zoom meeting",
    };
  }
}
