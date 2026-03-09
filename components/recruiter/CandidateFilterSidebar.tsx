import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronDown, ChevronUp, GraduationCap, Briefcase, Clock, AlertCircle, UserCheck } from "lucide-react";
import { useState } from "react";
import { EDUCATION_LEVELS, INDUSTRIES } from "@/data/surveyConstants";
import { getIndustryOptions, getIndustryForSkill } from "@/utils/surveyValidation";
import type { FilterState } from "@/utils/candidateSearchState";

interface CandidateFilterSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
  onReset: () => void;
  onApply?: () => void;
}

// Level options from survey form (StepCandidateLevel)
const SENIORITY_LEVELS = ["Developing", "Proficient", "Expert"];
const AVAILABILITY_OPTIONS = ["immediately", "2 weeks", "1 month", "2+ months"];

export default function CandidateFilterSidebar({
  isOpen,
  onClose,
  filters,
  onFiltersChange,
  onReset,
  onApply,
}: CandidateFilterSidebarProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(["candidate", "role"])
  );
  const [domainWarning, setDomainWarning] = useState<string | null>(null);

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  };

  const updateFilter = <K extends keyof FilterState>(
    key: K,
    value: FilterState[K]
  ) => {
    onFiltersChange({
      ...filters,
      [key]: value,
    });
  };

  /**
   * Get the selected industries (not skills)
   * Returns array of selected industry names
   */
  const getSelectedIndustries = (): string[] => {
    return filters.domain.filter(item => INDUSTRIES.includes(item));
  };

  /**
   * Get selected skills (not industries)
   * Returns array of selected skill names
   */
  const getSelectedSkills = (): string[] => {
    return filters.domain.filter(item => !INDUSTRIES.includes(item));
  };

  const toggleArrayFilter = <K extends keyof FilterState>(
    key: K,
    value: string
  ) => {
    // Only apply special logic for domain/skill selection
    if (key === "domain") {
      const current = filters[key] as string[];
      const isRemoving = current.includes(value);
      
      // If removing, just remove it
      if (isRemoving) {
        const updated = current.filter((v) => v !== value);
        updateFilter(key, updated as FilterState[K]);
        setDomainWarning(null);
        return;
      }
      
      // Check if it's an industry or a skill
      const isIndustry = INDUSTRIES.includes(value);
      
      // If "All" is being selected, clear all selections
      if (value === "All") {
        updateFilter(key, [] as unknown as FilterState[K]);
        setDomainWarning(null);
        return;
      }
      
      if (isIndustry) {
        // Allow adding industries freely (multiple industries supported)
        const updated = [...current, value];
        updateFilter(key, updated as FilterState[K]);
        setDomainWarning(null);
      } else {
        // For skills, check if the skill belongs to one of the selected industries
        const selectedIndustries = getSelectedIndustries();
        const skillIndustry = getIndustryForSkill(value);
        
        // If no industries selected, allow selecting skills from any industry (equivalent to "All")
        if (selectedIndustries.length === 0) {
          const updated = [...current, value];
          updateFilter(key, updated as FilterState[K]);
          setDomainWarning(null);
          return;
        }
        
        // If skill belongs to one of the selected industries, allow it
        if (skillIndustry && selectedIndustries.includes(skillIndustry)) {
          const updated = [...current, value];
          updateFilter(key, updated as FilterState[K]);
          setDomainWarning(null);
        } else {
          // Skill doesn't belong to any selected industry
          setDomainWarning(`This skill belongs to "${skillIndustry}", but you've selected: ${selectedIndustries.join(", ")}. Please select that industry first.`);
        }
      }
    } else {
      // Default behavior for other filters
      const current = filters[key] as string[];
      const updated = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      updateFilter(key, updated as FilterState[K]);
    }
  };

  const getActiveFiltersCount = () => {
    let count = 0;
    if (filters.educationLevel.length > 0) count++;
    // Only count graduation year if BOTH are set and different from default (null)
    if (filters.graduationYear.min !== null && filters.graduationYear.max !== null) count++;
    // Domain: exclude "All" since that means no filtering
    const activeDomainFilters = filters.domain.filter(d => d !== 'All') ?? [];
    if (activeDomainFilters.length > 0) count++;
    if (filters.seniority.length > 0) count++;
    if (filters.availability.length > 0) count++;
    if (filters.velricScore.min > 0 || filters.velricScore.max < 10) count++;
    return count;
  };


  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
          />
          
          {/* Sidebar */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 h-full w-full max-w-md bg-[#0D0D0D] border-l border-white/10 shadow-2xl z-50 overflow-y-auto"
          >
            <div className="sticky top-0 bg-[#0D0D0D] border-b border-white/10 p-6 z-10">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-2xl font-bold text-white">Filters</h2>
                  {getActiveFiltersCount() > 0 && (
                    <p className="text-sm text-purple-400 mt-1">
                      {getActiveFiltersCount()} active filter{getActiveFiltersCount() !== 1 ? 's' : ''}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {getActiveFiltersCount() > 0 && (
                    <button
                      onClick={onReset}
                      className="px-3 py-1.5 text-xs text-white/60 hover:text-white transition-colors"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    onClick={onClose}
                    className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                  >
                    <X className="w-5 h-5 text-white" />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Candidate Attributes Section */}
              <div className="border border-white/10 rounded-xl overflow-hidden">
                <button
                  onClick={() => toggleSection("candidate")}
                  className="w-full px-4 py-3 bg-white/5 hover:bg-white/10 transition-colors flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-purple-400" />
                    <span className="font-semibold text-white">Candidate Attributes</span>
                  </div>
                  {expandedSections.has("candidate") ? (
                    <ChevronUp className="w-5 h-5 text-white/60" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-white/60" />
                  )}
                </button>

                <AnimatePresence>
                  {expandedSections.has("candidate") && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-4 space-y-6">
                        {/* Education Level */}
                        <div>
                          <label className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
                            <GraduationCap className="w-4 h-4" />
                            Education Level
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {EDUCATION_LEVELS.map((level) => (
                              <button
                                key={level}
                                onClick={() => toggleArrayFilter("educationLevel", level)}
                                className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                                  filters.educationLevel.includes(level)
                                    ? "bg-purple-600/20 border-purple-500 text-white"
                                    : "border-white/10 text-gray-400 hover:border-white/30 hover:text-white"
                                }`}
                              >
                                {level}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Graduation Year */}
                        <div>
                          <label className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
                            <GraduationCap className="w-4 h-4" />
                            Graduation Year
                          </label>
                          <div className="space-y-3">
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                placeholder="Min year"
                                value={filters.graduationYear.min ?? ""}
                                onChange={(e) => {
                                  const val = e.target.value ? parseInt(e.target.value) : null;
                                  updateFilter("graduationYear", {
                                    ...filters.graduationYear,
                                    min: val,
                                  } as FilterState["graduationYear"]);
                                }}
                                className="w-full px-2 py-1.5 bg-white/5 border border-white/10 rounded text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-purple-500"
                              />
                              <span className="text-gray-400">to</span>
                              <input
                                type="number"
                                placeholder="Max year"
                                value={filters.graduationYear.max ?? ""}
                                onChange={(e) => {
                                  const val = e.target.value ? parseInt(e.target.value) : null;
                                  updateFilter("graduationYear", {
                                    ...filters.graduationYear,
                                    max: val,
                                  } as FilterState["graduationYear"]);
                                }}
                                className="w-full px-2 py-1.5 bg-white/5 border border-white/10 rounded text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-purple-500"
                              />
                            </div>
                          </div>
                        </div>

                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Role Attributes Section */}
              <div className="border border-white/10 rounded-xl overflow-hidden">
                <button
                  onClick={() => toggleSection("role")}
                  className="w-full px-4 py-3 bg-white/5 hover:bg-white/10 transition-colors flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-purple-400" />
                    <span className="font-semibold text-white">Role Attributes</span>
                  </div>
                  {expandedSections.has("role") ? (
                    <ChevronUp className="w-5 h-5 text-white/60" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-white/60" />
                  )}
                </button>

                <AnimatePresence>
                  {expandedSections.has("role") && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-4 space-y-6">
                        {/* Domain / Industry - Uses INDUSTRIES from survey form */}
                        <div>
                          <label className="text-sm font-medium text-gray-300 mb-3">
                            Industry / Domain
                          </label>
                          
                          {/* Domain Warning */}
                          {domainWarning && (
                            <div className="mb-3 p-2 bg-yellow-600/20 border border-yellow-500/50 rounded-lg flex gap-2 text-xs text-yellow-300">
                              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                              <span>{domainWarning}</span>
                            </div>
                          )}
                          
                          <div className="space-y-3">
                            {/* Industry Options */}
                            <div>
                              <div className="text-xs text-gray-400 mb-2">Industries:</div>
                              <div className="flex flex-wrap gap-2">
                                {["All", ...INDUSTRIES].map((industry) => (
                                  <button
                                    key={industry}
                                    onClick={() => {
                                      if (industry === "All") {
                                        updateFilter("domain", []);
                                        setDomainWarning(null);
                                      } else {
                                        toggleArrayFilter("domain", industry);
                                      }
                                    }}
                                    className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                                      filters.domain.includes(industry) || (industry === "All" && filters.domain.length === 0)
                                        ? "bg-purple-600/20 border-purple-500 text-white"
                                        : "border-white/10 text-gray-400 hover:border-white/30 hover:text-white"
                                    }`}
                                  >
                                    {industry}
                                  </button>
                                ))}
                              </div>
                            </div>
                            
                            {/* Mission Focus Options (grouped by industry) */}
                            <div>
                              <div className="text-xs text-gray-400 mb-2">
                                {getSelectedIndustries().length > 0 ? "Skills (from selected industries):" : "Skills (All industries):"}
                              </div>
                              <div className="space-y-2 max-h-64 overflow-y-auto custom-scroll">
                                {INDUSTRIES.map((industry) => {
                                  const missionOptions = getIndustryOptions(industry);
                                  const industryExpanded = expandedSections.has(`industry-${industry}`);
                                  const hasSelectedMission = missionOptions.some((opt) =>
                                    filters.domain.includes(opt)
                                  );
                                  
                                  // Only show industries that are selected (or all if none selected)
                                  const selectedIndustries = getSelectedIndustries();
                                  const shouldShow = selectedIndustries.length === 0 || selectedIndustries.includes(industry);
                                  
                                  if (missionOptions.length === 0 || !shouldShow) return null;
                                  
                                  return (
                                    <div key={industry} className="border border-white/10 rounded-lg overflow-hidden">
                                      <button
                                        onClick={() => toggleSection(`industry-${industry}`)}
                                        className={`w-full px-3 py-2 flex items-center justify-between transition-colors ${
                                          hasSelectedMission
                                            ? "bg-purple-600/10"
                                            : "bg-white/5 hover:bg-white/10"
                                        }`}
                                      >
                                        <span className={`text-xs font-medium ${
                                          hasSelectedMission
                                            ? "text-purple-400"
                                            : "text-gray-300"
                                        }`}>
                                          {industry}
                                        </span>
                                        {industryExpanded ? (
                                          <ChevronUp className="w-3 h-3 text-gray-400" />
                                        ) : (
                                          <ChevronDown className="w-3 h-3 text-gray-400" />
                                        )}
                                      </button>
                                      {industryExpanded && (
                                        <div className="p-2 space-y-1">
                                          {missionOptions.map((option) => (
                                            <button
                                              key={option}
                                              onClick={() => toggleArrayFilter("domain", option)}
                                              className={`w-full text-left px-2 py-1 rounded text-xs transition-colors ${
                                                filters.domain.includes(option)
                                                  ? "bg-purple-600/20 text-purple-300"
                                                  : "text-gray-400 hover:text-white hover:bg-white/5"
                                              }`}
                                            >
                                              {option}
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Seniority */}
                        <div>
                          <label className="text-sm font-medium text-gray-300 mb-3">
                            Seniority
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {SENIORITY_LEVELS.map((level) => (
                              <button
                                key={level}
                                onClick={() => toggleArrayFilter("seniority", level)}
                                className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                                  filters.seniority.includes(level)
                                    ? "bg-purple-600/20 border-purple-500 text-white"
                                    : "border-white/10 text-gray-400 hover:border-white/30 hover:text-white"
                                }`}
                              >
                                {level}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Availability */}
                        <div>
                          <label className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
                            <Clock className="w-4 h-4" />
                            Availability
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {AVAILABILITY_OPTIONS.map((option) => (
                              <button
                                key={option}
                                onClick={() => toggleArrayFilter("availability", option)}
                                className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                                  filters.availability.includes(option)
                                    ? "bg-purple-600/20 border-purple-500 text-white"
                                    : "border-white/10 text-gray-400 hover:border-white/30 hover:text-white"
                                }`}
                              >
                                {option}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Velric Score */}
                        <div>
                          <label className="text-sm font-medium text-gray-300 mb-3">
                            Velric Score: {filters.velricScore.min.toFixed(1)} - {filters.velricScore.max.toFixed(1)}
                          </label>
                          <div className="space-y-3">
                            <div className="flex items-center gap-3">
                              <input
                                type="number"
                                min={0}
                                max={filters.velricScore.max}
                                step={0.1}
                                value={filters.velricScore.min}
                                onChange={(e) =>
                                  updateFilter("velricScore", {
                                    ...filters.velricScore,
                                    min: Math.max(0, Math.min(parseFloat(e.target.value) || 0, filters.velricScore.max)),
                                  })
                                }
                                className="w-24 px-3 py-2 bg-[#0D0D0D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-600"
                              />
                              <span className="text-gray-400">to</span>
                              <input
                                type="number"
                                min={filters.velricScore.min}
                                max={10}
                                step={0.1}
                                value={filters.velricScore.max}
                                onChange={(e) =>
                                  updateFilter("velricScore", {
                                    ...filters.velricScore,
                                    max: Math.min(10, Math.max(parseFloat(e.target.value) || 10, filters.velricScore.min)),
                                  })
                                }
                                className="w-24 px-3 py-2 bg-[#0D0D0D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-600"
                              />
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="range"
                                min={0}
                                max={10}
                                step={0.1}
                                value={filters.velricScore.min}
                                onChange={(e) =>
                                  updateFilter("velricScore", {
                                    ...filters.velricScore,
                                    min: Math.min(parseFloat(e.target.value), filters.velricScore.max),
                                  })
                                }
                                className="flex-1 accent-purple-600"
                              />
                              <input
                                type="range"
                                min={0}
                                max={10}
                                step={0.1}
                                value={filters.velricScore.max}
                                onChange={(e) =>
                                  updateFilter("velricScore", {
                                    ...filters.velricScore,
                                    max: Math.max(parseFloat(e.target.value), filters.velricScore.min),
                                  })
                                }
                                className="flex-1 accent-purple-600"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Apply filters button - applies current filters/search and closes sidebar */}
            {onApply && (
              <div className="sticky bottom-0 left-0 right-0 p-6 bg-[#0D0D0D] border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    onApply();
                    onClose();
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-colors"
                >
                  Apply filters
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

