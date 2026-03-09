import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, Clock, User, Loader2, Video, MessageSquare } from "lucide-react";
import { useRouter } from "next/router";
import { api } from "@/utils/apiClient";

interface InterviewRequest {
  id: string;
  candidate_id: string;
  candidate_name?: string | null;
  candidate_email?: string | null;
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
}

// Helper to format timezone for display
const formatTimezone = (tz?: string | null): string => {
  if (!tz) return "";
  return tz.replace(/_/g, " ");
};

// Helper function to format single time (removes seconds, converts to 12-hour)
const formatTime12 = (time24: string): string => {
  const [hours, minutes] = time24.split(":");
  const hour = parseInt(hours, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${minutes} ${ampm}`;
};

// Helper function to format time range
const formatTimeRange = (startTime?: string | null, endTime?: string | null): string => {
  if (!startTime || !endTime) return "";
  return `${formatTime12(startTime)} - ${formatTime12(endTime)}`;
};

interface RecruiterNotificationsDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  recruiterId: string;
}

export default function RecruiterNotificationsDropdown({
  isOpen,
  onClose,
  recruiterId,
}: RecruiterNotificationsDropdownProps) {
  const router = useRouter();
  const [interviewRequests, setInterviewRequests] = useState<InterviewRequest[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingFeedbackIds, setPendingFeedbackIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (isOpen && recruiterId) {
      fetchInterviewRequests();
      fetchPendingFeedback();
    }
  }, [isOpen, recruiterId]);

  const fetchPendingFeedback = async () => {
    try {
      console.log("[RecruiterNotificationsDropdown DEBUG] Fetching pending feedback for recruiter:", recruiterId);
      const response = await api.get(`/api/user/pending-feedback`);
      console.log("[RecruiterNotificationsDropdown DEBUG] Pending feedback response:", response);
      
      if (response.success && response.data?.pendingFeedback) {
        const feedbackIds = new Set(
          response.data.pendingFeedback.map((f: any) => f.interviewRequestId)
        );
        console.log("[RecruiterNotificationsDropdown DEBUG] Pending feedback IDs:", Array.from(feedbackIds));
        setPendingFeedbackIds(feedbackIds);
      } else {
        console.log("[RecruiterNotificationsDropdown DEBUG] No pending feedback found or response failed");
      }
    } catch (error) {
      console.error("[RecruiterNotificationsDropdown DEBUG] Error fetching pending feedback:", error);
    }
  };

  const fetchInterviewRequests = async () => {
    setIsLoading(true);
    try {
      const response = await api.get(`/api/recruiter/interview-requests`);
      
      if (!response.success) {
        console.error("Failed to fetch interview requests:", response.error);
        setIsLoading(false);
        return;
      }

      const result = response.data || response;
      setInterviewRequests(result.interviewRequests || []);
    } catch (err: any) {
      console.error("Error fetching interview requests:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  if (!isOpen) return null;

  // Show all requests, sorted by created_at (newest first)
  const sortedRequests = [...interviewRequests].sort((a, b) => {
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  // Use portal to render outside navigation hierarchy
  if (typeof window === 'undefined') return null;

  const dropdownContent = (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, scale: 0.95 }}
        transition={{ duration: 0.2 }}
        className="fixed right-4 top-20 w-96 rounded-xl overflow-hidden z-[9999] notification-dropdown bg-[#1C1C1E] border border-[#6A0DAD]/30 shadow-xl"
        style={{
          maxHeight: "calc(100vh - 120px)",
        }}
      >
        <div className="p-4 border-b border-[#6A0DAD]/30">
          <h3 className="text-lg font-semibold text-white">Interview Requests</h3>
          <p className="text-sm text-white/60">
            {sortedRequests.length} {sortedRequests.length === 1 ? "request" : "requests"}
          </p>
        </div>

        <div className="overflow-y-auto max-h-[400px] custom-scroll">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-purple-600" />
              <span className="ml-2 text-white/60">Loading...</span>
            </div>
          ) : sortedRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 px-4">
              <Calendar className="w-12 h-12 text-white/20 mb-2" />
              <p className="text-white/60 text-sm">No interview requests</p>
            </div>
          ) : (
            <div className="p-2">
              {sortedRequests.map((request) => {
                const statusColors: { [key: string]: string } = {
                  pending: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
                  accepted: "bg-green-500/20 text-green-300 border-green-500/30",
                  rejected: "bg-red-500/20 text-red-300 border-red-500/30",
                  completed: "bg-blue-500/20 text-blue-300 border-blue-500/30",
                  cancelled: "bg-gray-500/20 text-gray-300 border-gray-500/30",
                };
                const statusColor = statusColors[request.status] || statusColors.pending;

                return (
                  <motion.div
                    key={request.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 rounded-lg border border-white/10 bg-white/5 mb-2 hover:bg-white/10 transition-all"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <User className="w-4 h-4 text-white/60" />
                          <span className="text-sm font-semibold text-white">
                            {request.candidate_name || "Candidate"}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusColor} capitalize`}>
                            {request.status}
                          </span>
                        </div>
                        <p className="text-xs text-white/60 mb-2">{request.interview_type} Interview</p>
                        <p className="text-sm text-white/70 line-clamp-2">{request.context}</p>
                      </div>
                    </div>

                    <div className="flex items-center flex-wrap gap-2 text-xs text-white/60 mb-3">
                      <div className="flex items-center space-x-1">
                        <Calendar className="w-3 h-3" />
                        <span>{formatDate(request.preferred_date)}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>
                          {request.start_time && request.end_time
                            ? formatTimeRange(request.start_time, request.end_time)
                            : formatTime12(request.preferred_time)}
                          {request.recruiter_timezone && (
                            <span className="text-white/40 ml-1">({formatTimezone(request.recruiter_timezone)})</span>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Feedback Prompt */}
                    {pendingFeedbackIds.has(request.id) && (
                      <div className="mb-3 p-3 rounded-lg bg-purple-500/10 border border-purple-500/30">
                        <div className="flex items-center gap-2 mb-2">
                          <MessageSquare className="w-4 h-4 text-purple-300" />
                          <span className="text-xs font-semibold text-purple-300">Feedback Requested</span>
                        </div>
                        <p className="text-xs text-purple-200/70 mb-2">
                          Please provide feedback for this interview
                        </p>
                        <button
                          onClick={() => {
                            router.push(`/recruiter/interview/${request.id}/feedback`);
                            onClose();
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium transition-colors flex items-center justify-center gap-2"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Submit Feedback</span>
                        </button>
                      </div>
                    )}

                    {request.google_meet_link && (request.status === "accepted" || request.status === "scheduled") && !pendingFeedbackIds.has(request.id) && (
                      <div className="mb-3">
                        <a
                          href={request.google_meet_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center space-x-2 px-3 py-2 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/30 text-purple-300 text-xs font-medium transition-all"
                        >
                          <Video className="w-3 h-3" />
                          <span>Join Interview</span>
                        </a>
                      </div>
                    )}

                    {request.message && (
                      <div className="text-xs text-white/60 italic mb-2">
                        "{request.message}"
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );

  return createPortal(dropdownContent, document.body);
}

