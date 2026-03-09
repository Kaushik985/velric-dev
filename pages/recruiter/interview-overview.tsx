"use client";

import { useState, useEffect, ReactElement } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { motion } from "framer-motion";
import {
  User,
  Briefcase,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  AlertCircle,
  Target,
  ExternalLink,
  Mail,
  Building2,
  MoreVertical,
  Trash2,
  Edit2,
  MapPin,
  Lock,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { api } from "@/utils/apiClient";
import { usePermissions } from "@/hooks/usePermissions";
import ScheduleInterviewFormModal from "@/components/recruiter/ScheduleInterviewFormModal";
import RescheduleInterviewModal from "@/components/recruiter/RescheduleInterviewModal";
import RecruiterDecisionModal, { DecisionType } from "@/components/recruiter/RecruiterDecisionModal";
import RecruiterDashboardLayout from "@/components/layouts/RecruiterDashboardLayout";
import { ProtectedDashboardRoute } from "@/components/auth/ProtectedRoute";
import { NextPageWithLayout } from "../_app";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

const SkillTag = ({ children }: { children: React.ReactNode }) => (
  <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-xs text-gray-300">
    {children}
  </span>
);

interface InterviewOverviewData {
  candidate: {
    id: string;
    name: string;
    email: string;
  };
  jobPosting: {
    id: string;
    job_title: string;
    department: string;
    interview_stages: string[];
    total_stages: number;
  };
  interviews: Array<{
    id: string;
    interview_type: string;
    current_stage: number;
    stage_name: string;
    is_final_stage: boolean;
    scheduled_datetime: string;
    interview_status: string;
    preferred_date: string;
    preferred_time: string;
    google_meet_link?: string;
    created_at: string;
    updated_at: string;
  }>;
  currentStage: number;
  completedStages: number;
  totalStages: number;
  allStagesComplete: boolean;
  canMakeDecision: boolean;
  nextStageName: string | null;
  hasNextStage: boolean;
  latestDecision: {
    decision_type: string;
    created_at: string;
  } | null;
}

function InterviewOverviewContent() {
  const router = useRouter();
  const { candidateId, jobPostingId } = router.query;
  const { can } = usePermissions();

  const [data, setData] = useState<InterviewOverviewData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isDecisionModalOpen, setIsDecisionModalOpen] = useState(false);
  const [decisionType, setDecisionType] = useState<DecisionType | null>(null);
  const [recruiterId, setRecruiterId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const [rescheduleInterviewId, setRescheduleInterviewId] = useState<string | null>(null);
  const [rescheduleInterviewData, setRescheduleInterviewData] = useState<{ date: string; time: string; startTime?: string; endTime?: string; type: string } | null>(null);
  const [isRescheduleModalOpen, setIsRescheduleModalOpen] = useState(false);

  useEffect(() => {
    if (router.isReady && candidateId && jobPostingId) {
      fetchOverviewData();
    }
  }, [router.isReady, candidateId, jobPostingId]);

  useEffect(() => {
    const userDataString = localStorage.getItem("velric_user");
    if (userDataString) {
      try {
        const parsedUser = JSON.parse(userDataString);
        setRecruiterId(parsedUser.id);
      } catch (error) {
        console.error("Error parsing user data:", error);
      }
    }
  }, []);

  const fetchOverviewData = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.get(
        `/api/recruiter/interview-overview?candidateId=${candidateId}&jobPostingId=${jobPostingId}`
      );

      if (!response.success) {
        throw new Error(response.error || "Failed to fetch interview overview");
      }

      setData(response.data);
    } catch (err: any) {
      console.error("Error fetching overview:", err);
      setError(err.message || "Failed to load interview overview");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOffer = () => {
    setDecisionType('offer');
    setIsDecisionModalOpen(true);
  };

  const handleSendRejection = () => {
    setDecisionType('reject');
    setIsDecisionModalOpen(true);
  };

  const handleDecisionConfirm = async (formData: any) => {
    if (!recruiterId || !data) return;

    const latestInterview = data.interviews[data.interviews.length - 1];

    try {
      const response = await api.post('/api/recruiter/candidate-decision', {
        recruiterId,
        candidateId: data.candidate.id,
        candidateName: data.candidate.name,
        type: decisionType,
        data: formData,
        interviewRequestId: latestInterview?.id,
        jobPostingId: data.jobPosting.id,
      });

      if (response.success) {
        setIsDecisionModalOpen(false);
        setDecisionType(null);
        await fetchOverviewData();
      } else {
        throw new Error(response.error || 'Failed to send decision');
      }
    } catch (error: any) {
      console.error('Error sending decision:', error);
      throw error;
    }
  };

  const handleCancelInterview = async (interviewId: string) => {
    try {
      const response = await api.delete(
        `/api/recruiter/interview/${interviewId}/cancel`
      );

      if (response?.success) {
        setOpenMenuId(null);
        await fetchOverviewData();
      } else {
        const errorMsg = response?.error || 'Failed to cancel interview';
        throw new Error(errorMsg);
      }
    } catch (error: any) {
      console.error('Error canceling interview:', error);
      const errorMessage = error?.message || 'Failed to cancel interview';
      alert(`Failed to cancel interview: ${errorMessage}`);
    }
  };

  const handleRescheduleClick = (interviewId: string, interview: any) => {
    setRescheduleInterviewId(interviewId);
    setRescheduleInterviewData({
      date: interview.preferred_date,
      time: interview.preferred_time,
      startTime: interview.start_time,
      endTime: interview.end_time,
      type: interview.stage_name || interview.interview_type,
    });
    setIsRescheduleModalOpen(true);
    setOpenMenuId(null);
  };

  const handleScheduleNextStage = () => {
    setIsScheduleModalOpen(true);
  };

  const getStageStatus = (stageIndex: number) => {
    const interview = data?.interviews.find((i) => i.current_stage === stageIndex + 1);

    // If no interview exists for this stage
    if (!interview) {
      // If a rejection decision was made, mark remaining stages as rejected
      if (data?.latestDecision?.decision_type === "reject") {
        return "rejected";
      }
      return "pending";
    }

    // Check if interview is a no-show (any no-show status)
    if (interview.interview_status?.startsWith("no-show")) {
      return "no-show";
    }

    // Check if interview is completed
    if (interview.interview_status === "completed") {
      return "completed";
    }

    if (interview.interview_status === "scheduled" || interview.interview_status === "accepted") {
      return "scheduled";
    }

    return "pending";
  };

  // Calculate stats
  const completedInterviewsCount = data?.interviews.filter((i) => {
    // Exclude any no-show status
    if (i.interview_status?.startsWith('no-show')) {
      return false;
    }
    // Count if status is completed
    return i.interview_status === 'completed';
  }).length || 0;

  const ongoingInterviewsCount = data?.interviews.filter((i) =>
    (i.interview_status === 'scheduled' || i.interview_status === 'accepted')
  ).length || 0;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
        <span className="text-white ml-3">Loading interview overview...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-16 h-16 text-red-600 mx-auto mb-4" />
          <p className="text-white text-lg mb-2">Failed to load interview overview</p>
          <p className="text-gray-400 text-sm mb-4">{error || "An error occurred"}</p>
          <button
            onClick={() => router.push("/recruiter-dashboard")}
            className="text-purple-400 hover:text-purple-300"
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>{data.candidate.name} - Interview Overview | Velric</title>
      </Head>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="min-h-screen text-white pb-12"
      >
        <div className="px-4 sm:px-6 lg:px-8 pt-8">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
            <button
              onClick={() => router.push('/recruiter-dashboard')}
              className="hover:text-white transition-colors"
            >
              Dashboard
            </button>
            <span className="text-gray-700">/</span>
            <span className="text-white font-medium">Interview Overview</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* --- LEFT COLUMN (Candidate Info) --- */}
            <div className="lg:col-span-4 space-y-6">
              {/* Main Candidate Card */}
              <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6 relative overflow-hidden">
                {/* Header Gradient Background */}
                <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-r from-purple-900/40 to-blue-900/40" />

                <div className="relative mt-4 mb-6">
                  <div className="w-20 h-20 rounded-xl overflow-hidden border-4 border-[#1C1C1E] shadow-lg mb-4 bg-purple-600/20 flex items-center justify-center">
                    <User className="w-10 h-10 text-purple-400" />
                  </div>

                  <div className="mb-2">
                    <h1 className="text-2xl font-bold text-white mb-1">{data.candidate.name}</h1>
                    <p className="text-gray-400 text-sm">Candidate</p>
                  </div>
                </div>

                {/* Contact Info */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm text-gray-400">
                    <Mail className="w-4 h-4" />
                    <span>{data.candidate.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-400">
                    <Briefcase className="w-4 h-4" />
                    <span>{data.jobPosting.job_title}</span>
                  </div>
                  {data.jobPosting.department && (
                    <div className="flex items-center gap-2 text-sm text-gray-400">
                      <Building2 className="w-4 h-4" />
                      <span>{data.jobPosting.department}</span>
                    </div>
                  )}
                </div>

                {/* Interview Progress */}
                <div className="mt-6 pt-6 border-t border-white/10">
                  <h3 className="text-sm font-semibold text-gray-400 mb-2">Interview Progress</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Current Stage</span>
                      <span className="text-white font-medium">{data.currentStage}/{data.totalStages}</span>
                    </div>
                    <div className="w-full bg-white/5 rounded-full h-2">
                      <div
                        className="bg-gradient-to-r from-purple-600 to-purple-700 h-2 rounded-full transition-all"
                        style={{ width: `${(data.completedStages / data.totalStages) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Interview Stages Card */}
              <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6">
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <Target className="w-5 h-5 text-purple-400" />
                  Interview Stages
                </h3>
                <div className="space-y-3">
                  {data.jobPosting.interview_stages.map((stageName, index) => {
                    const status = getStageStatus(index);
                    return (
                      <div key={index} className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-md flex items-center justify-center border-2 flex-shrink-0 ${
                          status === "completed"
                            ? "bg-green-500/20 border-green-500/50"
                            : status === "rejected"
                            ? "bg-red-500/20 border-red-500/50"
                            : status === "no-show"
                            ? "bg-orange-500/20 border-orange-500/50"
                            : status === "scheduled"
                            ? "bg-blue-500/20 border-blue-500/50"
                            : "bg-gray-500/20 border-gray-500/50"
                        }`}>
                          {status === "completed" ? (
                            <CheckCircle2 className="w-5 h-5 text-green-400" strokeWidth={1}/>
                          ) : status === "rejected" ? (
                            <XCircle className="w-5 h-5 text-red-400" strokeWidth={1}/>
                          ) : status === "no-show" ? (
                            <XCircle className="w-5 h-5 text-orange-400" strokeWidth={1}/>
                          ) : status === "scheduled" ? (
                            <Calendar className="w-5 h-5 text-blue-400" strokeWidth={1}/>
                          ) : (
                            <span className="text-gray-400 text-xs font-medium">{index + 1}</span>
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-white">{stageName}</p>
                          <p className="text-xs text-gray-500 capitalize">{status}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* --- RIGHT COLUMN (Details) --- */}
            <div className="lg:col-span-8 space-y-6">
              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Total Interviews */}
                <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-medium text-gray-400">Total Interviews</h4>
                    <Calendar className="w-5 h-5 text-purple-400" />
                  </div>
                  <p className="text-3xl font-bold text-white">{data.interviews.length}</p>
                  <p className="text-xs text-gray-500 mt-1">Across all stages</p>
                </div>

                {/* Completed */}
                <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-medium text-gray-400">Completed</h4>
                    <CheckCircle2 className="w-5 h-5 text-green-400" />
                  </div>
                  <p className="text-3xl font-bold text-white">{completedInterviewsCount}</p>
                  <p className="text-xs text-gray-500 mt-1">Completed</p>
                </div>

                {/* Ongoing */}
                <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-medium text-gray-400">Ongoing</h4>
                    <Clock className="w-5 h-5 text-blue-400" />
                  </div>
                  <p className="text-3xl font-bold text-white">{ongoingInterviewsCount}</p>
                  <p className="text-xs text-gray-500 mt-1">In progress</p>
                </div>
              </div>

              {/* Decision Center */}
              {!data.latestDecision && data.canMakeDecision && (
                <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6">
                  <h3 className="text-lg font-bold text-white mb-4">🎯 Decision Center</h3>

                  {data.allStagesComplete ? (
                    <>
                      <p className="text-gray-400 mb-6">
                        All interview stages complete. Make your final decision:
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <button
                          onClick={handleSendOffer}
                          disabled={!can("offers", "createDraft")}
                          title={!can("offers", "createDraft") ? "You don't have permission to create offers" : ""}
                          className={`p-4 rounded-xl border transition-all ${
                            can("offers", "createDraft")
                              ? "border-green-500/30 bg-green-500/10 hover:bg-green-500/20 text-green-400 cursor-pointer"
                              : "border-gray-500/30 bg-gray-500/10 text-gray-400 cursor-not-allowed opacity-60"
                          }`}
                        >
                          <CheckCircle2 className="w-6 h-6 mx-auto mb-2" />
                          <span className="block font-medium">Send Offer</span>
                        </button>
                        <button
                          onClick={handleSendRejection}
                          disabled={!can("candidates", "reject")}
                          title={!can("candidates", "reject") ? "You don't have permission to reject candidates" : ""}
                          className={`p-4 rounded-xl border transition-all ${
                            can("candidates", "reject")
                              ? "border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                              : "border-gray-500/30 bg-gray-500/10 text-gray-400 cursor-not-allowed opacity-60"
                          }`}
                        >
                          <XCircle className="w-6 h-6 mx-auto mb-2" />
                          <span className="block font-medium">Reject</span>
                        </button>
                        <button
                          disabled={!can("candidates", "hold")}
                          title={!can("candidates", "hold") ? "You don't have permission to hold candidates" : ""}
                          className={`p-4 rounded-xl border transition-all ${
                            can("candidates", "hold")
                              ? "border-gray-500/30 bg-gray-500/10 hover:bg-gray-500/20 text-gray-400 cursor-pointer"
                              : "border-gray-500/30 bg-gray-500/10 text-gray-400 cursor-not-allowed opacity-60"
                          }`}
                        >
                          <Clock className="w-6 h-6 mx-auto mb-2" />
                          <span className="block font-medium">Talent Pool</span>
                        </button>
                      </div>
                    </>
                  ) : data.hasNextStage ? (
                    <>
                      <p className="text-gray-400 mb-6">
                        Current stage passed. Schedule the next interview stage:
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <button
                          onClick={handleScheduleNextStage}
                          disabled={!can("interviews", "schedule")}
                          title={!can("interviews", "schedule") ? "You don't have permission to schedule interviews" : ""}
                          className={`p-4 rounded-xl border transition-all flex items-center justify-between ${
                            can("interviews", "schedule")
                              ? "border-green-500/30 bg-green-500/10 hover:bg-green-500/20 text-green-400 cursor-pointer"
                              : "border-gray-500/30 bg-gray-500/10 text-gray-400 cursor-not-allowed opacity-60"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Calendar className="w-6 h-6" strokeWidth={1}/>
                            <div className="text-left">
                              <div className="font-medium">Schedule {data.nextStageName}</div>
                              <div className="text-sm opacity-70">Next Interview</div>
                            </div>
                          </div>
                        </button>
                        <button
                          onClick={handleSendRejection}
                          disabled={!can("candidates", "reject")}
                          title={!can("candidates", "reject") ? "You don't have permission to reject candidates" : ""}
                          className={`p-4 rounded-xl border transition-all flex items-center justify-between ${
                            can("candidates", "reject")
                              ? "border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                              : "border-gray-500/30 bg-gray-500/10 text-gray-400 cursor-not-allowed opacity-60"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <XCircle className="w-6 h-6" strokeWidth={1}/>
                            <div className="text-left">
                              <div className="font-medium">Reject</div>
                              <div className="text-sm opacity-70">Not a fit</div>
                            </div>
                          </div>
                        </button>
                      </div>
                    </>
                  ) : null}
                </div>
              )}

              {/* Decision Made */}
              {data.latestDecision && (
                <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6">
                  <h3 className="text-lg font-bold text-white mb-4">Decision Made</h3>
                  <div className={`p-4 rounded-xl ${
                    data.latestDecision.decision_type === "offer"
                      ? "bg-green-500/10 border border-green-500/30"
                      : "bg-red-500/10 border border-red-500/30"
                  }`}>
                    <p className={`font-medium mb-1 ${
                      data.latestDecision.decision_type === "offer" ? "text-green-400" : "text-red-400"
                    }`}>
                      {data.latestDecision.decision_type === "offer" ? "✅ Job Offer Sent" : "❌ Rejection Sent"}
                    </p>
                    <p className="text-sm text-gray-400">
                      {new Date(data.latestDecision.created_at).toLocaleDateString("en-US", {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </div>
              )}

              {/* Interview History */}
              <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6 overflow-visible">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-bold text-white">Interview History</h3>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-4 text-sm">
                      <span className="text-gray-400">
                        Total: <span className="text-white font-semibold">{data.interviews.length}</span>
                      </span>
                      <span className="text-gray-400">
                        Completed: <span className="text-green-400 font-semibold">{completedInterviewsCount}</span>
                      </span>
                    </div>
                    {/* Always show schedule button for convenience */}
                    {!data.latestDecision && (
                      <button
                        onClick={() => setIsScheduleModalOpen(true)}
                        disabled={!can("interviews", "schedule")}
                        title={!can("interviews", "schedule") ? "You don't have permission to schedule interviews" : ""}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                          can("interviews", "schedule")
                            ? "bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
                            : "bg-gray-600/30 text-gray-400 cursor-not-allowed opacity-60"
                        }`}
                      >
                        Schedule Interview
                      </button>
                    )}
                  </div>
                </div>

                <div className="border border-white/10 rounded-xl overflow-x-auto relative">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-white/10 hover:bg-transparent">
                        <TableHead className="text-gray-300">Stage</TableHead>
                        <TableHead className="text-gray-300">Interview Type</TableHead>
                        <TableHead className="text-gray-300">Date</TableHead>
                        <TableHead className="text-gray-300">Status</TableHead>
                        <TableHead className="text-gray-300">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.interviews.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-gray-400 py-8">
                            <p>No interviews scheduled yet</p>
                          </TableCell>
                        </TableRow>
                      ) : (
                        data.interviews.map((interview, index) => (
                          <TableRow
                            key={interview.id}
                            className="border-white/10 hover:bg-white/5 transition-colors"
                          >
                            <TableCell className="font-medium text-white">
                              <Badge variant="outline" className="border-white/20">
                                Stage {interview.current_stage}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-gray-300">
                              {interview.stage_name || interview.interview_type}
                            </TableCell>

                            <TableCell className="text-gray-300">
                              <div>
                                <div className="text-sm">
                                  {new Date(interview.preferred_date).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric'
                                  })}
                                </div>
                                {interview.preferred_time && (
                                  <div className="text-xs text-gray-400">
                                    {new Date(`2000-01-01T${interview.preferred_time}`).toLocaleTimeString('en-US', {
                                      hour: 'numeric',
                                      minute: '2-digit',
                                      hour12: true
                                    })}
                                  </div>
                                )}
                              </div>
                            </TableCell>

                            <TableCell>
                              {(() => {
                                // Check if interview is any type of no-show
                                if (interview.interview_status?.startsWith('no-show')) {
                                  return (
                                    <Badge className="border-orange-500/30 bg-orange-500/10 text-orange-400">
                                      No Show
                                    </Badge>
                                  );
                                }

                                const status = interview.interview_status;
                                if (status === 'completed') {
                                  return (
                                    <Badge className="border-green-500/30 bg-green-500/10 text-green-400">
                                      Completed
                                    </Badge>
                                  );
                                } else if (status === 'scheduled' || status === 'accepted') {
                                  return (
                                    <Badge className="border-blue-500/30 bg-blue-500/10 text-blue-400">
                                      Scheduled
                                    </Badge>
                                  );
                                } else if (status === 'pending') {
                                  return (
                                    <Badge className="border-yellow-500/30 bg-yellow-500/10 text-yellow-400">
                                      Pending
                                    </Badge>
                                  );
                                } else {
                                  return (
                                    <Badge variant="outline" className="border-white/20 text-gray-400">
                                      {status}
                                    </Badge>
                                  );
                                }
                              })()}
                            </TableCell>

                            <TableCell className="relative">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                  setMenuPosition({ x: rect.left - 200, y: rect.top + 40 });
                                  setOpenMenuId(openMenuId === interview.id ? null : interview.id);
                                }}
                                className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                              >
                                <MoreVertical className="w-4 h-4 text-gray-400 hover:text-white" />
                              </button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Floating Dropdown Menu */}
                {openMenuId && menuPosition && (
                  <div 
                    className="fixed w-48 bg-[#2C2C2E] border border-white/10 rounded-lg shadow-xl py-2 z-50"
                    style={{
                      left: `${menuPosition.x}px`,
                      top: `${menuPosition.y}px`
                    }}
                  >
                    {(() => {
                      const selectedInterview = data.interviews.find(i => i.id === openMenuId);
                      if (!selectedInterview) return null;
                      return (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRescheduleClick(selectedInterview.id, selectedInterview);
                              setOpenMenuId(null);
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors flex items-center gap-2"
                          >
                            <Edit2 className="w-4 h-4" />
                            Reschedule
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm('Are you sure you want to cancel this interview?')) {
                                handleCancelInterview(selectedInterview.id);
                              }
                              setOpenMenuId(null);
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-red-400 hover:bg-red-500/20 transition-colors flex items-center gap-2"
                          >
                            <Trash2 className="w-4 h-4" />
                            Cancel
                          </button>
                          {selectedInterview.google_meet_link && (
                            <a
                              href={selectedInterview.google_meet_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuId(null);
                              }}
                              className="w-full px-4 py-2 text-left text-sm text-purple-400 hover:bg-white/10 hover:text-purple-300 transition-colors flex items-center gap-2"
                            >
                              <ExternalLink className="w-4 h-4" />
                              Join Meeting
                            </a>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>


            </div>
          </div>
        </div>
        </motion.div>

        {/* Schedule Interview Modal */}
      {isScheduleModalOpen && data && (
        <ScheduleInterviewFormModal
          isOpen={isScheduleModalOpen}
          onClose={() => {
            setIsScheduleModalOpen(false);
            fetchOverviewData();
          }}
          candidateId={data.candidate.id}
          candidateName={data.candidate.name}
          candidateEmail={data.candidate.email}
          preselectedStage={data.nextStageName || undefined}
          preselectedJobPostingId={data.jobPosting.id}
          onSuccess={() => {
            setIsScheduleModalOpen(false);
            fetchOverviewData();
          }}
        />
      )}

      {/* Reschedule Interview Modal */}
      {isRescheduleModalOpen && rescheduleInterviewId && rescheduleInterviewData && data && (
        <RescheduleInterviewModal
          isOpen={isRescheduleModalOpen}
          onClose={() => {
            setIsRescheduleModalOpen(false);
            setRescheduleInterviewId(null);
            setRescheduleInterviewData(null);
          }}
          interviewId={rescheduleInterviewId}
          candidateId={data.candidate.id}
          currentDate={rescheduleInterviewData.date}
          currentTime={rescheduleInterviewData.time}
          startTime={rescheduleInterviewData.startTime}
          endTime={rescheduleInterviewData.endTime}
          interviewType={rescheduleInterviewData.type}
          onSuccess={() => {
            setIsRescheduleModalOpen(false);
            setRescheduleInterviewId(null);
            setRescheduleInterviewData(null);
            fetchOverviewData();
          }}
        />
      )}

      {/* Decision Modal */}
      {isDecisionModalOpen && decisionType && data && (
        <RecruiterDecisionModal
          isOpen={isDecisionModalOpen}
          onClose={() => {
            setIsDecisionModalOpen(false);
            setDecisionType(null);
          }}
          onConfirm={handleDecisionConfirm}
          type={decisionType}
          candidateName={data.candidate.name}
        />
      )}
    </>
  );
}

const InterviewOverviewPage: NextPageWithLayout = InterviewOverviewContent;

InterviewOverviewPage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <RecruiterDashboardLayout activeTab="candidates">
        {page}
      </RecruiterDashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default InterviewOverviewPage;
