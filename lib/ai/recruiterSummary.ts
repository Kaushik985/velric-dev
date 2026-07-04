/**
 * AI recruiter summary — per-candidate (optionally per-role) overview for the
 * recruiter profile panel and the candidate-overview PDF:
 *   { overview, strengths[], concerns[], suggested_questions[], role_fit }
 *
 * Generated lazily on first request and cached in candidate_role_summaries.
 * A source fingerprint (submission ids + resume timestamp + pipeline status)
 * invalidates the cache when the candidate's data changes.
 */

import crypto from "crypto";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { getOpenAIClient } from "@/lib/openaiClient";

export interface RecruiterSummary {
  overview: string;
  strengths: string[];
  concerns: string[];
  suggested_questions: string[];
  role_fit: string;
}

export interface RecruiterSummaryResult {
  summary: RecruiterSummary | null;
  /** 'cached' | 'generated' | 'pending' (OpenAI unavailable/slow) */
  source: "cached" | "generated" | "pending";
}

const SUMMARY_MODEL = "gpt-4o-mini";

interface SummarySourceData {
  candidateName: string | null;
  resumeJson: unknown;
  resumeUpdatedAt: string | null;
  status: string | null;
  jobTitle: string | null;
  jobDescription: string | null;
  submissions: Array<{
    id: string;
    final_score: number | null;
    letter_grade: string | null;
    summary: string | null;
    strengths: string[] | null;
    improvements: string[] | null;
  }>;
}

function fingerprint(data: SummarySourceData): string {
  const material = JSON.stringify({
    submissions: data.submissions.map((s) => s.id).sort(),
    resumeUpdatedAt: data.resumeUpdatedAt,
    status: data.status,
    jobTitle: data.jobTitle,
  });
  return crypto.createHash("sha256").update(material).digest("hex");
}

async function loadSourceData(
  candidateId: string,
  jobPostingId: string | null
): Promise<SummarySourceData> {
  const supabase = getPooledSupabaseClient();

  const [userRes, surveyRes, jobRes, statusRes, v3Res] = await Promise.all([
    supabase.from("users").select("name").eq("id", candidateId).maybeSingle(),
    supabase
      .from("survey_responses")
      .select("resume_json, updated_at, experience_summary, strength_areas")
      .eq("user_id", candidateId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    jobPostingId
      ? supabase
          .from("job_postings")
          .select("job_title, job_description")
          .eq("id", jobPostingId)
          .maybeSingle()
      : Promise.resolve({ data: null } as any),
    jobPostingId
      ? supabase
          .from("candidate_job_progress")
          .select("overall_status")
          .eq("candidate_id", candidateId)
          .eq("job_posting_id", jobPostingId)
          .maybeSingle()
      : Promise.resolve({ data: null } as any),
    supabase
      .from("v3_submissions")
      .select("id, final_score, letter_grade, summary, strengths, improvements")
      .eq("user_id", candidateId)
      .eq("status", "graded")
      .order("graded_at", { ascending: false })
      .limit(5),
  ]);

  return {
    candidateName: userRes.data?.name ?? null,
    resumeJson: surveyRes.data?.resume_json ?? null,
    resumeUpdatedAt: surveyRes.data?.updated_at ?? null,
    status: statusRes.data?.overall_status ?? null,
    jobTitle: jobRes.data?.job_title ?? null,
    jobDescription: jobRes.data?.job_description ?? null,
    submissions: v3Res.data ?? [],
  };
}

async function generateWithAI(
  data: SummarySourceData
): Promise<RecruiterSummary | null> {
  const openai = getOpenAIClient();
  if (!openai) return null;

  const submissionDigest = data.submissions
    .map(
      (s, i) =>
        `Submission ${i + 1}: score ${s.final_score ?? "n/a"}/10 (${s.letter_grade ?? "-"}). ${s.summary ?? ""} Strengths: ${(s.strengths ?? []).join("; ")}. Improvements: ${(s.improvements ?? []).join("; ")}.`
    )
    .join("\n");

  const resumeText =
    typeof data.resumeJson === "string"
      ? data.resumeJson
      : JSON.stringify(data.resumeJson ?? {});

  const roleContext = data.jobTitle
    ? `The candidate is being evaluated for the role: ${data.jobTitle}.\nJob description: ${(data.jobDescription ?? "").slice(0, 1500)}`
    : "No specific role context — produce a role-agnostic evaluation.";

  const completion = await openai.chat.completions.create({
    model: SUMMARY_MODEL,
    response_format: { type: "json_object" },
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content:
          'You are an expert technical recruiter assistant. Based on the candidate data provided, return JSON with exactly these keys: "overview" (2-3 sentence recruiter-facing summary), "strengths" (array of 3-5 short strings), "concerns" (array of 2-4 short strings, honest but professional), "suggested_questions" (array of 4-6 specific interview questions probing the concerns and validating the strengths), "role_fit" (1-2 sentence assessment of fit for the target role, or general employability if no role given). Ground every claim in the provided data; do not invent facts.',
      },
      {
        role: "user",
        content: `Candidate: ${data.candidateName ?? "Unknown"}\n${roleContext}\n\nParsed resume JSON:\n${resumeText.slice(0, 6000)}\n\nGraded mission submissions:\n${submissionDigest || "None yet."}`,
      },
    ],
  });

  try {
    const parsed = JSON.parse(completion.choices[0].message.content ?? "{}");
    return {
      overview: String(parsed.overview ?? ""),
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
      concerns: Array.isArray(parsed.concerns) ? parsed.concerns.map(String) : [],
      suggested_questions: Array.isArray(parsed.suggested_questions)
        ? parsed.suggested_questions.map(String)
        : [],
      role_fit: String(parsed.role_fit ?? ""),
    };
  } catch {
    return null;
  }
}

/**
 * Return the cached summary when fresh; otherwise generate, cache, and return.
 * Returns source='pending' (summary=null) when OpenAI is not configured or
 * generation fails — callers render a "summary pending" placeholder.
 */
export async function getRecruiterSummary(
  candidateId: string,
  jobPostingId: string | null
): Promise<RecruiterSummaryResult> {
  const supabase = getPooledSupabaseClient();
  const sourceData = await loadSourceData(candidateId, jobPostingId);
  const fp = fingerprint(sourceData);

  let cachedQuery = supabase
    .from("candidate_role_summaries")
    .select("id, summary, source_fingerprint")
    .eq("candidate_id", candidateId);
  cachedQuery = jobPostingId
    ? cachedQuery.eq("job_posting_id", jobPostingId)
    : cachedQuery.is("job_posting_id", null);
  const { data: cached } = await cachedQuery.maybeSingle();

  if (cached && cached.source_fingerprint === fp && cached.summary) {
    return { summary: cached.summary as RecruiterSummary, source: "cached" };
  }

  let generated: RecruiterSummary | null = null;
  try {
    generated = await generateWithAI(sourceData);
  } catch (err) {
    console.error("[recruiterSummary] generation failed:", err);
  }
  if (!generated) {
    // Keep serving a stale cached summary over nothing.
    if (cached?.summary) {
      return { summary: cached.summary as RecruiterSummary, source: "cached" };
    }
    return { summary: null, source: "pending" };
  }

  const upsertRow = {
    candidate_id: candidateId,
    job_posting_id: jobPostingId,
    summary: generated,
    model: SUMMARY_MODEL,
    source_fingerprint: fp,
    generated_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  if (cached?.id) {
    await supabase
      .from("candidate_role_summaries")
      .update(upsertRow)
      .eq("id", cached.id);
  } else {
    await supabase.from("candidate_role_summaries").insert(upsertRow);
  }

  return { summary: generated, source: "generated" };
}
