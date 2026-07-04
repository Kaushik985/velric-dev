/**
 * Small presentational atoms for the recruiter dashboard v2 (light theme,
 * Velric Recruiter Dashboard v2 spec): initials avatar, skill chips, score
 * cell with color bands + bar, status pill.
 */

import { CandidateStatus, STATUS_LABELS } from "@/lib/status/stateMachine";
import { scoreBand } from "@/utils/candidateRowUtils";

/* Deterministic avatar background from the candidate's name. */
const AVATAR_COLORS = [
  "#7C3AED",
  "#2563EB",
  "#0D9488",
  "#D97706",
  "#DC2626",
  "#DB2777",
  "#059669",
  "#4F46E5",
];

export function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function InitialsAvatar({
  name,
  size = 30,
}: {
  name: string;
  size?: number;
}) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{
        backgroundColor: avatarColor(name),
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.38)),
      }}
    >
      {initials(name) || "?"}
    </span>
  );
}

export function SkillChips({ skills, max = 3 }: { skills: string[]; max?: number }) {
  if (skills.length === 0) {
    return <span className="text-xs text-ink-faint">—</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.slice(0, max).map((skill) => (
        <span
          key={skill}
          className="rounded-pill border border-line bg-page px-2 py-0.5 font-mono text-[10px] text-ink-soft"
        >
          {skill}
        </span>
      ))}
      {skills.length > max && (
        <span className="rounded-pill border border-line bg-page px-2 py-0.5 text-[10px] text-ink-faint">
          +{skills.length - max}
        </span>
      )}
    </div>
  );
}

const BAND_TEXT: Record<ReturnType<typeof scoreBand>, string> = {
  high: "text-success",
  mid: "text-warn",
  low: "text-danger",
};

const BAND_BG: Record<ReturnType<typeof scoreBand>, string> = {
  high: "bg-success",
  mid: "bg-warn",
  low: "bg-danger",
};

export function scoreTextClass(displayScore: number): string {
  return BAND_TEXT[scoreBand(displayScore)];
}

/** Spec score cell: color-coded number + 32px bar. */
export function ScoreCell({ score }: { score: number }) {
  const band = scoreBand(score);
  return (
    <div className="flex items-center gap-2">
      <span className={`text-sm font-semibold tabular-nums ${BAND_TEXT[band]}`}>
        {score}
      </span>
      <span className="h-1.5 w-8 overflow-hidden rounded-full bg-line">
        <span
          className={`block h-full rounded-full ${BAND_BG[band]}`}
          style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
        />
      </span>
    </div>
  );
}

const STATUS_PILL_CLASSES: Record<CandidateStatus, string> = {
  new_applicant: "bg-purple-pale text-purple-primary",
  under_review: "bg-purple-pale text-purple-primary",
  mission_assigned: "bg-page text-ink-soft border border-line",
  mission_completed: "bg-page text-ink-soft border border-line",
  moved_to_interview: "bg-success/10 text-success",
  offer: "bg-success/10 text-success",
  rejected: "bg-danger/10 text-danger",
};

export function StatusPill({ status }: { status: CandidateStatus }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-pill px-2.5 py-0.5 text-xs font-medium ${STATUS_PILL_CLASSES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-faint">
        {title}
      </h3>
      {children}
    </div>
  );
}
