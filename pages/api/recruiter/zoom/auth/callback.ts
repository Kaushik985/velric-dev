import type { NextApiRequest, NextApiResponse } from "next";
import { supabase } from "@/lib/supabaseClient";

/**
 * Handles Zoom OAuth callback
 * 
 * Flow:
 * 1. Zoom redirects here with authorization code
 * 2. Exchange code for access token
 * 3. Get recruiter's Zoom user info
 * 4. Store tokens in users table
 * 5. Redirect to dashboard with success message
 */

interface ZoomTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  scope: string;
}

interface ZoomUserResponse {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    // Get authorization code and state from Zoom
    const { code, state, error } = req.query;

    if (error) {
      console.error("[Zoom Auth] Zoom returned error:", error);
      return res.redirect(
        `/recruiter/settings?error=zoom_auth_failed&message=${encodeURIComponent(error as string)}`
      );
    }

    if (!code || typeof code !== "string") {
      console.error("[Zoom Auth] No authorization code received");
      return res.redirect(
        "/recruiter/settings?error=no_auth_code&message=Authorization%20code%20missing"
      );
    }

    // Decode state to get user email
    let userEmail: string | undefined;
    try {
      if (state && typeof state === "string") {
        const decodedState = JSON.parse(Buffer.from(state, "base64").toString());
        userEmail = decodedState.userEmail;
        
        // Optional: validate timestamp is recent (within 10 minutes)
        const now = Date.now();
        const stateAge = now - decodedState.timestamp;
        if (stateAge > 10 * 60 * 1000) {
          console.warn("[Zoom Auth] State parameter too old");
          return res.redirect(
            "/recruiter/settings?error=state_expired&message=Request%20expired.%20Please%20try%20again."
          );
        }
        
        console.log("[Zoom Auth] State decoded, user email:", userEmail);
      }
    } catch (stateError) {
      console.warn("[Zoom Auth] Failed to decode state:", stateError);
      return res.redirect(
        "/recruiter/settings?error=invalid_state&message=Invalid%20request%20state"
      );
    }

    if (!userEmail) {
      console.error("[Zoom Auth] No user email in state");
      return res.redirect(
        "/recruiter/settings?error=no_user_email&message=User%20email%20not%20found"
      );
    }

    const clientId = process.env.ZOOM_CLIENT_ID;
    const clientSecret = process.env.ZOOM_CLIENT_SECRET;
    const redirectUri = process.env.ZOOM_REDIRECT_URI;

    if (!clientId || !clientSecret || !redirectUri) {
      console.error("[Zoom Auth] Missing Zoom credentials");
      return res.redirect(
        "/recruiter/settings?error=config_error&message=Zoom%20configuration%20error"
      );
    }

    console.log("[Zoom Auth] Exchanging authorization code for tokens...");

    // Step 1: Exchange code for access token
    const tokenResponse = await fetch("https://zoom.us/oauth/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }).toString(),
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error("[Zoom Auth] Token exchange failed:", tokenResponse.status, errorText);
      return res.redirect(
        "/recruiter/settings?error=token_exchange_failed&message=Failed%20to%20obtain%20Zoom%20token"
      );
    }

    const tokenData: ZoomTokenResponse = await tokenResponse.json();

    if (!tokenData.access_token) {
      console.error("[Zoom Auth] No access token in response");
      return res.redirect(
        "/recruiter/settings?error=no_token&message=No%20access%20token%20received"
      );
    }

    console.log("[Zoom Auth] ✅ Access token obtained successfully");
    console.log("[Zoom Auth] Token data:", {
      accessToken: tokenData.access_token.substring(0, 20) + "...",
      expiresIn: tokenData.expires_in,
      scope: tokenData.scope,
      tokenType: tokenData.token_type,
    });

    // Step 2: Get recruiter's Zoom user information
    const userResponse = await fetch("https://api.zoom.us/v2/users/me", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        "Content-Type": "application/json",
      },
    });

    if (!userResponse.ok) {
      const errorText = await userResponse.text();
      console.error("[Zoom Auth] Failed to get Zoom user info:", {
        status: userResponse.status,
        statusText: userResponse.statusText,
        error: errorText,
      });
      return res.redirect(
        `/recruiter/settings?error=user_info_failed&message=${encodeURIComponent(`Failed to get Zoom user info: ${userResponse.status} ${errorText}`)}`
      );
    }

    const zoomUser: ZoomUserResponse = await userResponse.json();

    console.log("[Zoom Auth] ✅ Zoom user info retrieved:", {
      zoomUserId: zoomUser.id,
      email: zoomUser.email,
    });

    // Step 3: Get recruiter's user ID from database using email
    const { data: recruiter, error: recruiterError } = await supabase
      .from("users")
      .select("id")
      .eq("email", userEmail)
      .single();

    if (recruiterError || !recruiter) {
      console.error("[Zoom Auth] Failed to find recruiter in database:", recruiterError);
      return res.redirect(
        "/recruiter/settings?error=recruiter_not_found&message=User%20not%20found%20in%20database"
      );
    }

    // Step 4: Store tokens in database
    const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString();

    const { error: updateError } = await supabase
      .from("users")
      .update({
        zoom_access_token: tokenData.access_token,
        zoom_refresh_token: tokenData.refresh_token,
        zoom_token_expires_at: expiresAt,
        zoom_connected: true,
        zoom_user_id: zoomUser.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", recruiter.id);

    if (updateError) {
      console.error("[Zoom Auth] Failed to store tokens:", updateError);
      return res.redirect(
        "/recruiter/settings?error=token_storage_failed&message=Failed%20to%20save%20Zoom%20connection"
      );
    }

    console.log("[Zoom Auth] ✅ Zoom tokens stored successfully for recruiter:", recruiter.id);

    // Redirect to settings with success message
    res.redirect(
      `/recruiter/settings?zoom_connected=true&message=${encodeURIComponent("✅ Zoom account connected successfully!")}`
    );
  } catch (error: any) {
    console.error("[Zoom Auth] Unexpected error:", error);
    res.redirect(
      `/recruiter/settings?error=unexpected_error&message=${encodeURIComponent(error.message || "An unexpected error occurred")}`
    );
  }
}
