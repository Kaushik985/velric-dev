import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, Briefcase, FileText, Users, Clock, ArrowUp, ArrowDown, Building2 } from "lucide-react";
import { api } from "@/utils/apiClient";
import { usePermissions } from "@/hooks/usePermissions";
import { LocationSearchInput, type LocationValue } from "@/components/ui/LocationSearchInput";

interface CreateJobPostingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (jobPosting: any) => void;
  editingPosting?: any; // If provided, modal is in edit mode
}

export default function CreateJobPostingModal({
  isOpen,
  onClose,
  onSuccess,
  editingPosting,
}: CreateJobPostingModalProps) {
  const [formData, setFormData] = useState({
    jobTitle: "",
    jobDescription: "",
    department: "",
    location: "",
    employmentType: "full-time",
    salaryCurrency: "USD",
    salaryRange: "",
    requiredSkills: [] as string[],
    preferredSkills: [] as string[],
    interviewStages: [] as string[],
    status: "draft" as "active" | "draft" | "paused" | "closed",
    visibility: "recruiter" as "recruiter" | "company",
  });

  const { can } = usePermissions();

  const CURRENCY_OPTIONS = [
    { value: "USD", label: "USD ($)", symbol: "$", fullName: "United States Dollar" },
    { value: "EUR", label: "EUR (€)", symbol: "€", fullName: "Euro" },
    { value: "GBP", label: "GBP (£)", symbol: "£", fullName: "British Pound Sterling" },
    { value: "INR", label: "INR (₹)", symbol: "₹", fullName: "Indian Rupee" },
    { value: "CAD", label: "CAD (C$)", symbol: "C$", fullName: "Canadian Dollar" },
    { value: "AUD", label: "AUD (A$)", symbol: "A$", fullName: "Australian Dollar" },
    { value: "JPY", label: "JPY (¥)", symbol: "¥", fullName: "Japanese Yen" },
    { value: "CNY", label: "CNY (¥)", symbol: "¥", fullName: "Chinese Yuan" },
    { value: "SGD", label: "SGD (S$)", symbol: "S$", fullName: "Singapore Dollar" },
    { value: "CHF", label: "CHF (Fr)", symbol: "Fr", fullName: "Swiss Franc" },
  ];

  // Format salary with commas (e.g., 50000 -> 50,000)
  const formatSalaryWithCommas = (value: string): string => {
    // First, remove all existing commas to get raw numbers
    const withoutCommas = value.replace(/,/g, '');
    // Then format each number sequence with commas
    return withoutCommas.replace(/\d+/g, (match) => {
      return parseInt(match, 10).toLocaleString('en-US');
    });
  };

  const handleSalaryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;
    // Allow numbers, commas, spaces, dashes, k/K, and currency symbols
    const formattedValue = formatSalaryWithCommas(rawValue);
    setFormData({ ...formData, salaryRange: formattedValue });
  };

  const [requiredSkillInput, setRequiredSkillInput] = useState("");
  const [preferredSkillInput, setPreferredSkillInput] = useState("");
  const [stageInput, setStageInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [suggestedSkills, setSuggestedSkills] = useState<string[]>([]);
  const [requiredSuggestOpen, setRequiredSuggestOpen] = useState(false);
  const [preferredSuggestOpen, setPreferredSuggestOpen] = useState(false);
  const [requiredHighlightIdx, setRequiredHighlightIdx] = useState(0);
  const [preferredHighlightIdx, setPreferredHighlightIdx] = useState(0);

  const SUGGEST_MAX = 8;

  // Matching suggestions for required skills (from surveys, filter by typing)
  const requiredMatches = useMemo(() => {
    const q = requiredSkillInput.trim().toLowerCase();
    if (!q) return [];
    return suggestedSkills
      .filter((s) => !formData.requiredSkills.includes(s) && s.toLowerCase().includes(q))
      .slice(0, SUGGEST_MAX);
  }, [suggestedSkills, formData.requiredSkills, requiredSkillInput]);

  const preferredMatches = useMemo(() => {
    const q = preferredSkillInput.trim().toLowerCase();
    if (!q) return [];
    return suggestedSkills
      .filter((s) => !formData.preferredSkills.includes(s) && s.toLowerCase().includes(q))
      .slice(0, SUGGEST_MAX);
  }, [suggestedSkills, formData.preferredSkills, preferredSkillInput]);

  // Parse "City, State, Country" string into LocationValue for LocationSearchInput
  const locationValue: LocationValue = useMemo(() => {
    const s = (formData.location || "").trim();
    if (!s) return { city: "", state: "", country: "" };
    const parts = s.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 3) return { city: parts[0], state: parts[1], country: parts[2] };
    if (parts.length === 2) return { city: parts[0], state: "", country: parts[1] };
    if (parts.length === 1) return { city: parts[0], state: "", country: "" };
    return { city: "", state: "", country: "" };
  }, [formData.location]);

  const handleLocationChange = (v: LocationValue) => {
    const str = [v.city, v.state, v.country].filter(Boolean).join(", ");
    setFormData({ ...formData, location: str });
    if (fieldErrors.location) setFieldErrors({ ...fieldErrors, location: "" });
  };

  // Fetch suggested skills from candidate surveys when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    (async () => {
      const res = await api.get<{ success: boolean; skills?: string[] }>("/api/recruiter/suggested-skills");
      if (cancelled || !res.success || !res.data?.skills) return;
      setSuggestedSkills(res.data.skills);
    })();
    return () => { cancelled = true; };
  }, [isOpen]);

  // Initialize form with editing data
  useEffect(() => {
    if (editingPosting) {
      setFormData({
        jobTitle: editingPosting.job_title || "",
        jobDescription: editingPosting.job_description || "",
        department: editingPosting.department || "",
        location: editingPosting.location || "",
        employmentType: editingPosting.employment_type || "full-time",
        salaryCurrency: editingPosting.salary_currency || "USD",
        salaryRange: editingPosting.salary_range || "",
        requiredSkills: editingPosting.required_skills || [],
        preferredSkills: editingPosting.preferred_skills || [],
        interviewStages: editingPosting.interview_stages || [],
        status: editingPosting.status || "draft",
      });
    } else {
      // Reset form for new posting
      setFormData({
        jobTitle: "",
        jobDescription: "",
        department: "",
        location: "",
        employmentType: "full-time",
        salaryCurrency: "USD",
        salaryRange: "",
        requiredSkills: [],
        preferredSkills: [],
        interviewStages: [],
        status: "draft",
      });
    }
    setFieldErrors({});
  }, [editingPosting, isOpen]);

  const handleAddSkill = (type: "required" | "preferred") => {
    const input = type === "required" ? requiredSkillInput : preferredSkillInput;
    if (!input.trim()) return;

    const skills = type === "required" ? formData.requiredSkills : formData.preferredSkills;
    if (skills.includes(input.trim())) return; // Avoid duplicates

    setFormData({
      ...formData,
      [type === "required" ? "requiredSkills" : "preferredSkills"]: [
        ...skills,
        input.trim(),
      ],
    });

    // Clear field error when adding
    const errorKey = type === "required" ? "requiredSkills" : "preferredSkills";
    if (fieldErrors[errorKey]) {
      setFieldErrors({ ...fieldErrors, [errorKey]: "" });
    }

    if (type === "required") {
      setRequiredSkillInput("");
    } else {
      setPreferredSkillInput("");
    }
  };

  const handleRemoveSkill = (skill: string, type: "required" | "preferred") => {
    const skills = type === "required" ? formData.requiredSkills : formData.preferredSkills;
    setFormData({
      ...formData,
      [type === "required" ? "requiredSkills" : "preferredSkills"]: skills.filter(
        (s) => s !== skill
      ),
    });
  };

  const addSuggestedSkill = (skill: string, type: "required" | "preferred") => {
    const skills = type === "required" ? formData.requiredSkills : formData.preferredSkills;
    if (skills.includes(skill)) return;
    setFormData({
      ...formData,
      [type === "required" ? "requiredSkills" : "preferredSkills"]: [...skills, skill],
    });
    const errorKey = type === "required" ? "requiredSkills" : "preferredSkills";
    if (fieldErrors[errorKey]) setFieldErrors({ ...fieldErrors, [errorKey]: "" });
    if (type === "required") {
      setRequiredSkillInput("");
      setRequiredSuggestOpen(false);
      setRequiredHighlightIdx(0);
    } else {
      setPreferredSkillInput("");
      setPreferredSuggestOpen(false);
      setPreferredHighlightIdx(0);
    }
  };

  const handleRequiredSkillKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (requiredMatches.length > 0 && requiredHighlightIdx >= 0 && requiredHighlightIdx < requiredMatches.length) {
        addSuggestedSkill(requiredMatches[requiredHighlightIdx], "required");
        return;
      }
      handleAddSkill("required");
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setRequiredHighlightIdx((i) => (i + 1) % Math.max(1, requiredMatches.length));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setRequiredHighlightIdx((i) => (i - 1 + requiredMatches.length) % Math.max(1, requiredMatches.length));
      return;
    }
    if (e.key === "Escape") {
      setRequiredSuggestOpen(false);
    }
  };

  const handlePreferredSkillKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (preferredMatches.length > 0 && preferredHighlightIdx >= 0 && preferredHighlightIdx < preferredMatches.length) {
        addSuggestedSkill(preferredMatches[preferredHighlightIdx], "preferred");
        return;
      }
      handleAddSkill("preferred");
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setPreferredHighlightIdx((i) => (i + 1) % Math.max(1, preferredMatches.length));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setPreferredHighlightIdx((i) => (i - 1 + preferredMatches.length) % Math.max(1, preferredMatches.length));
      return;
    }
    if (e.key === "Escape") {
      setPreferredSuggestOpen(false);
    }
  };

  const handleAddStage = () => {
    const input = stageInput.trim();
    if (!input) return;
    if (formData.interviewStages.includes(input)) {
      setStageInput("");
      return;
    }
    setFormData({ ...formData, interviewStages: [...formData.interviewStages, input] });
    // Clear field error when adding
    if (fieldErrors.interviewStages) {
      setFieldErrors({ ...fieldErrors, interviewStages: "" });
    }
    setStageInput("");
  };

  const handleRemoveStage = (idx: number) => {
    setFormData({
      ...formData,
      interviewStages: formData.interviewStages.filter((_, i) => i !== idx),
    });
  };

  const moveStage = (from: number, to: number) => {
    if (to < 0 || to >= formData.interviewStages.length) return;
    const arr = [...formData.interviewStages];
    const [item] = arr.splice(from, 1);
    arr.splice(to, 0, item);
    setFormData({ ...formData, interviewStages: arr });
  };

  const handleSubmit = async (saveAs: "active" | "draft") => {
    const errors: Record<string, string> = {};

    // Validation
    if (!formData.jobTitle.trim()) {
      errors.jobTitle = "Job title is required";
    }

    if (!formData.department.trim()) {
      errors.department = "Department is required";
    }

    if (!formData.location.trim()) {
      errors.location = "Location is required";
    }

    if (formData.requiredSkills.length === 0) {
      errors.requiredSkills = "Please add at least one required skill";
    }

    if (formData.preferredSkills.length === 0) {
      errors.preferredSkills = "Please add at least one preferred skill";
    }

    if (formData.interviewStages.length === 0) {
      errors.interviewStages = "Please add at least one interview stage";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});

    setIsSubmitting(true);

    try {
      const user = JSON.parse(localStorage.getItem("velric_user") || "{}");

      const payload = {
        recruiterId: user.id,
        jobTitle: formData.jobTitle,
        jobDescription: formData.jobDescription,
        department: formData.department,
        location: formData.location,
        employmentType: formData.employmentType,
        salaryCurrency: formData.salaryCurrency,
        salaryRange: formData.salaryRange,
        requiredSkills: formData.requiredSkills,
        preferredSkills: formData.preferredSkills,
        interviewStages: formData.interviewStages,
        status: saveAs,
        visibility: formData.visibility,
      };

      let response;
      if (editingPosting) {
        // Update existing posting
        response = await api.put(
          `/api/recruiter/job-postings/${editingPosting.id}?recruiterId=${user.id}`,
          payload
        );
      } else {
        // Create new posting
        response = await api.post("/api/recruiter/job-postings", payload);
      }

      if (!response.success) {
        throw new Error(response.error || "Failed to save job posting");
      }

      onSuccess?.(response.data);
      onClose();
    } catch (err: any) {
      console.error("Error saving job posting:", err);
      setFieldErrors({ submit: err.message || "Failed to save job posting" });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;
  if (typeof window === "undefined") return null;

  const modalContent = (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-[#1C1C1E] rounded-xl border border-white/10 w-full max-w-3xl max-h-[90vh] overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-6 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-lg bg-purple-600 flex items-center justify-center">
                <Briefcase className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white">
                  {editingPosting ? "Edit Hiring Role" : "Create Hiring Role"}
                </h2>
                <p className="text-sm text-gray-400">
                  {editingPosting ? "Update role details" : "Internal role for candidate matching"}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)] custom-scroll">
            {fieldErrors.submit && (
              <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                {fieldErrors.submit}
              </div>
            )}

            <div className="space-y-5">
              {/* Job Title */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Job Title <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={formData.jobTitle}
                  onChange={(e) => {
                    setFormData({ ...formData, jobTitle: e.target.value });
                    if (fieldErrors.jobTitle) setFieldErrors({ ...fieldErrors, jobTitle: "" });
                  }}
                  placeholder="e.g., Senior Software Engineer"
                  className={`w-full px-4 py-2.5 bg-white/5 border ${fieldErrors.jobTitle ? 'border-red-500/50' : 'border-white/10'} rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50`}
                />
                {fieldErrors.jobTitle && (
                  <p className="mt-1 text-sm text-red-400">{fieldErrors.jobTitle}</p>
                )}
              </div>

              {/* Job Description */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Job Description
                </label>
                <textarea
                  value={formData.jobDescription}
                  onChange={(e) => setFormData({ ...formData, jobDescription: e.target.value })}
                  placeholder="Describe the role, responsibilities, and expectations..."
                  rows={4}
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 resize-none"
                />
              </div>

              {/* Department & Location */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Department <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input
                      type="text"
                      value={formData.department}
                      onChange={(e) => {
                        setFormData({ ...formData, department: e.target.value });
                        if (fieldErrors.department) setFieldErrors({ ...fieldErrors, department: "" });
                      }}
                      placeholder="e.g., Engineering"
                      className={`w-full pl-10 pr-4 py-2.5 bg-white/5 border ${fieldErrors.department ? 'border-red-500/50' : 'border-white/10'} rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50`}
                    />
                  </div>
                  {fieldErrors.department && (
                    <p className="mt-1 text-sm text-red-400">{fieldErrors.department}</p>
                  )}
                </div>

                <div>
                  <LocationSearchInput
                    label="Location"
                    value={locationValue}
                    onChange={handleLocationChange}
                    placeholder="Search by city, state, or country"
                    required
                    error={!!fieldErrors.location}
                    className="w-full"
                  />
                  {fieldErrors.location && (
                    <p className="mt-1 text-sm text-red-400">{fieldErrors.location}</p>
                  )}
                </div>
              </div>

              {/* Employment Type & Salary Range */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Employment Type
                  </label>
                  <div className="relative">
                    <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 z-10" />
                    <select
                      value={formData.employmentType}
                      onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                      className="w-full pl-10 pr-4 py-2.5 bg-[#2C2C2E] border border-white/10 rounded-lg text-white focus:outline-none focus:border-purple-500/50 appearance-none cursor-pointer"
                      style={{ colorScheme: 'dark' }}
                    >
                      <option value="full-time" className="bg-[#2C2C2E] text-white">Full-Time</option>
                      <option value="part-time" className="bg-[#2C2C2E] text-white">Part-Time</option>
                      <option value="contract" className="bg-[#2C2C2E] text-white">Contract</option>
                      <option value="internship" className="bg-[#2C2C2E] text-white">Internship</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Salary Range
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={formData.salaryCurrency}
                      onChange={(e) => setFormData({ ...formData, salaryCurrency: e.target.value })}
                      className="w-24 px-2 py-2.5 bg-[#2C2C2E] border border-white/10 rounded-lg text-white focus:outline-none focus:border-purple-500/50 appearance-none cursor-pointer text-sm"
                      style={{ colorScheme: 'dark' }}
                      title={CURRENCY_OPTIONS.find(c => c.value === formData.salaryCurrency)?.fullName}
                    >
                      {CURRENCY_OPTIONS.map((currency) => (
                        <option key={currency.value} value={currency.value} className="bg-[#2C2C2E] text-white" title={currency.fullName}>
                          {currency.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={formData.salaryRange}
                      onChange={handleSalaryChange}
                      placeholder={`e.g., ${CURRENCY_OPTIONS.find(c => c.value === formData.salaryCurrency)?.symbol || '$'}120,000 - ${CURRENCY_OPTIONS.find(c => c.value === formData.salaryCurrency)?.symbol || '$'}150,000`}
                      className="flex-1 px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50"
                    />
                  </div>
                </div>
              </div>

              {/* Visibility (Company or Recruiter) - Only for admins */}
              {can("jobPostings", "create") && (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Job Posting Visibility
                  </label>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, visibility: "recruiter" })}
                      className={`flex-1 px-4 py-3 rounded-lg border transition-all flex items-center gap-2 ${
                        formData.visibility === "recruiter"
                          ? "border-purple-500/50 bg-purple-500/10 text-white"
                          : "border-white/10 bg-white/5 text-gray-300 hover:bg-white/10"
                      }`}
                    >
                      <Briefcase className="w-4 h-4" />
                      <span>My Postings Only</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, visibility: "company" })}
                      className={`flex-1 px-4 py-3 rounded-lg border transition-all flex items-center gap-2 ${
                        formData.visibility === "company"
                          ? "border-blue-500/50 bg-blue-500/10 text-white"
                          : "border-white/10 bg-white/5 text-gray-300 hover:bg-white/10"
                      }`}
                    >
                      <Building2 className="w-4 h-4" />
                      <span>Entire Company</span>
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-gray-400">
                    {formData.visibility === "company"
                      ? "✅ All recruiters and hiring managers will see this job posting"
                      : "👤 Only you can see and schedule interviews for this posting"}
                  </p>
                </div>
              )}

              {/* Required Skills */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Required Skills <span className="text-red-400">*</span>
                </label>
                <div className="relative flex gap-2 mb-2">
                  <input
                    type="text"
                    value={requiredSkillInput}
                    onChange={(e) => {
                      setRequiredSkillInput(e.target.value);
                      setRequiredHighlightIdx(0);
                      setRequiredSuggestOpen(true);
                    }}
                    onFocus={() => setRequiredSuggestOpen(true)}
                    onBlur={() => setTimeout(() => setRequiredSuggestOpen(false), 200)}
                    onKeyDown={handleRequiredSkillKeyDown}
                    placeholder="Type to see suggestions or press Enter to add"
                    className={`flex-1 px-4 py-2 bg-white/5 border ${fieldErrors.requiredSkills ? 'border-red-500/50' : 'border-white/10'} rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50`}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSkill("required")}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
                  >
                    Add
                  </button>
                  {requiredSuggestOpen && (requiredMatches.length > 0 || requiredSkillInput.trim()) && (
                    <div className="absolute left-0 right-14 top-full mt-1 z-10 py-1 bg-[#2C2C2E] border border-white/10 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                      {requiredMatches.length > 0 ? (
                        requiredMatches.map((skill, idx) => (
                          <button
                            key={skill}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => addSuggestedSkill(skill, "required")}
                            className={`w-full text-left px-3 py-2 text-sm ${idx === requiredHighlightIdx ? "bg-purple-500/30 text-purple-200" : "text-gray-300 hover:bg-white/5"}`}
                          >
                            {skill}
                          </button>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-xs text-gray-400">
                          No match. Press Enter to add &quot;{requiredSkillInput.trim()}&quot;
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {formData.requiredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-purple-500/20 border border-purple-500/30 text-purple-300 rounded-full text-sm"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => handleRemoveSkill(skill, "required")}
                        className="hover:text-white transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                {fieldErrors.requiredSkills && (
                  <p className="mt-2 text-sm text-red-400">{fieldErrors.requiredSkills}</p>
                )}
              </div>

              {/* Preferred Skills */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Preferred Skills <span className="text-red-400">*</span>
                </label>
                <div className="relative flex gap-2 mb-2">
                  <input
                    type="text"
                    value={preferredSkillInput}
                    onChange={(e) => {
                      setPreferredSkillInput(e.target.value);
                      setPreferredHighlightIdx(0);
                      setPreferredSuggestOpen(true);
                    }}
                    onFocus={() => setPreferredSuggestOpen(true)}
                    onBlur={() => setTimeout(() => setPreferredSuggestOpen(false), 200)}
                    onKeyDown={handlePreferredSkillKeyDown}
                    placeholder="Type to see suggestions or press Enter to add"
                    className={`flex-1 px-4 py-2 bg-white/5 border ${fieldErrors.preferredSkills ? 'border-red-500/50' : 'border-white/10'} rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50`}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSkill("preferred")}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
                  >
                    Add
                  </button>
                  {preferredSuggestOpen && (preferredMatches.length > 0 || preferredSkillInput.trim()) && (
                    <div className="absolute left-0 right-14 top-full mt-1 z-10 py-1 bg-[#2C2C2E] border border-white/10 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                      {preferredMatches.length > 0 ? (
                        preferredMatches.map((skill, idx) => (
                          <button
                            key={skill}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => addSuggestedSkill(skill, "preferred")}
                            className={`w-full text-left px-3 py-2 text-sm ${idx === preferredHighlightIdx ? "bg-blue-500/30 text-blue-200" : "text-gray-300 hover:bg-white/5"}`}
                          >
                            {skill}
                          </button>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-xs text-gray-400">
                          No match. Press Enter to add &quot;{preferredSkillInput.trim()}&quot;
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {formData.preferredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-blue-500/20 border border-blue-500/30 text-blue-300 rounded-full text-sm"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => handleRemoveSkill(skill, "preferred")}
                        className="hover:text-white transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                {fieldErrors.preferredSkills && (
                  <p className="mt-2 text-sm text-red-400">{fieldErrors.preferredSkills}</p>
                )}
              </div>
              {/* Interview Stages */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Interview Stages <span className="text-red-400">*</span>
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={stageInput}
                    onChange={(e) => setStageInput(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && (e.preventDefault(), handleAddStage())}
                    placeholder="e.g., Phone screen"
                    className={`flex-1 px-4 py-2 bg-white/5 border ${fieldErrors.interviewStages ? 'border-red-500/50' : 'border-white/10'} rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50`}
                  />
                  <button
                    onClick={handleAddStage}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-col gap-2">
                  {formData.interviewStages.map((stage, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-white/3 px-3 py-2 rounded-lg">
                      <div className="text-white">{idx + 1}. {stage}</div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => moveStage(idx, idx - 1)} className="p-1 hover:bg-white/5 rounded">
                          <ArrowUp className="w-4 h-4 text-gray-300" />
                        </button>
                        <button onClick={() => moveStage(idx, idx + 1)} className="p-1 hover:bg-white/5 rounded">
                          <ArrowDown className="w-4 h-4 text-gray-300" />
                        </button>
                        <button onClick={() => handleRemoveStage(idx)} className="p-1 hover:bg-white/5 rounded">
                          <X className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {formData.interviewStages.length === 0 && !fieldErrors.interviewStages && (
                    <div className="text-sm text-gray-400">No stages added. You can add stages and order them — these will drive the candidate pipeline.</div>
                  )}
                </div>
                {fieldErrors.interviewStages && (
                  <p className="mt-2 text-sm text-red-400">{fieldErrors.interviewStages}</p>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-6 border-t border-white/10 flex items-center justify-between">
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 text-gray-300 hover:text-white transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <div className="flex gap-3">
              <button
                onClick={() => handleSubmit("draft")}
                disabled={isSubmitting}
                className="px-5 py-2.5 bg-white/10 hover:bg-white/20 border border-white/10 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "Saving..." : "Save as Draft"}
              </button>
              <button
                onClick={() => handleSubmit("active")}
                disabled={isSubmitting}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "Publishing..." : editingPosting ? "Update & Publish" : "Publish"}
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
}
