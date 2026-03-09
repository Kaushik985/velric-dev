import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import { X, Calendar, Clock, User, MessageSquare, CheckCircle, XCircle, Clock as ClockIcon, Code, Play, Video, ChevronDown, Loader2, Briefcase, MapPin, DollarSign } from "lucide-react";
import { useSnackbar } from "@/hooks/useSnackbar";
import { api } from "@/utils/apiClient";

interface JobPosting {
  id: string;
  job_title: string;
  job_description?: string | null;
  department?: string | null;
  location?: string | null;
  employment_type?: string | null;
  salary_range?: string | null;
  required_skills?: string[] | null;
  preferred_skills?: string[] | null;
}

interface InterviewRequest {
  id: string;
  recruiter_id: string;
  recruiter_name?: string | null;
  recruiter_email?: string | null;
  interview_type: string;
  context: string;
  duration?: number; // Optional for backward compatibility
  preferred_date: string;
  preferred_time: string;
  start_time?: string | null;
  end_time?: string | null;
  message: string | null;
  status: string;
  google_meet_link?: string | null;
  recruiter_timezone?: string | null;
  created_at: string;
  job_posting?: JobPosting | null;
}

// Helper to format timezone for display
const formatTimezone = (tz?: string | null): string => {
  if (!tz) return "";
  return tz.replace(/_/g, " ");
};

// Helper function to calculate duration from time range
const calculateDuration = (startTime?: string | null, endTime?: string | null): number | null => {
  if (!startTime || !endTime) return null;
  const [startHours, startMinutes] = startTime.split(":").map(Number);
  const [endHours, endMinutes] = endTime.split(":").map(Number);
  const startTotal = startHours * 60 + startMinutes;
  const endTotal = endHours * 60 + endMinutes;
  return endTotal - startTotal;
};

// Helper function to format time range
const formatTimeRange = (startTime?: string | null, endTime?: string | null): string => {
  if (!startTime || !endTime) return "";
  const formatTime12 = (time24: string): string => {
    const [hours, minutes] = time24.split(":");
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };
  return `${formatTime12(startTime)} - ${formatTime12(endTime)}`;
};

interface InterviewRequestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
}

const STATUS_COLORS = {
  pending: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
  accepted: "bg-green-500/20 text-green-300 border-green-500/30",
  rejected: "bg-red-500/20 text-red-300 border-red-500/30",
  completed: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  cancelled: "bg-gray-500/20 text-gray-300 border-gray-500/30",
};

const STATUS_ICONS = {
  pending: ClockIcon,
  accepted: CheckCircle,
  rejected: XCircle,
  completed: CheckCircle,
  cancelled: XCircle,
};

export default function InterviewRequestsModal({
  isOpen,
  onClose,
  userId,
}: InterviewRequestsModalProps) {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [interviewRequests, setInterviewRequests] = useState<InterviewRequest[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleStartTechnicalInterview = (requestId: string) => {
    router.push(`/interview/${requestId}`);
    onClose();
  };

  useEffect(() => {
    if (isOpen && userId) {
      setCurrentPage(1);
      fetchInterviewRequests(1, false);
    }
  }, [isOpen, userId]);

  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchInterviewRequests = async (page: number = 1, append: boolean = false) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setIsLoading(true);
    }
    try {
      const response = await api.get(`/api/user/interview-requests?page=${page}&limit=10`);
      
      if (!response.success) {
        showSnackbar(response.error || "Failed to fetch interview requests", "error");
        if (append) {
          setLoadingMore(false);
        } else {
          setIsLoading(false);
        }
        return;
      }

      const result = response.data || response;
      const newRequests = result.interviewRequests || [];
      
      if (append) {
        setInterviewRequests((prev) => [...prev, ...newRequests]);
      } else {
        setInterviewRequests(newRequests);
      }
      
      setHasMore(result.pagination?.hasNext || false);
      setTotalCount(result.pagination?.total || result.count || 0);
    } catch (err: any) {
      console.error("Error fetching interview requests:", err);
      const errorMessage = err instanceof TypeError && err.message.includes("fetch")
        ? "Network error. Please check your connection."
        : err.message || "Failed to fetch interview requests";
      showSnackbar(errorMessage, "error");
    } finally {
      setIsLoading(false);
      setLoadingMore(false);
    }
  };

  const loadMore = () => {
    if (hasMore && !loadingMore) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
      fetchInterviewRequests(nextPage, true);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatTime = (timeString: string) => {
    const [hours, minutes] = timeString.split(":");
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative w-full max-w-3xl mx-4 sm:mx-auto max-h-[90vh] overflow-hidden rounded-lg border border-[#6A0DAD]/30 bg-[#1C1C1E] backdrop-blur-sm"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between p-6 border-b border-[#6A0DAD]/30">
            <div className="flex items-center space-x-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#9333EA]/20">
                <Calendar className="w-5 h-5 text-[#C084FC]" />
              </div>
              <div>
                <h2 className="text-2xl font-[400] text-white">Interview Requests</h2>
                <p className="text-sm text-white/60 font-[400]">
                  {totalCount || interviewRequests.length} {(totalCount || interviewRequests.length) === 1 ? "request" : "requests"}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors shrink-0 p-1 rounded hover:bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)] custom-scroll">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-8 h-8 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                <span className="ml-3 text-white/60">Loading interview requests...</span>
              </div>
            ) : interviewRequests.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Calendar className="w-16 h-16 text-white/20 mb-4" />
                <p className="text-white/60 text-lg">No interview requests yet</p>
                <p className="text-white/40 text-sm mt-2">You'll see interview requests here when recruiters schedule interviews with you.</p>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {interviewRequests.map((request) => {
                  const StatusIcon = STATUS_ICONS[request.status as keyof typeof STATUS_ICONS] || ClockIcon;
                  const statusColor = STATUS_COLORS[request.status as keyof typeof STATUS_COLORS] || STATUS_COLORS.pending;

                  return (
                    <motion.div
                      key={request.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-xl border border-white/10 bg-white/5 p-5 hover:bg-white/10 transition-all"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-3">
                            <h3 className="text-lg font-semibold text-white">{request.interview_type} Interview</h3>
                            <span className={`px-3 py-1 rounded-full text-xs font-medium border ${statusColor} flex items-center space-x-1`}>
                              <StatusIcon className="w-3 h-3" />
                              <span className="capitalize">{request.status}</span>
                            </span>
                          </div>

                          <p className="text-white/80 mb-4">{request.context}</p>

                          {/* Job Posting Information */}
                          {request.job_posting && (
                            <div className="mb-4 p-4 rounded-lg bg-purple-500/10 border border-purple-500/30">
                              <div className="flex items-center space-x-2 mb-3">
                                <Briefcase className="w-4 h-4 text-purple-400" />
                                <h4 className="text-sm font-semibold text-purple-300">Job Position</h4>
                              </div>
                              <div className="space-y-2">
                                <h5 className="text-base font-semibold text-white">{request.job_posting.job_title}</h5>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-white/70">
                                  {request.job_posting.department && (
                                    <div className="flex items-center space-x-1">
                                      <span className="text-white/50">Department:</span>
                                      <span>{request.job_posting.department}</span>
                                    </div>
                                  )}
                                  {request.job_posting.location && (
                                    <div className="flex items-center space-x-1">
                                      <MapPin className="w-3 h-3 text-white/50" />
                                      <span>{request.job_posting.location}</span>
                                    </div>
                                  )}
                                  {request.job_posting.employment_type && (
                                    <div className="flex items-center space-x-1">
                                      <span className="text-white/50">Type:</span>
                                      <span className="capitalize">{request.job_posting.employment_type.replace('-', ' ')}</span>
                                    </div>
                                  )}
                                  {request.job_posting.salary_range && (
                                    <div className="flex items-center space-x-1">
                                      <DollarSign className="w-3 h-3 text-white/50" />
                                      <span>{request.job_posting.salary_range}</span>
                                    </div>
                                  )}
                                </div>
                                {request.job_posting.job_description && (
                                  <p className="text-sm text-white/60 mt-2 line-clamp-3">{request.job_posting.job_description}</p>
                                )}
                                {(request.job_posting.required_skills && request.job_posting.required_skills.length > 0) && (
                                  <div className="mt-2">
                                    <span className="text-xs text-white/50">Required Skills: </span>
                                    <span className="text-xs text-white/70">{request.job_posting.required_skills.join(', ')}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-4 mb-4">
                            <div className="flex items-center space-x-2 text-white/60">
                              <User className="w-4 h-4" />
                              <span className="text-sm">
                                {request.recruiter_name || "Recruiter"}
                                {request.recruiter_email && (
                                  <span className="ml-2 text-white/40">({request.recruiter_email})</span>
                                )}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2 text-white/60">
                              <Clock className="w-4 h-4" />
                              <span className="text-sm">
                                {request.start_time && request.end_time
                                  ? formatTimeRange(request.start_time, request.end_time)
                                  : request.duration
                                    ? `${request.duration} minutes`
                                    : formatTime(request.preferred_time)}
                                {request.recruiter_timezone && (
                                  <span className="text-white/40 ml-1">({formatTimezone(request.recruiter_timezone)})</span>
                                )}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2 text-white/60">
                              <Calendar className="w-4 h-4" />
                              <span className="text-sm">
                                {formatDate(request.preferred_date)}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2 text-white/60">
                              <ClockIcon className="w-4 h-4" />
                              <span className="text-sm">{formatDate(request.created_at)}</span>
                            </div>
                          </div>

                          {request.google_meet_link && (request.status === "accepted" || request.status === "scheduled") && (
                            <div className="mt-3 p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
                              <div className="flex items-center space-x-2 mb-2">
                                <Video className="w-4 h-4 text-blue-400" />
                                <span className="text-sm font-medium text-blue-300">Interview Meet Link</span>
                              </div>
                              <a
                                href={request.google_meet_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-blue-400 hover:text-blue-300 underline break-all block mb-2"
                              >
                                {request.google_meet_link}
                              </a>
                              <a
                                href={request.google_meet_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 text-sm font-medium transition-all"
                              >
                                <Video className="w-4 h-4" />
                                <span>Join Meeting</span>
                              </a>
                            </div>
                          )}

                          {request.message && (
                            <div className="mt-3 p-3 rounded-lg bg-white/5 border border-white/10">
                              <div className="flex items-center space-x-2 mb-2">
                                <MessageSquare className="w-4 h-4 text-white/60" />
                                <span className="text-sm font-medium text-white/80">Message from Recruiter</span>
                              </div>
                              <p className="text-sm text-white/70">{request.message}</p>
                            </div>
                          )}

                          {/* Action Buttons */}
                          <div className="mt-4 flex gap-3">
                            {request.interview_type.toLowerCase() === "technical" && request.status === "accepted" && (
                              <button
                                onClick={() => handleStartTechnicalInterview(request.id)}
                                className="flex items-center gap-2 px-4 py-2 bg-cyan-500/20 text-cyan-400 rounded-lg hover:bg-cyan-500/30 transition-colors border border-cyan-500/30"
                              >
                                <Code className="w-4 h-4" />
                                <span>Start Coding Interview</span>
                              </button>
                            )}
                            {request.status === "pending" && (
                              <div className="flex gap-2">
                                <button
                                  onClick={async () => {
                                    try {
                                      const response = await api.post(`/api/user/interview-requests/${request.id}/accept`);
                                      if (response.success) {
                                        showSnackbar("Interview request accepted", "success");
                                        setCurrentPage(1);
                                        fetchInterviewRequests(1, false);
                                      } else {
                                        showSnackbar(response.error || "Failed to accept", "error");
                                      }
                                    } catch (err: any) {
                                      showSnackbar("Failed to accept interview", "error");
                                    }
                                  }}
                                  className="flex items-center gap-2 px-4 py-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors border border-green-500/30"
                                >
                                  <CheckCircle className="w-4 h-4" />
                                  <span>Accept</span>
                                </button>
                                <button
                                  onClick={async () => {
                                    try {
                                      const response = await api.post(`/api/user/interview-requests/${request.id}/reject`);
                                      if (response.success) {
                                        showSnackbar("Interview request rejected", "success");
                                        setCurrentPage(1);
                                        fetchInterviewRequests(1, false);
                                      } else {
                                        showSnackbar(response.error || "Failed to reject", "error");
                                      }
                                    } catch (err: any) {
                                      showSnackbar("Failed to reject interview", "error");
                                    }
                                  }}
                                  className="flex items-center gap-2 px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors border border-red-500/30"
                                >
                                  <XCircle className="w-4 h-4" />
                                  <span>Reject</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                    );
                  })}
                </div>

                {/* Show More Button */}
                {hasMore && !loadingMore && (
                  <div className="flex justify-center mt-6">
                    <button
                      onClick={loadMore}
                      className="px-6 py-3 rounded-lg bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-700 hover:to-blue-600 text-white font-medium transition-all flex items-center gap-2"
                    >
                      <ChevronDown className="w-5 h-5" />
                      Show More
                    </button>
                  </div>
                )}

                {/* Loading indicator when loading more */}
                {loadingMore && (
                  <div className="flex justify-center mt-6">
                    <div className="flex items-center gap-2 text-white/60">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Loading more...</span>
                    </div>
                  </div>
                )}

                {/* Pagination Info */}
                {interviewRequests.length > 0 && (
                  <div className="text-center mt-4 text-white/60 text-sm">
                    Showing {interviewRequests.length} of {totalCount} requests
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

