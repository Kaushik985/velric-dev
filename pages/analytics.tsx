import Head from "next/head";
import { useState, useEffect, useMemo, useCallback, useRef, ReactElement } from "react";
import { useRouter } from "next/router";
import { api } from "@/utils/apiClient";
import { motion, AnimatePresence } from "framer-motion";
import { ProtectedDashboardRoute } from "../components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layouts/DashboardLayout";
import { NextPageWithLayout } from "./_app";
import { CheckCircle, Clock, FileText, Award, X, Target, Loader2, ChevronDown, Play, TrendingUp, Trophy, Eye } from "lucide-react";
import { usePagination } from "@/hooks/usePagination";

function AnalyticsContent() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [expandedMissionId, setExpandedMissionId] = useState<string | null>(null);
  const [expandedMissionData, setExpandedMissionData] = useState<any>(null);
  const [allMissionsForStats, setAllMissionsForStats] = useState<any[]>([]);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);

  // Memoize onLoadMore to prevent recreation on every render
  const onLoadMore = useCallback(async (page: number, limit: number) => {
    const response = await api.get(`/api/analytics?page=${page}&limit=${limit}`);
    if (response.success && response.data) {
      return response.data;
    }
    throw new Error(response.error || 'Failed to load missions');
  }, []);

  const {
    data: missions,
    pagination,
    loading: isLoading,
    loadingMore,
    loadMore,
    refresh,
  } = usePagination({
    initialLimit: 10,
    onLoadMore,
  });

  // Store refresh function in ref to avoid dependency issues
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    const checkAuth = () => {
      const userData = localStorage.getItem("velric_user");
      if (!userData) {
        router.push("/login");
        return;
      }
      try {
        const parsedUser = JSON.parse(userData);
        setUser(parsedUser);
      } catch (error) {
        console.error("Error parsing user data:", error);
        router.push("/login");
      }
    };
    checkAuth();
  }, [router]);

  // Check for expired missions on mount and periodically
  useEffect(() => {
    if (!user?.id) return;

    let isMounted = true;

    const checkExpiredMissions = async () => {
      try {
        const response = await api.get('/api/user/missions/check-expired');
        // Only refresh if missions were actually processed and we're still mounted
        if (isMounted && response.success && response.data?.expiredCount > 0) {
          if (refreshRef.current) {
            await refreshRef.current();
          }
        }
      } catch (error) {
        // Silently fail - don't log to avoid console spam
      }
    };

    // Check immediately on mount
    checkExpiredMissions();

    // Then check periodically every 60 seconds
    const interval = setInterval(checkExpiredMissions, 60000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [user?.id]);

  // Fetch all missions for stats calculation (not just paginated data)
  useEffect(() => {
    const fetchAllMissionsForStats = async () => {
      try {
        const response = await api.get(`/api/analytics?page=1&limit=1000`);
        if (response.success && response.data) {
          const missionsArray = Array.isArray(response.data) ? response.data : response.data.missions || [];
          setAllMissionsForStats(missionsArray);
        }
      } catch (error) {
        console.error("Error fetching all missions for stats:", error);
      }
    };

    fetchAllMissionsForStats();
  }, []);

  // Pagination hook handles data fetching automatically

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (expandedMissionId && !target.closest('.mission-card')) {
        setExpandedMissionId(null);
        setExpandedMissionData(null);
      }
    };

    if (expandedMissionId) {
      document.addEventListener('click', handleClickOutside);
    }

    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [expandedMissionId]);

  // Fetch individual mission data when expanded
  useEffect(() => {
    if (!expandedMissionId) return;

    const fetchMissionData = async () => {
      try {
        const response = await api.get(`/api/analytics?page=1&limit=100`);
        if (response.success && response.data) {
          const missionsArray = Array.isArray(response.data) ? response.data : response.data.missions || [];
          const mission = missionsArray.find((m: any) => m.id.toString() === expandedMissionId);
          if (mission) {
            setExpandedMissionData(mission);
          }
        }
      } catch (error) {
        console.error("Error fetching mission data:", error);
      }
    };

    // Fetch immediately and then every 3 seconds until we get grades
    fetchMissionData();
    const interval = setInterval(fetchMissionData, 3000);

    return () => clearInterval(interval);
  }, [expandedMissionId]);

  // Calculate aggregate stats based on ALL missions, not just the paginated ones
  const stats = useMemo(() => {
    const missionsToAnalyze = allMissionsForStats.length > 0 ? allMissionsForStats : missions;
    // V1 statuses: 'graded', 'completed'; V2 statuses: 'passed'
    const graded = missionsToAnalyze.filter(m => m.status === 'graded' || m.status === 'completed' || m.status === 'passed');
    // V1: 'in_progress'; V2: 'started'
    const inProgress = missionsToAnalyze.filter(m => m.status === 'in_progress' || m.status === 'started');
    // Get scores from any mission that has a velric_score, regardless of status
    const scores = missionsToAnalyze
      .map(m => m.velric_score)
      .filter(s => s !== null && s !== undefined)
      .map(s => typeof s === 'string' ? parseFloat(s) : s) as number[];

    return {
      total: missionsToAnalyze.length,
      completed: graded.length,
      inProgress: inProgress.length,
      avgScore: scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : null,
      bestScore: scores.length ? Math.max(...scores) : null,
      totalTabSwitches: missionsToAnalyze.reduce((sum, m) => sum + (m.tab_switch_count || 0), 0),
      v1Count: missionsToAnalyze.filter(m => m.missionType === 'v1').length,
      v2Count: missionsToAnalyze.filter(m => m.missionType === 'v2').length,
      v3Count: missionsToAnalyze.filter(m => m.missionType === 'v3').length,
    };
  }, [allMissionsForStats, missions]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'graded':
      case 'completed':
      case 'passed': // V2 completed status
        return 'text-green-400 bg-green-400/20';
      case 'submitted':
        return 'text-blue-400 bg-blue-400/20';
      case 'in_progress':
      case 'started': // V2 in-progress status
        return 'text-yellow-400 bg-yellow-400/20';
      case 'failed': // V2 failed status
        return 'text-red-400 bg-red-400/20';
      case 'pending': // V2 pending status
        return 'text-gray-400 bg-gray-400/20';
      default:
        return 'text-gray-400 bg-gray-400/20';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'graded':
      case 'completed':
      case 'passed': // V2 completed status
        return <CheckCircle className="w-4 h-4" />;
      case 'submitted':
        return <FileText className="w-4 h-4" />;
      case 'in_progress':
      case 'started': // V2 in-progress status
        return <Clock className="w-4 h-4" />;
      case 'failed': // V2 failed status
        return <X className="w-4 h-4" />;
      case 'pending': // V2 pending status
        return <Target className="w-4 h-4" />;
      default:
        return <Target className="w-4 h-4" />;
    }
  };

  return (
    <>
      <Head>
        <title>Analytics | Velric</title>
        <meta name="description" content="Your Velric analytics - detailed performance insights and domain breakdown" />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
            {/* Page Title */}
            <div className="mb-8 pt-10">
              <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">
                Analytics
              </h1>
              <p className="text-white/60 text-lg">
                Detailed insights into your performance across all domains
              </p>
            </div>

            {/* Stats Section */}
            {!isLoading && missions.length > 0 && (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-8">
                <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-2 text-white/60 text-sm mb-2">
                    <Target className="w-4 h-4" />
                    Total Missions
                  </div>
                  <p className="text-2xl font-bold text-white">{stats.total}</p>
                </div>
                <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-2 text-white/60 text-sm mb-2">
                    <CheckCircle className="w-4 h-4" />
                    Completed
                  </div>
                  <p className="text-2xl font-bold text-green-400">{stats.completed}</p>
                </div>
                <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-2 text-white/60 text-sm mb-2">
                    <Clock className="w-4 h-4" />
                    In Progress
                  </div>
                  <p className="text-2xl font-bold text-yellow-400">{stats.inProgress}</p>
                </div>
                <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-2 text-white/60 text-sm mb-2">
                    <TrendingUp className="w-4 h-4" />
                    Velric Score
                  </div>
                  <p className="text-2xl font-bold text-cyan-400">
                    {stats.avgScore !== null ? `${stats.avgScore}/10` : '-'}
                  </p>
                </div>
                <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-2 text-white/60 text-sm mb-2">
                    <Trophy className="w-4 h-4" />
                    Best Score
                  </div>
                  <p className="text-2xl font-bold text-purple-400">
                    {stats.bestScore !== null ? `${stats.bestScore}/10` : '-'}
                  </p>
                </div>
                <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-2 text-white/60 text-sm mb-2">
                    <Eye className="w-4 h-4" />
                    Tab Switches
                  </div>
                  <p className={`text-2xl font-bold ${stats.totalTabSwitches > 0 ? 'text-red-400' : 'text-green-400'}`}>
                    {stats.totalTabSwitches}
                  </p>
                </div>
              </div>
            )}

            {/* Missions Section */}
            <div className="mb-8">
              {isLoading ? (
                <div className="text-center py-12">
                  <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                  <p className="text-white/60">Loading missions...</p>
                </div>
              ) : missions.length === 0 ? (
                <div className="text-center py-12 border border-white/10 rounded-2xl">
                  <p className="text-white/60">No missions found</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <AnimatePresence mode="popLayout">
                    {missions.map((mission, index) => {
                      const isExpanded = expandedMissionId === mission.id.toString();
                      // Use refreshed data if available, otherwise use mission data
                      const displayMission = isExpanded && expandedMissionData ? expandedMissionData : mission;

                      return (
                        <motion.div
                          key={mission.id}
                          layout
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ 
                            opacity: 1, 
                            scale: 1,
                          }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          transition={{ duration: 0.3, layout: { duration: 0.4 } }}
                          className={`mission-card relative ${
                            isExpanded 
                              ? 'md:col-span-2 lg:col-span-3 bg-[#1C1C1E] rounded-2xl border-2 border-cyan-400/50 shadow-2xl' 
                              : 'bg-white/5 rounded-xl border border-white/10 hover:border-cyan-400/50 cursor-pointer'
                          } p-6 transition-all`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isExpanded) {
                              setExpandedMissionId(mission.id.toString());
                            }
                          }}
                        >
                          {isExpanded && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedMissionId(null);
                              }}
                              className="absolute top-4 right-4 text-white/60 hover:text-white transition-colors z-10"
                            >
                              <X className="w-6 h-6" />
                            </button>
                          )}

                          <div className={isExpanded ? 'max-w-4xl mx-auto' : ''}>
                            {/* Header */}
                            <div className="flex items-start justify-between mb-4">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2 flex-wrap">
                                  <span className={`px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1 ${getStatusColor(displayMission.status)}`}>
                                    {getStatusIcon(displayMission.status)}
                                    {displayMission.status}
                                  </span>
                                  {(displayMission.missionType === 'v2' || displayMission.missionType === 'v3') && (
                                    <span className="px-2 py-1 bg-purple-500/20 text-purple-400 text-xs rounded-full font-medium border border-purple-500/30">
                                      Code Challenge
                                    </span>
                                  )}
                                  {displayMission.velric_score !== undefined && displayMission.velric_score !== null && (
                                    <span className="px-3 py-1 rounded-full text-sm font-bold bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-400/30 text-cyan-400">
                                      {displayMission.velric_score}/10
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-lg font-semibold text-white">
                                  {displayMission.title}
                                </h3>
                                <p className="text-sm text-white/60 mt-1">
                                  Created: {displayMission.created_date} at {displayMission.created_time}
                                </p>
                                {displayMission.completed_date && displayMission.completed_time && (
                                  <p className="text-sm text-green-400 mt-1">
                                    Completed: {displayMission.completed_date} at {displayMission.completed_time}
                                  </p>
                                )}
                                {/* Continue Mission Button for in_progress/started */}
                                {(displayMission.status === 'in_progress' || displayMission.status === 'started') && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      // Route to mission details page which handles fullscreen via GeneralInstructionsModal
                                      // Technical (V3) missions use displayMission.id, V1 missions use mission_id
                                      if (displayMission.missionType === 'v2' || displayMission.missionType === 'v3') {
                                        router.push(`/missions/${displayMission.id}`);
                                      } else {
                                        router.push(`/missions/${displayMission.mission_id}`);
                                      }
                                    }}
                                    className="mt-3 px-4 py-2 rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/30 transition-colors flex items-center gap-2 text-sm font-medium"
                                  >
                                    <Play className="w-4 h-4" />
                                    Continue Mission
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Expanded Content */}
                            {isExpanded && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.3 }}
                                className="space-y-6"
                              >
                                {/* Scores */}
                                {(displayMission.velric_score !== undefined || displayMission.ai_grade !== undefined || displayMission.tab_switch_count !== undefined || displayMission.attempt_count !== undefined) && (
                                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                    {displayMission.velric_score !== undefined || displayMission.ai_grade !== undefined ? (
                                      <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                        <p className="text-white/60 text-sm mb-1">Velric Mission Score</p>
                                        <p className="text-2xl font-bold text-cyan-400">{(displayMission.velric_score !== undefined ? displayMission.velric_score : displayMission.ai_grade)}/10</p>
                                      </div>
                                    ) : null}
                                    {displayMission.tab_switch_count !== undefined && (
                                      <div className={`bg-white/5 rounded-lg p-4 border ${
                                        displayMission.tab_switch_count > 0
                                          ? 'border-red-400/30 bg-red-400/10'
                                          : 'border-green-400/30 bg-green-400/10'
                                      }`}>
                                        <p className={`text-white/60 text-sm mb-1`}>Tab Switches</p>
                                        <p className={`text-2xl font-bold ${
                                          displayMission.tab_switch_count > 0
                                            ? 'text-red-400'
                                            : 'text-green-400'
                                        }`}>{displayMission.tab_switch_count}</p>
                                      </div>
                                    )}
                                    {displayMission.attempt_count !== undefined && (displayMission.missionType === 'v2' || displayMission.missionType === 'v3') && (
                                      <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                        <p className="text-white/60 text-sm mb-1">Attempts</p>
                                        <p className="text-2xl font-bold text-blue-400">{displayMission.attempt_count}</p>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Tab Switch Deduction Notice */}
                                {displayMission.tab_switch_count > 0 && (
                                  <div className="bg-red-400/10 rounded-lg p-4 border border-red-400/30">
                                    <div className="flex items-start gap-3">
                                      <div className="flex-shrink-0 mt-1">
                                        <div className="w-6 h-6 bg-red-400/20 rounded-full flex items-center justify-center">
                                          <span className="text-red-400 font-bold text-sm">!</span>
                                        </div>
                                      </div>
                                      <div className="flex-1">
                                        <h4 className="text-red-400 font-semibold mb-1">Score Deduction Applied</h4>
                                        <p className="text-white/80 text-sm">
                                          {displayMission.tab_switch_count === 1
                                            ? `1 tab switch detected: 10% deduction applied`
                                            : displayMission.tab_switch_count === 2
                                            ? `2 tab switches detected: 20% deduction applied`
                                            : `${displayMission.tab_switch_count} tab switches detected: 50% deduction applied`}
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* Perfect Focus Badge */}
                                {displayMission.tab_switch_count === 0 && (
                                  <div className="bg-green-400/10 rounded-lg p-4 border border-green-400/30">
                                    <div className="flex items-start gap-3">
                                      <div className="flex-shrink-0 mt-1">
                                        <div className="w-6 h-6 bg-green-400/20 rounded-full flex items-center justify-center">
                                          <span className="text-green-400 font-bold text-sm">✓</span>
                                        </div>
                                      </div>
                                      <div className="flex-1">
                                        <h4 className="text-green-400 font-semibold mb-1">Perfect Focus Maintained</h4>
                                        <p className="text-white/80 text-sm">Excellent! No tab switches during this mission.</p>
                                      </div>
                                    </div>
                                  </div>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                  {displayMission.started_date && (
                                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                      <div className="flex items-center gap-2 text-white/60 text-sm mb-1">
                                        <Clock className="w-4 h-4" />
                                        Started
                                      </div>
                                      <p className="text-white">{displayMission.started_date}</p>
                                      <p className="text-white/60 text-xs">{displayMission.started_time}</p>
                                    </div>
                                  )}
                                  {displayMission.completed_date && (
                                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                      <div className="flex items-center gap-2 text-white/60 text-sm mb-1">
                                        <CheckCircle className="w-4 h-4" />
                                        Completed
                                      </div>
                                      <p className="text-white">{displayMission.completed_date}</p>
                                      <p className="text-white/60 text-xs">{displayMission.completed_time}</p>
                                    </div>
                                  )}
                                 
                                  {displayMission.language && (displayMission.missionType === 'v2' || displayMission.missionType === 'v3') && (
                                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                      <div className="flex items-center gap-2 text-white/60 text-sm mb-1">
                                        <FileText className="w-4 h-4" />
                                        Language
                                      </div>
                                      <p className="text-white font-medium">{displayMission.language}</p>
                                    </div>
                                  )}
                                  {displayMission.category && (displayMission.missionType === 'v2' || displayMission.missionType === 'v3') && (
                                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                      <div className="flex items-center gap-2 text-white/60 text-sm mb-1">
                                        <Target className="w-4 h-4" />
                                        Category
                                      </div>
                                      <p className="text-white font-medium">{displayMission.category}</p>
                                    </div>
                                  )}
                                </div>

                                {/* Submission Text - Multi-task for non-technical missions */}
                                {(displayMission.submission_text || displayMission.task_two || displayMission.task_three || displayMission.task_four) && (
                                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                    <h4 className="text-white font-semibold mb-4">Submission</h4>
                                    {/* Check if this is a multi-task submission */}
                                    {(displayMission.task_two || displayMission.task_three || displayMission.task_four) ? (
                                      <div className="space-y-4">
                                        {/* Task 1 */}
                                        {displayMission.submission_text && (
                                          <div className="space-y-2">
                                            <div className="flex items-center gap-2">
                                              <span className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 text-xs font-semibold">1</span>
                                              <span className="text-sm text-white/80 font-medium">Task 1</span>
                                            </div>
                                            <div className="bg-[#0D0D0D] rounded-lg p-3 border border-white/10 ml-8">
                                              <p className="text-white/70 text-sm whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: displayMission.submission_text }} />
                                            </div>
                                          </div>
                                        )}
                                        {/* Task 2 */}
                                        {displayMission.task_two && (
                                          <div className="space-y-2">
                                            <div className="flex items-center gap-2">
                                              <span className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 text-xs font-semibold">2</span>
                                              <span className="text-sm text-white/80 font-medium">Task 2</span>
                                            </div>
                                            <div className="bg-[#0D0D0D] rounded-lg p-3 border border-white/10 ml-8">
                                              <p className="text-white/70 text-sm whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: displayMission.task_two }} />
                                            </div>
                                          </div>
                                        )}
                                        {/* Task 3 */}
                                        {displayMission.task_three && (
                                          <div className="space-y-2">
                                            <div className="flex items-center gap-2">
                                              <span className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 text-xs font-semibold">3</span>
                                              <span className="text-sm text-white/80 font-medium">Task 3</span>
                                            </div>
                                            <div className="bg-[#0D0D0D] rounded-lg p-3 border border-white/10 ml-8">
                                              <p className="text-white/70 text-sm whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: displayMission.task_three }} />
                                            </div>
                                          </div>
                                        )}
                                        {/* Task 4 */}
                                        {displayMission.task_four && (
                                          <div className="space-y-2">
                                            <div className="flex items-center gap-2">
                                              <span className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 text-xs font-semibold">4</span>
                                              <span className="text-sm text-white/80 font-medium">Task 4</span>
                                            </div>
                                            <div className="bg-[#0D0D0D] rounded-lg p-3 border border-white/10 ml-8">
                                              <p className="text-white/70 text-sm whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: displayMission.task_four }} />
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <p className="text-white/80 text-sm whitespace-pre-wrap">{displayMission.submission_text}</p>
                                    )}
                                  </div>
                                )}

                                {/* Feedback */}
                                {displayMission.feedback_text && (
                                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                    <h4 className="text-white font-semibold mb-2">Feedback</h4>
                                    <p className="text-white/80 text-sm whitespace-pre-wrap">{displayMission.feedback_text}</p>
                                  </div>
                                )}

                                {/* Summary */}
                                {displayMission.summary && (
                                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                    <h4 className="text-white font-semibold mb-2">Summary</h4>
                                    <p className="text-white/80 text-sm">{displayMission.summary}</p>
                                  </div>
                                )}

                                {/* Detailed Grades Section */}
                                {(displayMission.grades || ((displayMission.missionType === 'v2' || displayMission.missionType === 'v3') && displayMission.grades && typeof displayMission.grades === 'object')) && (
                                  <div className="bg-white/5 rounded-lg border border-white/10 p-4">
                                    <h4 className="text-white font-semibold mb-4">Detailed Grades</h4>
                                    <div className="grid grid-cols-2 gap-3">
                                      {/* V1 Missions - grades object */}
                                      {displayMission.grades && displayMission.missionType === 'v1' && typeof displayMission.grades === 'object' && (
                                        <>
                                          {Object.entries(displayMission.grades)
                                            .filter(([key]) => {
                                              const lowerKey = key.toLowerCase().replace(/\s+/g, '_');
                                              return lowerKey !== 'code_quality';
                                            })
                                            .map(([key, value]: [string, any]) => (
                                              <div key={key} className="flex justify-between items-center">
                                                <span className="text-white/60 text-sm capitalize">{key.replace(/_/g, ' ')}</span>
                                                <span className="text-white font-medium">{value}/10</span>
                                              </div>
                                            ))}
                                        </>
                                      )}
                                      {/* V2 Missions - ai_analysis object with grade fields */}
                                      {displayMission.grades && displayMission.missionType === 'v2' && typeof displayMission.grades === 'object' && (
                                        <>
                                          {displayMission.grades.codeQuality !== undefined && displayMission.grades.codeQuality !== null && (
                                            <div className="flex justify-between items-center">
                                              <span className="text-white/60 text-sm">Code Quality</span>
                                              <span className="text-white font-medium">{displayMission.grades.codeQuality}/10 </span>
                                            </div>
                                          )}
                                          {displayMission.grades.efficiency !== undefined && displayMission.grades.efficiency !== null && (
                                            <div className="flex justify-between items-center">
                                              <span className="text-white/60 text-sm">Efficiency</span>
                                              <span className="text-white font-medium">{displayMission.grades.efficiency}/10</span>
                                            </div>
                                          )}
                                          {displayMission.grades.security !== undefined && displayMission.grades.security !== null && (
                                            <div className="flex justify-between items-center">
                                              <span className="text-white/60 text-sm">Security</span>
                                              <span className="text-white font-medium">{displayMission.grades.security}/10</span>
                                            </div>
                                          )}
                                          {displayMission.grades.bestPractices !== undefined && displayMission.grades.bestPractices !== null && (
                                            <div className="flex justify-between items-center">
                                              <span className="text-white/60 text-sm">Best Practices</span>
                                              <span className="text-white font-medium">{displayMission.grades.bestPractices}/10</span>
                                            </div>
                                          )}
                                        </>
                                      )}
                                      {/* V3 Missions - grades object with category names */}
                                      {displayMission.grades && displayMission.missionType === 'v3' && typeof displayMission.grades === 'object' && (
                                        <>
                                          {Object.entries(displayMission.grades)
                                            .filter(([key]) => key !== 'strengths' && key !== 'improvements')
                                            .map(([key, value]: [string, any]) =>
                                              typeof value === 'number' ? (
                                                <div key={key} className="flex justify-between items-center">
                                                  <span className="text-white/60 text-sm">{key}</span>
                                                  <span className="text-white font-medium">{value}/10</span>
                                                </div>
                                              ) : null
                                            )}
                                        </>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Positive Templates and Improvements Section for V1 */}

                                {/* Debug: Show if V1 but no templates */}
                                {displayMission.missionType === 'v1' && !displayMission.positiveTemplates?.length && !displayMission.positive_templates?.length && !displayMission.improvementTemplates?.length && !displayMission.improvement_templates?.length && (
                                  <div className="bg-blue-400/10 rounded-lg border border-blue-400/30 p-4">
                                    <p className="text-blue-400 text-sm">Note: Strengths and improvements data not yet available for this submission.</p>
                                  </div>
                                )}

                                {/* Strengths and Improvements Section */}
                                {displayMission.grades && (displayMission.missionType === 'v2' || displayMission.missionType === 'v3') && (displayMission.grades.strengths?.length > 0 || displayMission.grades.improvements?.length > 0) && (
                                  <div className="bg-white/5 rounded-lg border border-white/10 p-4">
                                    <div className="grid grid-cols-2 gap-6">
                                      {/* Strengths */}
                                      <div>
                                        <h5 className="text-white font-semibold mb-3">Strengths</h5>
                                        <ul className="space-y-2">
                                          {displayMission.grades.strengths?.map((strength: string, index: number) => (
                                            <li key={index} className="flex gap-2 items-start">
                                              <span className="text-cyan-400 font-bold text-sm mt-0.5">•</span>
                                              <span className="text-white/80 text-sm">{strength}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>

                                      {/* Improvements */}
                                      <div>
                                        <h5 className="text-white font-semibold mb-3">Areas for Improvement</h5>
                                        <ul className="space-y-2">
                                          {displayMission.grades.improvements?.map((improvement: string, index: number) => (
                                            <li key={index} className="flex gap-2 items-start">
                                              <span className="text-yellow-400 font-bold text-sm mt-0.5">•</span>
                                              <span className="text-white/80 text-sm">{improvement}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* Rubric */}
                                {displayMission.rubric && typeof displayMission.rubric === 'object' && (
                                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                    <h4 className="text-white font-semibold mb-3">Rubric</h4>
                                    <div className="space-y-2">
                                      {Object.entries(displayMission.rubric)
                                        .filter(([key]) => {
                                          // For V1 missions, exclude Code Quality from rubric display
                                          if (displayMission.missionType === 'v1') {
                                            const lowerKey = key.toLowerCase().replace(/\s+/g, '_');
                                            return lowerKey !== 'code_quality';
                                          }
                                          return true;
                                        })
                                        .map(([key, value]: [string, any]) => (
                                          <div key={key}>
                                            <p className="text-white font-medium text-sm capitalize mb-1">{key.replace(/_/g, ' ')}</p>
                                            <p className="text-white/60 text-sm">{value}</p>
                                          </div>
                                        ))}
                                    </div>
                                  </div>
                                )}

                                {/* Positive Templates and Improvements Section for V1 */}
                                {displayMission.missionType === 'v1' && ((displayMission.positiveTemplates?.length > 0 || displayMission.positive_templates?.length > 0) || (displayMission.improvementTemplates?.length > 0 || displayMission.improvement_templates?.length > 0)) && (
                                  <div className="bg-white/5 rounded-lg border border-white/10 p-4">
                                    <div className="grid grid-cols-2 gap-6">
                                      {/* Positive Templates */}
                                      {(displayMission.positiveTemplates?.length > 0 || displayMission.positive_templates?.length > 0) && (
                                        <div>
                                          <h5 className="text-white font-semibold mb-3">Strengths</h5>
                                          <ul className="space-y-2">
                                            {(displayMission.positiveTemplates || displayMission.positive_templates)?.map((template: string, index: number) => (
                                              <li key={index} className="flex gap-2 items-start">
                                                <span className="text-cyan-400 font-bold text-sm mt-0.5">•</span>
                                                <span className="text-white/80 text-sm">{template}</span>
                                              </li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}

                                      {/* Improvement Templates */}
                                      {(displayMission.improvementTemplates?.length > 0 || displayMission.improvement_templates?.length > 0) && (
                                        <div>
                                          <h5 className="text-white font-semibold mb-3">Areas for Improvement</h5>
                                          <ul className="space-y-2">
                                            {(displayMission.improvementTemplates || displayMission.improvement_templates)?.map((template: string, index: number) => (
                                              <li key={index} className="flex gap-2 items-start">
                                                <span className="text-yellow-400 font-bold text-sm mt-0.5">•</span>
                                                <span className="text-white/80 text-sm">{template}</span>
                                              </li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Debug: Show if V1 but no templates */}
                                {displayMission.missionType === 'v1' && !displayMission.positiveTemplates?.length && !displayMission.positive_templates?.length && !displayMission.improvementTemplates?.length && !displayMission.improvement_templates?.length && (
                                  <div className="bg-blue-400/10 rounded-lg border border-blue-400/30 p-4">
                                    <p className="text-blue-400 text-sm">Note: Strengths and improvements data not yet available for this submission.</p>
                                  </div>
                                )}
                              </motion.div>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}

              {/* Show More Button */}
              {pagination.hasNext && !loadingMore && (
                <div className="flex justify-center mt-8">
                  <button
                    onClick={loadMore}
                    className="px-6 py-3 rounded-lg bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-700 hover:to-blue-600 text-white font-medium transition-all flex items-center gap-2"
                  >
                    <ChevronDown className="w-5 h-5" />
                    Show More
                  </button>
                </div>
              )}

              {/* Loading indicator when loading more */}
              {loadingMore && (
                <div className="flex justify-center mt-8">
                  <div className="flex items-center gap-2 text-white/60">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Loading more...</span>
                  </div>
                </div>
              )}

              {/* Pagination Info */}
              {missions.length > 0 && (
                <div className="text-center mt-4 text-white/60 text-sm">
                  Showing {missions.length} of {pagination.total} missions
                </div>
              )}
            </div>
        </motion.div>
      </>
    </>
  );
}

// Add persistent layout
const AnalyticsPage: NextPageWithLayout = AnalyticsContent;

AnalyticsPage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="analytics">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default AnalyticsPage;