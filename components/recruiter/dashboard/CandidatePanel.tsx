import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Download,
  MessageSquareQuote,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import {
  CandidateStatus,
  STATUS_LABELS,
  isTerminal,
  nextStatus,
} from "@/lib/status/stateMachine";
import type { CandidateRowData, RoleGroup } from "@/types/recruiterRoles";
import { useCandidatePanelData } from "@/hooks/useCandidatePanelData";
import { api } from "@/utils/apiClient";
import { InitialsAvatar, Section, StatusPill, scoreTextClass } from "./atoms";

interface CandidatePanelProps {
  candidate: CandidateRowData | null;
  role: RoleGroup | null;
  departmentName: string | null;
  /** Shortlist rank = 1-based index in the role's score-desc list. */
  shortlistRank: number | null;
  open: boolean;
  onClose: () => void;
  onChangeStatus: (
    candidate: CandidateRowData,
    role: RoleGroup,
    status: CandidateStatus
  ) => void;
}

/**
 * 500px slide-in candidate detail panel (spec §Slide-in Panel + product doc §2):
 * score cards row, top skills, AI summary, suggested interview questions,
 * mission score breakdown, full parsed resume, mission history, shortlist
 * rank. Footer: [advance status] [Download PDF] [Reject].
 */
export function CandidatePanel({
  candidate,
  role,
  departmentName,
  shortlistRank,
  open,
  onClose,
  onChangeStatus,
}: CandidatePanelProps) {
  const { overview, loading, error } = useCandidatePanelData(
    open && candidate ? candidate.id : null,
    role?.id ?? null
  );
  const [downloading, setDownloading] = useState(false);

  const status = candidate?.status;
  const forward = status ? nextStatus(status) : null;

  const resume = useMemo(() => flattenResume(overview?.resumeJson), [overview]);

  async function downloadPdf() {
    if (!candidate || downloading) return;
    setDownloading(true);
    try {
      const params = role?.id ? `?jobPostingId=${encodeURIComponent(role.id)}` : "";
      const response = await api.getRaw(
        `/api/recruiter/candidate-pdf/${candidate.id}${params}`
      );
      if (!response.ok) throw new Error(`PDF download failed (${response.status})`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Velric_Candidate_${candidate.name.replace(/[^a-zA-Z0-9_-]+/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("[CandidatePanel] PDF download failed:", err);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <AnimatePresence>
      {open && candidate && (
        <>
          {/* Overlay */}
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px]"
          />

          {/* Panel */}
          <motion.aside
            key="panel"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.2 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[500px] flex-col bg-white shadow-xl"
          >
            {/* Header */}
            <div className="border-b border-line p-5">
              <div className="flex items-start gap-3">
                <InitialsAvatar name={candidate.name} size={52} />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-lg font-semibold text-ink">
                    {candidate.name}
                  </h2>
                  <p className="text-sm text-ink-soft">
                    {role?.title}
                    {departmentName ? ` · ${departmentName}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-page hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              {/* Score cards row */}
              <div className="flex items-stretch gap-3">
                <div className="flex-1 rounded-card border border-line bg-page p-4">
                  <div className="text-xs font-medium text-ink-faint">Velric Score</div>
                  <div
                    className={`mt-1 text-3xl font-bold tabular-nums ${scoreTextClass(candidate.score)}`}
                  >
                    {candidate.score}
                    <span className="text-base font-medium text-ink-faint"> / 100</span>
                  </div>
                </div>
                <div className="flex-1 rounded-card border border-line bg-page p-4">
                  <div className="text-xs font-medium text-ink-faint">Status</div>
                  <div className="mt-2">
                    <StatusPill status={candidate.status} />
                  </div>
                  {shortlistRank != null && (
                    <div className="mt-2 text-xs text-ink-faint">
                      Shortlist rank #{shortlistRank}
                    </div>
                  )}
                </div>
              </div>

              {loading && (
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-20 animate-pulse rounded-card bg-page" />
                  ))}
                </div>
              )}
              {error && !loading && (
                <p className="rounded-card border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
                  {error}
                </p>
              )}

              {overview && !loading && (
                <>
                  {/* Top skills */}
                  <Section title="Top Skills">
                    <div className="flex flex-wrap gap-1.5">
                      {(overview.topSkills.length > 0
                        ? overview.topSkills
                        : candidate.topSkills
                      ).map((skill) => (
                        <span
                          key={skill}
                          className="rounded-pill bg-purple-pale px-2.5 py-1 text-xs font-medium text-purple-primary"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </Section>

                  {/* AI summary */}
                  <Section title="AI Summary">
                    {overview.aiSummary ? (
                      <p className="rounded-card border border-line bg-purple-bg p-3 text-[13px] leading-relaxed text-ink">
                        {overview.aiSummary.overview}
                      </p>
                    ) : (
                      <p className="rounded-card border border-line bg-page p-3 text-sm text-ink-faint">
                        {overview.aiSummaryPending
                          ? "AI summary is being generated — reopen shortly."
                          : "No AI summary available yet."}
                      </p>
                    )}
                  </Section>

                  {overview.aiSummary && overview.aiSummary.strengths.length > 0 && (
                    <Section title="Strengths">
                      <ul className="space-y-1.5">
                        {overview.aiSummary.strengths.map((item) => (
                          <li key={item} className="flex gap-2 text-sm text-ink">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </Section>
                  )}

                  {overview.aiSummary && overview.aiSummary.concerns.length > 0 && (
                    <Section title="Concerns">
                      <ul className="space-y-1.5">
                        {overview.aiSummary.concerns.map((item) => (
                          <li key={item} className="flex gap-2 text-sm text-ink">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </Section>
                  )}

                  {overview.aiSummary &&
                    overview.aiSummary.suggested_questions.length > 0 && (
                      <Section title="Suggested Interview Questions">
                        <ul className="space-y-2">
                          {overview.aiSummary.suggested_questions.map((q, i) => (
                            <li
                              key={q}
                              className="flex gap-2 rounded-card border border-line p-3 text-sm text-ink"
                            >
                              <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-purple-light" />
                              <span>
                                {i + 1}. {q}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </Section>
                    )}

                  {/* Resume */}
                  <Section title="Resume">
                    {resume ? (
                      <div className="space-y-3 rounded-card border border-line bg-page p-3 text-sm text-ink">
                        {resume.summary && <p>{resume.summary}</p>}
                        {resume.experience.length > 0 && (
                          <div>
                            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink-faint">
                              Experience
                            </div>
                            <ul className="list-disc space-y-1 pl-4 text-[13px]">
                              {resume.experience.map((e) => (
                                <li key={e}>{e}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {resume.education.length > 0 && (
                          <div>
                            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink-faint">
                              Education
                            </div>
                            <ul className="list-disc space-y-1 pl-4 text-[13px]">
                              {resume.education.map((e) => (
                                <li key={e}>{e}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="rounded-card border border-line bg-page p-3 text-sm text-ink-faint">
                        {overview.experienceSummary ?? "No parsed resume on file."}
                      </p>
                    )}
                  </Section>

                  {/* Mission history */}
                  <Section title="Mission History">
                    {overview.missionHistory.length === 0 ? (
                      <p className="rounded-card border border-line bg-page p-3 text-sm text-ink-faint">
                        No completed missions yet.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {overview.missionHistory.slice(0, 8).map((m, i) => (
                          <li
                            key={`${m.title}-${i}`}
                            className="flex items-center justify-between gap-3 rounded-card border border-line p-3 text-sm"
                          >
                            <span className="min-w-0 flex-1 truncate text-ink">
                              {m.title}
                            </span>
                            <span className="shrink-0 text-xs font-semibold tabular-nums text-ink-soft">
                              {m.score != null ? `${m.score.toFixed(1)}/10` : "—"}
                              {m.letterGrade ? ` (${m.letterGrade})` : ""}
                            </span>
                            <span className="shrink-0 text-xs text-ink-faint">
                              {m.completedAt
                                ? new Date(m.completedAt).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                  })
                                : "—"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Section>
                </>
              )}
            </div>

            {/* Footer — status actions per spec */}
            {role && status && (
              <div className="flex items-center gap-2 border-t border-line p-4">
                {forward && (
                  <button
                    type="button"
                    onClick={() => onChangeStatus(candidate, role, forward)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-purple-primary px-3 py-2.5 text-sm font-medium text-white transition-colors hover:bg-purple-light"
                  >
                    {forward === "offer" ? (
                      <Trophy className="h-4 w-4" />
                    ) : (
                      <CalendarCheck className="h-4 w-4" />
                    )}
                    Move to {STATUS_LABELS[forward]}
                  </button>
                )}
                <button
                  type="button"
                  onClick={downloadPdf}
                  disabled={downloading}
                  className="flex items-center justify-center gap-2 rounded-lg border border-line px-3 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:bg-page disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {downloading ? "Preparing…" : "Download PDF"}
                </button>
                {!isTerminal(status) && (
                  <button
                    type="button"
                    onClick={() => onChangeStatus(candidate, role, "rejected")}
                    className="flex items-center justify-center gap-2 rounded-lg border border-danger/30 px-3 py-2.5 text-sm font-medium text-danger transition-colors hover:bg-danger/10"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </button>
                )}
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/* Defensive flattening of the loosely-shaped parsed resume JSON (UI variant). */
function flattenResume(resumeJson: unknown): {
  summary: string | null;
  experience: string[];
  education: string[];
} | null {
  let parsed: any = resumeJson;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object") return null;

  const flatten = (e: any): string => {
    if (typeof e === "string") return e;
    if (e && typeof e === "object") {
      return [
        e.title ?? e.role ?? e.position ?? e.degree ?? e.field,
        e.company ?? e.organization ?? e.employer ?? e.institution ?? e.school,
        e.duration ?? e.dates ?? e.period ?? e.year,
      ]
        .filter((p) => typeof p === "string" && p.trim())
        .join(" · ");
    }
    return "";
  };
  const toList = (v: any): string[] =>
    Array.isArray(v) ? v.map(flatten).filter(Boolean) : [];

  const experience = toList(parsed.experience).slice(0, 6);
  const education = toList(parsed.education).slice(0, 4);
  const summary = typeof parsed.summary === "string" ? parsed.summary : null;

  if (!summary && experience.length === 0 && education.length === 0) return null;
  return { summary, experience, education };
}
