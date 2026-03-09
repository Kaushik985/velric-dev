/**
 * V2 Mission Results Page
 * Shows detailed results, grade, and feedback for a completed mission
 */

"use client";

import { useState, useEffect, ReactElement } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle, XCircle, Target, Clock, Code, Home } from 'lucide-react';
import DashboardLayout from '@/components/layouts/DashboardLayout';
import { NextPageWithLayout } from '../../../_app';
import LoadingSpinner from '@/components/LoadingSpinner';
import V2GradeCard from '@/components/v2/V2GradeCard';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { api } from '@/utils/apiClient';
import { ProtectedDashboardRoute } from '@/components/auth/ProtectedRoute';

// Dynamic import for Monaco Editor
const Editor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-64 bg-[#0D0D0D] text-gray-400">
      Loading editor...
    </div>
  ),
});

interface GradeData {
  finalScore: {
    finalScore: number;
    letterGrade: string;
    penalties: {
      tabSwitch: number;
      attempts: number;
    };
  };
  aiGrade: {
    codeQuality: number;
    efficiency: number;
    security: number;
    bestPractices: number;
    strengths: string[];
    improvements: string[];
    feedback: string;
  };
  velricScoreDelta: number;
}

interface Mission {
  id: string;
  title: string;
  description: string;
  status: 'passed' | 'failed';
  timeLimitMinutes: number;
  attemptCount: number;
  startedAt?: string;
  completedAt?: string;
  sabotagedFilename?: string;
}

function V2MissionResultsPageContent() {
  const router = useRouter();
  const { id } = router.query;

  // State
  const [mission, setMission] = useState<Mission | null>(null);
  const [gradeData, setGradeData] = useState<GradeData | null>(null);
  const [testResults, setTestResults] = useState<{ passed: number; total: number } | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch mission and grade
  useEffect(() => {
    if (!id || typeof id !== 'string') return;

    const fetchData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Fetch mission
        const missionResponse = await api.get(`/api/v2/missions/${id}`);
        const missionData = missionResponse.data || missionResponse;

        if (!missionData.success || !missionData.mission) {
          throw new Error(missionData.error || 'Mission not found');
        }

        const missionInfo = missionData.mission;
        setMission(missionInfo);

        // Only fetch grade if mission is completed
        if (missionInfo.status !== 'passed' && missionInfo.status !== 'failed') {
          setError('Mission is not yet completed');
          setIsLoading(false);
          return;
        }

        // Fetch grade
        const gradeResponse = await api.get(`/api/v2/missions/${id}/grade`);
        const gradeDataResponse = gradeResponse.data || gradeResponse;

        console.log('[V2Results] Grade API response:', {
          success: gradeDataResponse.success,
          hasGrade: !!gradeDataResponse.grade,
          missionStatus: missionInfo.status,
          apiError: gradeDataResponse.error,
        });

        if (gradeDataResponse.success && gradeDataResponse.grade) {
          const grade = gradeDataResponse.grade;
          
          console.log('[V2Results] Grade data received successfully:', {
            finalScore: grade.finalScore?.finalScore,
            letterGrade: grade.finalScore?.letterGrade,
            feedback: !!grade.aiGrade?.feedback,
          });

          // API now returns the nested structure directly
          setGradeData({
            finalScore: grade.finalScore || {
              finalScore: 0,
              letterGrade: 'N/A',
              penalties: { tabSwitch: 0, attempts: 0 },
            },
            aiGrade: grade.aiGrade || {
              codeQuality: 0,
              efficiency: 0,
              security: 0,
              bestPractices: 0,
              strengths: [],
              improvements: [],
              feedback: '',
            },
            velricScoreDelta: grade.velricScoreDelta || 0,
          });

          // Set submitted code if available
          if (gradeDataResponse.submittedCode) {
            setSubmittedCode(gradeDataResponse.submittedCode);
          }

          // Set test results from attempts if available
          if (gradeDataResponse.attempts && gradeDataResponse.attempts.length > 0) {
            const latestAttempt = gradeDataResponse.attempts[gradeDataResponse.attempts.length - 1];
            setTestResults({
              passed: latestAttempt.testsSucceeded || 0,
              total: latestAttempt.testsRun || 0,
            });
          }
        } else {
          console.warn('[V2Results] Grade API response missing grade data:', {
            success: gradeDataResponse.success,
            hasGrade: !!gradeDataResponse.grade,
            apiError: gradeDataResponse.error,
            missionStatus: missionInfo.status,
          });
        }
      } catch (err: any) {
        console.error('[V2Results] Error:', err);
        setError(err.message || 'Failed to load results');
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (isLoading) {
    return (
      <>
        <Head>
          <title>Loading Results | Velric</title>
        </Head>
        <div className="flex justify-center items-center min-h-[60vh]">
          <LoadingSpinner size="lg" text="Loading results..." />
        </div>
      </>
    );
  }

  if (error || !mission) {
    return (
      <>
        <Head>
          <title>Error | Velric</title>
        </Head>
        <div className="px-4 md:px-8 ">
          <div className="max-w-4xl mx-auto text-center py-20">
            <XCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
            <h1 className="text-3xl font-bold mb-4">Error Loading Results</h1>
            <p className="text-gray-400 mb-8">{error || 'Failed to load mission results'}</p>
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
      </>
    );
  }

  const timeTakenSeconds = mission.completedAt && mission.startedAt
    ? Math.floor((new Date(mission.completedAt).getTime() - new Date(mission.startedAt).getTime()) / 1000)
    : 0;
  
  // Format time properly
  const formatTime = (seconds: number): string => {
    if (seconds < 60) {
      return `0:${seconds.toString().padStart(2, '0')}`;
    }
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hours > 0) {
      return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };
  
  const timeTaken = timeTakenSeconds;

  return (
    <>
      <Head>
        <title>{mission.title} - Results | Velric</title>
        <meta name="description" content={`Results for ${mission.title}`} />
      </Head>

      <div className="pb-20 px-4">
            {/* Breadcrumb */}
            <div className="mb-6">
              <Breadcrumb
                items={[
                  { label: 'Dashboard', href: '/user-dashboard', icon: <Home strokeWidth={1.1} className="w-5 h-5" /> },
                  { label: 'Missions', href: '/missions' },
                  { label: mission.title },
                ]}
              />
            </div>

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
                className="mb-8"
              >
                <V2GradeCard
                  grade={{
                    finalScore: gradeData.finalScore.finalScore,
                    letterGrade: gradeData.finalScore.letterGrade,
                    aiAnalysis: gradeData.aiGrade,
                    feedback: gradeData.aiGrade.feedback,
                    penalties: gradeData.finalScore.penalties,
                    velricScoreDelta: gradeData.velricScoreDelta,
                  }}
                  testResults={testResults || { passed: 0, total: 0 }}
                  timeTaken={timeTaken}
                  timeLimit={mission.timeLimitMinutes * 60}
                  attemptCount={mission.attemptCount}
                  missionStatus={mission.status}
                />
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

            {/* Your Submission Code */}
            {submittedCode && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 mb-6"
              >
                <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                  <Code className="w-6 h-6 text-purple-400" />
                  Your Submission
                </h2>
                {mission.sabotagedFilename && (
                  <p className="text-sm text-gray-400 mb-4 font-mono">{mission.sabotagedFilename}</p>
                )}
                <div className="border border-white/10 rounded-lg overflow-hidden">
                  <Editor
                    height="500px"
                    language="javascript"
                    value={submittedCode}
                    theme="vs-dark"
                    options={{
                      readOnly: true,
                      minimap: { enabled: false },
                      fontSize: 14,
                      fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
                      lineNumbers: 'on',
                      wordWrap: 'on',
                      tabSize: 2,
                      scrollBeyondLastLine: false,
                      renderWhitespace: 'selection',
                      bracketPairColorization: { enabled: true },
                      contextmenu: false,
                      domReadOnly: true,
                      scrollbar: {
                        vertical: 'auto',
                        horizontal: 'auto',
                      },
                    }}
                  />
                </div>
              </motion.div>
            )}

            {/* Additional Info */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6"
            >
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                <Target className="w-6 h-6 text-purple-400" />
                Mission Summary
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-gray-400 mb-1">Status</p>
                  <p className="text-white font-semibold capitalize">{mission.status}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-400 mb-1">Attempts</p>
                  <p className="text-white font-semibold">{mission.attemptCount}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-400 mb-1">Time Taken</p>
                  <p className="text-white font-semibold flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {formatTime(timeTaken)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-400 mb-1">Time Limit</p>
                  <p className="text-white font-semibold">{mission.timeLimitMinutes} min</p>
                </div>
              </div>
            </motion.div>

            {/* Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="flex flex-col sm:flex-row gap-4 mt-8"
            >
              <button
                onClick={() => router.push('/v2/missions')}
                className="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-semibold text-base py-3 px-6 rounded-xl border border-white/10 transition-all duration-300 flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Missions
              </button>
              <button
                onClick={() => router.push('/user-dashboard')}
                className="flex-1 bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 font-medium text-base py-3 px-6 rounded-xl transition-all duration-300 flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4" />
                Dashboard
              </button>
            </motion.div>
        </div>
    </>
  );
}

const V2MissionResultsPage: NextPageWithLayout = V2MissionResultsPageContent;

V2MissionResultsPage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="missions">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default V2MissionResultsPage;
