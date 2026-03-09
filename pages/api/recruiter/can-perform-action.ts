import type { NextApiRequest, NextApiResponse } from "next";
import { getActionPermissions } from "@/utils/interviewValidation";

interface ActionPermissionResponse {
  success: boolean;
  data?: {
    canPerform: boolean;
    reason?: string;
    permissions?: any;
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ActionPermissionResponse>
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { recruiterId, candidateId, action } = req.query;

    // Validation
    if (!recruiterId || typeof recruiterId !== "string") {
      return res.status(400).json({
        success: false,
        error: "recruiterId is required",
      });
    }

    if (!candidateId || typeof candidateId !== "string") {
      return res.status(400).json({
        success: false,
        error: "candidateId is required",
      });
    }

    // Get all permissions
    const permissions = await getActionPermissions(recruiterId, candidateId);

    // If specific action requested, return just that permission
    if (action && typeof action === "string") {
      let canPerform = false;
      let reason: string | undefined;

      switch (action) {
        case "offer":
          canPerform = permissions.canSendOffer;
          reason = permissions.reasons.offer;
          break;
        case "reject":
          canPerform = permissions.canSendRejection;
          reason = permissions.reasons.rejection;
          break;
        case "second-round":
          canPerform = permissions.canRequestSecondRound;
          reason = permissions.reasons.secondRound;
          break;
        default:
          return res.status(400).json({
            success: false,
            error: `Invalid action. Must be one of: offer, reject, second-round`,
          });
      }

      return res.status(200).json({
        success: true,
        data: {
          canPerform,
          reason,
          permissions, // Also include full permissions for context
        },
      });
    }

    // Return all permissions
    return res.status(200).json({
      success: true,
      data: {
        canPerform: true, // No specific action requested
        permissions,
      },
    });
  } catch (err: any) {
    console.error("[Can Perform Action API] Error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Server error",
    });
  }
}
