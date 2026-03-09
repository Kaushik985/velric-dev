import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledAnonClient } from "@/lib/pooledAnonClient";
import {
  sendSuccess,
  sendError,
  validateMethod,
  validateRequiredFields,
  handleApiError,
  HttpStatus,
  type ApiResponse,
} from "@/lib/apiResponse";

type RefreshResponse = ApiResponse<{
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
}>;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<RefreshResponse>
) {
  if (!validateMethod(req, res, ["POST"])) {
    return;
  }

  try {
    const body = req.body || {};

    if (!validateRequiredFields(res, body, ["refresh_token"])) {
      return;
    }

    const { refresh_token } = body;

    const supabase = getPooledAnonClient();

    // Use Supabase's refresh session API
    const { data: sessionData, error: refreshError } = await supabase.auth.refreshSession({
      refresh_token: refresh_token,
    });

    if (refreshError) {
      // Log different error types for debugging
      const errorDetails = {
        message: refreshError.message,
        status: (refreshError as any).status,
        code: (refreshError as any).code,
      };
      
      console.error('[Refresh API] Error refreshing session:', errorDetails);
      
      // Handle specific error cases
      if ((refreshError as any).status === 429) {
        // Rate limited
        sendError(
          res,
          'Too many refresh attempts. Please try again in a moment.',
          HttpStatus.TOO_MANY_REQUESTS
        );
        return;
      }
      
      if ((refreshError as any).status === 400 && (refreshError as any).code === 'validation_failed') {
        // Invalid refresh token - likely expired or already used
        sendError(
          res,
          'Refresh token is invalid or expired. Please log in again.',
          HttpStatus.UNAUTHORIZED
        );
        return;
      }
      
      sendError(
        res,
        refreshError?.message || "Failed to refresh token. Please log in again.",
        HttpStatus.UNAUTHORIZED
      );
      return;
    }

    if (!sessionData.session) {
      console.error('[Refresh API] No session returned after refresh');
      sendError(
        res,
        "Failed to refresh token. No session data returned.",
        HttpStatus.UNAUTHORIZED
      );
      return;
    }

    // Calculate expiration time
    let expires_in: number | undefined;
    if (sessionData.session.expires_at) {
      expires_in = sessionData.session.expires_at - Math.floor(Date.now() / 1000);
    }

    sendSuccess(
      res,
      undefined,
      HttpStatus.OK,
      "Token refreshed successfully",
      {
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token,
        expires_in: expires_in, // Token expiration time in seconds (configured: 300 = 5 minutes)
      }
    );
  } catch (err: any) {
    handleApiError(res, err, "Failed to refresh token");
  }
}
