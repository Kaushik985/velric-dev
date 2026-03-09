"use client";

import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";
import { ArrowLeft } from "lucide-react";
import { api } from "@/utils/apiClient";

const FeedbackPage: React.FC = () => {
  const router = useRouter();
  const { missionId } = router.query; // here missionId is actually the submission id
  const [submission, setSubmission] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!missionId) return;
    const id = missionId as string;
    const fetchFeedback = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/api/feedback/${id}`);
        if (response.success && response.data) {
          setSubmission(response.data.submission || response.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchFeedback();
  }, [missionId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0D0D0D] flex flex-col items-center justify-center space-y-6">
        <LoadingSpinner size="lg" />
        <p className="text-[#F5F5F5] text-[18px] font-inter antialiased">
          Loading feedback details...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0D0D0D]">
      <div className="max-w-4xl mx-auto px-4 md:px-8 lg:px-16 py-12 md:py-16">
        {/* Back */}
        {submission?.mission_id && (
          <button
            onClick={() => router.push(`/missions`)}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors mb-8 group"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span>Back to Missions</span>
          </button>
        )}

        <div className="mb-8">
          {submission?.mission_number && (
            <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-gray-400 text-sm font-medium">
              {submission.mission_number}
            </span>
          )}
          <h1 className="text-3xl md:text-4xl font-bold text-white mt-4 tracking-tight">
            Mission Feedback
          </h1>
          <p className="text-gray-400 mt-2">
            Review your mission feedback and grading results.
          </p>
        </div>

        {/* Feedback Content - dashboard card style */}
        <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 md:p-8">
          {/* Submission Status Section */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-white mb-3">
              Submission Status
            </h2>
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <div className="flex items-center space-x-3">
                <div className="w-2.5 h-2.5 bg-emerald-400 rounded-full" />
                <p className="text-gray-300">
                  {submission?.status === "graded"
                    ? "Graded"
                    : submission?.status || "Submitted"}
                </p>
              </div>
            </div>
          </div>

                {/* Tab Switch Deduction Notice */}
                {submission?.tabSwitchCount !== undefined && submission.tabSwitchCount > 0 && (
                  <div className="mb-12">
                    <div className="bg-[#FF6B6B]/10 border-2 border-[#FF6B6B]/40 rounded-2xl p-6">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0">
                          <div className="w-8 h-8 bg-[#FF6B6B]/20 rounded-full flex items-center justify-center">
                            <span className="text-[#FF6B6B] font-bold text-lg">!</span>
                          </div>
                        </div>
                        <div className="flex-1">
                          <h3 className="text-[18px] font-semibold text-[#FF6B6B] font-sora mb-2">
                            Score Deduction Applied
                          </h3>
                          <p className="text-[15px] text-[#F5F5F5] font-inter mb-3">
                            {submission.tabSwitchCount === 1
                              ? `You switched to another tab 1 time during the mission. A 10% deduction has been applied to your score.`
                              : submission.tabSwitchCount === 2
                              ? `You switched to another tab 2 times during the mission. A 20% deduction has been applied to your score.`
                              : `You switched to another tab ${submission.tabSwitchCount} times during the mission. A 50% deduction has been applied to your score.`}
                          </p>
                          <div className="flex items-center gap-2 pt-2 border-t border-[#FF6B6B]/20">
                            <span className="text-[13px] text-[#F5F5F5]/70 font-inter">Tab Switches:</span>
                            <span className="text-[16px] font-bold text-[#FF6B6B] font-sora">{submission.tabSwitchCount}</span>
                            <span className="text-[13px] text-[#F5F5F5]/70 font-inter ml-4">Deduction:</span>
                            <span className="text-[16px] font-bold text-[#FF6B6B] font-sora">{submission.tabSwitchDeduction}%</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* No Tab Switches Notice */}
                {submission?.tabSwitchCount === 0 && (
                  <div className="mb-12">
                    <div className="bg-[#00D9FF]/10 border-2 border-[#00D9FF]/40 rounded-2xl p-6">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0">
                          <div className="w-8 h-8 bg-[#00D9FF]/20 rounded-full flex items-center justify-center">
                            <span className="text-[#00D9FF] font-bold text-lg">✓</span>
                          </div>
                        </div>
                        <div className="flex-1">
                          <h3 className="text-[18px] font-semibold text-[#00D9FF] font-sora">
                            Perfect Focus Maintained
                          </h3>
                          <p className="text-[15px] text-[#F5F5F5] font-inter">
                            Excellent! You maintained perfect focus throughout the mission without switching tabs. No deduction applied.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Velric Score Section - PROMINENT DISPLAY */}
                {submission?.velric_score !== undefined &&
                  submission?.velric_score !== null && (
                    <div className="mb-12">
                      <h2 className="text-[25px] font-bold font-sora text-white mb-4 antialiased">
                        Velric Score
                      </h2>
                      <div className="bg-gradient-to-br from-[#6A0DAD]/20 to-[#00D9FF]/20 border-2 border-[#6A0DAD]/40 rounded-2xl p-8">
                        <div className="text-center">
                          {/* Large Velric Score Display */}
                          <div className="mb-4">
                            <div className="inline-flex items-baseline gap-2">
                              <span className="text-[72px] font-bold font-sora bg-gradient-to-r from-[#6A0DAD] to-[#00D9FF] bg-clip-text text-transparent">
                                {submission.velric_score.toFixed(1)}
                              </span>
                              <span className="text-[36px] font-semibold text-[#F5F5F5]/60 font-sora">
                                / 10
                              </span>
                            </div>
                          </div>

                          {/* Score Label */}
                          <p className="text-[20px] text-[#F5F5F5] font-inter font-medium mb-2">
                            Mission Velric Score
                          </p>

                          {/* Score Description */}
                          <p className="text-[14px] text-[#F5F5F5]/70 font-inter max-w-md mx-auto">
                            {submission.velric_score >= 9.5
                              ? "Outstanding! Exceptional work across all criteria."
                              : submission.velric_score >= 8.5
                              ? "Excellent work! Strong performance."
                              : submission.velric_score >= 7.5
                              ? "Great job! Good understanding demonstrated."
                              : submission.velric_score >= 6.5
                              ? "Good effort. Room for improvement."
                              : "Keep working on it. Review the feedback carefully."}
                          </p>

                          {/* Visual Progress Bar */}
                          <div className="mt-6 max-w-md mx-auto">
                            <div className="h-3 bg-[#0D0D0D] rounded-full overflow-hidden border border-[#6A0DAD]/30">
                              <div
                                className="h-full bg-gradient-to-r from-[#6A0DAD] to-[#00D9FF] rounded-full transition-all duration-1000"
                                style={{
                                  width: `${
                                    (submission.velric_score / 10) * 100
                                  }%`,
                                }}
                              />
                            </div>
                          </div>

                          {/* Overall User Velric Score */}
                          {submission?.userVelricScore !== undefined &&
                            submission?.userVelricScore !== null && (
                              <div className="mt-6 pt-6 border-t border-[#6A0DAD]/30">
                                <p className="text-[14px] text-[#F5F5F5]/70 font-inter mb-3">
                                  Your Overall Velric Score
                                </p>
                                <div className="inline-flex items-baseline gap-2">
                                  <span className="text-[48px] font-bold font-sora bg-gradient-to-r from-[#00D9FF] to-[#6A0DAD] bg-clip-text text-transparent">
                                    {submission.userVelricScore.toFixed(1)}
                                  </span>
                                  <span className="text-[24px] font-semibold text-[#F5F5F5]/60 font-sora">
                                    / 10
                                  </span>
                                </div>
                              </div>
                            )}
                        </div>
                      </div>
                    </div>
                  )}

                {/* Feedback Section */}
                <div className="mb-12">
                  <h2 className="text-[25px] font-bold font-sora text-white mb-4 antialiased">
                    Feedback
                  </h2>
                  <div className="bg-[#0D0D0D] border border-[#6A0DAD]/30 rounded-2xl p-6">
                    <div className="space-y-4">
                      {submission?.summary && (
                        <div className="text-white text-[18px] font-inter font-medium">
                          {submission.summary}
                        </div>
                      )}
                      {submission?.feedback && (
                        <div className="text-[#F5F5F5]/80 text-[15px] whitespace-pre-wrap">
                          {submission.feedback}
                        </div>
                      )}
                      {!submission?.feedback && (
                        <div className="text-[18px] text-[#F5F5F5]/60 font-inter">
                          Your feedback will appear here
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Grading Rubric Section */}
                <div className="mb-12">
                  <h2 className="text-[25px] font-bold font-sora text-white mb-6 antialiased">
                    Grading Rubric
                  </h2>
                  <div className="bg-[#0D0D0D] border border-[#6A0DAD]/30 rounded-2xl p-6 overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-[#6A0DAD]/20">
                          <th className="text-[16px] font-semibold text-[#F5F5F5] font-inter py-4 pr-6">
                            Criteria
                          </th>
                          <th className="text-[16px] font-semibold text-[#00D9FF] font-inter py-4 px-4 text-center">
                            Score
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {(submission?.grades && typeof submission.grades === 'object'
                          ? Object.entries(submission.grades as Record<string, unknown>).filter(
                              ([key, value]) => key !== 'strengths' && key !== 'improvements' && typeof value === 'number'
                            )
                          : []
                        ).map(([k, v]) => (
                          <tr key={k} className="border-b border-[#6A0DAD]/10">
                            <td className="text-[14px] text-[#F5F5F5] font-inter py-4 pr-6 font-medium">
                              {k}
                            </td>
                            <td className="text-[14px] text-[#F5F5F5]/80 font-inter py-4 px-4 text-center">
                              {Number(v)}/10
                            </td>
                          </tr>
                        ))}
                        {!submission?.grades && (
                          <tr>
                            <td
                              className="text-[14px] text-[#F5F5F5]/80 font-inter py-4"
                              colSpan={2}
                            >
                              Not graded yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                    {/* Rubric descriptions */}
                    {submission?.rubric && (
                      <div className="mt-6 grid grid-cols-1 gap-3">
                        {Object.entries(
                          submission.rubric as Record<string, string>
                        ).map(([crit, desc]) => (
                          <div
                            key={crit}
                            className="bg-[#0D0D0D] border border-[#6A0DAD]/10 rounded-xl p-3"
                          >
                            <div className="text-[14px] text-[#00D9FF] font-semibold">
                              {crit}
                            </div>
                            <div className="text-[13px] text-[#F5F5F5]/80">
                              {desc}
                            </div>
                          </div>
                        ))}
                        {/* Velric overall score out of 10 */}
                        
                      </div>
                    )}
                  </div>
                </div>

                {/* Feedback Templates Section */}
                <div className="mb-8">
                  <h2 className="text-[25px] font-bold font-sora text-white mb-6 antialiased">
                    Feedback Templates
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Positive Feedback Templates */}
                    <div className="bg-[#0D0D0D] border border-[#00D9FF]/30 rounded-2xl p-6">
                      <h3 className="text-[18px] font-semibold text-[#00D9FF] font-inter mb-4">
                        Positive Feedback
                      </h3>
                      <div className="space-y-3">
                        {(submission?.positiveTemplates ?? []).length > 0 ? (
                          (submission.positiveTemplates as string[]).map(
                            (t, i) => (
                              <div
                                key={i}
                                className="bg-[#00D9FF]/10 border border-[#00D9FF]/20 rounded-xl p-4"
                              >
                                <p className="text-[14px] text-[#F5F5F5] font-inter">
                                  {t}
                                </p>
                              </div>
                            )
                          )
                        ) : (
                          <div className="text-[14px] text-[#F5F5F5]/60">
                            No positive templates generated yet.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Improvement Feedback Templates */}
                    <div className="bg-[#0D0D0D] border border-[#FF6B6B]/30 rounded-2xl p-6">
                      <h3 className="text-[18px] font-semibold text-[#FF6B6B] font-inter mb-4">
                        Improvement Areas
                      </h3>
                      <div className="space-y-3">
                        {(submission?.improvementTemplates ?? []).length > 0 ? (
                          (submission.improvementTemplates as string[]).map(
                            (t, i) => (
                              <div
                                key={i}
                                className="bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-xl p-4"
                              >
                                <p className="text-[14px] text-[#F5F5F5] font-inter">
                                  {t}
                                </p>
                              </div>
                            )
                          )
                        ) : (
                          <div className="text-[14px] text-[#F5F5F5]/60">
                            No improvement templates generated yet.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-4 pt-6">
                  <button
                    onClick={() => router.push("/user-dashboard")}
                    className="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-semibold text-base py-3 px-6 rounded-xl border border-white/10 transition-all duration-300 flex items-center justify-center gap-2"
                  >
                    Dashboard
                  </button>
                  <button
                    onClick={() => router.push("/missions")}
                    className="flex-1 bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 font-medium text-base py-3 px-6 rounded-xl transition-all duration-300 flex items-center justify-center gap-2"
                  >
                    Back to Missions
                  </button>
                </div>
              </div>
            </div>
    </div>
  );
};

export default FeedbackPage;
