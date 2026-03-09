"use client";

import { useState, useEffect, ReactElement } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { motion } from "framer-motion";
import { MessageSquare, Loader2, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";
import { api } from "@/utils/apiClient";
import InterviewFeedbackForm from "@/components/interview/InterviewFeedbackForm";
import DashboardLayout from "@/components/layouts/DashboardLayout";
import RecruiterDashboardLayout from "@/components/layouts/RecruiterDashboardLayout";
import { ProtectedDashboardRoute } from "@/components/auth/ProtectedRoute";
import { NextPageWithLayout } from "../../_app";

function InterviewFeedbackContent() {
  const router = useRouter();
  const { interviewId } = router.query;

  const [user, setUser] = useState<any>(null);
  const [userType, setUserType] = useState<"recruiter" | "candidate" | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [feedbackStatus, setFeedbackStatus] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const checkAuthAndFetchStatus = async () => {
      // Get user from localStorage
      const userDataString = localStorage.getItem("velric_user");
      if (!userDataString) {
        router.push("/login");
        return;
      }

      try {
        const parsedUser = JSON.parse(userDataString);
        setUser(parsedUser);

        // Determine user type
        const isRecruiter = Boolean(parsedUser.isRecruiter || parsedUser.is_recruiter);
        setUserType(isRecruiter ? "recruiter" : "candidate");

        // Fetch feedback status once we have interviewId
        if (interviewId && typeof interviewId === "string") {
          await fetchFeedbackStatus(parsedUser.id);
        }
      } catch (error) {
        console.error("Error parsing user data:", error);
        router.push("/login");
      }
    };

    if (router.isReady) {
      checkAuthAndFetchStatus();
    }
  }, [router.isReady, interviewId]);

  const fetchFeedbackStatus = async (userId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.get(
        `/api/interview/${interviewId}/feedback-status?userId=${userId}`
      );

      if (!response.success) {
        throw new Error(response.error || "Failed to check feedback status");
      }

      setFeedbackStatus(response.data);
    } catch (err: any) {
      console.error("Error fetching feedback status:", err);
      setError(err.message || "Failed to load feedback status");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSuccess = () => {
    // Refetch status to show success state
    if (user?.id) {
      fetchFeedbackStatus(user.id);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-white text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-purple-400" />
          <p>Loading interview feedback...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Interview Feedback | Velric</title>
        <meta name="description" content="Provide feedback on your interview" />
        <link rel="icon" href="/assets/logo.png" />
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
              onClick={() => router.push(userType === "recruiter" ? "/recruiter-dashboard" : "/user-dashboard")}
              className="hover:text-white transition-colors"
            >
              Dashboard
            </button>
            <span className="text-gray-700">/</span>
            <span className="text-white font-medium">Interview Feedback</span>
          </div>

          {/* Header */}
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-600 to-purple-700 flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-2xl font-bold text-white">
                Interview Feedback
              </h1>
            </div>
          </div>

          {/* Interview Details Card */}
          {feedbackStatus?.interviewRequest && (
            <div className="mb-6 p-6 rounded-2xl border border-white/10 bg-[#1C1C1E]">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left Column */}
                  <div>
                    <p className="text-sm text-gray-400 mb-1">Candidate</p>
                    <p className="text-white font-medium">
                      {feedbackStatus.interviewRequest.candidate?.name || 'Unknown Candidate'}
                    </p>
                    {feedbackStatus.interviewRequest.candidate?.email && (
                      <p className="text-sm text-gray-400">{feedbackStatus.interviewRequest.candidate.email}</p>
                    )}
                  </div>

                  {/* Right Column */}
                  <div>
                    <p className="text-sm text-gray-400 mb-1">Interviewer</p>
                    <p className="text-white font-medium">
                      {feedbackStatus.interviewRequest.recruiter?.name || 'Unknown Recruiter'}
                    </p>
                  </div>

                  {/* Full Width Row */}
                  <div className="md:col-span-2 pt-3 border-t border-white/10">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <p className="text-sm text-gray-400 mb-1">Interview Type</p>
                        <p className="text-white">{feedbackStatus.interviewRequest.interview_type}</p>
                      </div>

                      {feedbackStatus.interviewRequest.scheduled_start_time && (
                        <div>
                          <p className="text-sm text-gray-400 mb-1">Date & Time</p>
                          <p className="text-white">
                            {new Date(feedbackStatus.interviewRequest.scheduled_start_time).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </p>
                          <p className="text-sm text-gray-400">
                            {new Date(feedbackStatus.interviewRequest.scheduled_start_time).toLocaleTimeString('en-US', {
                              hour: 'numeric',
                              minute: '2-digit',
                              hour12: true,
                            })}
                          </p>
                        </div>
                      )}

                      {feedbackStatus.interviewRequest.current_stage && feedbackStatus.interviewRequest.job_posting && (
                        <div>
                          <p className="text-sm text-gray-400 mb-1">Stage</p>
                          <p className="text-white">
                            {feedbackStatus.interviewRequest.current_stage} of {feedbackStatus.interviewRequest.job_posting.total_stages || '?'}
                          </p>
                          {feedbackStatus.interviewRequest.stage_name && (
                            <p className="text-sm text-gray-400">{feedbackStatus.interviewRequest.stage_name}</p>
                          )}
                        </div>
                      )}
                    </div>

                    {feedbackStatus.interviewRequest.job_posting && (
                      <div className="mt-3 pt-3 border-t border-white/10">
                        <p className="text-sm text-gray-400 mb-1">Position</p>
                        <p className="text-white font-medium">{feedbackStatus.interviewRequest.job_posting.job_title}</p>
                        {feedbackStatus.interviewRequest.job_posting.department && (
                          <p className="text-sm text-gray-400">{feedbackStatus.interviewRequest.job_posting.department}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="mb-6 p-6 rounded-2xl bg-red-500/10 border border-red-500/30 bg-[#1C1C1E]">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-red-400 font-medium mb-1">Error</h3>
                  <p className="text-red-300 text-sm">{error}</p>
                </div>
              </div>
            </div>
          )}

          {/* Already Submitted State - Show Feedback */}
          {feedbackStatus?.hasSubmitted && (
            <div className="space-y-6">
              {/* Recruiter Feedback Section */}
              {feedbackStatus.recruiterFeedback && (
                <div className="p-6 rounded-2xl border border-white/10 bg-[#1C1C1E]">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full bg-purple-600/20 flex items-center justify-center text-sm">👔</span>
                    Recruiter Feedback
                  </h3>

                  {feedbackStatus.recruiterFeedback.interview_took_place ? (
                    <div className="space-y-4">
                        {/* Decision Badge */}
                        {feedbackStatus.recruiterFeedback.interview_decision && (
                          <div className="mb-4">
                            <span className={`inline-block px-4 py-2 rounded-lg font-medium ${
                              feedbackStatus.recruiterFeedback.interview_decision === 'pass'
                                ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                                : feedbackStatus.recruiterFeedback.interview_decision === 'fail'
                                ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                : 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                            }`}>
                              {feedbackStatus.recruiterFeedback.interview_decision === 'pass' ? '✅ Passed' :
                               feedbackStatus.recruiterFeedback.interview_decision === 'fail' ? '❌ Not Passed' : '🤔 Maybe'}
                            </span>
                          </div>
                        )}

                        {/* Ratings */}
                        <div className="grid grid-cols-2 gap-4">
                          {feedbackStatus.recruiterFeedback.overall_rating && (
                            <div className="p-3 rounded-lg bg-white/5">
                              <p className="text-sm text-gray-400">Overall</p>
                              <p className="text-lg text-white font-medium">{feedbackStatus.recruiterFeedback.overall_rating}/5 ⭐</p>
                            </div>
                          )}
                          {feedbackStatus.recruiterFeedback.technical_rating && (
                            <div className="p-3 rounded-lg bg-white/5">
                              <p className="text-sm text-gray-400">Technical</p>
                              <p className="text-lg text-white font-medium">{feedbackStatus.recruiterFeedback.technical_rating}/5 ⭐</p>
                            </div>
                          )}
                        </div>

                        {/* Feedback Text */}
                        {feedbackStatus.recruiterFeedback.strengths && (
                          <div>
                            <p className="text-sm text-gray-400 mb-1">Strengths</p>
                            <p className="text-white">{feedbackStatus.recruiterFeedback.strengths}</p>
                          </div>
                        )}
                        {feedbackStatus.recruiterFeedback.areas_for_improvement && (
                          <div>
                            <p className="text-sm text-gray-400 mb-1">Areas for Improvement</p>
                            <p className="text-white">{feedbackStatus.recruiterFeedback.areas_for_improvement}</p>
                          </div>
                        )}
                        {feedbackStatus.recruiterFeedback.recommendation && (
                          <div>
                            <p className="text-sm text-gray-400 mb-1">Recommendation</p>
                            <p className="text-white capitalize">{feedbackStatus.recruiterFeedback.recommendation.replace(/-/g, ' ')}</p>
                          </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-gray-400">Interview did not take place: {feedbackStatus.recruiterFeedback.no_show_reason}</p>
                  )}
                </div>
              )}

              {/* Candidate Feedback Section */}
              {feedbackStatus.candidateFeedback && (
                <div className="p-6 rounded-2xl border border-white/10 bg-[#1C1C1E]">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full bg-blue-600/20 flex items-center justify-center text-sm">👤</span>
                    Candidate Feedback
                  </h3>

                  {feedbackStatus.candidateFeedback.interview_took_place ? (
                    <div className="space-y-4">
                        {feedbackStatus.candidateFeedback.overall_rating && (
                          <div className="p-3 rounded-lg bg-white/5">
                            <p className="text-sm text-gray-400">Overall Experience</p>
                            <p className="text-lg text-white font-medium">{feedbackStatus.candidateFeedback.overall_rating}/5 ⭐</p>
                          </div>
                        )}
                        {feedbackStatus.candidateFeedback.notes && (
                          <div>
                            <p className="text-sm text-gray-400 mb-1">Comments</p>
                            <p className="text-white">{feedbackStatus.candidateFeedback.notes}</p>
                          </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-gray-400">Interview did not take place</p>
                  )}
                </div>
              )}

              {!feedbackStatus.candidateFeedback && (
                <div className="p-6 rounded-2xl border border-white/10 bg-[#1C1C1E] text-center">
                  <p className="text-gray-400">⏳ Waiting for candidate feedback...</p>
                </div>
              )}

              {/* Link to Interview Overview for Recruiters */}
              {userType === "recruiter" && feedbackStatus?.hasSubmitted && feedbackStatus?.interviewRequest && (
                <div className="text-center p-6 rounded-2xl border border-purple-500/30 bg-[#1C1C1E]">
                  <p className="text-gray-400 mb-4">
                    For decision-making and actions, visit the complete interview overview.
                  </p>
                  <button
                    onClick={() => router.push(`/recruiter/interview-overview?candidateId=${feedbackStatus.interviewRequest.candidate_id}&jobPostingId=${feedbackStatus.interviewRequest.job_posting_id}`)}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-lg font-medium transition-colors"
                  >
                    <span>View Interview Overview</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              )}

              {/* Back Button */}
              <div className="text-center">
                <button
                  onClick={() => router.push(userType === "recruiter" ? "/recruiter-dashboard" : "/user-dashboard")}
                  className="px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-lg font-medium transition-colors"
                >
                  Back to Dashboard
                </button>
              </div>
            </div>
          )}

          {/* Cannot Submit Yet State */}
          {!feedbackStatus?.canSubmit && !feedbackStatus?.hasSubmitted && feedbackStatus?.reason && (
            <div className="p-6 rounded-2xl bg-yellow-500/10 border border-yellow-500/30 bg-[#1C1C1E]">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-yellow-400 font-medium mb-1">
                    Feedback Not Available Yet
                  </h3>
                  <p className="text-yellow-300 text-sm">{feedbackStatus.reason}</p>
                </div>
              </div>
            </div>
          )}

          {/* Feedback Form */}
          {feedbackStatus?.canSubmit && !feedbackStatus?.hasSubmitted && user && userType && (
            <div className="p-6 rounded-2xl border border-white/10 bg-[#1C1C1E]">
              <InterviewFeedbackForm
                interviewRequestId={interviewId as string}
                userId={user.id}
                userType={userType}
                interviewRequest={feedbackStatus.interviewRequest}
                onSuccess={handleSuccess}
              />
            </div>
          )}
        </div>
      </motion.div>
    </>
  );
}

const InterviewFeedbackPage: NextPageWithLayout = InterviewFeedbackContent;

InterviewFeedbackPage.getLayout = function getLayout(page: ReactElement) {
  // Check user role from localStorage
  let userRole = null;
  if (typeof window !== 'undefined') {
    const userData = localStorage.getItem('velric_user');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        userRole = user.role;
      } catch (error) {
        console.error('Error parsing user data:', error);
      }
    }
  }

  // Use appropriate layout based on user role
  if (userRole === 'recruiter') {
    return (
      <ProtectedDashboardRoute>
        <RecruiterDashboardLayout activeTab="dashboard">
          {page}
        </RecruiterDashboardLayout>
      </ProtectedDashboardRoute>
    );
  }

  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="dashboard">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default InterviewFeedbackPage;
