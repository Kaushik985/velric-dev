import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { sendRecruiterInviteEmail } from "@/lib/emailService";

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<{ success: boolean; error?: string }>
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const user = await withAuth(req, res);
  if (!user) return;
  if (!user.is_recruiter) {
    return res.status(403).json({ success: false, error: "Forbidden. Recruiter access required." });
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  if (!email) {
    return res.status(400).json({ success: false, error: "Email is required." });
  }
  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ success: false, error: "Please enter a valid email address." });
  }

  try {
    const supabase = getPooledSupabaseClient();
    const { data: profile, error: profileError } = await supabase
      .from("users")
      .select("company_code, company_role, company, name")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return res.status(500).json({ success: false, error: "Failed to load your profile." });
    }
    if (profile.company_role !== "creator" || !profile.company_code) {
      return res.status(403).json({ success: false, error: "Only company creators can send invites." });
    }

    const { data: existingUser } = await supabase
      .from("users")
      .select("id")
      .eq("email", email.toLowerCase())
      .maybeSingle();

    if (existingUser) {
      return res.status(400).json({ success: false, error: "This email is already registered on Velric." });
    }

    const result = await sendRecruiterInviteEmail({
      recipientEmail: email,
      inviterName: profile.name || "A team member",
      companyName: profile.company || "Our company",
      companyCode: profile.company_code,
    });

    if (!result.success) {
      return res.status(500).json({ success: false, error: result.error || "Failed to send invitation." });
    }
    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error("[send-invite] Error:", err);
    return res.status(500).json({ success: false, error: err?.message || "Failed to send invitation." });
  }
}
