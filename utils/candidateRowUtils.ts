/**
 * Pure helpers shared by the recruiter roles API and the dashboard UI:
 * top-skill extraction from the loosely-shaped parsed resume JSON, and the
 * 0–10 → 0–100 display-score conversion with the spec's color bands.
 */

/**
 * The resume parser (gpt-4o-mini, free-form JSON) returns `skills` in whatever
 * shape the model picked: string[], {name|skill|title}[], or an object of
 * category → skill arrays. Extract up to `max` flat skill names defensively.
 * Falls back to survey strength_areas when the resume yields nothing.
 */
export function extractTopSkills(
  resumeJson: unknown,
  fallback: string[] | null | undefined,
  max = 3
): string[] {
  const out: string[] = [];

  const push = (value: unknown) => {
    if (out.length >= max) return;
    if (typeof value === "string") {
      const v = value.trim();
      if (v && v.length <= 40 && !out.includes(v)) out.push(v);
      return;
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const obj = value as Record<string, unknown>;
      push(obj.name ?? obj.skill ?? obj.title);
    }
  };

  const collect = (skills: unknown) => {
    if (Array.isArray(skills)) {
      for (const s of skills) push(s);
    } else if (skills && typeof skills === "object") {
      for (const group of Object.values(skills as Record<string, unknown>)) {
        if (out.length >= max) break;
        if (Array.isArray(group)) for (const s of group) push(s);
        else push(group);
      }
    }
  };

  let parsed: unknown = resumeJson;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      parsed = null;
    }
  }
  if (parsed && typeof parsed === "object") {
    collect((parsed as Record<string, unknown>).skills);
  }

  if (out.length < max && Array.isArray(fallback)) {
    for (const s of fallback) {
      if (out.length >= max) break;
      push(s);
    }
  }
  return out;
}

/** Canonical 0–10 score → 0–100 display score. */
export function toDisplayScore(scoreRaw: number | null | undefined): number {
  if (scoreRaw == null || Number.isNaN(Number(scoreRaw))) return 0;
  return Math.round(Math.min(10, Math.max(0, Number(scoreRaw))) * 10);
}

export type ScoreBand = "high" | "mid" | "low";

/** Spec color bands: green >= 85, yellow 70–84, red < 70 (display scale). */
export function scoreBand(displayScore: number): ScoreBand {
  if (displayScore >= 85) return "high";
  if (displayScore >= 70) return "mid";
  return "low";
}
