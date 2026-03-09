import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledAnonClient } from "@/lib/pooledAnonClient";

type Response =
  | { success: true; message: string }
  | { success: false; error: string };

// ✅ PUBLIC Supabase client (uses cookies set by recovery link)
const supabase = getPooledAnonClient();

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Response>
) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { password } = req.body;

    if (!password || password.length < 8) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 8 characters long",
      });
    }

    // 🔐 THIS is where token verification happens
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      return res.status(401).json({
        success: false,
        error: "Reset link is invalid or expired",
      });
    }

    // ✅ Update password (allowed ONLY during recovery session)
    const { error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      return res.status(500).json({
        success: false,
        error: error.message,
      });
    }

    // 🔒 End recovery session (important)
    await supabase.auth.signOut();

    return res.status(200).json({
      success: true,
      message: "Password updated successfully",
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || "Unexpected error occurred",
    });
  }
}
