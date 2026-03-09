import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { sendApprovalNotificationToRecruiter, sendRejectionNotificationToRecruiter } from "@/lib/emailService";
import { emitToUser } from "@/lib/socketServer";

const VALID_ROLES = ["creator", "recruiter", "manager", "viewer"] as const;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await withAuth(req, res);
  if (!user) return;
  if (!user.is_recruiter) {
    return res.status(403).json({ success: false, error: "Recruiter access required." });
  }

  const supabase = getPooledSupabaseClient();

  const { data: profile } = await supabase
    .from("users")
    .select("company_code, company_role, company")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.company_role !== "creator" || !profile.company_code) {
    return res.status(403).json({ success: false, error: "Only company creators can manage approvals." });
  }

  const companyCode = profile.company_code;

  if (req.method === "GET") {
    const { data: members, error } = await supabase
      .from("users")
      .select("id, name, email, created_at, profile_image, company_approval_status, company_role")
      .eq("company_code", companyCode)
      .eq("is_recruiter", true)
      .neq("id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }
    return res.status(200).json({ success: true, companyMembers: members || [] });
  }

  if (req.method === "POST") {
    const { userId, action, role } = req.body;
    if (!userId || !["approve", "reject", "update-role"].includes(action)) {
      return res.status(400).json({ success: false, error: "userId and action (approve/reject/update-role) are required." });
    }

    const { data: target } = await supabase
      .from("users")
      .select("id, name, email, company_code, company_approval_status")
      .eq("id", userId)
      .maybeSingle();

    if (!target || target.company_code !== companyCode) {
      return res.status(404).json({ success: false, error: "User not found in your company." });
    }

    if (action === "update-role") {
      if (!role || !VALID_ROLES.includes(role)) {
        return res.status(400).json({ success: false, error: "A valid role is required." });
      }
      if (target.company_approval_status !== "approved") {
        return res.status(400).json({ success: false, error: "Can only update role for approved members." });
      }
      const { error } = await supabase
        .from("users")
        .update({ company_role: role })
        .eq("id", userId);
      if (error) return res.status(500).json({ success: false, error: error.message });

      emitToUser((res as any).socket?.server, userId, "role-changed", {
        company_role: role,
      });

      return res.status(200).json({ success: true, message: "Role updated." });
    }

    if (target.company_approval_status !== "pending") {
      return res.status(400).json({ success: false, error: "User is not in pending status." });
    }

    if (action === "approve") {
      if (!role || !VALID_ROLES.includes(role)) {
        return res.status(400).json({ success: false, error: "A valid role (creator, recruiter, manager, viewer) is required when approving." });
      }

      const { error } = await supabase
        .from("users")
        .update({ company_approval_status: "approved", company_role: role })
        .eq("id", userId);
      if (error) return res.status(500).json({ success: false, error: error.message });

      // Copy admin's recruiter survey to the approved user so company info carries over
      try {
        const { data: adminSurvey } = await supabase
          .from("recruiter_survey_responses")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (adminSurvey) {
          const { id, user_id, created_at, ...surveyFields } = adminSurvey;
          await supabase
            .from("recruiter_survey_responses")
            .upsert({
              ...surveyFields,
              user_id: userId,
              full_name: target.name || surveyFields.full_name,
              work_email: target.email,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }, { onConflict: "user_id" });

          await supabase
            .from("users")
            .update({
              company: adminSurvey.company_name || profile.company,
              recruiter_survey_completed: true,
              recruiter_survey_completed_at: new Date().toISOString(),
              survey_completed_at: new Date().toISOString(),
              onboarded: true,
            })
            .eq("id", userId);
        }
      } catch (surveyErr) {
        console.error("[pending-approvals] Error copying admin survey (non-fatal):", surveyErr);
      }

      try {
        await sendApprovalNotificationToRecruiter({
          recruiterEmail: target.email,
          recruiterName: target.name || "Recruiter",
          companyName: profile.company || "the company",
          assignedRole: role,
        });
      } catch (emailErr) {
        console.error("[pending-approvals] Error sending approval email (non-fatal):", emailErr);
      }

      emitToUser((res as any).socket?.server, userId, "approval-status-changed", {
        status: "approved", companyName: profile.company || undefined, role,
      });

      return res.status(200).json({ success: true, message: "User approved." });
    }

    if (action === "reject") {
      const { error } = await supabase
        .from("users")
        .update({ company_approval_status: "rejected", company_code: null, company_role: null })
        .eq("id", userId);
      if (error) return res.status(500).json({ success: false, error: error.message });

      try {
        await sendRejectionNotificationToRecruiter({
          recruiterEmail: target.email,
          recruiterName: target.name || "Recruiter",
          companyName: profile.company || "the company",
        });
      } catch (emailErr) {
        console.error("[pending-approvals] Error sending rejection email (non-fatal):", emailErr);
      }

      emitToUser((res as any).socket?.server, userId, "approval-status-changed", {
        status: "rejected", companyName: profile.company || undefined,
      });

      return res.status(200).json({ success: true, message: "User rejected." });
    }
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ success: false, error: "Method not allowed" });
}
