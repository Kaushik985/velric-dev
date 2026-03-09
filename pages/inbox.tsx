import Head from "next/head";
import { useState, useEffect, ReactElement } from "react";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail,
  MailOpen,
  CheckCircle,
  XCircle,
  Calendar,
  Send,
  Filter,
  Loader2,
  Briefcase,
  Clock,
  User,
  Video,
  MapPin,
  DollarSign,
  FileText,
} from "lucide-react";
import { ProtectedDashboardRoute } from "@/components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layouts/DashboardLayout";
import CandidateReplyModal from "@/components/CandidateReplyModal";
import { NextPageWithLayout } from "./_app";
import { useSnackbar } from "@/hooks/useSnackbar";
import { api } from "@/utils/apiClient";
import ProfileAvatar from "@/components/profile/ProfileAvatar";

interface InboxMessage {
  id: string;
  candidate_id: string;
  message_type: string;
  title: string;
  message: string;
  recruiter_id: string | null;
  recruiter_name: string | null;
  decision_id: string | null;
  is_read: boolean;
  created_at: string;
  updated_at: string;
  interview_request_details?: {
    id: string;
    interview_type: string;
    context: string;
    preferred_date: string;
    preferred_time: string;
    start_time?: string | null;
    end_time?: string | null;
    message: string | null;
    status: string;
    google_meet_link?: string | null;
    recruiter_timezone?: string | null;
    job_posting_id?: string | null;
    job_posting?: {
      id: string;
      job_title: string;
      job_description?: string | null;
      department?: string | null;
      location?: string | null;
      employment_type?: string | null;
      salary_range?: string | null;
      required_skills?: string[] | null;
      preferred_skills?: string[] | null;
    } | null;
  };
}

const MESSAGE_TYPE_CONFIG = {
  offer: {
    icon: Send,
    color: "text-green-400",
    bgColor: "bg-green-500/10",
    borderColor: "border-green-500/30",
  },
  rejection: {
    icon: XCircle,
    color: "text-red-400",
    bgColor: "bg-red-500/10",
    borderColor: "border-red-500/30",
  },
  interview_request: {
    icon: Calendar,
    color: "text-blue-400",
    bgColor: "bg-blue-500/10",
    borderColor: "border-blue-500/30",
  },
  stage_advancement: {
    icon: CheckCircle,
    color: "text-green-400",
    bgColor: "bg-green-500/10",
    borderColor: "border-green-500/30",
  },
  system: {
    icon: Mail,
    color: "text-purple-400",
    bgColor: "bg-purple-500/10",
    borderColor: "border-purple-500/30",
  },
};

function InboxPageContent() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [user, setUser] = useState<any>(null);
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMessage, setSelectedMessage] = useState<InboxMessage | null>(null);
  const [filterType, setFilterType] = useState<string>("all");
  const [unreadCount, setUnreadCount] = useState(0);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [isReplyModalOpen, setIsReplyModalOpen] = useState(false);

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
        
        if (isRecruiter) {
          router.push("/recruiter/inbox");
          return;
        }

        setUser(parsedUser);
      } catch (error) {
        console.error("Error parsing user data:", error);
        router.push("/login");
      }
    };

    checkAuth();
  }, [router]);

  useEffect(() => {
    if (user?.id) {
      fetchMessages();
    }
  }, [user, filterType]);

  const fetchMessages = async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams();

      if (filterType !== "all") {
        params.append("messageType", filterType);
      }

      const response = await api.get(`/api/candidate/inbox-messages?${params.toString()}`);

      if (!response.success) {
        throw new Error(response.error || "Failed to fetch messages");
      }

      setMessages(response.data?.messages || []);
      setUnreadCount(response.data?.unreadCount || 0);
    } catch (error: any) {
      console.error("Error fetching messages:", error);
      showSnackbar(error.message || "Failed to load messages", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const markAsRead = async (messageId: string) => {
    try {
      const response = await api.post("/api/candidate/mark-message-read", {
        messageId,
      });

      if (!response.success) {
        throw new Error(response.error || "Failed to mark message as read");
      }

      // Update local state
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === messageId ? { ...msg, is_read: true } : msg
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (error: any) {
      console.error("Error marking message as read:", error);
    }
  };

  const handleMessageClick = (message: InboxMessage) => {
    setSelectedMessage(message);
    if (!message.is_read) {
      markAsRead(message.id);
    }
  };

  const handleAcceptInterview = async (interviewRequestId: string) => {
    setActionLoading('accept');

    try {
      const response = await api.post(
        `/api/user/interview-requests/${interviewRequestId}/accept`,
        {}
      );

      if (response.success) {
        showSnackbar('Interview request accepted successfully!', 'success');

        // Refresh messages to update status
        await fetchMessages();

        // Update the selected message with the refreshed data
        if (selectedMessage) {
          const params = new URLSearchParams();
          if (filterType !== "all") {
            params.append("messageType", filterType);
          }
          const messagesResponse = await api.get(`/api/candidate/inbox-messages?${params.toString()}`);
          if (messagesResponse.success) {
            const updatedMessage = messagesResponse.data?.messages?.find(
              (msg: InboxMessage) => msg.id === selectedMessage.id
            );
            if (updatedMessage) {
              setSelectedMessage(updatedMessage);
            }
          }
        }
      } else {
        showSnackbar(response.error || 'Failed to accept interview', 'error');
      }
    } catch (err: any) {
      console.error('Error accepting interview:', err);
      showSnackbar(err.message || 'Failed to accept interview', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectInterview = async (interviewRequestId: string) => {
    setActionLoading('reject');

    try {
      const response = await api.post(
        `/api/user/interview-requests/${interviewRequestId}/reject`,
        {}
      );

      if (response.success) {
        showSnackbar('Interview request rejected', 'success');

        // Refresh messages to update status
        await fetchMessages();

        // Update the selected message with the refreshed data
        if (selectedMessage) {
          const params = new URLSearchParams();
          if (filterType !== "all") {
            params.append("messageType", filterType);
          }
          const messagesResponse = await api.get(`/api/candidate/inbox-messages?${params.toString()}`);
          if (messagesResponse.success) {
            const updatedMessage = messagesResponse.data?.messages?.find(
              (msg: InboxMessage) => msg.id === selectedMessage.id
            );
            if (updatedMessage) {
              setSelectedMessage(updatedMessage);
            }
          }
        }
      } else {
        showSnackbar(response.error || 'Failed to reject interview', 'error');
      }
    } catch (err: any) {
      console.error('Error rejecting interview:', err);
      showSnackbar(err.message || 'Failed to reject interview', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) {
      return `${diffMins}m ago`;
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else if (diffDays < 7) {
      return `${diffDays}d ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const filteredMessages = messages;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-purple-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Loading Inbox...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Inbox | Velric</title>
        <meta name="description" content="View your messages and updates" />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <div className="p-8">
        {/* Header */}
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-4xl font-extrabold text-white mb-2">Inbox</h1>
                <p className="text-gray-400">
                  {unreadCount > 0
                    ? `You have ${unreadCount} unread message${unreadCount !== 1 ? "s" : ""}`
                    : "All caught up!"}
                </p>
              </div>
              <button
                onClick={() => router.push("/user-dashboard")}
                className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors text-gray-400 hover:text-white"
              >
                Back to Dashboard
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center space-x-2">
              {["all", "offer", "rejection", "interview_request"].map((type) => (
                <button
                  key={type}
                  onClick={() => setFilterType(type)}
                  className={`px-4 py-2 rounded-lg transition-all ${
                    filterType === type
                      ? "bg-purple-600 text-white"
                      : "bg-[#1C1C1E]/80 text-gray-400 hover:text-white hover:bg-white/10 border border-white/10"
                  }`}
                >
                  {type === "all"
                    ? "All"
                    : type === "offer"
                    ? "Offers"
                    : type === "rejection"
                    ? "Updates"
                    : "Interviews"}
                </button>
              ))}
            </div>
          </motion.div>

          {/* Messages Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Message List */}
            <div className="lg:col-span-1 space-y-3">
              {filteredMessages.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10">
                  <Mail className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-300">No messages yet</p>
                </div>
              ) : (
                <AnimatePresence>
                  {filteredMessages.map((message, index) => {
                    const config = MESSAGE_TYPE_CONFIG[message.message_type as keyof typeof MESSAGE_TYPE_CONFIG] || MESSAGE_TYPE_CONFIG.system;
                    const Icon = config.icon;
                    const isSelected = selectedMessage?.id === message.id;

                    return (
                      <motion.div
                        key={message.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ delay: index * 0.05 }}
                        onClick={() => handleMessageClick(message)}
                        className={`p-4 rounded-xl cursor-pointer transition-all ${
                          isSelected
                            ? "bg-purple-500/20 border-purple-500/30 shadow-sm"
                            : "bg-[#1C1C1E]/80 hover:bg-white/5 border-white/10 hover:shadow-sm"
                        } border`}
                      >
                        <div className="flex items-start space-x-3">
                          <div className={`w-10 h-10 rounded-full ${config.bgColor} border ${config.borderColor} flex items-center justify-center flex-shrink-0`}>
                            <Icon className={`w-5 h-5 ${config.color}`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <h3 className={`text-sm font-semibold ${message.is_read ? "text-gray-400" : "text-white"} truncate`}>
                                {message.title}
                              </h3>
                              {!message.is_read && (
                                <div className="w-2 h-2 rounded-full bg-purple-600 flex-shrink-0 ml-2" />
                              )}
                            </div>
                            <p className="text-xs text-gray-400 mb-1">
                              {message.recruiter_name || "Velric"}
                            </p>
                            <p className="text-xs text-gray-400">
                              {formatDate(message.created_at)}
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>

            {/* Message Detail */}
            <div className="lg:col-span-2">
              {selectedMessage ? (
                <motion.div
                  key={selectedMessage.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-8 rounded-2xl bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10"
                >
                  {(() => {
                    const config = MESSAGE_TYPE_CONFIG[selectedMessage.message_type as keyof typeof MESSAGE_TYPE_CONFIG] || MESSAGE_TYPE_CONFIG.system;
                    const Icon = config.icon;

                    return (
                      <>
                        <div className="flex items-start space-x-4 mb-6">
                          <div className={`w-14 h-14 rounded-full ${config.bgColor} border ${config.borderColor} flex items-center justify-center`}>
                            <Icon className={`w-7 h-7 ${config.color}`} />
                          </div>
                          <div className="flex-1">
                            <h2 className="text-2xl font-bold text-white mb-2">
                              {selectedMessage.title}
                            </h2>
                            <div className="flex items-center space-x-4 text-sm text-gray-400">
                              <div className="flex items-center space-x-2">
                                <User className="w-4 h-4" />
                                <span>{selectedMessage.recruiter_name || "Velric"}</span>
                              </div>
                              <div className="flex items-center space-x-2">
                                <Clock className="w-4 h-4" />
                                <span>{new Date(selectedMessage.created_at).toLocaleString()}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-6">
                          {/* Recruiter Profile Information */}
                          {selectedMessage.message_type === 'interview_request' &&
                           selectedMessage.interview_request_details?.recruiter_profile && (
                            <div className="mb-6 p-4 rounded-lg bg-blue-500/10 border border-blue-500/30">
                              <div className="flex items-start space-x-4">
                                <ProfileAvatar
                                  imageUrl={selectedMessage.interview_request_details.recruiter_profile.profile_image}
                                  name={selectedMessage.interview_request_details.recruiter_profile.name || 'Recruiter'}
                                  size="sm"
                                  className="border-2 border-blue-500/30"
                                />
                                <div className="flex-1">
                                  {selectedMessage.interview_request_details.recruiter_profile.company && (
                                    <div>
                                      <p className="text-xs text-white/60 mb-1">Company</p>
                                      <p className="text-lg font-semibold text-white mb-1">
                                        {selectedMessage.interview_request_details.recruiter_profile.company}
                                      </p>
                                    </div>
                                  )}
                                  {selectedMessage.interview_request_details.recruiter_profile.bio && (
                                    <p className="text-sm text-white/60">{selectedMessage.interview_request_details.recruiter_profile.bio}</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Job Posting Information */}
                          {selectedMessage.message_type === 'interview_request' &&
                           selectedMessage.interview_request_details?.job_posting && (
                            <div className="mb-6 p-4 rounded-lg bg-purple-500/10 border border-purple-500/30">
                              <div className="flex items-center space-x-2 mb-3">
                                <Briefcase className="w-4 h-4 text-purple-400" />
                                <h4 className="text-sm font-semibold text-purple-300">Job Position</h4>
                              </div>
                              <div className="space-y-2">
                                <h5 className="text-lg font-semibold text-white">{selectedMessage.interview_request_details.job_posting.job_title}</h5>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-white/70">
                                  {selectedMessage.interview_request_details.job_posting.department && (
                                    <div className="flex items-center space-x-1">
                                      <span className="text-white/50">Department:</span>
                                      <span>{selectedMessage.interview_request_details.job_posting.department}</span>
                                    </div>
                                  )}
                                  {selectedMessage.interview_request_details.job_posting.location && (
                                    <div className="flex items-center space-x-1">
                                      <MapPin className="w-3 h-3 text-white/50" />
                                      <span>{selectedMessage.interview_request_details.job_posting.location}</span>
                                    </div>
                                  )}
                                  {selectedMessage.interview_request_details.job_posting.employment_type && (
                                    <div className="flex items-center space-x-1">
                                      <span className="text-white/50">Type:</span>
                                      <span className="capitalize">{selectedMessage.interview_request_details.job_posting.employment_type.replace('-', ' ')}</span>
                                    </div>
                                  )}
                                  {selectedMessage.interview_request_details.job_posting.salary_range && (
                                    <div className="flex items-center space-x-1">
                                      <DollarSign className="w-3 h-3 text-white/50" />
                                      <span>{selectedMessage.interview_request_details.job_posting.salary_range}</span>
                                    </div>
                                  )}
                                </div>
                                {selectedMessage.interview_request_details.job_posting.job_description && (
                                  <p className="text-sm text-white/60 mt-2 line-clamp-4">{selectedMessage.interview_request_details.job_posting.job_description}</p>
                                )}
                                {(selectedMessage.interview_request_details.job_posting.required_skills && selectedMessage.interview_request_details.job_posting.required_skills.length > 0) && (
                                  <div className="mt-2">
                                    <span className="text-xs text-white/50">Required Skills: </span>
                                    <span className="text-xs text-white/70">{selectedMessage.interview_request_details.job_posting.required_skills.join(', ')}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          <div
                            className="text-gray-300 leading-relaxed space-y-4"
                            dangerouslySetInnerHTML={{
                              __html: selectedMessage.message
                                .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>')
                                .replace(/\n\n/g, '</p><p class="mt-4">')
                                .replace(/\n/g, '<br />')
                            }}
                          />
                          
                          {selectedMessage.message_type === 'interview_request' &&
                           selectedMessage.interview_request_details?.google_meet_link &&
                           (selectedMessage.interview_request_details.status === 'accepted' ||
                            selectedMessage.interview_request_details.status === 'scheduled') && (
                            <div className="mt-6 p-4 rounded-lg bg-blue-500/10 border border-blue-500/30">
                              <div className="flex items-center space-x-2 mb-2">
                                <Video className="w-4 h-4 text-blue-400" />
                                <span className="text-sm font-medium text-blue-300">Interview Meet Link</span>
                              </div>
                              <a
                                href={selectedMessage.interview_request_details.google_meet_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-blue-400 hover:text-blue-300 underline break-all block mb-2"
                              >
                                {selectedMessage.interview_request_details.google_meet_link}
                              </a>
                              <a
                                href={selectedMessage.interview_request_details.google_meet_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 text-sm font-medium transition-all"
                              >
                                <Video className="w-4 h-4" />
                                <span>Join Interview</span>
                              </a>
                            </div>
                          )}

                          {/* Accept/Reject Buttons for Pending Interviews */}
                          {selectedMessage.message_type === 'interview_request' &&
                           selectedMessage.interview_request_details?.status === 'pending' && (
                            <div className="mt-6 p-4 rounded-lg bg-purple-500/10 border border-purple-500/30">
                              <h4 className="text-sm font-medium text-white mb-3">
                                Interview Response Required
                              </h4>
                              <p className="text-sm text-gray-400 mb-4">
                                Please accept or reject this interview request.
                              </p>
                              <div className="flex gap-3">
                                <button
                                  onClick={() => handleAcceptInterview(selectedMessage.interview_request_details!.id)}
                                  disabled={actionLoading !== null}
                                  className="flex-1 px-4 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-green-600/50 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                                >
                                  {actionLoading === 'accept' ? (
                                    <>
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                      <span>Accepting...</span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle className="w-4 h-4" />
                                      <span>Accept Interview</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  onClick={() => handleRejectInterview(selectedMessage.interview_request_details!.id)}
                                  disabled={actionLoading !== null}
                                  className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-red-600/50 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                                >
                                  {actionLoading === 'reject' ? (
                                    <>
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                      <span>Rejecting...</span>
                                    </>
                                  ) : (
                                    <>
                                      <XCircle className="w-4 h-4" />
                                      <span>Reject Interview</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}

                          {/* View Feedback Button for Offers/Rejections */}
                          {(selectedMessage.message_type === 'offer' || selectedMessage.message_type === 'rejection') &&
                           selectedMessage.interview_request_id && (
                            <div className="mt-6 p-4 rounded-lg bg-purple-500/10 border border-purple-500/30">
                              <h4 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                                <FileText className="w-4 h-4" />
                                Interview Feedback Available
                              </h4>
                              <p className="text-sm text-gray-400 mb-4">
                                View detailed feedback from your interview to understand the decision.
                              </p>
                              <button
                                onClick={() => router.push(`/interview/${selectedMessage.interview_request_id}/feedback`)}
                                className="w-full px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                              >
                                <FileText className="w-4 h-4" />
                                <span>View Interview Feedback</span>
                              </button>
                            </div>
                          )}

                          {/* Status Badge for All Interview Requests */}
                          {selectedMessage.message_type === 'interview_request' &&
                           selectedMessage.interview_request_details?.status && (
                            <div className="mt-4">
                              <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                                selectedMessage.interview_request_details.status === 'accepted' ||
                                selectedMessage.interview_request_details.status === 'scheduled'
                                  ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                                  : selectedMessage.interview_request_details.status === 'pending'
                                  ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                                  : selectedMessage.interview_request_details.status === 'rejected'
                                  ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                  : selectedMessage.interview_request_details.status === 'completed'
                                  ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                                  : 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                              }`}>
                                <span className="capitalize">
                                  {selectedMessage.interview_request_details.status}
                                </span>
                              </div>
                            </div>
                          )}

                          {/* Reply Button for Messages (exclude interview requests) */}
                          {selectedMessage.message_type !== 'interview_request' && (
                            <div className="mt-6 flex items-center justify-end">
                              <button
                                onClick={() => setIsReplyModalOpen(true)}
                                className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                              >
                                <Send className="w-4 h-4" />
                                <span>Reply</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </motion.div>
              ) : (
                <div className="h-full flex items-center justify-center p-8 rounded-2xl bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10">
                  <div className="text-center">
                    <MailOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-300">Select a message to view details</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Reply Modal */}
          {selectedMessage && (
            <CandidateReplyModal
              isOpen={isReplyModalOpen}
              onClose={() => setIsReplyModalOpen(false)}
              messageId={selectedMessage.id}
              messageTitle={selectedMessage.title}
              messageContent={selectedMessage.message}
              messageType={selectedMessage.message_type}
              recruiterName={selectedMessage.recruiter_name}
              recruiterId={selectedMessage.recruiter_id}
              onReplySubmitted={() => {
                // Optionally refresh messages after reply
                showSnackbar('Reply sent successfully!', 'success');
              }}
            />
          )}
      </div>
    </>
  );
}

const InboxPage: NextPageWithLayout = InboxPageContent;

InboxPage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="inbox">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default InboxPage;
