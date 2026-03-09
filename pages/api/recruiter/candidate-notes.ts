import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { withAuth } from "@/lib/apiAuth";

/**
 * GET: List notes for a candidate. Query: candidateId, optional domain (filter).
 *   Returns notes only from recruiters with same verified work email domain.
 *   Each note includes job_posting (id, job_title), recruiter (id, name), and domain (author_work_domain).
 * POST: Create a note. Body: { candidateId, jobPostingId, content }. Sets author_work_domain from creator's verified work email.
 * PATCH: Update a note (author only). Body: { id, content?, jobPostingId? }.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET" && req.method !== "POST" && req.method !== "PATCH") {
    res.setHeader("Allow", ["GET", "POST", "PATCH"]);
    res.status(405).json({ success: false, error: "Method not allowed" });
    return;
  }

  const user = await withAuth(req, res);
  if (!user) return;
  if (!user.is_recruiter) {
    res.status(403).json({ success: false, error: "Recruiter access required." });
    return;
  }

  const supabase = getPooledSupabaseClient();
  const authorCompany = (user.company as string)?.trim() || null;
  const authorEmailDomain = user.email
    ? user.email.replace(/^[^@]+@/, "").toLowerCase()
    : null;

  // Fetch viewer's company_code for same-company visibility
  const { data: viewerProfile } = await supabase
    .from("users")
    .select("company_code")
    .eq("id", user.id)
    .maybeSingle();
  const viewerCompanyCode = viewerProfile?.company_code || null;

  /** Resolve verified work email from users table, then fallback to recruiter_survey_responses */
  async function getWorkEmailForRecruiter(recruiterId: string): Promise<{ workEmail: string | null; verified: boolean }> {
    const { data: userRow } = await supabase
      .from("users")
      .select("work_email, work_email_verified")
      .eq("id", recruiterId)
      .single();
    const fromUsers = userRow as { work_email?: string; work_email_verified?: boolean } | null;
    const email = fromUsers?.work_email?.trim();
    const verified = Boolean(fromUsers?.work_email_verified);
    if (email && verified) {
      return { workEmail: email, verified: true };
    }
    const { data: surveyRow } = await supabase
      .from("recruiter_survey_responses")
      .select("work_email, work_email_verified")
      .eq("user_id", recruiterId)
      .maybeSingle();
    const fromSurvey = surveyRow as { work_email?: string; work_email_verified?: boolean } | null;
    const surveyEmail = fromSurvey?.work_email?.trim();
    const surveyVerified = Boolean(fromSurvey?.work_email_verified);
    if (surveyEmail && surveyVerified) {
      return { workEmail: surveyEmail, verified: true };
    }
    return { workEmail: email || surveyEmail || null, verified: verified || surveyVerified };
  }

  function domainFromEmail(email: string): string {
    return email.replace(/^[^@]+@/, "").toLowerCase().trim();
  }

  if (req.method === "GET") {
    const candidateId = (req.query.candidateId as string)?.trim();
    const filterDomain = (req.query.domain as string)?.trim()?.toLowerCase() || null;
    if (!candidateId) {
      res.status(400).json({ success: false, error: "candidateId is required." });
      return;
    }

    // Viewer must have verified work email to see any notes; notes are filtered by same work domain
    const viewerWork = await getWorkEmailForRecruiter(user.id);
    const viewerWorkDomain = viewerWork.workEmail ? domainFromEmail(viewerWork.workEmail) : null;
    const viewerVerified = viewerWork.verified && Boolean(viewerWork.workEmail);

    const { data: notes, error: notesError } = await supabase
      .from("candidate_notes")
      .select(
        "id, candidate_id, recruiter_id, job_posting_id, content, author_company, author_email_domain, author_work_domain, author_company_code, created_at, updated_at"
      )
      .eq("candidate_id", candidateId)
      .order("created_at", { ascending: false });

    if (notesError) {
      console.error("[candidate-notes] GET error:", notesError);
      res.status(500).json({ success: false, error: "Failed to load notes." });
      return;
    }

    // Show notes if ANY of these match:
    // 1. Same verified work email domain
    // 2. Same company_code
    // 3. Legacy: same company name or login email domain
    let filtered = (notes || []).filter((n: any) => {
      // Check company_code match
      const noteCompanyCode = n.author_company_code || null;
      if (viewerCompanyCode && noteCompanyCode && viewerCompanyCode === noteCompanyCode) {
        return true;
      }

      const noteDomain = (n.author_work_domain as string)?.toLowerCase?.()?.trim?.() || null;
      if (noteDomain) {
        if (viewerVerified && viewerWorkDomain && noteDomain === viewerWorkDomain) {
          if (filterDomain && noteDomain !== filterDomain) return false;
          return true;
        }
      }

      // Legacy: same company name or login email domain
      if (authorCompany && n.author_company === authorCompany) return true;
      if (authorEmailDomain && n.author_email_domain === authorEmailDomain) return true;
      return false;
    });

    const jobPostingIds = [
      ...new Set(filtered.map((n: any) => n.job_posting_id).filter(Boolean)),
    ];
    const recruiterIds = [
      ...new Set(filtered.map((n: any) => n.recruiter_id).filter(Boolean)),
    ];

    let jobPostingsMap: Record<string, { id: string; job_title: string }> = {};
    let recruitersMap: Record<string, { id: string; name: string | null }> = {};

    if (jobPostingIds.length > 0) {
      const { data: jobs } = await supabase
        .from("job_postings")
        .select("id, job_title")
        .in("id", jobPostingIds);
      (jobs || []).forEach((j: any) => {
        jobPostingsMap[j.id] = { id: j.id, job_title: j.job_title };
      });
    }
    if (recruiterIds.length > 0) {
      const { data: recruiters } = await supabase
        .from("users")
        .select("id, name")
        .in("id", recruiterIds);
      (recruiters || []).forEach((r: any) => {
        recruitersMap[r.id] = { id: r.id, name: r.name ?? null };
      });
    }

    const notesWithMeta = filtered.map((n: any) => ({
      id: n.id,
      candidate_id: n.candidate_id,
      recruiter_id: n.recruiter_id,
      job_posting_id: n.job_posting_id,
      content: n.content,
      domain: (n.author_work_domain as string) || null,
      created_at: n.created_at,
      updated_at: n.updated_at,
      job_posting: jobPostingsMap[n.job_posting_id] ?? null,
      recruiter_name: recruitersMap[n.recruiter_id]?.name ?? "Recruiter",
    }));

    res.status(200).json({ success: true, notes: notesWithMeta });
    return;
  }

  if (req.method === "POST") {
    const candidateId = (req.body?.candidateId as string)?.trim();
    const jobPostingId = (req.body?.jobPostingId as string)?.trim();
    const content = (req.body?.content as string)?.trim();

    if (!candidateId || !jobPostingId || !content) {
      res.status(400).json({
        success: false,
        error: "candidateId, jobPostingId, and content are required.",
      });
      return;
    }

    // Ensure job posting belongs to this recruiter
    const { data: job, error: jobErr } = await supabase
      .from("job_postings")
      .select("id, recruiter_id")
      .eq("id", jobPostingId)
      .single();

    if (jobErr || !job || job.recruiter_id !== user.id) {
      res.status(400).json({
        success: false,
        error: "Invalid or unauthorized job posting.",
      });
      return;
    }

    // Set author_work_domain from creator's verified work email (users table or recruiter_survey_responses)
    const authorWork = await getWorkEmailForRecruiter(user.id);
    const authorWorkDomain =
      authorWork.verified && authorWork.workEmail
        ? domainFromEmail(authorWork.workEmail)
        : null;

    const now = new Date().toISOString();
    const row = {
      candidate_id: candidateId,
      recruiter_id: user.id,
      job_posting_id: jobPostingId,
      content,
      author_company: authorCompany,
      author_email_domain: authorEmailDomain,
      author_work_domain: authorWorkDomain,
      author_company_code: viewerCompanyCode,
      updated_at: now,
    };

    const { data: inserted, error: insertError } = await supabase
      .from("candidate_notes")
      .upsert(row, {
        onConflict: "candidate_id,recruiter_id,job_posting_id",
      })
      .select("id, created_at, updated_at")
      .single();

    if (insertError) {
      console.error("[candidate-notes] POST error:", insertError);
      res.status(500).json({ success: false, error: "Failed to save note." });
      return;
    }

    res.status(200).json({ success: true, note: inserted });
    return;
  }

  if (req.method === "PATCH") {
    const id = (req.body?.id as string)?.trim();
    const content = (req.body?.content as string)?.trim();
    const jobPostingId = (req.body?.jobPostingId as string)?.trim();

    if (!id) {
      res.status(400).json({ success: false, error: "id is required." });
      return;
    }

    const { data: existing, error: fetchErr } = await supabase
      .from("candidate_notes")
      .select("id, recruiter_id, job_posting_id")
      .eq("id", id)
      .single();

    if (fetchErr || !existing) {
      res.status(404).json({ success: false, error: "Note not found." });
      return;
    }
    if (existing.recruiter_id !== user.id) {
      res.status(403).json({ success: false, error: "You can only edit your own notes." });
      return;
    }

    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (content !== undefined) updates.content = content.trim();
    // Backfill author_work_domain and author_company_code on edit
    const authorWork = await getWorkEmailForRecruiter(user.id);
    if (authorWork.verified && authorWork.workEmail) {
      updates.author_work_domain = domainFromEmail(authorWork.workEmail);
    }
    if (viewerCompanyCode) {
      updates.author_company_code = viewerCompanyCode;
    }
    if (jobPostingId !== undefined) {
      const { data: job } = await supabase
        .from("job_postings")
        .select("id, recruiter_id")
        .eq("id", jobPostingId)
        .single();
      if (!job || job.recruiter_id !== user.id) {
        res.status(400).json({
          success: false,
          error: "Invalid or unauthorized job posting.",
        });
        return;
      }
      updates.job_posting_id = jobPostingId;
    }
    if (Object.keys(updates).length === 0) {
      res.status(200).json({ success: true });
      return;
    }

    const { error: updateErr } = await supabase
      .from("candidate_notes")
      .update(updates)
      .eq("id", id);

    if (updateErr) {
      console.error("[candidate-notes] PATCH error:", updateErr);
      res.status(500).json({ success: false, error: "Failed to update note." });
      return;
    }

    res.status(200).json({ success: true });
    return;
  }
}
