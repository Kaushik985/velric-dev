/**
 * V2 Missions Browser Page (DEPRECATED)
 * This page now redirects to the unified missions page at /missions
 * The unified page handles both V1 and V2 missions based on user type
 */

"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Filter,
  Zap,
  Clock,
  CheckCircle,
  AlertCircle,
  ChevronRight,
  Code,
  Server,
  Layout,
  Cloud,
  Smartphone,
  Database,
  Loader2,
  ArrowLeft,
  RefreshCw
} from 'lucide-react';
import Footer from '@/components/Footer';
import BlueprintCard from '@/components/v2/BlueprintCard';
import MissionGenerateModal from '@/components/v2/MissionGenerateModal';
import { api } from '@/utils/apiClient';
import { useSnackbar } from '@/hooks/useSnackbar';

interface Blueprint {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  subcategory?: string;
  language: string;
  framework?: string;
  difficulty: string;
  skills: string[];
  expectedTestCount: number;
}

interface UserMission {
  id: string;
  title: string;
  status: 'pending' | 'started' | 'passed' | 'failed';
  difficulty: string;
  category: string;
  language: string;
  createdAt: string;
  letterGrade?: string;
}

const categoryIcons: Record<string, React.ElementType> = {
  backend: Server,
  frontend: Layout,
  devops: Cloud,
  mobile: Smartphone,
  data: Database,
};

const categoryFilters = [
  { value: '', label: 'All Categories', icon: Code },
  { value: 'backend', label: 'Backend', icon: Server },
  { value: 'frontend', label: 'Frontend', icon: Layout },
  { value: 'devops', label: 'DevOps', icon: Cloud },
  { value: 'mobile', label: 'Mobile', icon: Smartphone },
  { value: 'data', label: 'Data', icon: Database },
];

const difficultyFilters = [
  { value: '', label: 'All Levels' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

// Map user's mission focus to blueprint category
const mapFocusToCategory = (focus: string[]): string | undefined => {
  if (!focus || focus.length === 0) return undefined;
  const focusStr = focus.join(' ').toLowerCase();

  // Check for specific focus types
  const hasFrontend = focusStr.includes('frontend');
  const hasBackend = focusStr.includes('backend');
  const hasFullStack = focusStr.includes('full stack') || focusStr.includes('fullstack');

  // Full Stack or both = no filter (gets everything)
  if (hasFullStack || (hasFrontend && hasBackend)) return undefined;

  // Single focus
  if (hasFrontend) return 'frontend';
  if (hasBackend) return 'backend';

  // Default: no filter
  return undefined;
};

export default function V2MissionsPage() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

  // REDIRECT TO UNIFIED MISSIONS PAGE
  useEffect(() => {
    router.replace('/missions');
  }, [router]);

  // State (kept for backward compatibility, but page will redirect before using these)
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [userMissions, setUserMissions] = useState<UserMission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showBlueprintBrowser, setShowBlueprintBrowser] = useState(false);
  const [userSurveyData, setUserSurveyData] = useState<any>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');

  // Generation state
  const [generatingBlueprintId, setGeneratingBlueprintId] = useState<string | null>(null);
  const [isAutoGenerating, setIsAutoGenerating] = useState(false);
  const [generationModal, setGenerationModal] = useState<{
    isOpen: boolean;
    status: 'generating' | 'success' | 'error';
    blueprintName?: string;
    missionId?: string;
    error?: string;
  }>({ isOpen: false, status: 'generating' });

  // Get active missions (pending or started)
  const activeMissions = userMissions.filter(
    (m) => m.status === 'pending' || m.status === 'started'
  );
  const completedMissions = userMissions.filter(
    (m) => m.status === 'passed' || m.status === 'failed' || m.status === 'graded'
  );
  const hasActiveMission = activeMissions.length > 0;

  // Auto-generate 1 mission if user has no active missions
  // surveyData param is used when called from initializePage (before state is set)
  const handleAutoGenerate = async (surveyData?: any) => {
    setIsAutoGenerating(true);
    setGenerationModal({
      isOpen: true,
      status: 'generating',
      blueprintName: 'Generating Mission...',
    });

    try {
      // Determine category based on user's mission focus from survey
      // Use passed surveyData or fall back to state
      const survey = surveyData || userSurveyData;
      const missionFocus = Array.isArray(survey?.mission_focus)
        ? survey.mission_focus
        : [];
      const category = mapFocusToCategory(missionFocus);
      const userIndustry = survey?.industry;

      console.log('[V2Missions] Generating missions with category:', category, 'industry:', userIndustry);

      // Generate 3 missions filtered by user's focus and personalized by industry (all in parallel)
      const response = await api.post('/api/v2/missions/generate', {
        count: 3,
        ...(category && { category }),
        ...(userIndustry && { industry: userIndustry }),
      });
      const data = response.data || response;

      if (!data.success) {
        // Show error message but don't throw - this allows existing missions to still be displayed
        const errorMsg = data.error || 'Failed to generate missions';
        setGenerationModal({
          isOpen: true,
          status: 'error',
          blueprintName: 'Mission Generation',
          error: errorMsg,
        });
        showSnackbar(errorMsg, 'error');
        // Still refresh missions to ensure we have the latest list
        const missionsResponse = await api.get('/api/v2/missions');
        const missionsData = missionsResponse.data || missionsResponse;
        if (missionsData.success && missionsData.missions) {
          setUserMissions(missionsData.missions);
        }
        return;
      }

      const generatedCount = data.generatedCount || data.missions?.length || 1;

      setGenerationModal({
        isOpen: true,
        status: 'success',
        blueprintName: `${generatedCount} Mission${generatedCount > 1 ? 's' : ''} Ready!`,
        missionId: data.missions?.[0]?.id || data.mission?.id,
      });

      // Refresh missions list to get all missions (including the new one)
      const missionsResponse = await api.get('/api/v2/missions');
      const missionsData = missionsResponse.data || missionsResponse;
      if (missionsData.success && missionsData.missions) {
        setUserMissions(missionsData.missions);
      }

      showSnackbar(`Generated ${generatedCount} new mission${generatedCount > 1 ? 's' : ''}!`, 'success');
    } catch (err: any) {
      console.error('[V2Missions] Auto-generate error:', err);
      setGenerationModal({
        isOpen: true,
        status: 'error',
        blueprintName: 'Mission Generation',
        error: err.message,
      });
      // Still refresh missions to ensure we have the latest list
      const missionsResponse = await api.get('/api/v2/missions');
      const missionsData = missionsResponse.data || missionsResponse;
      if (missionsData.success && missionsData.missions) {
        setUserMissions(missionsData.missions);
      }
    } finally {
      setIsAutoGenerating(false);
    }
  };

  // Fetch user's missions first, then decide if we need to auto-generate
  useEffect(() => {
    const initializePage = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Fetch user's survey data (for mission_focus filtering)
        let surveyData = null;
        try {
          const surveyResponse = await api.get('/api/survey');
          if (surveyResponse.success && surveyResponse.data?.surveyData) {
            surveyData = surveyResponse.data.surveyData;
            setUserSurveyData(surveyData);
            console.log('[V2Missions] Survey data loaded, mission_focus:', surveyData.mission_focus);

            // V2 is for technical users only - redirect non-technical to V1
            const technicalIndustries = ['Technology & Software', 'Engineering', 'Data Science & Analytics'];
            if (surveyData.industry && !technicalIndustries.includes(surveyData.industry)) {
              console.log('[V2Missions] Non-technical industry detected, redirecting to V1:', surveyData.industry);
              router.replace('/missions');
              return;
            }
          }
        } catch (surveyErr) {
          console.warn('[V2Missions] Could not load survey data:', surveyErr);
          // Continue without survey data - will generate random missions
        }

        // Fetch user's existing missions
        const missionsResponse = await api.get('/api/v2/missions');
        const missionsData = missionsResponse.data || missionsResponse;

        if (missionsData.success && missionsData.missions) {
          setUserMissions(missionsData.missions);

          // Check if user has active missions
          const active = missionsData.missions.filter(
            (m: UserMission) => m.status === 'pending' || m.status === 'started'
          );

          // If no active missions, auto-generate one
          if (active.length === 0) {
            // Fetch blueprints first to ensure we have available missions
            const blueprintsResponse = await api.get('/api/v2/blueprints');
            const blueprintsData = blueprintsResponse.data || blueprintsResponse;

            if (blueprintsData.success && blueprintsData.blueprints?.length > 0) {
              setBlueprints(blueprintsData.blueprints);
              // Trigger auto-generation with survey data
              setIsLoading(false);
              handleAutoGenerate(surveyData);
              return;
            }
          }
        }

        // Fetch blueprints for browsing
        const blueprintsResponse = await api.get('/api/v2/blueprints');
        const blueprintsData = blueprintsResponse.data || blueprintsResponse;
        if (blueprintsData.success) {
          setBlueprints(blueprintsData.blueprints || []);
        }
      } catch (err: any) {
        console.error('[V2Missions] Error initializing:', err);
        setError(err.message || 'Failed to load page');
      } finally {
        setIsLoading(false);
      }
    };

    initializePage();
  }, []);

  // Refetch blueprints when filters change (only if browsing)
  useEffect(() => {
    if (!showBlueprintBrowser) return;

    const fetchBlueprints = async () => {
      try {
        const params = new URLSearchParams();
        if (categoryFilter) params.append('category', categoryFilter);
        if (difficultyFilter) params.append('difficulty', difficultyFilter);

        const response = await api.get(`/api/v2/blueprints?${params.toString()}`);
        const data = response.data || response;

        if (data.success) {
          setBlueprints(data.blueprints || []);
        }
      } catch (err: any) {
        console.error('[V2Missions] Error fetching blueprints:', err);
      }
    };

    fetchBlueprints();
  }, [categoryFilter, difficultyFilter, showBlueprintBrowser]);

  // Filter blueprints by search query
  const filteredBlueprints = blueprints.filter((bp) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      bp.name.toLowerCase().includes(query) ||
      bp.description.toLowerCase().includes(query) ||
      bp.skills.some((s) => s.toLowerCase().includes(query)) ||
      bp.language.toLowerCase().includes(query)
    );
  });

  // Handle mission generation
  const handleGenerateMission = async (blueprintId: string) => {
    const blueprint = blueprints.find((bp) => bp.id === blueprintId);
    if (!blueprint) return;

    setGeneratingBlueprintId(blueprintId);
    setGenerationModal({
      isOpen: true,
      status: 'generating',
      blueprintName: blueprint.name,
    });

    try {
      const response = await api.post('/api/v2/missions/generate', {
        blueprintId,
        ...(userSurveyData?.industry && { industry: userSurveyData.industry }),
      });
      const data = response.data || response;

      if (!data.success) {
        // Show error message but don't throw - this allows existing missions to still be displayed
        const errorMsg = data.error || 'Failed to generate mission';
        setGenerationModal({
          isOpen: true,
          status: 'error',
          blueprintName: blueprint.name,
          error: errorMsg,
        });
        showSnackbar(errorMsg, 'error');
        // Still refresh missions to ensure we have the latest list
        const missionsResponse = await api.get('/api/v2/missions');
        const missionsData = missionsResponse.data || missionsResponse;
        if (missionsData.success && missionsData.missions) {
          setUserMissions(missionsData.missions);
        }
        return;
      }

      setGenerationModal({
        isOpen: true,
        status: 'success',
        blueprintName: blueprint.name,
        missionId: data.mission?.id,
      });

      // Refresh missions list to get all missions (including the new ones)
      const missionsResponse = await api.get('/api/v2/missions');
      const missionsData = missionsResponse.data || missionsResponse;
      if (missionsData.success && missionsData.missions) {
        setUserMissions(missionsData.missions);
      }

      showSnackbar('Successfully generated 3 missions in parallel!', 'success');
    } catch (err: any) {
      console.error('[V2Missions] Error generating mission:', err);
      setGenerationModal({
        isOpen: true,
        status: 'error',
        blueprintName: blueprint.name,
        error: err.message,
      });
      // Still refresh missions to ensure we have the latest list
      const missionsResponse = await api.get('/api/v2/missions');
      const missionsData = missionsResponse.data || missionsResponse;
      if (missionsData.success && missionsData.missions) {
        setUserMissions(missionsData.missions);
      }
    } finally {
      setGeneratingBlueprintId(null);
    }
  };

  // Handle continue to mission
  const handleContinueToMission = () => {
    if (generationModal.missionId) {
      router.push(`/v2/missions/${generationModal.missionId}`);
    }
    setGenerationModal({ isOpen: false, status: 'generating' });
  };

  // Handle retry
  const handleRetry = () => {
    const blueprint = blueprints.find((bp) => bp.name === generationModal.blueprintName);
    if (blueprint) {
      handleGenerateMission(blueprint.id);
    }
  };

  return (
    <>
      <Head>
        <title>V2 Missions | Velric</title>
        <meta name="description" content="Browse and generate personalized coding missions" />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <main className="bg-[#0D0D0D] text-white min-h-screen">
        {/* Background */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gradient-to-r from-purple-500/10 to-blue-500/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-gradient-to-l from-cyan-500/10 to-green-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
        </div>

        <div className="relative z-10 pt-24 pb-20 px-4 md:px-8 lg:px-16">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="mb-8">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 mb-4"
              >
                <div className="w-10 h-10 rounded-lg bg-gradient-to-r from-purple-500 to-blue-500 flex items-center justify-center">
                  <Zap className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-white">V2 Missions</h1>
                  <p className="text-sm text-gray-400">AI-powered debugging challenges</p>
                </div>
              </motion.div>
            </div>

            {/* Loading State */}
            {isLoading && (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
                <span className="ml-3 text-gray-400">Loading your missions...</span>
              </div>
            )}

            {/* Error State */}
            {error && !isLoading && (
              <div className="text-center py-20">
                <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
                <p className="text-gray-400 mb-4">{error}</p>
                <button
                  onClick={() => window.location.reload()}
                  className="px-4 py-2 bg-purple-500/20 text-purple-400 rounded-lg hover:bg-purple-500/30 transition-colors flex items-center gap-2 mx-auto"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry
                </button>
              </div>
            )}

            {/* Main Content */}
            {!isLoading && !error && (
              <>
                {/* Active Missions Grid - Display up to 3 mission cards */}
                {hasActiveMission && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-8"
                  >
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                      <Zap className="w-5 h-5 text-yellow-400" />
                      Your Active Missions
                      <span className="text-sm font-normal text-gray-400">
                        ({activeMissions.length} available)
                      </span>
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {activeMissions.map((mission) => (
                        <motion.div
                          key={mission.id}
                          whileHover={{ y: -4, scale: 1.02 }}
                          className="p-5 bg-gradient-to-br from-gray-800/50 to-gray-900/50 border border-purple-500/30 rounded-xl cursor-pointer transition-all hover:border-purple-500/50 hover:shadow-lg hover:shadow-purple-500/10 flex flex-col"
                          onClick={() => router.push(`/v2/missions/${mission.id}`)}
                        >
                          {/* Status Badge */}
                          <div className="flex items-center justify-between mb-3">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              mission.status === 'started'
                                ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                                : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            }`}>
                              {mission.status === 'started' ? 'In Progress' : 'Ready'}
                            </span>
                            <span className={`px-2 py-1 rounded text-xs font-medium capitalize ${
                              mission.difficulty === 'beginner' ? 'bg-green-500/20 text-green-400' :
                              mission.difficulty === 'intermediate' ? 'bg-yellow-500/20 text-yellow-400' :
                              'bg-red-500/20 text-red-400'
                            }`}>
                              {mission.difficulty}
                            </span>
                          </div>

                          {/* Mission Title */}
                          <h3 className="text-lg font-semibold text-white mb-2 line-clamp-2">{mission.title}</h3>

                          {/* Category & Language */}
                          <div className="flex items-center gap-2 text-xs text-gray-400 mb-3">
                            <span className="capitalize px-2 py-0.5 bg-gray-700/50 rounded">
                              {mission.category}
                            </span>
                            <span className="px-2 py-0.5 bg-gray-700/50 rounded capitalize">
                              {mission.language}
                            </span>
                          </div>

                          {/* Meta info */}
                          <div className="flex items-center gap-3 text-xs text-gray-500 mb-4">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(mission.createdAt).toLocaleDateString()}
                            </span>
                          </div>

                          {/* Action Button - pushed to bottom */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/v2/missions/${mission.id}`);
                            }}
                            className="mt-auto w-full px-4 py-2.5 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg font-medium flex items-center justify-center gap-2 hover:from-purple-600 hover:to-blue-600 transition-all text-sm"
                          >
                            {mission.status === 'started' ? 'Continue' : 'Start Mission'}
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* No Active Mission - Show Generate Button */}
                {!hasActiveMission && !isAutoGenerating && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-8 text-center py-12"
                  >
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-r from-purple-500/20 to-blue-500/20 flex items-center justify-center">
                      <Zap className="w-8 h-8 text-purple-400" />
                    </div>
                    <h2 className="text-xl font-semibold text-white mb-2">Ready for a Challenge?</h2>
                    <p className="text-gray-400 mb-6 max-w-md mx-auto">
                      We'll generate a personalized debugging mission tailored to your skills and experience.
                    </p>
                    <button
                      onClick={handleAutoGenerate}
                      disabled={isAutoGenerating}
                      className="px-8 py-4 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-xl font-semibold text-lg flex items-center gap-3 hover:from-purple-600 hover:to-blue-600 transition-all shadow-lg shadow-purple-500/20 mx-auto disabled:opacity-50"
                    >
                      <Zap className="w-6 h-6" />
                      Generate Mission
                    </button>
                  </motion.div>
                )}

                {/* Completed Missions */}
                {completedMissions.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="mb-8"
                  >
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-green-400" />
                      Completed Missions
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {completedMissions.slice(0, 6).map((mission) => (
                        <Link key={mission.id} href={`/v2/missions/${mission.id}`}>
                          <motion.div
                            whileHover={{ y: -2 }}
                            className={`p-4 bg-[#1C1C1E]/80 backdrop-blur-md border rounded-lg cursor-pointer transition-all ${
                              mission.status === 'passed'
                                ? 'border-green-500/30 hover:border-green-500/50'
                                : 'border-red-500/30 hover:border-red-500/50'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <h3 className="text-sm font-medium text-white truncate flex-1">{mission.title}</h3>
                              {mission.status === 'passed' ? (
                                <span className="ml-2 px-2 py-0.5 rounded bg-green-500/20 text-green-400 text-xs font-medium">
                                  {mission.letterGrade || 'Passed'}
                                </span>
                              ) : (
                                <span className="ml-2 px-2 py-0.5 rounded bg-red-500/20 text-red-400 text-xs font-medium">
                                  Failed
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-gray-500">
                              <span className="capitalize">{mission.difficulty}</span>
                              <span>•</span>
                              <span>{new Date(mission.createdAt).toLocaleDateString()}</span>
                              <ChevronRight className="w-4 h-4 ml-auto text-gray-400" />
                            </div>
                          </motion.div>
                        </Link>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Browse More Blueprints Toggle */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="mb-6"
                >
                  <button
                    onClick={() => setShowBlueprintBrowser(!showBlueprintBrowser)}
                    className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
                  >
                    <Code className="w-5 h-5" />
                    <span className="font-medium">
                      {showBlueprintBrowser ? 'Hide Blueprint Browser' : 'Browse Specific Blueprints'}
                    </span>
                    <ChevronRight className={`w-5 h-5 transition-transform ${showBlueprintBrowser ? 'rotate-90' : ''}`} />
                  </button>
                </motion.div>

                {/* Blueprints Browser (Collapsible) */}
                <AnimatePresence>
                  {showBlueprintBrowser && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      {/* Filters */}
                      <div className="mb-6 p-4 bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl">
                        <div className="flex flex-col md:flex-row gap-4">
                          {/* Search */}
                          <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                              type="text"
                              placeholder="Search blueprints..."
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20"
                            />
                          </div>

                          {/* Category Filter */}
                          <div className="relative">
                            <select
                              value={categoryFilter}
                              onChange={(e) => setCategoryFilter(e.target.value)}
                              className="appearance-none px-4 py-2.5 pr-10 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-purple-500/50 min-w-[160px]"
                            >
                              {categoryFilters.map((filter) => (
                                <option key={filter.value} value={filter.value} className="bg-[#1C1C1E]">
                                  {filter.label}
                                </option>
                              ))}
                            </select>
                            <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                          </div>

                          {/* Difficulty Filter */}
                          <div className="relative">
                            <select
                              value={difficultyFilter}
                              onChange={(e) => setDifficultyFilter(e.target.value)}
                              className="appearance-none px-4 py-2.5 pr-10 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-purple-500/50 min-w-[160px]"
                            >
                              {difficultyFilters.map((filter) => (
                                <option key={filter.value} value={filter.value} className="bg-[#1C1C1E]">
                                  {filter.label}
                                </option>
                              ))}
                            </select>
                            <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                          </div>
                        </div>
                      </div>

                      {/* Blueprints Grid */}
                      {filteredBlueprints.length === 0 ? (
                        <div className="text-center py-12">
                          <Code className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                          <p className="text-gray-400 mb-2">No blueprints found</p>
                          <p className="text-sm text-gray-500">Try adjusting your filters or search query</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {filteredBlueprints.map((blueprint, index) => (
                            <motion.div
                              key={blueprint.id}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: index * 0.05 }}
                            >
                              <BlueprintCard
                                blueprint={blueprint}
                                onGenerate={handleGenerateMission}
                                isGenerating={generatingBlueprintId === blueprint.id}
                              />
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>
        </div>

        <Footer />
      </main>

      {/* Generation Modal */}
      <MissionGenerateModal
        isOpen={generationModal.isOpen}
        onClose={() => setGenerationModal({ isOpen: false, status: 'generating' })}
        status={generationModal.status}
        blueprintName={generationModal.blueprintName}
        error={generationModal.error}
        onRetry={handleRetry}
        onContinue={handleContinueToMission}
      />
    </>
  );
}
