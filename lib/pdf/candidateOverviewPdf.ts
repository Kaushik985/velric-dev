/**
 * Server-side candidate-overview PDF (P0 §3), built with jsPDF (existing dep,
 * same idioms as lib/profile/pdfGenerator.ts). Runs in Node API routes via
 * doc.output("arraybuffer") — no puppeteer/chromium, safe on serverless.
 *
 * Content: identity + role header, status, score cards, top skills, AI
 * recruiter summary (strengths / concerns / suggested questions / role fit),
 * parsed resume data, mission history.
 */

import jsPDF from "jspdf";
import type { CandidateOverview } from "./candidateOverviewData";

type RGB = [number, number, number];

const PAGE = { w: 210, h: 297, m: 16 };

const COLORS = {
  primary: [17, 24, 39] as RGB, // #111827
  secondary: [71, 85, 105] as RGB,
  muted: [107, 114, 128] as RGB, // #6B7280
  accent: [124, 58, 237] as RGB, // #7C3AED — Velric purple
  border: [229, 231, 235] as RGB, // #E5E7EB
  success: [16, 185, 129] as RGB, // #10B981
  warning: [245, 158, 11] as RGB, // #F59E0B
  danger: [239, 68, 68] as RGB, // #EF4444
};

const FONT = { title: 20, subtitle: 12, section: 11, body: 10, small: 9 };

function scoreColor(displayScore: number): RGB {
  if (displayScore >= 85) return COLORS.success;
  if (displayScore >= 70) return COLORS.warning;
  return COLORS.danger;
}

export function buildCandidateOverviewPdf(data: CandidateOverview): Uint8Array {
  const pdf = new jsPDF("p", "mm", "a4");
  let y = PAGE.m;
  const width = PAGE.w - PAGE.m * 2;

  const setColor = (c: RGB) => pdf.setTextColor(c[0], c[1], c[2]);

  const pageBreak = (h = 10) => {
    if (y + h > PAGE.h - PAGE.m) {
      pdf.addPage();
      y = PAGE.m;
    }
  };

  const section = (title: string) => {
    pageBreak(20);
    y += 6;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(FONT.section);
    setColor(COLORS.primary);
    pdf.text(title.toUpperCase(), PAGE.m, y);
    y += 2;
    pdf.setDrawColor(COLORS.accent[0], COLORS.accent[1], COLORS.accent[2]);
    pdf.setLineWidth(0.4);
    pdf.line(PAGE.m, y, PAGE.w - PAGE.m, y);
    pdf.setLineWidth(0.2);
    y += 6;
  };

  const text = (t: string | null | undefined, opts?: { bold?: boolean; color?: RGB; size?: number }) => {
    if (!t) return;
    pdf.setFont("helvetica", opts?.bold ? "bold" : "normal");
    pdf.setFontSize(opts?.size ?? FONT.body);
    setColor(opts?.color ?? COLORS.secondary);
    const lines = pdf.splitTextToSize(t, width);
    lines.forEach((l: string) => {
      pageBreak(6);
      pdf.text(l, PAGE.m, y);
      y += 5;
    });
  };

  const bullet = (t: string) => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(FONT.body);
    setColor(COLORS.secondary);
    const lines = pdf.splitTextToSize(t, width - 6);
    lines.forEach((l: string, i: number) => {
      pageBreak(6);
      if (i === 0) pdf.text("•", PAGE.m, y);
      pdf.text(l, PAGE.m + 5, y);
      y += 5;
    });
  };

  const keyValue = (key: string, value: string | null | undefined) => {
    if (value == null || value === "") return;
    pageBreak(6);
    pdf.setFontSize(FONT.body);
    setColor(COLORS.secondary);
    pdf.setFont("helvetica", "bold");
    pdf.text(`${key}: `, PAGE.m, y);
    const keyW = pdf.getTextWidth(`${key}: `);
    pdf.setFont("helvetica", "normal");
    const valueLines = pdf.splitTextToSize(String(value), width - keyW);
    valueLines.forEach((l: string, i: number) => {
      pdf.text(l, PAGE.m + (i === 0 ? keyW : 0), y);
      y += 5;
    });
  };

  /* ===================== HEADER ===================== */

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(FONT.title);
  setColor(COLORS.primary);
  pdf.text(data.candidate.name, PAGE.m, y);
  y += 8;

  if (data.role.jobTitle) {
    pdf.setFontSize(FONT.subtitle);
    setColor(COLORS.accent);
    pdf.text(
      `${data.role.jobTitle}${data.role.department ? ` — ${data.role.department}` : ""}`,
      PAGE.m,
      y
    );
    y += 6;
  }

  pdf.setFontSize(FONT.small);
  setColor(COLORS.muted);
  const meta = [
    data.candidate.email,
    data.status.label ? `Status: ${data.status.label}` : null,
    `Generated ${new Date(data.generatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} via Velric`,
  ]
    .filter(Boolean)
    .join("   |   ");
  pdf.text(meta, PAGE.m, y);
  y += 4;

  /* ===================== SCORES ===================== */

  section("Velric Performance");
  pageBreak(16);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  const sc = scoreColor(data.scores.velricScore);
  pdf.setTextColor(sc[0], sc[1], sc[2]);
  pdf.text(`${data.scores.velricScore}`, PAGE.m, y + 6);
  const scoreW = pdf.getTextWidth(`${data.scores.velricScore}`);
  pdf.setFontSize(FONT.small);
  setColor(COLORS.muted);
  pdf.text("/ 100 Velric Score", PAGE.m + scoreW + 2, y + 6);
  pdf.text(
    `${data.scores.missionsCompleted} mission${data.scores.missionsCompleted === 1 ? "" : "s"} completed`,
    PAGE.m + 70,
    y + 6
  );
  y += 12;

  if (data.topSkills.length > 0) {
    keyValue("Top skills", data.topSkills.join(", "));
  }

  /* ===================== AI SUMMARY ===================== */

  section("AI Recruiter Summary");
  if (data.aiSummary) {
    text(data.aiSummary.overview);
    if (data.aiSummary.role_fit) {
      y += 2;
      keyValue("Role fit", data.aiSummary.role_fit);
    }
    if (data.aiSummary.strengths.length > 0) {
      y += 2;
      text("Strengths", { bold: true, color: COLORS.primary });
      data.aiSummary.strengths.forEach(bullet);
    }
    if (data.aiSummary.concerns.length > 0) {
      y += 2;
      text("Areas to probe", { bold: true, color: COLORS.primary });
      data.aiSummary.concerns.forEach(bullet);
    }
    if (data.aiSummary.suggested_questions.length > 0) {
      y += 2;
      text("Suggested interview questions", { bold: true, color: COLORS.primary });
      data.aiSummary.suggested_questions.forEach((q, i) => bullet(`${i + 1}. ${q}`));
    }
  } else {
    text(
      data.aiSummaryPending
        ? "AI summary is being generated — re-download shortly."
        : "No AI summary available for this candidate yet."
    );
  }

  /* ===================== RESUME ===================== */

  section("Resume");
  const resume = parseResume(data.resumeJson);
  if (resume) {
    if (resume.summary) text(resume.summary);
    if (resume.skills.length > 0) keyValue("Skills", resume.skills.join(", "));

    if (resume.experience.length > 0) {
      y += 2;
      text("Experience", { bold: true, color: COLORS.primary });
      resume.experience.forEach((e) => bullet(e));
    }
    if (resume.education.length > 0) {
      y += 2;
      text("Education", { bold: true, color: COLORS.primary });
      resume.education.forEach((e) => bullet(e));
    }
  } else if (data.experienceSummary) {
    text(data.experienceSummary);
  } else {
    text("No parsed resume on file.");
  }

  /* ===================== MISSION HISTORY ===================== */

  section("Mission History");
  if (data.missionHistory.length === 0) {
    text("No completed missions yet.");
  } else {
    data.missionHistory.slice(0, 12).forEach((m) => {
      const when = m.completedAt
        ? new Date(m.completedAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })
        : "—";
      const score =
        m.score != null
          ? `${Number(m.score).toFixed(1)}/10${m.letterGrade ? ` (${m.letterGrade})` : ""}`
          : "ungraded";
      bullet(`${m.title} — ${score} — ${when}`);
    });
  }

  return new Uint8Array(pdf.output("arraybuffer"));
}

/* ---------------------------------------------------------------------------
 * Defensive flattening of the loosely-shaped parsed resume JSON.
 * ------------------------------------------------------------------------- */

interface FlatResume {
  summary: string | null;
  skills: string[];
  experience: string[];
  education: string[];
}

function parseResume(resumeJson: unknown): FlatResume | null {
  let parsed: any = resumeJson;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object") return null;

  const flattenEntry = (e: any): string => {
    if (typeof e === "string") return e;
    if (e && typeof e === "object") {
      const parts = [
        e.title ?? e.role ?? e.position ?? e.degree ?? e.field,
        e.company ?? e.organization ?? e.employer ?? e.institution ?? e.school,
        e.duration ?? e.dates ?? e.period ?? e.year ??
          [e.start_date ?? e.startDate, e.end_date ?? e.endDate].filter(Boolean).join(" – "),
        typeof e.description === "string" ? e.description.slice(0, 200) : null,
      ].filter((p) => typeof p === "string" && p.trim());
      return parts.join(" · ");
    }
    return "";
  };

  const toList = (v: any): string[] =>
    Array.isArray(v) ? v.map(flattenEntry).filter(Boolean) : [];

  const skills: string[] = [];
  const collectSkills = (v: any) => {
    if (Array.isArray(v)) {
      for (const s of v) {
        if (typeof s === "string" && s.trim()) skills.push(s.trim());
        else if (s && typeof s === "object") {
          const name = s.name ?? s.skill ?? s.title;
          if (typeof name === "string" && name.trim()) skills.push(name.trim());
        }
      }
    } else if (v && typeof v === "object") {
      Object.values(v).forEach(collectSkills);
    }
  };
  collectSkills(parsed.skills);

  return {
    summary: typeof parsed.summary === "string" ? parsed.summary : null,
    skills: skills.slice(0, 20),
    experience: toList(parsed.experience).slice(0, 10),
    education: toList(parsed.education).slice(0, 6),
  };
}
