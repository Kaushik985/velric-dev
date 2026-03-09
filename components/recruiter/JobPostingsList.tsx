import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Briefcase,
  MapPin,
  Clock,
  DollarSign,
  Users,
  Edit,
  Pause,
  Play,
  X,
  Plus,
  Loader2,
  Building2,
} from "lucide-react";
import CreateJobPostingModal from "./CreateJobPostingModal";
import { api } from "@/utils/apiClient";
import { usePermissions } from "@/hooks/usePermissions";

interface JobPosting {
  id: string;
  job_title: string;
  job_description: string | null;
  department: string | null;
  location: string | null;
  employment_type: string | null;
  salary_range: string | null;
  required_skills: string[];
  preferred_skills: string[];
  status: "active" | "paused" | "closed" | "draft";
  visibility?: "recruiter" | "company";
  recruiter_id?: string;
  created_at: string;
  updated_at: string;
}

export default function JobPostingsList() {
  const [jobPostings, setJobPostings] = useState<JobPosting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingPosting, setEditingPosting] = useState<JobPosting | null>(null);
  const { can } = usePermissions();

  useEffect(() => {
    fetchJobPostings();
  }, [statusFilter]);

  const fetchJobPostings = async () => {
    setIsLoading(true);
    try {
      const user = JSON.parse(localStorage.getItem("velric_user") || "{}");
      const response = await api.get(
        `/api/recruiter/job-postings?recruiterId=${user.id}&status=${statusFilter}&limit=100`
      );

      if (!response.success) {
        throw new Error(response.error || "Failed to fetch job postings");
      }

      // API client wraps response in 'data' property
      const jobPostings = response.data?.jobPostings || response.jobPostings || [];
      setJobPostings(jobPostings);
    } catch (error: any) {
      console.error("Error fetching job postings:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusChange = async (postingId: string, newStatus: string) => {
    try {
      const user = JSON.parse(localStorage.getItem("velric_user") || "{}");
      const response = await api.put(
        `/api/recruiter/job-postings/${postingId}?recruiterId=${user.id}`,
        { status: newStatus }
      );

      if (!response.success) {
        throw new Error(response.error || "Failed to update status");
      }

      // Refresh list
      fetchJobPostings();
    } catch (error: any) {
      console.error("Error updating status:", error);
      alert(error.message);
    }
  };

  const handleEdit = (posting: JobPosting) => {
    setEditingPosting(posting);
    setIsCreateModalOpen(true);
  };

  const handleModalClose = () => {
    setIsCreateModalOpen(false);
    setEditingPosting(null);
  };

  const handleSuccess = () => {
    fetchJobPostings();
  };

  const canEditPosting = (posting: JobPosting, user: any) => {
    // User must have edit permission
    if (!can("jobPostings", "edit")) {
      return false;
    }
    // User can edit if they created the posting
    if (posting.recruiter_id === user?.id) {
      return true;
    }
    // Admin (creator) can edit company-wide postings
    if (posting.visibility === "company" && user?.company_role === "creator") {
      return true;
    }
    return false;
  };

  const canClosePosting = (posting: JobPosting, user: any) => {
    // User must have close permission
    if (!can("jobPostings", "close")) {
      return false;
    }
    // User can close if they created the posting
    if (posting.recruiter_id === user?.id) {
      return true;
    }
    // Admin (creator) can close company-wide postings
    if (posting.visibility === "company" && user?.company_role === "creator") {
      return true;
    }
    return false;
  };

  const getEditButtonTitle = (posting: JobPosting, user: any) => {
    if (posting.recruiter_id !== user?.id && !(posting.visibility === "company" && user?.company_role === "creator")) {
      return "Only the creator of this posting or admins can edit it";
    }
    if (!can("jobPostings", "edit")) {
      return "You don't have permission to edit job postings";
    }
    return "";
  };

  const getCloseButtonTitle = (posting: JobPosting, user: any) => {
    if (posting.recruiter_id !== user?.id && !(posting.visibility === "company" && user?.company_role === "creator")) {
      return "Only the creator of this posting or admins can close it";
    }
    if (!can("jobPostings", "close")) {
      return "You don't have permission to close job postings";
    }
    return "";
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      active: "bg-green-500/20 text-green-400 border-green-500/30",
      paused: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
      closed: "bg-gray-500/20 text-gray-400 border-gray-500/30",
      draft: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    };
    return statusConfig[status as keyof typeof statusConfig] || statusConfig.draft;
  };

  const user = JSON.parse(localStorage.getItem("velric_user") || "{}");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-white">Hiring Roles</h2>
          <p className="text-gray-400 text-sm mt-1">
            Create and manage hiring roles for candidate matching
          </p>
        </div>
        <button
          onClick={() => setIsCreateModalOpen(true)}
          disabled={!can("jobPostings", "create")}
          title={!can("jobPostings", "create") ? "You don't have permission to create job postings" : ""}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg transition-colors ${
            can("jobPostings", "create")
              ? "bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white cursor-pointer"
              : "bg-gray-600/30 text-gray-400 cursor-not-allowed opacity-60"
          }`}
        >
          <Plus className="w-4 h-4" />
          Create New Posting
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-2">
        {["all", "active", "draft", "paused", "closed"].map((filter) => (
          <button
            key={filter}
            onClick={() => setStatusFilter(filter)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              statusFilter === filter
                ? "bg-purple-600 text-white"
                : "bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white"
            }`}
          >
            {filter.charAt(0).toUpperCase() + filter.slice(1)}
          </button>
        ))}
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
        </div>
      ) : jobPostings.length === 0 ? (
        /* Empty State */
        <div className="text-center py-12 px-4 rounded-xl border border-white/10 bg-white/5">
          <Briefcase className="w-16 h-16 text-gray-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">No Hiring Roles Yet</h3>
          <p className="text-gray-400 mb-6">
            {can("jobPostings", "create")
              ? "Create your first hiring role to start matching candidates"
              : "You don't have permission to create hiring roles"}
          </p>
          {can("jobPostings", "create") && (
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create Hiring Role
            </button>
          )}
        </div>
      ) : (
        /* Job Postings Grid */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {jobPostings.map((posting) => (
            <motion.div
              key={posting.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-6 rounded-xl border border-white/10 bg-gradient-to-br from-purple-500/5 to-transparent hover:border-purple-500/30 transition-all"
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-lg font-semibold text-white">
                      {posting.job_title}
                    </h3>
                    {posting.visibility === "company" && (
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-blue-500/20 border border-blue-500/30">
                        <Building2 className="w-3 h-3 text-blue-400" />
                        <span className="text-xs text-blue-300 font-medium">Company</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 text-sm text-gray-400">
                    {posting.department && (
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {posting.department}
                      </span>
                    )}
                    {posting.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {posting.location}
                      </span>
                    )}
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-medium border capitalize ${getStatusBadge(posting.status)}`}
                >
                  {posting.status}
                </span>
              </div>

              {/* Description */}
              {posting.job_description && (
                <p className="text-sm text-gray-300 mb-4 line-clamp-2">
                  {posting.job_description}
                </p>
              )}

              {/* Details */}
              <div className="flex flex-wrap gap-3 mb-4 text-sm text-gray-400">
                {posting.employment_type && (
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {posting.employment_type.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join("-")}
                  </span>
                )}
                {posting.salary_range && (
                  <span className="flex items-center gap-1">
                    <DollarSign className="w-3 h-3" />
                    {posting.salary_range}
                  </span>
                )}
              </div>

              {/* Skills */}
              {posting.required_skills.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs text-gray-400 mb-2">Required Skills:</p>
                  <div className="flex flex-wrap gap-1">
                    {posting.required_skills.slice(0, 5).map((skill) => (
                      <span
                        key={skill}
                        className="px-2 py-1 bg-purple-500/20 border border-purple-500/30 text-purple-300 rounded text-xs"
                      >
                        {skill}
                      </span>
                    ))}
                    {posting.required_skills.length > 5 && (
                      <span className="px-2 py-1 text-gray-400 text-xs">
                        +{posting.required_skills.length - 5} more
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-4 border-t border-white/10">
                <button
                  onClick={() => handleEdit(posting)}
                  disabled={!canEditPosting(posting, user)}
                  title={getEditButtonTitle(posting, user)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                    canEditPosting(posting, user)
                      ? "bg-white/5 hover:bg-white/10 text-white cursor-pointer"
                      : "bg-gray-600/20 text-gray-500 cursor-not-allowed opacity-50"
                  }`}
                >
                  <Edit className="w-3 h-3" />
                  Edit
                </button>

                {posting.status === "active" && (
                  <button
                    onClick={() => handleStatusChange(posting.id, "paused")}
                    disabled={!canEditPosting(posting, user)}
                    title={getEditButtonTitle(posting, user)}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                      canEditPosting(posting, user)
                        ? "bg-white/5 hover:bg-white/10 text-yellow-400 cursor-pointer"
                        : "bg-gray-600/20 text-gray-500 cursor-not-allowed opacity-50"
                    }`}
                  >
                    <Pause className="w-3 h-3" />
                    Deactivate
                  </button>
                )}

                {posting.status === "paused" && (
                  <button
                    onClick={() => handleStatusChange(posting.id, "active")}
                    disabled={!canEditPosting(posting, user)}
                    title={getEditButtonTitle(posting, user)}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                      canEditPosting(posting, user)
                        ? "bg-white/5 hover:bg-white/10 text-green-400 cursor-pointer"
                        : "bg-gray-600/20 text-gray-500 cursor-not-allowed opacity-50"
                    }`}
                  >
                    <Play className="w-3 h-3" />
                    Activate
                  </button>
                )}

                {posting.status !== "closed" && (
                  <button
                    onClick={() => handleStatusChange(posting.id, "closed")}
                    disabled={!canClosePosting(posting, user)}
                    title={getCloseButtonTitle(posting, user)}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm transition-colors ml-auto ${
                      canClosePosting(posting, user)
                        ? "bg-white/5 hover:bg-white/10 text-red-400 cursor-pointer"
                        : "bg-gray-600/20 text-gray-500 cursor-not-allowed opacity-50"
                    }`}
                  >
                    <X className="w-3 h-3" />
                    Close
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      <CreateJobPostingModal
        isOpen={isCreateModalOpen}
        onClose={handleModalClose}
        onSuccess={handleSuccess}
        editingPosting={editingPosting}
      />
    </div>
  );
}
