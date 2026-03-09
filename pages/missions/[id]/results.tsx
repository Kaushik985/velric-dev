/**
 * V1 Mission Results Page
 * Shows detailed results, grade, and feedback for a completed mission
 */

import { useState, useEffect, ReactElement } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle, XCircle, Clock, Award, Target, AlertTriangle } from 'lucide-react';
import DashboardLayout from '@/components/layouts/DashboardLayout';
import { ProtectedDashboardRoute } from '@/components/auth/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import { api } from '@/utils/apiClient';
import { StaticMission } from '@/data/staticMissions';
import { useAuth } from '@/contexts/AuthContext';
import type { NextPageWithLayout } from '../../_app';

interface GradeData {
  grade?: number;
  letterGrade?: string;
  feedback?: string;
  summary?: string;
  grades?: Record<string, number>;
  rubric?: Record<string, string>;
  positiveTemplates?: string[];
  improvementTemplates?: string[];
  velricScore?: number;
}

interface UserMission {
  status: string;
  grade?: number;
  letter_grade?: string;
  feedback_text?: string;
  summary?: string;
  grades?: Record<string, number>;
  rubric?: Record<string, string>;
  positive_templates?: string[];
  improvement_templates?: string[];
  velric_score?: number;
  started_at?: string;
  completed_at?: string;
}

const letterGradeColors: Record<string, { bg: string; text: string; border: string }> = {
  'A': { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30' },
  'A-': { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30' },
  'A+': { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30' },
  'B': { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/30' },
  'B-': { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/30' },
  'B+': { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/30' },
  'C': { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30' },
  'C-': { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30' },
  'C+': { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30' },
  'D': { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/30' },
  'D-': { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/30' },
  'D+': { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/30' },
  'F': { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' },
};

function formatTime(isoString?: string): string {
  if (!isoString) return 'N/A';
  const date = new Date(isoString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function calculateTimeTaken(startedAt?: string, completedAt?: string): number {
  if (!startedAt || !completedAt) return 0;
  return Math.floor((new Date(completedAt).getTime() - new Date(startedAt).getTime()) / 1000);
}

function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) {
    return `${minutes}m ${remainingSeconds}s`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

function V1MissionResultsPage() {
  const router = useRouter();
  const { id } = router.query;
  const { user } = useAuth();

  // State
  const [mission, setMission] = useState<StaticMission | null>(null);
  const [userMission, setUserMission] = useState<UserMission | null>(null);
  const [gradeData, setGradeData] = useState<GradeData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Get userId from AuthContext or localStorage
  useEffect(() => {
    if (user?.id) {
      console.log('[V1Results] User ID from AuthContext:', user.id);
      setUserId(user.id);
      return;
    }

    // Fallback: Try to get userId from localStorage
    if (typeof window !== 'undefined') {
      const userDataStr = localStorage.getItem('velric_user');
      if (userDataStr) {
        try {
          const userData = JSON.parse(userDataStr);
          const id = userData.id || userData.user_id;
          if (id) {
            console.log('[V1Results] User ID from localStorage:', id);
            setUserId(id);
          }
        } catch (error) {
          console.error('[V1Results] Error parsing user data from localStorage:', error);
        }
      }
    }
  }, [user]);

  // Fetch mission and user mission data
  useEffect(() => {
    if (!id || typeof id !== 'string') {
      console.log('[V1Results] Skipping fetch: id not ready', { id });
      return;
    }

    // Don't fetch until userId is available
    if (!userId) {
      console.log('[V1Results] Skipping fetch: userId not ready');
      return;
    }

    const fetchData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Fetch mission details
        console.log('[V1Results] Fetching mission:', id);
        const missionResponse = await api.get(`/api/missions/${id}`);
        console.log('[V1Results] Mission API response:', missionResponse);

        // The API returns { success, data: { mission, ... } } or sometimes just { success, mission, ... }
        let missionInfo: StaticMission | null = null;
        
        if (missionResponse.success) {
          if ((missionResponse as any).data?.mission) {
            missionInfo = (missionResponse as any).data.mission;
          } else if ((missionResponse as any).mission) {
            missionInfo = (missionResponse as any).mission;
          } else if ((missionResponse as any).data && typeof (missionResponse as any).data === 'object') {
            missionInfo = (missionResponse as any).data as StaticMission;
          }
        }

        if (!missionInfo) {
          throw new Error((missionResponse as any).error || 'Mission not found');
        }

        setMission(missionInfo);
        console.log('[V1Results] Mission loaded:', missionInfo.title);

        // Fetch user's mission status and grades
        console.log('[V1Results] Fetching user mission status for:', id, 'userId:', userId);
        try {
          const userMissionResponse = await api.get(`/api/user/missions/${id}`);
          console.log('[V1Results] User mission API response:', userMissionResponse);

          // The API returns { success, userMission } but apiClient might wrap it in { success, data: {...} }
          let userMissionInfo: UserMission | null = null;
          
          if (userMissionResponse.success) {
            if ((userMissionResponse as any).data?.userMission) {
              userMissionInfo = (userMissionResponse as any).data.userMission;
            } else if ((userMissionResponse as any).userMission) {
              userMissionInfo = (userMissionResponse as any).userMission;
            }
          }

          if (userMissionInfo) {
            setUserMission(userMissionInfo);
            console.log('[V1Results] User mission loaded successfully:', {
              status: userMissionInfo.status,
              grade: userMissionInfo.grade,
              letterGrade: userMissionInfo.letter_grade,
              hasFeedback: !!userMissionInfo.feedback_text,
              velricScore: userMissionInfo.velric_score,
            });

            // Check if mission is completed
            if (
              userMissionInfo.status !== 'completed' &&
              userMissionInfo.status !== 'submitted' &&
              userMissionInfo.status !== 'graded'
            ) {
              setError(`Mission is not yet completed. Current status: ${userMissionInfo.status}`);
              console.warn('[V1Results] Mission not completed, status:', userMissionInfo.status);
              setIsLoading(false);
              return;
            }

            // Extract grade data
            if (userMissionInfo.grade !== undefined || userMissionInfo.letter_grade) {
              const gradeDataObject = {
                grade: userMissionInfo.grade,
                letterGrade: userMissionInfo.letter_grade,
                feedback: userMissionInfo.feedback_text,
                summary: userMissionInfo.summary,
                grades: userMissionInfo.grades,
                rubric: userMissionInfo.rubric,
                positiveTemplates: userMissionInfo.positive_templates,
                improvementTemplates: userMissionInfo.improvement_templates,
                velricScore: userMissionInfo.velric_score,
              };
              setGradeData(gradeDataObject);
              console.log('[V1Results] Grade data set successfully:', {
                grade: gradeDataObject.grade,
                letterGrade: gradeDataObject.letterGrade,
                hasFeedback: !!gradeDataObject.feedback,
                hasSummary: !!gradeDataObject.summary,
              });
            } else {
              console.warn('[V1Results] No grade data available, setting userMission anyway:', { 
                hasGrade: userMissionInfo.grade !== undefined,
                hasLetterGrade: !!userMissionInfo.letter_grade,
                fullUserMission: userMissionInfo
              });
            }
          } else {
            console.error('[V1Results] User mission not found in response:', userMissionResponse);
            setError('Failed to load mission results - user mission data not found');
          }
        } catch (userMissionError: any) {
          console.error('[V1Results] Error fetching user mission:', userMissionError);
          setError(userMissionError.message || 'Failed to load mission results');
        }

        setIsLoading(false);
      } catch (err: any) {
        console.error('[V1Results] Error:', err);
        setError(err.message || 'Failed to load results');
        setIsLoading(false);
      }
    };

    fetchData();
  }, [id, userId]);

  if (isLoading) {
    return (
      <>
        <Head>
          <title>Loading Results | Velric</title>
        </Head>
        <main className="bg-[#0D0D0D] text-white min-h-screen">
          <div className="pt-24 flex justify-center items-center min-h-[60vh]">
            <LoadingSpinner size="lg" text="Loading results..." />
          </div>
        </main>
      </>
    );
  }

  if (error || !mission || !userMission) {
    return (
      <>
        <Head>
          <title>Error | Velric</title>
        </Head>
        <main className="bg-[#0D0D0D] text-white min-h-screen">
          <div className="pt-24 px-4 md:px-8 lg:px-16">
            <div className="max-w-4xl mx-auto text-center py-20">
              <XCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
              <h1 className="text-3xl font-bold mb-4">Error Loading Results</h1>
              <p className="text-gray-400 mb-2">{error || 'Failed to load mission results'}</p>
              {!mission && <p className="text-gray-500 text-sm mb-8">Mission not found</p>}
              {!userMission && <p className="text-gray-500 text-sm mb-8">User mission not found</p>}
              <Link href="/missions">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium flex items-center justify-center gap-2 mx-auto transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Missions
                </motion.button>
              </Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  const timeTakenSeconds = calculateTimeTaken(userMission.started_at, userMission.completed_at);
  const letterGradeStyle = gradeData?.letterGrade
    ? letterGradeColors[gradeData.letterGrade] || letterGradeColors['C']
    : null;

  // Prefer explicit numeric grade; fall back to velricScore (both 0–10 scale)
  const overallScore =
    typeof gradeData?.grade === 'number'
      ? gradeData.grade
      : typeof gradeData?.velricScore === 'number'
        ? gradeData.velricScore
        : null;

  return (
    <>
      <Head>
        <title>{mission.title} - Results | Velric</title>
        <meta name="description" content={`Results for ${mission.title}`} />
      </Head>

      <main className="bg-[#0D0D0D] text-white min-h-screen">
        <div className="pt-24 pb-20 px-4 md:px-8 lg:px-16">
          <div className="max-w-6xl mx-auto">
            {/* Back Link */}
            <Link href="/missions">
              <motion.button
                whileHover={{ x: -4 }}
                className="flex items-center gap-2 text-gray-400 hover:text-purple-400 transition-colors mb-6"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Missions
              </motion.button>
            </Link>

            {/* Mission Title */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-4xl font-bold text-white mb-8"
            >
              {mission.title}
            </motion.h1>

            {/* Grade Card */}
            {gradeData ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="mb-8 bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-2xl p-8 overflow-hidden"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
                  {/* Grade Display */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 }}
                    className="flex flex-col items-center justify-center p-6 rounded-xl bg-white/5 border border-white/10"
                  >
                    <div className="mb-4">
                      <Award className="w-16 h-16 text-purple-400" />
                    </div>
                    <div className="mb-2">
                      <p className="text-4xl font-bold text-white">
                        {typeof overallScore === 'number' ? overallScore.toFixed(1) : 'N/A'}
                      </p>
                    </div>
                    {typeof overallScore === 'number' && (
                      <p className="text-gray-400 text-sm mt-3">Score (out of 10)</p>
                    )}
                  </motion.div>

                  {/* Score Details */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="md:col-span-2 space-y-4"
                  >
                    {typeof gradeData.velricScore === 'number' && (
                      <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Award className="w-5 h-5 text-purple-400" />
                            <span className="text-gray-400">Velric Score</span>
                          </div>
                          <span className="text-white font-semibold text-lg">
                            {gradeData.velricScore.toFixed(1)}/10
                          </span>
                        </div>
                      </div>
                    )}
                    {userMission.completed_at && (
                      <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Clock className="w-5 h-5 text-blue-400" />
                            <span className="text-gray-400">Completed</span>
                          </div>
                          <span className="text-white font-semibold">
                            {formatTime(userMission.completed_at)}
                          </span>
                        </div>
                      </div>
                    )}
                    {timeTakenSeconds > 0 && (
                      <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Target className="w-5 h-5 text-green-400" />
                            <span className="text-gray-400">Time Spent</span>
                          </div>
                          <span className="text-white font-semibold">
                            {formatDuration(timeTakenSeconds)}
                          </span>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </div>

                {/* Feedback Section */}
                {gradeData.feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                    className="p-6 bg-white/5 rounded-lg border border-white/10 mb-6"
                  >
                    <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-green-400" />
                      Feedback
                    </h3>
                    <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">
                      {gradeData.feedback}
                    </p>
                  </motion.div>
                )}

                {/* Summary Section */}
                {gradeData.summary && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.6 }}
                    className="p-6 bg-white/5 rounded-lg border border-white/10 mb-6"
                  >
                    <h3 className="text-lg font-semibold text-white mb-4">Summary</h3>
                    <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">
                      {gradeData.summary}
                    </p>
                  </motion.div>
                )}

                {/* Strengths Section */}
                {gradeData.positiveTemplates && gradeData.positiveTemplates.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.7 }}
                    className="p-6 bg-green-500/10 rounded-lg border border-green-500/30 mb-6"
                  >
                    <h3 className="text-lg font-semibold text-green-400 mb-4 flex items-center gap-2">
                      <CheckCircle className="w-5 h-5" />
                      Strengths
                    </h3>
                    <ul className="space-y-2">
                      {gradeData.positiveTemplates.map((strength, idx) => (
                        <li key={idx} className="text-gray-300 flex items-start gap-3">
                          <CheckCircle className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                          <span>{strength}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                )}

                {/* Areas for Improvement Section */}
                {gradeData.improvementTemplates && gradeData.improvementTemplates.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.8 }}
                    className="p-6 bg-yellow-500/10 rounded-lg border border-yellow-500/30"
                  >
                    <h3 className="text-lg font-semibold text-yellow-400 mb-4 flex items-center gap-2">
                      <Target className="w-5 h-5" />
                      Areas for Improvement
                    </h3>
                    <ul className="space-y-2">
                      {gradeData.improvementTemplates.map((improvement, idx) => (
                        <li key={idx} className="text-gray-300 flex items-start gap-3">
                          <AlertTriangle className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                          <span>{improvement}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                )}
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="mb-8 bg-[#1C1C1E]/80 backdrop-blur-md border border-yellow-500/30 rounded-xl p-8 text-center"
              >
                <p className="text-yellow-400 mb-2">Grade data is being processed</p>
                <p className="text-gray-400 text-sm">Your submission is being graded. Please check back soon.</p>
              </motion.div>
            )}

            {/* Mission Summary */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
              className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6"
            >
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                <Target className="w-6 h-6 text-purple-400" />
                Mission Summary
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-white/5 rounded-lg">
                  <p className="text-sm text-gray-400 mb-1">Company</p>
                  <p className="text-white font-semibold">{mission.company}</p>
                </div>
                <div className="p-4 bg-white/5 rounded-lg">
                  <p className="text-sm text-gray-400 mb-1">Difficulty</p>
                  <p className="text-white font-semibold">{mission.difficulty}</p>
                </div>
                <div className="p-4 bg-white/5 rounded-lg">
                  <p className="text-sm text-gray-400 mb-1">Field</p>
                  <p className="text-white font-semibold">{mission.field}</p>
                </div>
                <div className="p-4 bg-white/5 rounded-lg">
                  <p className="text-sm text-gray-400 mb-1">Status</p>
                  <p className="text-white font-semibold capitalize">{userMission.status}</p>
                </div>
              </div>
            </motion.div>

            {/* Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.0 }}
              className="mt-8 flex flex-col gap-4 items-center"
            >
              <Link href="/missions">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="px-8 py-4 bg-purple-600 hover:bg-purple-500 text-white font-semibold text-base rounded-xl border border-white/10 transition-all flex items-center justify-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Missions
                </motion.button>
              </Link>
            </motion.div>
          </div>
        </div>
      </main>
    </>
  );
}

const V1MissionResultsPageWithLayout: NextPageWithLayout = V1MissionResultsPage;

V1MissionResultsPageWithLayout.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="missions">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default V1MissionResultsPageWithLayout;
