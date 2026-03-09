/**
 * Normalize search criteria from a prompt (or any source) to exact survey/DB values.
 * Uses canonical options from survey form so filters match candidate data.
 * Used by: search-candidates API after AI extraction, and anywhere we need
 * prompt → structured filters that align with survey_responses and FE filters.
 */

import {
  INDUSTRIES,
  EDUCATION_LEVELS,
  VALID_STRENGTHS,
  VALID_LEARNING_PREFERENCES,
} from "@/data/surveyConstants";
import { getIndustryOptions } from "@/utils/surveyValidation";

/** Joining availability: exact values stored/displayed in survey and API */
const JOINING_AVAILABILITY_OPTIONS = [
  "Immediately",
  "2 Weeks",
  "1 Month",
  "2+ Months",
];

/** Learning preference: DB may store ids (trial-error, reading, both) or display labels */
const LEARNING_PREFERENCE_DISPLAY: Record<string, string> = {
  "trial-error": "Trial & Error Projects",
  reading: "Reading & Study",
  both: "Balanced Approach",
};
const LEARNING_PREFERENCE_VALUES = [
  ...Object.keys(LEARNING_PREFERENCE_DISPLAY),
  ...Object.values(LEARNING_PREFERENCE_DISPLAY),
];

/** Level/seniority in survey_responses.level (candidates API uses these) */
const LEVEL_OPTIONS = ["Developing", "Proficient", "Expert"];

/** All mission_focus options (flat) for matching */
function getAllMissionFocusOptions(): string[] {
  const set = new Set<string>();
  for (const ind of INDUSTRIES) {
    getIndustryOptions(ind).forEach((o) => set.add(o));
  }
  return Array.from(set);
}

/** Simple similarity: 0–1, based on includes and normalized match */
function similarity(a: string, b: string): number {
  const x = a.toLowerCase().trim();
  const y = b.toLowerCase().trim();
  if (x === y) return 1;
  if (y.includes(x) || x.includes(y)) return 0.85;
  const longer = x.length > y.length ? x : y;
  const shorter = x.length > y.length ? y : x;
  let matches = 0;
  for (let i = 0; i < shorter.length; i++) {
    if (longer.includes(shorter[i])) matches++;
  }
  return matches / (longer.length || 1);
}

/** Pick best match from options (threshold 0.5). Returns exact option or null. */
function bestMatch(value: string, options: string[], threshold = 0.5): string | null {
  if (!value || typeof value !== "string" || !value.trim()) return null;
  const v = value.trim();
  let best: string | null = null;
  let bestScore = threshold;
  for (const opt of options) {
    const score = similarity(v, opt);
    if (score > bestScore) {
      bestScore = score;
      best = opt;
    }
  }
  return best;
}

/** Normalize each item in an array to the best matching option; dedupe and preserve order. */
function normalizeArray(
  values: string[] | null | undefined,
  options: string[],
  threshold = 0.5
): string[] {
  if (!Array.isArray(values) || values.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const s = typeof v === "string" ? v.trim() : String(v).trim();
    if (!s) continue;
    const match = bestMatch(s, options, threshold);
    if (match && !seen.has(match)) {
      seen.add(match);
      out.push(match);
    }
  }
  return out;
}

/** Normalize joining_availability (e.g. "2 weeks" → "2 Weeks"). */
function normalizeJoiningAvailability(value: string | null | undefined): string | null {
  if (!value || typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  if (v === "immediately") return "Immediately";
  if (v === "2 weeks" || v === "2 week") return "2 Weeks";
  if (v === "1 month") return "1 Month";
  if (v.includes("2+") || v === "2+ months" || v === "2+ month") return "2+ Months";
  const match = bestMatch(value, JOINING_AVAILABILITY_OPTIONS, 0.5);
  return match;
}

/** Normalize learning_preference to display form (DB may store id or display). */
function normalizeLearningPreference(value: string | null | undefined): string | null {
  if (!value || typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  if (LEARNING_PREFERENCE_DISPLAY[v as keyof typeof LEARNING_PREFERENCE_DISPLAY])
    return LEARNING_PREFERENCE_DISPLAY[v as keyof typeof LEARNING_PREFERENCE_DISPLAY];
  const match = bestMatch(value, LEARNING_PREFERENCE_VALUES, 0.5);
  if (match && LEARNING_PREFERENCE_DISPLAY[match]) return LEARNING_PREFERENCE_DISPLAY[match];
  return match; // might already be display label
}

export interface RawSearchCriteria {
  name?: string | null;
  email?: string | null;
  industries?: string[] | null;
  mission_focus?: string[] | null;
  mission_subareas?: string[] | null;
  strength_areas?: string[] | null;
  skills?: string[] | null;
  keywords?: string[] | null;
  experience_level?: string | null;
  education_level?: string | null;
  learning_preference?: string | null;
  joining_availability?: string | null;
  min_velric_score?: number | null;
  min_missions_completed?: number | null;
  search_text?: string | null;
}

/**
 * Normalized criteria: only keys/values that match survey form and DB.
 * Use this for filtering so results match recruiter intent.
 */
export interface NormalizedSearchCriteria {
  name?: string;
  email?: string;
  industries?: string[];
  mission_focus?: string[];
  mission_subareas?: string[];
  strength_areas?: string[];
  skills?: string[];
  keywords?: string[];
  experience_level?: string;
  education_level?: string;
  learning_preference?: string;
  joining_availability?: string;
  min_velric_score?: number;
  min_missions_completed?: number;
  search_text?: string;
}

const ALL_MISSION_FOCUS = getAllMissionFocusOptions();

/**
 * Convert raw criteria (e.g. from AI extraction) into exact survey/DB values.
 * Keeps name, email, min_velric_score, min_missions_completed, skills, keywords, search_text
 * as-is (or lightly normalized). Maps industries, mission_focus, strength_areas,
 * education_level, joining_availability, learning_preference to canonical options.
 */
export function normalizeSearchCriteria(
  raw: RawSearchCriteria | null | undefined
): NormalizedSearchCriteria {
  const out: NormalizedSearchCriteria = {};
  if (!raw || typeof raw !== "object") return out;

  if (raw.name && typeof raw.name === "string" && raw.name.trim())
    out.name = raw.name.trim();
  if (raw.email && typeof raw.email === "string" && raw.email.trim())
    out.email = raw.email.trim();

  const industries = normalizeArray(raw.industries, INDUSTRIES, 0.5);
  if (industries.length > 0) out.industries = industries;

  const missionFocus = normalizeArray(raw.mission_focus, ALL_MISSION_FOCUS, 0.5);
  if (missionFocus.length > 0) out.mission_focus = missionFocus;

  const strengthAreas = normalizeArray(raw.strength_areas, VALID_STRENGTHS, 0.5);
  if (strengthAreas.length > 0) out.strength_areas = strengthAreas;

  if (raw.education_level) {
    const edu = bestMatch(String(raw.education_level), EDUCATION_LEVELS, 0.5);
    if (edu) out.education_level = edu;
  }

  const joining = normalizeJoiningAvailability(raw.joining_availability);
  if (joining) out.joining_availability = joining;

  const learning = normalizeLearningPreference(raw.learning_preference);
  if (learning) out.learning_preference = learning;

  if (Array.isArray(raw.mission_subareas) && raw.mission_subareas.length > 0)
    out.mission_subareas = raw.mission_subareas.filter((s) => typeof s === "string" && s.trim()).map((s) => s.trim());
  if (Array.isArray(raw.skills) && raw.skills.length > 0)
    out.skills = raw.skills.filter((s) => typeof s === "string" && s.trim()).map((s) => s.trim());
  if (Array.isArray(raw.keywords) && raw.keywords.length > 0)
    out.keywords = raw.keywords.filter((s) => typeof s === "string" && s.trim()).map((s) => s.trim());

  if (raw.experience_level && typeof raw.experience_level === "string" && raw.experience_level.trim())
    out.experience_level = raw.experience_level.trim();

  if (typeof raw.min_velric_score === "number" && !isNaN(raw.min_velric_score))
    out.min_velric_score = Math.max(0, Math.min(10, raw.min_velric_score));
  if (typeof raw.min_missions_completed === "number" && !isNaN(raw.min_missions_completed) && raw.min_missions_completed >= 0)
    out.min_missions_completed = raw.min_missions_completed;

  if (raw.search_text && typeof raw.search_text === "string" && raw.search_text.trim())
    out.search_text = raw.search_text.trim();

  return out;
}
