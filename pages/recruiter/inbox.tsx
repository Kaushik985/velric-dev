import Head from "next/head";
import { useState, useEffect, ReactElement } from "react";
import { useRouter } from "next/router";
import { api } from "@/utils/apiClient";
import { motion } from "framer-motion";
import {
  Calendar,
  Clock,
  User,
  Mail,
  ChevronDown,
  Loader2,
  MessageSquare,
  CheckCircle,
  XCircle,
  Clock as ClockIcon,
  Video,
  Briefcase,
} from "lucide-react";
import { ProtectedDashboardRoute } from "../../components/auth/ProtectedRoute";
import { AccessCodeGuard } from "../../components/recruiter/AccessCodeGuard";
import { WelcomeMessage } from "../../components/dashboard/WelcomeMessage";
import RecruiterDashboardLayout from "@/components/layouts/RecruiterDashboardLayout";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { useSnackbar } from "@/hooks/useSnackbar";
import { NextPageWithLayout } from "../_app";
import RecruiterMessenger from "@/components/recruiter/RecruiterMessenger";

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
  updated_at: string;
}

// Helper to format timezone for display
const formatTimezone = (tz?: string | null): string => {
  if (!tz) return "";
  return tz.replace(/_/g, " ");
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

function InboxContent() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [user, setUser] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [interviewRequests, setInterviewRequests] = useState<InterviewRequest[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<"interviews" | "replies">("interviews");
  const [hasUnreadReplies, setHasUnreadReplies] = useState(false);

  useEffect(() => {
    const checkAuth = () => {
      const userDataString = localStorage.getItem("velric_user");

      if (!userDataString) {
        router.push("/login");
        return;
      }

      try {
        const parsedUser = JSON.parse(userDataString);
        const isRecruiter = Boolean(parsedUser.isRecruiter || parsedUser.is_recruiter);
        if (!isRecruiter) {
          if (parsedUser.onboarded === true) {
            router.push("/user-dashboard");
          } else {
            router.push("/onboard/survey");
          }
          return;
        }
        setUser(parsedUser);
        setIsLoading(false);
      } catch (error) {
        console.error("Error parsing user data:", error);
        router.push("/login");
      }
    };

    checkAuth();
  }, [router]);

  useEffect(() => {
    if (user?.id) {
      setCurrentPage(1);
      fetchInterviewRequests(1, false);
    }
  }, [user?.id]);

  // Refresh replies when switching to replies tab
  useEffect(() => {
    if (activeTab === "interviews") {
      setHasUnreadReplies(false);
    }
  }, [activeTab]);

  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchInterviewRequests = async (page: number = 1, append: boolean = false) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setIsLoadingRequests(true);
    }
    try {
      const response = await api.get(`/api/recruiter/interview-requests?page=${page}&limit=10`);

      if (!response.success) {
        showSnackbar(response.error || "Failed to fetch interview requests", "error");
        if (append) {
          setLoadingMore(false);
        } else {
          setIsLoadingRequests(false);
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
      setIsLoadingRequests(false);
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

  const handleConversationRead = (hasUnread: boolean) => {
    setHasUnreadReplies(hasUnread);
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

  const filteredRequests =
    filterStatus === "all"
      ? interviewRequests
      : interviewRequests.filter((req) => req.status === filterStatus);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0D0D0D]">
        <div className="text-white text-center">
          <div className="w-8 h-8 border-2 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Inbox - Interview Requests | Velric</title>
        <meta name="description" content="View all your scheduled interview requests" />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <WelcomeMessage />

      <div className="text-white">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="mb-8">
            {/* Breadcrumb */}
            <div className="mb-4">
              <Breadcrumb
                items={[
                  { label: 'Recruiter Dashboard', href: '/recruiter-dashboard', icon: <Briefcase strokeWidth={1.1} className="w-5 h-5" /> },
                  { label: 'Inbox' },
                ]}
              />
            </div>

            <h1 className="text-3xl font-serif font-[400] text-white mb-2">Inbox</h1>
            <p className="text-gray-400">View and manage all your scheduled interviews</p>
          </div>

          {/* Tabs */}
          <div className="flex items-center space-x-2 mb-6 border-b border-white/10">
            <button
              onClick={() => setActiveTab("interviews")}
              className={`px-4 py-3 font-medium transition-all border-b-2 ${
                activeTab === "interviews"
                  ? "text-white border-purple-500"
                  : "text-gray-400 border-transparent hover:text-white"
              }`}
            >
              Interview Requests
              <span className="ml-2 text-sm text-gray-400">({interviewRequests.length})</span>
            </button>
            <button
              onClick={() => {
                setActiveTab("replies");
              }}
              className={`px-4 py-3 font-medium transition-all border-b-2 ${
                activeTab === "replies"
                  ? "text-white border-purple-500"
                  : "text-gray-400 border-transparent hover:text-white"
              }`}
            >
              Direct Messages
              {hasUnreadReplies && (
                <span className="ml-2 w-2 h-2 bg-red-500 rounded-full inline-block" />
              )}
            </button>
          </div>

          {/* Filter Tabs for Interview Requests */}
          {activeTab === "interviews" && (
            <div className="flex items-center space-x-2 mb-6 overflow-x-auto pb-2">
              {[
                { value: "all", label: "All" },
                { value: "pending", label: "Pending" },
                { value: "accepted", label: "Accepted" },
                { value: "rejected", label: "Rejected" },
                { value: "completed", label: "Completed" },
                { value: "cancelled", label: "Cancelled" },
              ].map((filter) => (
                <button
                  key={filter.value}
                  onClick={() => setFilterStatus(filter.value)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                    filterStatus === filter.value
                      ? "bg-purple-600/20 text-white border border-purple-500"
                      : "bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white border border-white/10"
                  }`}
                >
                  {filter.label}
                  {filter.value !== "all" && (
                    <span className="ml-2 text-xs">
                      ({interviewRequests.filter((r) => r.status === filter.value).length})
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Interview Requests Content */}
          {activeTab === "interviews" && (
            <>
              {/* Interview Requests List */}
              {isLoadingRequests ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
                  <span className="ml-3 text-gray-400">Loading interview requests...</span>
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 rounded-2xl bg-white/5 border border-white/10">
                  <Calendar className="w-16 h-16 text-gray-600 mb-4" />
                  <p className="text-gray-400 text-lg">No interview requests found</p>
                  <p className="text-gray-500 text-sm mt-2">
                    {filterStatus === "all"
                      ? "You haven't scheduled any interviews yet."
                      : `No ${filterStatus} interview requests.`}
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {filteredRequests.map((request) => {
                    const StatusIcon = STATUS_ICONS[request.status as keyof typeof STATUS_ICONS] || ClockIcon;
                    const statusColor = STATUS_COLORS[request.status as keyof typeof STATUS_COLORS] || STATUS_COLORS.pending;

                    return (
                      <motion.div
                        key={request.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl border border-white/10 bg-white/5 p-6 hover:bg-white/10 transition-all"
                      >
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-3">
                            <h3 className="text-xl font-semibold text-white">{request.interview_type} Interview</h3>
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-medium border ${statusColor} flex items-center space-x-1`}
                            >
                              <StatusIcon className="w-3 h-3" />
                              <span className="capitalize">{request.status}</span>
                            </span>
                          </div>

                          <p className="text-gray-300 mb-4">{request.context}</p>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div className="flex items-center space-x-2 text-gray-400">
                              <User className="w-4 h-4" />
                              <span className="text-sm">
                                {request.candidate_name || "Candidate"}
                                {request.candidate_email && (
                                  <span className="ml-2 text-gray-500">({request.candidate_email})</span>
                                )}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2 text-gray-400">
                              <Clock className="w-4 h-4" />
                              <span className="text-sm">
                                {request.start_time && request.end_time
                                  ? formatTimeRange(request.start_time, request.end_time)
                                  : request.duration
                                    ? `${request.duration} minutes`
                                    : formatTime(request.preferred_time)}
                                {request.recruiter_timezone && (
                                  <span className="text-gray-500 ml-1">({formatTimezone(request.recruiter_timezone)})</span>
                                )}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2 text-gray-400">
                              <Calendar className="w-4 h-4" />
                              <span className="text-sm">
                                {formatDate(request.preferred_date)}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2 text-gray-400">
                              <ClockIcon className="w-4 h-4" />
                              <span className="text-sm">Created: {formatDate(request.created_at)}</span>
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
                                className="text-sm text-blue-400 hover:text-blue-300 underline break-all"
                              >
                                {request.google_meet_link}
                              </a>
                              <a
                                href={request.google_meet_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-2 inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 text-sm font-medium transition-all"
                              >
                                <Video className="w-4 h-4" />
                                <span>Join Meeting</span>
                              </a>
                            </div>
                          )}

                          {request.message && (
                            <div className="mt-3 p-3 rounded-lg bg-white/5 border border-white/10">
                              <div className="flex items-center space-x-2 mb-2">
                                <MessageSquare className="w-4 h-4 text-gray-400" />
                                <span className="text-sm font-medium text-gray-300">Message</span>
                              </div>
                              <p className="text-sm text-gray-400">{request.message}</p>
                            </div>
                          )}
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
                        className="px-6 py-3 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium transition-all flex items-center gap-2"
                      >
                        <ChevronDown className="w-5 h-5" />
                        Show More
                      </button>
                    </div>
                  )}

                  {/* Loading indicator when loading more */}
                  {loadingMore && (
                    <div className="flex justify-center mt-6">
                      <div className="flex items-center gap-2 text-gray-400">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Loading more...</span>
                      </div>
                    </div>
                  )}

                  {/* Pagination Info */}
                  {interviewRequests.length > 0 && (
                    <div className="text-center mt-4 text-gray-400 text-sm">
                      Showing {interviewRequests.length} of {totalCount} requests
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* Candidate Replies Content */}
          {activeTab === "replies" && (
            <RecruiterMessenger 
              key={`messenger-${activeTab}`}
              recruiterId={user?.id}
              showSnackbar={showSnackbar}
              onConversationRead={handleConversationRead}
            />
          )}
        </motion.div>
      </div>
    </>
  );
}

const Inbox: NextPageWithLayout = () => {
  return (
    <ProtectedDashboardRoute>
      <AccessCodeGuard>
        <InboxContent />
      </AccessCodeGuard>
    </ProtectedDashboardRoute>
  );
};

Inbox.getLayout = function getLayout(page: ReactElement) {
  return <RecruiterDashboardLayout activeTab="inbox">{page}</RecruiterDashboardLayout>;
};

export default Inbox;

