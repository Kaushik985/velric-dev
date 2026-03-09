import { useState, useEffect } from "react";
import { Briefcase, ChevronDown, Loader2, Building2 } from "lucide-react";
import { api } from "@/utils/apiClient";

interface JobPosting {
  id: string;
  job_title: string;
  job_description?: string | null;
  department: string | null;
  location: string | null;
  employment_type: string | null;
  salary_range?: string | null;
  required_skills?: string[] | null;
  preferred_skills?: string[] | null;
  visibility?: "recruiter" | "company";
  recruiter_id?: string;
}

interface JobPostingSelectorProps {
  value: string | null;
  onChange: (postingId: string) => void;
  error?: string;
  required?: boolean;
  label?: string;
  placeholder?: string;
}

export default function JobPostingSelector({
  value,
  onChange,
  error,
  required = false,
  label = "Hiring Role",
  placeholder = "Select a hiring role",
}: JobPostingSelectorProps) {
  const [jobPostings, setJobPostings] = useState<JobPosting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    fetchActiveJobPostings();
  }, []);

  const fetchActiveJobPostings = async () => {
    setIsLoading(true);
    try {
      const user = JSON.parse(localStorage.getItem("velric_user") || "{}");
      const response = await api.get(
        `/api/recruiter/job-postings?recruiterId=${user.id}&status=active&limit=100`
      );

      if (!response.success) {
        throw new Error(response.error || "Failed to fetch job postings");
      }

      // API client wraps response in 'data' property
      const jobPostings = response.data?.jobPostings || response.jobPostings || [];
      // Ensure we have all fields including description, salary_range, skills
      setJobPostings(jobPostings.map((posting: any) => ({
        id: posting.id,
        job_title: posting.job_title,
        job_description: posting.job_description || null,
        department: posting.department || null,
        location: posting.location || null,
        employment_type: posting.employment_type || null,
        salary_range: posting.salary_range || null,
        required_skills: posting.required_skills || [],
        preferred_skills: posting.preferred_skills || [],
        visibility: posting.visibility || "recruiter",
        recruiter_id: posting.recruiter_id,
      })));
    } catch (error: any) {
      console.error("Error fetching job postings:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const selectedPosting = jobPostings.find((p) => p.id === value);

  const handleSelect = (posting: JobPosting) => {
    onChange(posting.id);
    setIsOpen(false);
  };

  return (
    <div className="space-y-2">
      {/* Label */}
      <label className="block text-sm font-medium text-gray-300">
        {label} {required && <span className="text-red-400">*</span>}
      </label>

      {/* Dropdown */}
      <div className="relative">
        <button
          type="button"
          onClick={() => !isLoading && setIsOpen(!isOpen)}
          disabled={isLoading}
          className={`w-full px-4 py-2.5 bg-white/5 border rounded-lg text-left flex items-center justify-between transition-colors ${
            error
              ? "border-red-500/50 focus:border-red-500"
              : "border-white/10 focus:border-purple-500/50"
          } ${
            isLoading ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-white/10"
          } focus:outline-none`}
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Briefcase className="w-4 h-4 text-gray-500 flex-shrink-0" />
            {isLoading ? (
              <span className="text-gray-400">Loading postings...</span>
            ) : selectedPosting ? (
              <div className="flex-1 min-w-0">
                <span className="text-white font-medium block truncate">
                  {selectedPosting.job_title}
                </span>
                {(selectedPosting.department || selectedPosting.location) && (
                  <span className="text-gray-400 text-xs block truncate">
                    {[selectedPosting.department, selectedPosting.location]
                      .filter(Boolean)
                      .join(" • ")}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-gray-400">{placeholder}</span>
            )}
          </div>
          {isLoading ? (
            <Loader2 className="w-4 h-4 text-gray-500 animate-spin flex-shrink-0" />
          ) : (
            <ChevronDown
              className={`w-4 h-4 text-gray-500 transition-transform flex-shrink-0 ${
                isOpen ? "transform rotate-180" : ""
              }`}
            />
          )}
        </button>

        {/* Dropdown Menu */}
        {isOpen && !isLoading && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-10"
              onClick={() => setIsOpen(false)}
            />

            {/* Options */}
            <div className="absolute z-20 w-full mt-1 bg-[#1C1C1E] border border-white/10 rounded-lg shadow-xl max-h-64 overflow-y-auto custom-scroll">
              {jobPostings.length === 0 ? (
                <div className="p-4 text-center text-gray-400 text-sm">
                  No active hiring roles found.
                  <br />
                  <a
                    href="/recruiter/job-postings"
                    className="text-purple-400 hover:text-purple-300 underline mt-1 inline-block"
                  >
                    Create your first role
                  </a>
                </div>
              ) : (
                jobPostings.map((posting) => (
                  <button
                    key={posting.id}
                    type="button"
                    onClick={() => handleSelect(posting)}
                    className={`w-full px-4 py-3 text-left hover:bg-white/5 transition-colors border-b border-white/5 last:border-b-0 ${
                      value === posting.id ? "bg-purple-500/10" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className="font-medium text-white mb-0.5 flex-1">
                        {posting.job_title}
                      </div>
                      {posting.visibility === "company" && (
                        <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-blue-500/20 border border-blue-500/30">
                          <Building2 className="w-3 h-3 text-blue-400" />
                          <span className="text-xs text-blue-300 font-medium">Company</span>
                        </div>
                      )}
                    </div>
                    {(posting.department || posting.location || posting.employment_type) && (
                      <div className="text-xs text-gray-400 mt-1">
                        {[
                          posting.department,
                          posting.location,
                          posting.employment_type
                            ?.split("-")
                            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                            .join("-"),
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {/* Error Message */}
      {error && <p className="text-red-400 text-sm">{error}</p>}

      {/* No postings warning */}
      {!isLoading && jobPostings.length === 0 && !error && (
        <p className="text-yellow-400 text-sm">
          You need to create an active job posting first.
        </p>
      )}
    </div>
  );
}
