import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, MapPin, Plane, Calendar, Briefcase } from "lucide-react";
import { GradientButton } from "@/components/v2/ui/gradient-button";
import { LocationSearchInput, type LocationValue } from "@/components/ui/LocationSearchInput";

export interface HiringConstraints {
  location?: string[];
  visaSponsorshipAllowed: boolean;
  relocationRequired: boolean;
  preferredTimezone?: string;
  currentCountry?: string;
  currentState?: string;
  currentCity?: string;
  currentRegion?: string;
  relocationOpenness?: "yes" | "no" | "within_country" | "internationally";
  sponsorshipRelocationOptions?: string[];
  workPreference?: "on_site" | "hybrid" | "remote" | "open_to_all";
}

/** Compare API-relevant fields of constraints (for "no changes" detection) */
function constraintsEqual(a: HiringConstraints | null, b: HiringConstraints | null): boolean {
  if (a === b) return true;
  if (!a || !b) return !a && !b;
  const locA = (a.location && a.location[0]) || "";
  const locB = (b.location && b.location[0]) || "";
  return (
    locA === locB &&
    a.relocationRequired === b.relocationRequired &&
    a.visaSponsorshipAllowed === b.visaSponsorshipAllowed &&
    (a.preferredTimezone || "") === (b.preferredTimezone || "") &&
    (a.relocationOpenness || "") === (b.relocationOpenness || "") &&
    (a.workPreference || "") === (b.workPreference || "")
  );
}

/** True when constraints are default/empty (no location, no relocation, no timezone, no work preference) */
function isDefaultConstraints(c: HiringConstraints): boolean {
  const hasLocation = c.location && c.location.length > 0;
  const hasWorkPreference = !!(c.workPreference && c.workPreference.trim());
  return !hasLocation && !c.relocationRequired && !(c.preferredTimezone ?? "").trim() && !hasWorkPreference;
}

interface HiringConstraintsModalProps {
  isOpen: boolean;
  onSave: (constraints: HiringConstraints | null) => void;
  onClose: () => void;
  onReset?: () => void;
  initialConstraints: HiringConstraints | null;
}

const YES_NO_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const RELOCATION_OPTIONS = [
  { value: "within_country", label: "Yes, within country" },
  { value: "internationally", label: "Yes, internationally" },
  { value: "no", label: "No" },
] as const;

const WORK_PREFERENCE_OPTIONS = [
  { value: "on_site", label: "On-site" },
  { value: "hybrid", label: "Hybrid" },
  { value: "remote", label: "Remote" },
  { value: "open_to_all", label: "Open to all" },
] as const;

const SPONSORSHIP_PROVIDING_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const COMMON_TIMEZONES = [
  "UTC",
  "EST (UTC-5)",
  "PST (UTC-8)",
  "CST (UTC-6)",
  "GMT (UTC+0)",
  "CET (UTC+1)",
  "IST (UTC+5:30)",
  "JST (UTC+9)",
  "AEST (UTC+10)",
];

function parseSavedConstraints(saved: HiringConstraints | null) {
  if (!saved) return {};
  const rel = saved.relocationOpenness;
  const relocationOpenness = (rel === "within_country" || rel === "internationally" || rel === "no")
    ? rel
    : (saved.relocationRequired ? "yes" : "no");
  const providingSponsorship = saved.visaSponsorshipAllowed === true;
  return {
    currentCountry: saved.currentCountry ?? "",
    currentState: saved.currentState ?? "",
    currentCity: saved.currentCity ?? "",
    relocationOpenness: relocationOpenness === "yes" ? "within_country" : relocationOpenness === "no" ? "no" : relocationOpenness,
    providingSponsorship,
    workPreference: saved.workPreference ?? "",
  };
}

export default function HiringConstraintsModal({
  isOpen,
  onSave,
  onClose,
  onReset,
  initialConstraints,
}: HiringConstraintsModalProps) {
  const [currentCountry, setCurrentCountry] = useState("");
  const [currentState, setCurrentState] = useState("");
  const [currentCity, setCurrentCity] = useState("");
  const [relocationOpenness, setRelocationOpenness] = useState<"within_country" | "internationally" | "no">("no");
  const [providingSponsorship, setProvidingSponsorship] = useState(false);
  const [workPreference, setWorkPreference] = useState<string>("");
  const [preferredTimezone, setPreferredTimezone] = useState("");
  const wasOpenRef = useRef(false);

  // When modal opens, seed state from sessionStorage (preferred) or initialConstraints so preset values show immediately and Save works.
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;
    const savedRaw = sessionStorage.getItem("recruiter_hiring_constraints");
    const source = savedRaw
      ? (() => {
          try {
            return JSON.parse(savedRaw) as HiringConstraints;
          } catch {
            return null;
          }
        })()
      : initialConstraints;
    if (source) {
      const parsed = parseSavedConstraints(source);
      setCurrentCountry(parsed.currentCountry ?? "");
      setCurrentState(parsed.currentState ?? "");
      setCurrentCity(parsed.currentCity ?? "");
      setRelocationOpenness((parsed.relocationOpenness as "within_country" | "internationally" | "no") ?? "no");
      setProvidingSponsorship(parsed.providingSponsorship ?? false);
      setWorkPreference(parsed.workPreference ?? "");
      setPreferredTimezone(source.preferredTimezone ?? "");
    }
  }, [isOpen, initialConstraints]);

  const sponsorshipDisabled = relocationOpenness === "no";
  const locationParts = [currentCity, currentState, currentCountry].filter(Boolean);
  const currentRegion = locationParts.length > 0 ? locationParts.join(", ") : "";

  const locationValue: LocationValue = {
    country: currentCountry,
    state: currentState,
    city: currentCity,
  };

  const handleLocationChange = (v: LocationValue) => {
    setCurrentCountry(v.country);
    setCurrentState(v.state);
    setCurrentCity(v.city);
  };

  const resetSelection = () => {
    setCurrentCountry("");
    setCurrentState("");
    setCurrentCity("");
    setRelocationOpenness("no");
    setProvidingSponsorship(false);
    setWorkPreference("");
    setPreferredTimezone("");
  };

  const hasAnyConstraintValues = !!(
    currentCountry ||
    currentState ||
    currentCity ||
    relocationOpenness !== "no" ||
    workPreference ||
    preferredTimezone
  );

  const handleReset = () => {
    if (hasAnyConstraintValues) {
      resetSelection();
      onReset?.();
    } else {
      onClose();
    }
  };

  const handleSave = () => {
    const sponsorshipRelocationOptions = relocationOpenness === "no" ? ["not_required"] : (providingSponsorship ? [] : ["not_required"]);
    const finalConstraints: HiringConstraints = {
      location: currentRegion ? [currentRegion] : undefined,
      relocationRequired: relocationOpenness !== "no",
      visaSponsorshipAllowed: relocationOpenness === "no" ? true : providingSponsorship,
      preferredTimezone: preferredTimezone || undefined,
      currentCountry: currentCountry || undefined,
      currentState: currentState || undefined,
      currentCity: currentCity || undefined,
      currentRegion: currentRegion || undefined,
      relocationOpenness,
      sponsorshipRelocationOptions,
      workPreference: workPreference || undefined,
    };

    // No changes: only close popup, do not call API or update storage
    if (constraintsEqual(initialConstraints, finalConstraints)) {
      onClose();
      return;
    }

    // Form was cleared to default: only close, do not overwrite saved constraints
    if (isDefaultConstraints(finalConstraints)) {
      onClose();
      return;
    }

    // Something changed: persist and notify parent so candidates API is called with new constraints
    sessionStorage.setItem("recruiter_hiring_constraints", JSON.stringify(finalConstraints));
    onSave(finalConstraints);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[200]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 z-[201] flex items-center justify-center p-4 pointer-events-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-[#6A0DAD]/30 bg-[#1C1C1E] backdrop-blur-sm pointer-events-auto">
              <div className="sticky top-0 z-10 flex items-center justify-between p-6 border-b border-[#6A0DAD]/30 bg-[#1C1C1E]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#9333EA]">
                    <Briefcase className="w-5 h-5 text-white" />
                  </div>
                  <h2 className="text-2xl font-[400] text-white">Hiring Constraints</h2>
                </div>
                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-white transition-colors shrink-0 p-1 rounded hover:bg-white/5"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                <p className="text-white/70 text-sm">
                  Set your hiring preferences to see compatibility badges on candidate profiles. Same structure as candidate logistics.
                </p>

                {/* Preferred location - single searchable input */}
                <div>
                  <label className="text-sm font-semibold text-white mb-3 flex items-center">
                    <MapPin className="w-4 h-4 mr-2 text-purple-400" />
                    Preferred location (role / candidates)
                  </label>
                  <p className="text-sm text-white/60 mb-3">Search by city, state, or country — select the full location.</p>
                  <LocationSearchInput
                    value={locationValue}
                    onChange={handleLocationChange}
                    placeholder="Search by city, state, or country (e.g. New York, Texas, USA)"
                    label="City, State & Country"
                  />
                </div>

                {/* Relocation */}
                <div>
                  <label className="text-sm font-semibold text-white mb-3 flex items-center">
                    <Plane className="w-4 h-4 mr-2 text-purple-400" />
                    Does this role require the candidate to relocate?
                  </label>
                  <div className="space-y-2">
                    {RELOCATION_OPTIONS.map((opt) => (
                      <label key={opt.value} className="flex items-center gap-3 p-3 rounded-lg border bg-white/5 border-white/10 hover:bg-white/10 cursor-pointer transition-all">
                        <input
                          type="radio"
                          name="relocationOpenness"
                          value={opt.value}
                          checked={relocationOpenness === opt.value}
                          onChange={() => {
                            setRelocationOpenness(opt.value as "within_country" | "internationally" | "no");
                            if (opt.value === "no") setProvidingSponsorship(false);
                          }}
                          className="w-4 h-4 text-purple-400 focus:ring-purple-400"
                        />
                        <span className="text-white/80">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Sponsorship */}
                <div className={sponsorshipDisabled ? "opacity-75" : ""}>
                  <label className="text-sm font-semibold text-white mb-3">
                    Will you require employer sponsorship for this role (now or in the future)?
                  </label>
                  {relocationOpenness === "no" && (
                    <p className="text-sm text-white/60 mb-2">Not applicable when relocation is not required.</p>
                  )}
                  <div className="space-y-2">
                    {SPONSORSHIP_PROVIDING_OPTIONS.map((opt) => (
                      <label
                        key={opt.value}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          sponsorshipDisabled ? "bg-white/5 border-white/10 opacity-60" : "bg-white/5 border-white/10 hover:bg-white/10"
                        }`}
                      >
                        <input
                          type="radio"
                          name="providingSponsorship"
                          checked={(opt.value === "yes" && providingSponsorship) || (opt.value === "no" && !providingSponsorship)}
                          onChange={() => {
                            if (sponsorshipDisabled) return;
                            setProvidingSponsorship(opt.value === "yes");
                          }}
                          disabled={sponsorshipDisabled}
                          className="w-4 h-4 text-purple-400 focus:ring-purple-500"
                        />
                        <span className="text-white">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Work Preference */}
                <div>
                  <label className="text-sm font-semibold text-white mb-3 flex items-center">
                    <Briefcase className="w-4 h-4 mr-2 text-purple-400" />
                    What type of work is this role?
                  </label>
                  <div className="space-y-2">
                    {WORK_PREFERENCE_OPTIONS.map((opt) => (
                      <label
                        key={opt.value}
                        className="flex items-center gap-3 p-3 rounded-lg border bg-white/5 border-white/10 hover:bg-white/10 cursor-pointer transition-all"
                      >
                        <input
                          type="radio"
                          name="workPreference"
                          value={opt.value}
                          checked={workPreference === opt.value}
                          onChange={() => setWorkPreference(opt.value)}
                          className="w-4 h-4 text-purple-400 focus:ring-purple-500"
                        />
                        <span className="text-white">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Preferred Timezone (optional) */}
                <div>
                  <label className="text-sm font-semibold text-white mb-3 flex items-center">
                    <Calendar className="w-4 h-4 mr-2 text-purple-400" />
                    Preferred Timezone (Optional)
                  </label>
                  <select
                    value={preferredTimezone}
                    onChange={(e) => setPreferredTimezone(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="" className="bg-[#1C1C1E]">Any timezone</option>
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz} className="bg-[#1C1C1E]">{tz}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                  <button
                    onClick={handleReset}
                    className="px-6 py-2 rounded-lg font-medium text-white/60 hover:text-white transition-colors"
                  >
                    Reset
                  </button>
                  <button
                    onClick={onClose}
                    className="px-6 py-2 rounded-lg font-medium text-white/60 hover:text-white transition-colors"
                  >
                    Skip
                  </button>
                  <GradientButton type="button" onClick={handleSave} className="px-6">
                    Save & Continue
                  </GradientButton>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
