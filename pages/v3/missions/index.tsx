/**
 * V3 Missions List Page
 *
 * Shows all V3 missions and allows generating new ones
 */

import { useState, useEffect, ReactElement } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Clock,
  Code,
  CheckCircle,
  XCircle,
  Play,
  Loader2,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import DashboardLayout from '@/components/layouts/DashboardLayout';
import { NextPageWithLayout } from '../../_app';
import LoadingSpinner from '@/components/LoadingSpinner';
import { api } from '@/utils/apiClient';
import { useSnackbar } from '@/hooks/useSnackbar';
import { useV3MissionGeneration, formatElapsedTime } from '@/hooks/useV3MissionGeneration';
import { ProtectedDashboardRoute } from '@/components/auth/ProtectedRoute';

interface V3Mission {
  id: string;
  problem_id: string;
  status: string;
  challenge_title: string;
  challenge_difficulty: string;
  challenge_estimated_time_hours: string;
  starter_code_language: string;
  created_at: string;
  completed_at: string | null;
}

function V3MissionsPage() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

  // Redirect to unified missions flow
  useEffect(() => {
    router.replace('/missions');
  }, [router]);

  // State
  const [missions, setMissions] = useState<V3Mission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Generation hook
  const {
    status: generationStatus,
    elapsedTime,
    error: generationError,
    generate,
    reset: resetGeneration,
  } = useV3MissionGeneration({
    autoRedirect: false,
    onGenerationComplete: (problemId) => {
      showSnackbar('Mission generated successfully!', 'success');
      fetchMissions(); // Refresh the list
    },
    onGenerationError: (err) => {
      showSnackbar(err || 'Failed to generate mission', 'error');
    },
  });

  // Fetch missions
  const fetchMissions = async () => {
    try {
      const response = await api.get('/api/v3/missions');
      const data = response.data || response;

      if (data.success) {
        setMissions(data.missions || []);
      } else {
        setError(data.error || 'Failed to load missions');
      }
    } catch (err: any) {
      console.error('[V3Missions] Error:', err);
      setError(err.message || 'Failed to load missions');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMissions();
  }, []);

  // Auto-generate if no active missions
  useEffect(() => {
    if (!isLoading && !error && missions.length > 0) {
      // Check if there's an active mission
      const hasActive = missions.some(m => m.status === 'active');
      if (!hasActive && generationStatus === 'idle') {
        // All missions are completed/abandoned, auto-generate a new one
        generate();
      }
    } else if (!isLoading && !error && missions.length === 0 && generationStatus === 'idle') {
      // No missions at all, auto-generate
      generate();
    }
  }, [isLoading, error, missions, generationStatus, generate]);

  // Get difficulty color
  const getDifficultyColor = (difficulty: string) => {
    const match = difficulty?.match(/(\d+)\/10/);
    const score = match ? parseInt(match[1]) : 5;

    if (score <= 3) return 'text-green-400 bg-green-500/20';
    if (score <= 6) return 'text-yellow-400 bg-yellow-500/20';
    return 'text-red-400 bg-red-500/20';
  };

  // Get status badge
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return { color: 'text-blue-400 bg-blue-500/20', label: 'Active', icon: Play };
      case 'completed':
        return { color: 'text-green-400 bg-green-500/20', label: 'Completed', icon: CheckCircle };
      case 'abandoned':
        return { color: 'text-gray-400 bg-gray-500/20', label: 'Abandoned', icon: XCircle };
      default:
        return { color: 'text-gray-400 bg-gray-500/20', label: status, icon: Clock };
    }
  };

  // Format date
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const isGenerating = generationStatus === 'pending' || generationStatus === 'generating';
  const hasActiveMission = missions.some(m => m.status === 'active');

  return (
    <>
      <Head>
        <title>V3 Missions | Velric</title>
      </Head>

      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <Sparkles className="w-7 h-7 text-[#A855F7]" />
              V3 Missions
            </h1>
            <p className="text-gray-400 mt-1">
              AI-generated coding challenges personalized for you
            </p>
          </div>

          {/* Generate Button */}
          <div className="flex items-center gap-4">
            {isGenerating && (
              <div className="text-sm text-gray-400 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating... {formatElapsedTime(elapsedTime)}
              </div>
            )}

            <button
              onClick={() => generate()}
              disabled={isGenerating || hasActiveMission}
              className={`
                flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all
                ${isGenerating || hasActiveMission
                  ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                  : 'bg-[#A855F7] text-black hover:bg-[#9333EA]'
                }
              `}
              title={hasActiveMission ? 'Complete your active mission first' : ''}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Generate New Mission
                </>
              )}
            </button>
          </div>
        </div>

        {/* Generation Progress Card */}
        <AnimatePresence>
          {isGenerating && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mb-8 bg-gradient-to-r from-[#A855F7]/10 to-transparent border border-[#A855F7]/30 rounded-xl p-6"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#A855F7]/20 rounded-full flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-[#A855F7] animate-spin" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">Generating Your Mission</h3>
                    <p className="text-sm text-gray-400">
                      Our AI agents are creating a personalized challenge for you...
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-mono text-[#A855F7]">
                    {formatElapsedTime(elapsedTime)}
                  </div>
                  <p className="text-xs text-gray-500">Usually takes 2-5 minutes</p>
                </div>
              </div>

              {/* Progress Steps */}
              <div className="mt-6 grid grid-cols-4 gap-4">
                {[
                  { label: 'Analyzing Profile', status: elapsedTime >= 0 ? 'active' : 'pending' },
                  { label: 'Designing Challenge', status: elapsedTime >= 30 ? 'active' : 'pending' },
                  { label: 'Creating Tests', status: elapsedTime >= 60 ? 'active' : 'pending' },
                  { label: 'Reviewing Quality', status: elapsedTime >= 90 ? 'active' : 'pending' },
                ].map((step, i) => (
                  <div key={i} className="text-center">
                    <div className={`
                      w-full h-1 rounded-full mb-2
                      ${step.status === 'active' ? 'bg-[#A855F7]' : 'bg-gray-700'}
                    `} />
                    <span className={`text-xs ${step.status === 'active' ? 'text-[#A855F7]' : 'text-gray-500'}`}>
                      {step.label}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error State */}
        {generationError && (
          <div className="mb-8 bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <XCircle className="w-5 h-5 text-red-500" />
              <span className="text-red-400">{generationError}</span>
            </div>
            <button
              onClick={resetGeneration}
              className="text-sm text-gray-400 hover:text-white flex items-center gap-1"
            >
              <RefreshCw className="w-4 h-4" />
              Try Again
            </button>
          </div>
        )}

        {/* Loading State */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <LoadingSpinner />
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-white mb-2">Error Loading Missions</h2>
            <p className="text-gray-400 mb-6">{error}</p>
            <button
              onClick={() => {
                setIsLoading(true);
                setError(null);
                fetchMissions();
              }}
              className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : missions.length === 0 ? (
          /* Empty State */
          <div className="text-center py-20 bg-[#0D0D0D] border border-gray-800 rounded-xl">
            <Sparkles className="w-16 h-16 text-[#A855F7] mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-white mb-2">No Missions Yet</h2>
            <p className="text-gray-400 mb-6 max-w-md mx-auto">
              Generate your first AI-powered coding challenge. Our agents will create a personalized mission based on your skills and interests.
            </p>
            <button
              onClick={() => generate()}
              disabled={isGenerating}
              className="px-6 py-3 bg-[#A855F7] text-black rounded-xl font-medium hover:bg-[#9333EA] transition-colors disabled:opacity-50"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                Generate Your First Mission
              </span>
            </button>
          </div>
        ) : (
          /* Missions List */
          <div className="space-y-4">
            {missions.map((mission, index) => {
              const statusBadge = getStatusBadge(mission.status);
              const StatusIcon = statusBadge.icon;

              return (
                <motion.div
                  key={mission.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="bg-[#0D0D0D] border border-gray-800 rounded-xl p-6 hover:border-gray-700 transition-colors group cursor-pointer"
                  onClick={() => router.push(`/missions/${mission.id}`)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${getDifficultyColor(mission.challenge_difficulty)}`}>
                          {mission.challenge_difficulty}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1 ${statusBadge.color}`}>
                          <StatusIcon className="w-3 h-3" />
                          {statusBadge.label}
                        </span>
                      </div>

                      <h3 className="text-lg font-semibold text-white group-hover:text-[#A855F7] transition-colors">
                        {mission.challenge_title}
                      </h3>

                      <div className="flex items-center gap-4 mt-3 text-sm text-gray-400">
                        <span className="flex items-center gap-1">
                          <Code className="w-4 h-4" />
                          {mission.starter_code_language}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {mission.challenge_estimated_time_hours} hours
                        </span>
                        <span>
                          Created {formatDate(mission.created_at)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-gray-500 group-hover:text-[#A855F7] transition-colors">
                      <span className="text-sm">Open</span>
                      <ArrowRight className="w-5 h-5" />
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

const V3MissionsPageWithLayout: NextPageWithLayout = () => {
  return (
    <ProtectedDashboardRoute>
      <V3MissionsPage />
    </ProtectedDashboardRoute>
  );
};

V3MissionsPageWithLayout.getLayout = function getLayout(page: ReactElement) {
  return <DashboardLayout activeTab="v3missions">{page}</DashboardLayout>;
};

export default V3MissionsPageWithLayout;
