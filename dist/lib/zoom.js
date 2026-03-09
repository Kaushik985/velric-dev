"use strict";
/**
 * Zoom Server-to-Server OAuth Integration
 *
 * This module handles Zoom meeting creation using Server-to-Server OAuth.
 * No user consent or login required - uses centralized Zoom account.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getZoomAccessToken = getZoomAccessToken;
exports.createZoomMeeting = createZoomMeeting;
exports.getZoomMeeting = getZoomMeeting;
// In-memory token cache
let tokenCache = null;
/**
 * Fetch Zoom access token using Server-to-Server OAuth
 * Uses account_credentials grant type
 *
 * @returns Promise with access token or error
 */
async function getZoomAccessToken() {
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
    }
    catch (error) {
        console.error("[Zoom] Error fetching access token:", error);
        return {
            success: false,
            error: error.message || "Unknown error fetching Zoom access token",
        };
    }
}
/**
 * Create a Zoom scheduled meeting
 *
 * @param params Meeting parameters
 * @returns Promise with meeting details or error
 */
async function createZoomMeeting(params) {
    try {
        // Get access token
        const tokenResult = await getZoomAccessToken();
        if (!tokenResult.success || !tokenResult.accessToken) {
            return {
                success: false,
                error: tokenResult.error || "Failed to get Zoom access token",
            };
        }
        // Prepare meeting settings
        const meetingData = {
            topic: params.topic || "Interview",
            type: 2, // Scheduled meeting (not instant)
            start_time: params.startTime, // Format: "2024-01-15T10:00:00"
            duration: params.duration || 60, // minutes
            timezone: params.timezone || "UTC",
            agenda: params.description || "",
            settings: {
                waiting_room: false, // Allow direct join
                join_before_host: true, // Allow early join
                participant_video: true,
                host_video: true,
                mute_upon_entry: false,
                auto_recording: "none",
                meeting_authentication: false,
                approval_type: 0, // No approval needed
            },
        };
        // Create meeting
        const response = await fetch("https://api.zoom.us/v2/users/me/meetings", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${tokenResult.accessToken}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(meetingData),
        });
        if (!response.ok) {
            const errorText = await response.text();
            console.error("[Zoom] Meeting creation error:", response.status, errorText);
            let errorMessage = `Failed to create Zoom meeting: ${response.status}`;
            try {
                const errorData = JSON.parse(errorText);
                errorMessage = errorData.message || errorMessage;
            }
            catch {
                errorMessage += ` ${errorText}`;
            }
            return {
                success: false,
                error: errorMessage,
            };
        }
        const meeting = await response.json();
        if (!meeting.id || !meeting.join_url) {
            return {
                success: false,
                error: "Invalid response from Zoom API - missing meeting ID or join URL",
            };
        }
        console.log("[Zoom] ✅ Meeting created:", meeting.id);
        return {
            success: true,
            meetingId: meeting.id.toString(),
            joinUrl: meeting.join_url,
            startUrl: meeting.start_url || undefined,
            password: meeting.password || undefined,
        };
    }
    catch (error) {
        console.error("[Zoom] Error creating meeting:", error);
        return {
            success: false,
            error: error.message || "Unknown error creating Zoom meeting",
        };
    }
}
/**
 * Get meeting details by meeting ID
 *
 * @param meetingId Zoom meeting ID
 * @returns Promise with meeting details or error
 */
async function getZoomMeeting(meetingId) {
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
    }
    catch (error) {
        console.error("[Zoom] Error getting meeting:", error);
        return {
            success: false,
            error: error.message || "Unknown error getting Zoom meeting",
        };
    }
}
