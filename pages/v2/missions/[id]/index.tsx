/**
 * V2 Mission Detail Page
 * View mission details and start the mission
 */

"use client";

import { useState, useEffect, ReactElement } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Clock,
  Code,
  FileText,
  Zap,
  AlertCircle,
  Play,
  CheckCircle,
  XCircle,
  Loader2,
  Target,
  Shield,
  Lightbulb
} from 'lucide-react';
import DashboardLayout from '@/components/layouts/DashboardLayout';
import { ProtectedDashboardRoute } from '@/components/auth/ProtectedRoute';
import { NextPageWithLayout } from '../../../_app';
import LoadingSpinner from '@/components/LoadingSpinner';
import V2GradeCard from '@/components/v2/V2GradeCard';
import MissionStartModal from '@/components/MissionStartModal';
import { api } from '@/utils/apiClient';
import { useSnackbar } from '@/hooks/useSnackbar';

interface Mission {
  id: string;
  blueprintId: string;
  userId: string;
  title: string;
  description: string;
  context: string;
  sabotagedCode: string;
  sabotagedFilename: string;
  solutionCode?: string;
  sabotageDescription?: string;
  sabotageType: string;
  sabotageDifficulty: string;
  hints: string[];
  testCode: string;
  testFilename: string;
  status: 'pending' | 'started' | 'passed' | 'failed';
  timeLimitMinutes: number;
  attemptCount: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

interface GradeData {
  finalScore: number;
  letterGrade: string;
  aiGrade: number;
  aiAnalysis: {
    codeQuality: number;
    efficiency: number;
    security: number;
    bestPractices: number;
    strengths: string[];
    improvements: string[];
  };
  feedback: string;
  penalties: {
    tabSwitch: number;
    attempts: number;
  };
  velricScoreDelta: number;
}

const difficultyColors: Record<string, { bg: string; text: string; border: string }> = {
  beginner: { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30' },
  intermediate: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30' },
  advanced: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' },
};

function V2MissionDetailContent() {
  const router = useRouter();
  const { id } = router.query;
  const { showSnackbar } = useSnackbar();

  // State
  const [mission, setMission] = useState<Mission | null>(null);
  const [gradeData, setGradeData] = useState<GradeData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showStartModal, setShowStartModal] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  // Redirect to unified detail page
  useEffect(() => {
    if (id && typeof id === 'string') {
      router.replace(`/missions/${id}`);
    }
  }, [id, router]);

  // Fetch mission details
  useEffect(() => {
    if (!id || typeof id !== 'string') return;

    const fetchMission = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await api.get(`/api/v2/missions/${id}`);
        const data = response.data || response;

        if (!data.success) {
          throw new Error(data.error || 'Mission not found');
        }

        setMission(data.mission);

        // Fetch grade if mission is completed
        if (data.mission.status === 'passed' || data.mission.status === 'failed') {
          try {
            const gradeResponse = await api.get(`/api/v2/missions/${id}/grade`);
            const gradeData = gradeResponse.data || gradeResponse;
            if (gradeData.success && gradeData.grade) {
              setGradeData(gradeData.grade);
            }
          } catch (gradeErr) {
            console.error('[V2MissionDetail] Error fetching grade:', gradeErr);
          }
        }
      } catch (err: any) {
        console.error('[V2MissionDetail] Error:', err);
        setError(err.message || 'Failed to load mission');
      } finally {
        setIsLoading(false);
      }
    };

    fetchMission();
  }, [id]);

  // Handle start mission
  const handleStartMission = async () => {
    if (!id || typeof id !== 'string') return;

    // If mission is already started, just navigate to solve page
    if (mission?.status === 'started') {
      router.push(`/v2/missions/${id}/solve`);
      setShowStartModal(false);
      return;
    }

    setIsStarting(true);
    try {
      const response = await api.patch(`/api/v2/missions/${id}`, {
        action: 'start',
      });
      const data = response.data || response;

      if (!data.success) {
        // If already started error, just navigate to solve
        if (data.error?.includes('already') || data.error?.includes('started')) {
          router.push(`/v2/missions/${id}/solve`);
          return;
        }
        throw new Error(data.error || 'Failed to start mission');
      }

      showSnackbar('Mission started! Good luck!', 'success');
      router.push(`/v2/missions/${id}/solve`);
    } catch (err: any) {
      console.error('[V2MissionDetail] Error starting mission:', err);
      // If error mentions already started, navigate anyway
      if (err.message?.includes('started') || err.message?.includes('already')) {
        router.push(`/v2/missions/${id}/solve`);
      } else {
        showSnackbar(err.message || 'Failed to start mission', 'error');
      }
    } finally {
      setIsStarting(false);
      setShowStartModal(false);
    }
  };

  // Handle continue mission (already started)
  const handleContinueMission = () => {
    router.push(`/v2/missions/${id}/solve`);
  };

  if (isLoading) {
    return (
      <>
        <Head>
          <title>Loading Mission | Velric</title>
        </Head>
        <div className="flex justify-center items-center min-h-[60vh]">
          <LoadingSpinner size="lg" text="Loading mission..." />
        </div>
      </>
    );
  }

  if (error || !mission) {
    return (
      <>
        <Head>
          <title>Mission Not Found | Velric</title>
        </Head>
        <div className="px-4 md:px-8 lg:px-16">
          <div className="max-w-4xl mx-auto text-center py-20">
            <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
            <h1 className="text-3xl font-bold mb-4 text-white">Mission Not Found</h1>
            <p className="text-gray-400 mb-8">{error || 'The mission you\'re looking for doesn\'t exist.'}</p>
            <Link href="/v2/missions">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="px-6 py-3 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg font-medium flex items-center gap-2 mx-auto"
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

  const difficulty = difficultyColors[mission.sabotageDifficulty] || difficultyColors.beginner;
  const isCompleted = mission.status === 'passed' || mission.status === 'failed';
  const isStarted = mission.status === 'started';

  return (
    <>
      <Head>
        <title>{mission.title} | Velric V2</title>
        <meta name="description" content={mission.description} />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <div className="text-white min-h-screen -m-6 -mt-8">
        {/* Background */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gradient-to-r from-purple-500/10 to-blue-500/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-gradient-to-l from-cyan-500/10 to-green-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
        </div>

        <div className="relative z-10 pt-24 pb-20 px-4 md:px-8 lg:px-16">
          <div className="max-w-6xl mx-auto">
            {/* Back Link */}
            <Link href="/v2/missions">
              <motion.button
                whileHover={{ x: -4 }}
                className="flex items-center gap-2 text-gray-400 hover:text-purple-400 transition-colors mb-6"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Missions
              </motion.button>
            </Link>

            {/* Show Grade Card if completed */}
            {isCompleted && gradeData && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-8"
              >
                <V2GradeCard
                  grade={gradeData}
                  testResults={{ passed: 0, total: 0 }} // TODO: Get from grade API
                  timeTaken={mission.completedAt && mission.startedAt
                    ? Math.floor((new Date(mission.completedAt).getTime() - new Date(mission.startedAt).getTime()) / 1000)
                    : 0
                  }
                  timeLimit={mission.timeLimitMinutes * 60}
                  attemptCount={mission.attemptCount}
                  missionStatus={mission.status === 'passed' || mission.status === 'failed' ? mission.status : undefined}
                />
              </motion.div>
            )}

            {/* Mission Header */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-2xl overflow-hidden mb-8"
            >
              <div className="p-8">
                {/* Status Badge */}
                <div className="flex items-center gap-3 mb-4">
                  {mission.status === 'passed' && (
                    <span className="px-3 py-1 rounded-full bg-green-500/20 text-green-400 text-sm font-medium flex items-center gap-2">
                      <CheckCircle className="w-4 h-4" /> Passed
                    </span>
                  )}
                  {mission.status === 'failed' && (
                    <span className="px-3 py-1 rounded-full bg-red-500/20 text-red-400 text-sm font-medium flex items-center gap-2">
                      <XCircle className="w-4 h-4" /> Failed
                    </span>
                  )}
                  {mission.status === 'started' && (
                    <span className="px-3 py-1 rounded-full bg-yellow-500/20 text-yellow-400 text-sm font-medium flex items-center gap-2">
                      <Clock className="w-4 h-4" /> In Progress
                    </span>
                  )}
                  {mission.status === 'pending' && (
                    <span className="px-3 py-1 rounded-full bg-gray-500/20 text-gray-400 text-sm font-medium">
                      Not Started
                    </span>
                  )}
                  <span className={`px-3 py-1 rounded-full text-sm font-medium border ${difficulty.bg} ${difficulty.text} ${difficulty.border}`}>
                    {mission.sabotageDifficulty}
                  </span>
                </div>

                {/* Title */}
                <h1 className="text-3xl font-bold text-white mb-4">{mission.title}</h1>

                {/* Description */}
                <p className="text-gray-300 leading-relaxed mb-6">{mission.description}</p>

                {/* Context */}
                {mission.context && (
                  <div className="p-4 bg-purple-500/10 border border-purple-500/20 rounded-lg mb-6">
                    <h3 className="text-sm font-semibold text-purple-400 mb-2 flex items-center gap-2">
                      <Target className="w-4 h-4" /> Scenario
                    </h3>
                    <p className="text-sm text-gray-300">{mission.context}</p>
                  </div>
                )}

                {/* Meta Info */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-2 text-gray-400 text-sm mb-1">
                      <Clock className="w-4 h-4" /> Time Limit
                    </div>
                    <p className="text-white font-semibold">{mission.timeLimitMinutes} minutes</p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-2 text-gray-400 text-sm mb-1">
                      <Code className="w-4 h-4" /> Bug Type
                    </div>
                    <p className="text-white font-semibold capitalize">{mission.sabotageType.replace('_', ' ')}</p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-2 text-gray-400 text-sm mb-1">
                      <FileText className="w-4 h-4" /> File
                    </div>
                    <p className="text-white font-semibold font-mono text-sm">{mission.sabotagedFilename}</p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-2 text-gray-400 text-sm mb-1">
                      <Target className="w-4 h-4" /> Attempts
                    </div>
                    <p className="text-white font-semibold">{mission.attemptCount}</p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              {!isCompleted && (
                <div className="p-6 border-t border-white/10 bg-white/5">
                  {mission.status === 'pending' ? (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setShowStartModal(true)}
                      className="w-full py-4 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-xl font-semibold text-lg flex items-center justify-center gap-3 hover:from-purple-600 hover:to-blue-600 transition-all shadow-lg shadow-purple-500/20"
                    >
                      <Play className="w-6 h-6" />
                      Start Mission
                    </motion.button>
                  ) : (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={handleContinueMission}
                      className="w-full py-4 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl font-semibold text-lg flex items-center justify-center gap-3 hover:from-green-600 hover:to-emerald-600 transition-all shadow-lg shadow-green-500/20"
                    >
                      <Zap className="w-6 h-6" />
                      Continue Mission
                    </motion.button>
                  )}
                </div>
              )}
            </motion.div>

            {/* Hints Section (for started missions) */}
            {isStarted && mission.hints && mission.hints.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6"
              >
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-yellow-400" />
                  Hints
                </h3>
                <ul className="space-y-2">
                  {mission.hints.map((hint, idx) => (
                    <li key={idx} className="text-sm text-gray-300 flex items-start gap-2">
                      <span className="text-yellow-400 mt-0.5">{idx + 1}.</span>
                      {hint}
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}

            {/* Solution (for completed missions) */}
            {isCompleted && mission.solutionCode && mission.solutionCode !== '[HIDDEN]' && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 mt-8"
              >
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-green-400" />
                  Solution
                </h3>
                {mission.sabotageDescription && (
                  <p className="text-sm text-gray-400 mb-4">{mission.sabotageDescription}</p>
                )}
                <pre className="p-4 bg-[#0D0D0D] rounded-lg overflow-x-auto text-sm text-gray-300 font-mono">
                  {mission.solutionCode}
                </pre>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* Start Mission Modal */}
      <MissionStartModal
        isOpen={showStartModal}
        onClose={() => setShowStartModal(false)}
        onConfirm={handleStartMission}
        missionTitle={mission.title}
        timeLimit={mission.timeLimitMinutes}
        isLoading={isStarting}
      />
    </>
  );
}

// Add persistent layout
const V2MissionDetailPage: NextPageWithLayout = V2MissionDetailContent;

V2MissionDetailPage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="missions">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default V2MissionDetailPage;
