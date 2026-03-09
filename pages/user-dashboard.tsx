import Head from "next/head";
import { useState, useEffect, useCallback, useRef, ReactElement } from "react";
import { useRouter } from "next/router";
import { motion } from "framer-motion";
import {
  TrendingUp,
  Flame,
  Trophy,
  Eye,
  User,
  RefreshCw,
  ShieldCheck
} from "lucide-react";
import { ProtectedDashboardRoute } from "../components/auth/ProtectedRoute";
import { WelcomeMessage } from "../components/dashboard/WelcomeMessage";
import { InteractiveTour } from "../components/dashboard/InteractiveTour";
import { candidateTourSteps } from "../components/dashboard/tourConfig";
import DashboardLayout from "../components/layouts/DashboardLayout";
import WrappedBanner from "@/components/dashboard/WrappedBanner";
import { GradingStatusNotificationCenter } from "@/components/dashboard/GradingStatusNotificationCenter";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useDashboardMissionGeneration } from "@/hooks/useDashboardMissionGeneration";
import { api } from "@/utils/apiClient";
import { determineUserType } from "@/lib/missionHelpers";
import { NextPageWithLayout } from "./_app";

const formatDateTime = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  if (isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

function UserDashboardContent() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [user, setUser] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [analyticsMissions, setAnalyticsMissions] = useState<any[]>([]);
  const [averageVelricScore, setAverageVelricScore] = useState<number | null>(null);
  const [lastMissionCompletedAt, setLastMissionCompletedAt] = useState<string | null>(null);
  const [overallVelricScore, setOverallVelricScore] = useState<number | null>(null);
  const [isVelricScoreLoading, setIsVelricScoreLoading] = useState(false);
  const [scoreGrowthData, setScoreGrowthData] = useState<{
    currentAverage: number;
    previousAverage: number;
    growthPercentage: number;
    hasBaseline: boolean;
  } | null>(null);
  const [isScoreGrowthLoading, setIsScoreGrowthLoading] = useState(false);
  const [quickStatsData, setQuickStatsData] = useState<{
    scoreGrowth: {
      currentAverage: number;
      previousAverage: number;
      growthPercentage: number;
      hasBaseline: boolean;
    };
    profileCompleteness: {
      percentage: number;
      completedSteps: number;
      totalSteps: number;
      pendingSteps: string[];
    };
    profileViews: {
      count: number;
    };
  } | null>(null);
  const [isQuickStatsLoading, setIsQuickStatsLoading] = useState(false);
  const [percentileData, setPercentileData] = useState<{
    percentile: number;
    topGroup: string;
    userScore: number | null;
    totalUsers: number;
    rank: number;
  } | null>(null);
  const [isPercentileLoading, setIsPercentileLoading] = useState(false);
  const [yearlyActivityData, setYearlyActivityData] = useState<{
    yearlyActivity: Array<{
      month: string;
      year: number;
      completedCount: number;
      averageScore: number;
      active: boolean;
      activityLevel: 'none' | 'light' | 'moderate' | 'high';
      percentageOfTarget?: number;
      targetMissions?: number;
    }>;
    streakCount: number;
    totalCompleted: number;
    currentMonthActive: boolean;
    targetMissionsPerMonth?: number;
  } | null>(null);
  const [isYearlyActivityLoading, setIsYearlyActivityLoading] = useState(false);
  
  // State for mission generation
  const [userType, setUserType] = useState<'technical' | 'non-technical' | null>(null);
  const [surveyData, setSurveyData] = useState<any>(null);
  const [hasFetchedDashboardBatch, setHasFetchedDashboardBatch] = useState(false); // Track if dashboard-batch API has completed
  const [hasCheckedPending, setHasCheckedPending] = useState(false); // Track if check-pending API has completed
  const [hasPendingMissions, setHasPendingMissions] = useState(false); // Track if there are pending missions (prevents generation)
  const [shouldTriggerGeneration, setShouldTriggerGeneration] = useState(false);
  const [justCompletedGeneration, setJustCompletedGeneration] = useState(false);
  const [isRefreshingActivities, setIsRefreshingActivities] = useState(false);
  const hasShownActiveMissionsSnackbar = useRef(false);

  // Track last user ID to detect user switches
  const [lastUserIdRef, setLastUserIdRef] = useState<string | null>(null);

  // Check authentication and load user data
  useEffect(() => {
    const checkAuth = async () => {
      const userData = localStorage.getItem("velric_user");
      if (!userData) {
        router.push("/login");
        return;
      }

      try {
        const parsedUser = JSON.parse(userData);
        
        // 🔴 CRITICAL: Check if survey is complete before allowing dashboard access
        console.log('[Dashboard] Checking survey completion status:', {
          userId: parsedUser?.id,
          surveyCompleted: parsedUser?.surveyCompleted,
          surveyCompletedAt: parsedUser?.survey_completed_at,
        });

        if (!parsedUser?.surveyCompleted && !parsedUser?.survey_completed_at) {
          // Survey not completed, redirect to survey page
          console.warn('[Dashboard] 🔴 Survey not completed, redirecting to survey page');
          router.replace('/onboard/survey');
          return;
        }

        // If survey_completed_at exists but surveyCompleted flag is not set, update it
        if (parsedUser?.survey_completed_at && !parsedUser?.surveyCompleted) {
          parsedUser.surveyCompleted = true;
          localStorage.setItem('velric_user', JSON.stringify(parsedUser));
        }
        
        // CRITICAL FIX: Detect user switch and reset ALL dashboard state
        if (lastUserIdRef && lastUserIdRef !== parsedUser?.id) {
          console.warn('[Dashboard] 🔄 USER SWITCH DETECTED: Resetting all dashboard state', {
            previousUserId: lastUserIdRef,
            newUserId: parsedUser?.id
          });
          // Reset all dashboard-specific state to prevent stale data
          setHasFetchedDashboardBatch(false);
          setHasCheckedPending(false);
          setUserType(null);
          setSurveyData(null);
          setHasPendingMissions(false);
          setShouldTriggerGeneration(false);
          setJustCompletedGeneration(false);
          setIsRefreshingActivities(false);
          hasShownActiveMissionsSnackbar.current = false;
        }
        
        setLastUserIdRef(parsedUser?.id || null);
        setUser(parsedUser);
        
        // Fetch fresh user data from API to get updated_at and tour_completed
        if (parsedUser?.id) {
          try {
            const response = await api.get(`/api/user`);
            
            if (response.success && response.data?.user) {
              setUser({
                ...parsedUser,
                updated_at: response.data.user.updated_at,
                updatedAt: response.data.user.updated_at,
                tour_completed: response.data.user.tour_completed,
                isUserVerified: response.data.user.isUserVerified,
              });
            }
          } catch (apiError) {
            console.error("Error fetching user data from API:", apiError);
            // Continue with localStorage data if API fails
          }
        }
      } catch (error) {
        console.error("Error parsing user data:", error);
        router.push("/login");
        return;
      }

      setIsLoading(false);
    };

    checkAuth();
  }, [router]);

  // Unified function to fetch dashboard-batch and call check-pending
  const fetchDashboardBatchWithCheckPending = async (context: string = 'initial', isMountedRef?: { current: boolean }) => {
    try {
      // Set all loading states (only for initial load)
      if (context === 'initial') {
        setIsVelricScoreLoading(true);
        setIsScoreGrowthLoading(true);
        setIsQuickStatsLoading(true);
        setIsPercentileLoading(true);
      }

      const response = await api.get(`/api/user/dashboard-batch`);

      if (!response || !response.success) {
        console.error(`[Dashboard] API error response (${context}):`, response);
        throw new Error((response && response.error) || "Failed to load dashboard data");
      }

      // Handle both response formats: response.data and response.data.data.analytics.missions
      const data = response.data?.data || response.data;
      console.log(`[Dashboard] Raw API response structure (${context}):`, {
        hasSuccess: !!response.success,
        responseKeys: Object.keys(response),
        dataKeys: data ? Object.keys(data) : [],
        analyticsKeys: data?.analytics ? Object.keys(data.analytics) : [],
        fullAnalytics: data?.analytics,
      });
      if (!data) {
        console.warn(`[Dashboard] No data in response (${context}):`, response);
        return;
      }

      // Update user data
      if (data.user) {
        setUser((prev: any) => ({
          ...prev,
          ...data.user,
          updated_at: data.user.updated_at || prev?.updated_at,
          updatedAt: data.user.updated_at || prev?.updatedAt,
          tour_completed: data.user.tour_completed ?? prev?.tour_completed,
          isUserVerified: data.user.isUserVerified ?? prev?.isUserVerified,
        }));
      }

      // Update overall Velric score
      if (data.overallVelricScore !== undefined) {
        setOverallVelricScore(data.overallVelricScore);
      } else if (data.velricStats?.overallVelricScore !== undefined) {
        setOverallVelricScore(data.velricStats.overallVelricScore);
      }

      // Update analytics missions - handle both formats
      const missions = data.analytics?.missions || data.data?.analytics?.missions || response.data?.data?.analytics?.missions;
      if (missions) {
        setAnalyticsMissions(missions);
        
        // Calculate average Velric score from missions
        const scores = missions
          .map((m: any) => m.velric_score)
          .filter((score: any) => score !== null && score !== undefined && typeof score === 'number');
        
        // Debug logging
        console.log('[Dashboard] Mission scores calculation:', {
          totalMissions: missions.length,
          missionScores: missions.map((m: any) => ({ title: m.title, missionType: m.missionType, velric_score: m.velric_score })),
          filteredScores: scores,
          scoresLength: scores.length,
        });
        
        if (scores.length > 0) {
          const avg = scores.reduce((sum: number, score: number) => sum + score, 0) / scores.length;
          console.log('[Dashboard] Calculated average:', { avg, rounded: Math.floor(avg * 10) / 10 });
          setAverageVelricScore(Math.floor(avg * 10) / 10);
        } else {
          console.warn('[Dashboard] No valid scores found in missions, average will stay at 0');
        }

        // Use averageVelricScore from API if provided
        // The API response structure is: { success: true, data: { analytics: { averageVelricScore } } }
        // After extracting data: data = response.data = { analytics: { averageVelricScore } }
        const avgScoreFromApi = data?.analytics?.averageVelricScore;
        console.log('[Dashboard] Average score from API (corrected path):', {
          avgScoreFromApi,
          analyticsExists: !!data?.analytics,
          analyticsKeys: data?.analytics ? Object.keys(data.analytics) : [],
          fullAnalytics: data?.analytics,
        });
        if (avgScoreFromApi !== undefined && avgScoreFromApi !== null) {
          console.log('[Dashboard] Setting average velric score from API to:', avgScoreFromApi);
          setAverageVelricScore(avgScoreFromApi);
        } else {
          console.warn('[Dashboard] No averageVelricScore found in API response');
        }

        // Set last activity
        const lastActivity = data.analytics?.lastActivityAt || data.data?.analytics?.lastActivityAt || response.data?.data?.analytics?.lastActivityAt;
        if (lastActivity) {
          setLastMissionCompletedAt(lastActivity);
        } else {
          const completedMission = missions.find((m: any) =>
            m.status === 'graded' || m.status === 'completed'
          );
          if (completedMission?.completed_at) {
            setLastMissionCompletedAt(completedMission.completed_at);
          }
        }
        
        // Mark dashboard-batch as fetched ONLY after missions data is successfully processed
        setHasFetchedDashboardBatch(true);
      } else {
        // Even if no missions in response, mark dashboard-batch as fetched
        setAnalyticsMissions([]);
        setHasFetchedDashboardBatch(true);
      }

      // Update score growth
      if (data.quickStats?.scoreGrowth) {
        setScoreGrowthData({
          currentAverage: data.quickStats.scoreGrowth.currentAverage ?? 0,
          previousAverage: data.quickStats.scoreGrowth.previousAverage ?? 0,
          growthPercentage: data.quickStats.scoreGrowth.growthPercentage ?? 0,
          hasBaseline: Boolean(data.quickStats.scoreGrowth.hasBaseline),
        });
      }

      // Update quick stats
      if (data.quickStats) {
        setQuickStatsData({
          scoreGrowth: data.quickStats.scoreGrowth,
          profileCompleteness: data.quickStats.profileCompleteness,
          profileViews: data.quickStats.profileViews,
        });
      }

      // Update percentile
      if (data.percentile) {
        setPercentileData({
          percentile: data.percentile.percentile,
          topGroup: data.percentile.topGroup,
          userScore: data.percentile.userScore,
          totalUsers: data.percentile.totalUsers,
          rank: data.percentile.rank,
        });
      }

      // CRITICAL: Call check-pending API AFTER dashboard-batch completes for BOTH user types
      // Flow: dashboard-batch → check-pending → generate
      // This ensures accurate pending mission count before generation check
      let currentUserType = userType;
      // Use existing surveyData if userType is not set yet (no API call - reuse existing state)
      if (!currentUserType && surveyData) {
        currentUserType = determineUserType(surveyData.industry, surveyData.mission_focus);
        if (currentUserType && !userType) {
          setUserType(currentUserType);
        }
      }
      // If still no userType, fetch survey data to determine user type
      if (!currentUserType && user?.id) {
        try {
          const surveyResponse = await api.get('/api/survey');
          if (surveyResponse.success && surveyResponse.data?.surveyData) {
            const survey = surveyResponse.data.surveyData;
            setSurveyData(survey); // Store for future use
            currentUserType = determineUserType(survey.industry, survey.mission_focus);
            if (currentUserType && !userType) {
              setUserType(currentUserType);
            }
          }
        } catch (error) {
          console.error(`[Dashboard] Error fetching survey for check-pending (${context}):`, error);
        }
      }
      // Call check-pending API for both user types (only if we have userType)
      let hasPendingFromCheck = false; // Track pending status from API response
      if (currentUserType) {
        try {
          if (currentUserType === 'technical') {
            // For technical users: use V3 missions - has pending if any mission is active
            const v3Response: any = await api.get('/api/v3/missions');
            const v3Data = v3Response.data || v3Response;
            if (v3Data && v3Data.success && Array.isArray(v3Data.missions)) {
              hasPendingFromCheck = v3Data.missions.some((m: any) => m.status === 'active');
              setHasPendingMissions(hasPendingFromCheck);
              if (hasPendingFromCheck) {
                console.log(`[Dashboard] V3 missions check (${context}) - user has active mission, generation blocked`);
              } else {
                console.log(`[Dashboard] V3 missions check (${context}) - no active mission`);
              }
            }
          } else if (currentUserType === 'non-technical' && user?.id) {
            // For non-technical users: use /api/missions/check-pending API
            const checkPendingResponse: any = await api.get('/api/missions/check-pending');
            const checkPendingData = checkPendingResponse.data || checkPendingResponse;
            if (checkPendingData && checkPendingData.success) {
              // Check if there are pending missions
              hasPendingFromCheck = checkPendingData.hasPending === true || (checkPendingData.pendingCount && checkPendingData.pendingCount > 0);
              setHasPendingMissions(hasPendingFromCheck);
              
              if (hasPendingFromCheck && checkPendingData.pendingCount > 0) {
                console.log(`[Dashboard] Check-pending (${context}) found ${checkPendingData.pendingCount} pending V1 missions - generation will be blocked`);
              } else {
                console.log(`[Dashboard] Check-pending (${context}) completed - no pending V1 missions found`);
              }
            } else {
              // API call succeeded but no pending missions
              setHasPendingMissions(false);
              console.log(`[Dashboard] Check-pending (${context}) completed - no pending V1 missions`);
            }
          }
        } catch (error) {
          console.error(`[Dashboard] Error calling check-pending (${context}):`, error);
          // On error, assume no pending missions to allow generation to proceed
          setHasPendingMissions(false);
          hasPendingFromCheck = false;
          // Don't block - continue with dashboard-batch data
        } finally {
          // Mark check-pending as completed so generation can proceed (if no pending missions)
          // Flow: dashboard-batch (done) → check-pending (done) → generate (only if no pending missions)
          setHasCheckedPending(true);
          
          const lastMissionSubmitted = localStorage.getItem('last_mission_submitted') === 'true';
          if (lastMissionSubmitted) {
            localStorage.removeItem('last_mission_submitted');
            console.log('[Dashboard] Last mission submitted flag cleared - hook will auto-generate if conditions are met');
          }
        }
      } else {
        // No userType yet - mark as checked to prevent blocking, but generation won't proceed without userType
        setHasCheckedPending(true);
      }
    } catch (error: any) {
      console.error(`Error fetching dashboard batch (${context}):`, error?.message || error);
      // Fallback to individual calls if batch fails (only for initial load)
      if (context === 'initial' && isMountedRef?.current) {
        console.log("[Dashboard] Falling back to individual API calls");
        try {
          const analyticsResponse = await api.get(`/api/analytics?limit=5`);
          if (analyticsResponse.success && analyticsResponse.data?.missions) {
            setAnalyticsMissions(analyticsResponse.data.missions);
            const scores = analyticsResponse.data.missions
              .map((m: any) => m.velric_score)
              .filter((score: any) => score !== null && score !== undefined && typeof score === 'number');
            if (scores.length > 0) {
              const avg = scores.reduce((sum: number, score: number) => sum + score, 0) / scores.length;
              setAverageVelricScore(Math.floor(avg * 10) / 10);
            }
            if (analyticsResponse.data.averageVelricScore !== undefined) {
              setAverageVelricScore(analyticsResponse.data.averageVelricScore);
            }
            setHasFetchedDashboardBatch(true);
          } else {
            setAnalyticsMissions([]);
            setHasFetchedDashboardBatch(true);
          }
        } catch (err) {
          console.error("Error in fallback analytics fetch:", err);
          setAnalyticsMissions([]);
          setHasFetchedDashboardBatch(true);
          setHasCheckedPending(true);
        }
      } else {
        // For non-initial loads, just mark as fetched
        setHasFetchedDashboardBatch(true);
        setHasCheckedPending(true);
      }
    } finally {
      if (context === 'initial' && isMountedRef?.current) {
        setIsVelricScoreLoading(false);
        setIsScoreGrowthLoading(false);
        setIsQuickStatsLoading(false);
        setIsPercentileLoading(false);
      }
    }
  };

  // Fetch all dashboard data from batch endpoint (replaces 6 sequential calls)
  useEffect(() => {
    if (!user?.id || isLoading) return;

    const isMountedRef = { current: true };

    fetchDashboardBatchWithCheckPending('initial', isMountedRef);

    return () => {
      isMountedRef.current = false;
    };
  }, [user?.id, isLoading]);

  // Fetch survey data to determine user type for mission generation
  useEffect(() => {
    if (!user?.id) return;

    const fetchSurveyAndUserType = async () => {
      try {
        const response = await api.get('/api/survey');
        if (response.success && response.data?.surveyData) {
          const survey = response.data.surveyData;
          setSurveyData(survey);
          
          // Determine user type based on industry/mission_focus
          // Use the imported determineUserType from missionHelpers for consistency
          const type = determineUserType(survey.industry, survey.mission_focus, survey.type);
          setUserType(type);
          console.log('[Dashboard] User type determined:', type);
        }
      } catch (error) {
        console.error('[Dashboard] Error fetching survey data:', error);
      }
    };

    fetchSurveyAndUserType();
  }, [user?.id]);

  // Check if user has active/pending missions (not completed/graded)
  const activeMissionsList = analyticsMissions.filter((m: any) => {
    const status = m.status?.toLowerCase();
    
    // For V1 (non-technical) missions: treat any non-completed, non-graded status as active
    if (userType === 'non-technical') {
      return (
        status === 'pending' ||
        status === 'suggested' ||
        status === 'starred' ||
        status === 'in_progress' ||
        status === 'started' ||
        status === 'available' ||
        status === 'not_started' ||
        status === 'active'
      );
    }
    
    // For V2 (technical) missions: show missions with these statuses
    // IMPORTANT: For technical users, active V3 missions block generation; for V1, 'pending' etc.
    return status === 'pending' ||
           status === 'in_progress' || 
           status === 'started' || 
           status === 'available' || 
           status === 'not_started' ||
           status === 'active';
  });
  
  const hasActiveMissions = activeMissionsList.length > 0;
  
  console.log('[Dashboard] hasActiveMissions check:', {
    hasActiveMissions,
    hasPendingMissions,
    hasFetchedDashboardBatch,
    hasCheckedPending,
    missionCount: analyticsMissions.length,
    activeMissionCount: activeMissionsList.length,
    userType,
    statuses: analyticsMissions.map((m: any) => m.status),
  });

  // Use mission generation hook - only generates if NO active missions AND NO pending missions
  // Flow: dashboard-batch → check-pending → generate (only if no pending missions)
  // Generate API will be called AFTER check-pending completes AND only if hasPendingMissions is false
  // OR if last mission was submitted (shouldTriggerGenerationAfterLastMission)
  const { isGenerating, generateMissionsManually } = useDashboardMissionGeneration({
    userId: user?.id,
    userType,
    surveyData,
    hasActiveMissions: hasActiveMissions || hasPendingMissions, // Block generation if active missions OR pending missions exist
    hasFetchedMissions: hasFetchedDashboardBatch && hasCheckedPending, // Only allow generation after both dashboard-batch AND check-pending complete
    onGenerationComplete: async () => {
      // Add 2 second buffer to ensure generated missions are persisted and available
      console.log('[Dashboard] Mission generation complete, waiting 2 seconds before fetching updated data...');
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      console.log('[Dashboard] Refetching dashboard data after generation...');
      await fetchDashboardBatchWithCheckPending('after generation');
      
      // Mark that generation just completed (use state to trigger effect re-run)
      // This allows the "Found X active missions" snackbar to show
      setJustCompletedGeneration(true);
    },
  });


  // Track the previous active mission count to detect when it changes after submission
  const prevActiveMissionCountRef = useRef(activeMissionsList.length);

  // Show snackbar when active missions are found on INITIAL fetch or after generation completes
  useEffect(() => {
    // If the count changed (e.g., after submission), reset the flag
    if (prevActiveMissionCountRef.current !== activeMissionsList.length) {
      console.log(`[Dashboard] Active mission count changed from ${prevActiveMissionCountRef.current} to ${activeMissionsList.length}, resetting snackbar flag`);
      hasShownActiveMissionsSnackbar.current = false;
      prevActiveMissionCountRef.current = activeMissionsList.length;
    }

    // Only show snackbar if:
    // 1. Missions have been fetched
    // 2. We haven't shown this snackbar yet
    // 3. There are active missions
    if (hasFetchedDashboardBatch && hasCheckedPending && !hasShownActiveMissionsSnackbar.current && hasActiveMissions && activeMissionsList.length > 0) {
      console.log(`[Dashboard] Showing "Found ${activeMissionsList.length} active mission(s)" snackbar`);
      showSnackbar(`Found ${activeMissionsList.length} active mission${activeMissionsList.length !== 1 ? 's' : ''}`, 'info');
      hasShownActiveMissionsSnackbar.current = true;
    }
    
    // Reset the generation completion flag after snackbar logic has run
    if (justCompletedGeneration) {
      setJustCompletedGeneration(false);
    }
    
    // Reset the flag if no active missions (so we can show it again if needed)
    if (!hasActiveMissions) {
      hasShownActiveMissionsSnackbar.current = false;
    }
  }, [hasFetchedDashboardBatch, hasCheckedPending, hasActiveMissions, activeMissionsList.length, showSnackbar, justCompletedGeneration]);
  const fetchOverallVelricScore = async () => {
    if (!user?.id) return;
    setIsVelricScoreLoading(true);
    try {
      const response = await api.get(`/api/user/velric-score`);
      if (response.success && response.data) {
        setOverallVelricScore(response.data.overallVelricScore ?? 0);
      }
    } catch (error) {
      console.error("Error fetching overall Velric score:", error);
      setOverallVelricScore(null);
    } finally {
      setIsVelricScoreLoading(false);
    }
  };

  const fetchScoreGrowth = async () => {
    if (!user?.id) return;
    setIsScoreGrowthLoading(true);
    try {
      const response = await api.get(`/api/user/score-growth`);
      if (response.success && response.data) {
        setScoreGrowthData({
          currentAverage: response.data.currentAverage ?? 0,
          previousAverage: response.data.previousAverage ?? 0,
          growthPercentage: response.data.growthPercentage ?? 0,
          hasBaseline: Boolean(response.data.hasBaseline),
        });
      }
    } catch (error) {
      console.error("Error fetching score growth:", error);
      setScoreGrowthData(null);
    } finally {
      setIsScoreGrowthLoading(false);
    }
  };

  const fetchQuickStats = async () => {
    if (!user?.id) return;
    setIsQuickStatsLoading(true);
    try {
      const response = await api.get(`/api/user/quick-stats`);
      if (response.success && response.data?.stats) {
        setQuickStatsData({
          scoreGrowth: response.data.stats.scoreGrowth,
          profileCompleteness: response.data.stats.profileCompleteness,
          profileViews: response.data.stats.profileViews,
        });
      }
    } catch (error) {
      console.error("Error fetching quick stats:", error);
      setQuickStatsData(null);
    } finally {
      setIsQuickStatsLoading(false);
    }
  };

  const fetchPercentile = async () => {
    if (!user?.id) return;
    setIsPercentileLoading(true);
    try {
      const response = await api.get(`/api/user/percentile`);
      if (response.success && response.data) {
        setPercentileData({
          percentile: response.data.percentile,
          topGroup: response.data.topGroup,
          userScore: response.data.userScore,
          totalUsers: response.data.totalUsers,
          rank: response.data.rank,
        });
      }
    } catch (error) {
      console.error("Error fetching percentile:", error);
      setPercentileData(null);
    } finally {
      setIsPercentileLoading(false);
    }
  };

  // Memoize fetchAnalytics to prevent recreation on every render (fallback if batch fails)
  const fetchAnalytics = useCallback(async () => {
    try {
      const response = await api.get(`/api/analytics?limit=5`);
      if (response.success && response.data) {
        const data = response.data;

        if (data.missions) {
          setAnalyticsMissions(data.missions);
          // Calculate average Velric score from analytics missions
          const scores = data.missions
            .map((m: any) => m.velric_score)
            .filter((score: any) => score !== null && score !== undefined && typeof score === 'number');
          if (scores.length > 0) {
            const avg = scores.reduce((sum: number, score: number) => sum + score, 0) / scores.length;
            setAverageVelricScore(Math.floor(avg * 10) / 10);
          }
        }

        // Use averageVelricScore from API if provided
        if (data.averageVelricScore !== undefined) {
          setAverageVelricScore(data.averageVelricScore);
        }

        // Prefer lastActivityAt (latest mission activity of any status),
        // fall back to lastMissionCompletedAt for backwards compatibility
        if (data.lastActivityAt) {
          setLastMissionCompletedAt(data.lastActivityAt);
        } else if (data.lastMissionCompletedAt) {
          setLastMissionCompletedAt(data.lastMissionCompletedAt);
        } else {
          // Get last completed mission from missions array
          const completedMission = data.missions?.find((m: any) =>
            m.status === 'graded' || m.status === 'completed'
          );
          if (completedMission?.completed_at) {
            setLastMissionCompletedAt(completedMission.completed_at);
          }
        }
        
        // Mark dashboard-batch as fetched ONLY after analytics response is processed
        setHasFetchedDashboardBatch(true);
      } else {
        // Even if response is not successful, mark dashboard-batch as fetched so generation can proceed
        setHasFetchedDashboardBatch(true);
      }
    } catch (error) {
      console.error("Error fetching analytics:", error);
    }
  }, []); // No dependencies - function doesn't depend on any props/state

  const refreshActivities = async () => {
    setIsRefreshingActivities(true);
    try {
      // Use dashboard-batch endpoint with cache bypass parameter to ensure fresh data
      const timestamp = new Date().getTime();
      const response = await api.get(`/api/user/dashboard-batch?t=${timestamp}`);
      if (response.success && response.data?.analytics?.missions) {
        setAnalyticsMissions(response.data.analytics.missions);
        showSnackbar('Activities refreshed', 'success');
      } else if (response.success && response.data?.missions) {
        // Fallback if response structure is different
        setAnalyticsMissions(response.data.missions);
        showSnackbar('Activities refreshed', 'success');
      }
    } catch (error) {
      console.error('Error refreshing activities:', error);
      showSnackbar('Failed to refresh activities', 'error');
    } finally {
      setIsRefreshingActivities(false);
    }
  };

  // Fetch analytics missions (fallback - batch endpoint should handle this)
  // Only fetch if batch endpoint didn't populate analytics
  useEffect(() => {
    if (!user?.id || analyticsMissions.length > 0) return;
    fetchAnalytics();
  }, [user?.id, fetchAnalytics, analyticsMissions.length]);

  useEffect(() => {
    if (!user?.id) return;

    const hasActiveMissions = analyticsMissions.some((m: any) => 
      m.status === 'in_progress' || m.status === 'started'
    );

    if (!hasActiveMissions) {
      return;
    }

    const checkExpiredMissions = async () => {
      try {
        const response = await api.get('/api/user/missions/check-expired');
        if (response.success && response.data?.expiredCount > 0) {
          await fetchAnalytics();
        }
      } catch (error) {
        // Silently fail
      }
    };

    const interval = setInterval(checkExpiredMissions, 60000);
    return () => clearInterval(interval);
  }, [user?.id, analyticsMissions, fetchAnalytics]);

  // Poll for grading status updates on grading_in_progress missions
  useEffect(() => {
    if (!user?.id) return;

    const hasGradingMissions = analyticsMissions.some((m: any) => 
      m.status === 'grading_in_progress'
    );

    if (!hasGradingMissions) {
      return;
    }

    console.log('[Dashboard] Found missions in grading_in_progress status, starting polling...');

    const pollGradingStatus = async () => {
      try {
        // Fetch fresh analytics data to check for status updates
        const response = await api.get(`/api/analytics?limit=5&t=${Date.now()}`);
        if (response.success && response.data?.missions) {
          setAnalyticsMissions(response.data.missions);
          
          // Check if any missions have completed grading
          const completedGrading = response.data.missions.filter((m: any) => 
            m.status === 'graded' || (m.status === 'completed' && !m.status.includes('grading'))
          );
          
          if (completedGrading.length > 0) {
            console.log(`[Dashboard] ${completedGrading.length} mission(s) completed grading`);
          }
        }
      } catch (error) {
        console.error('[Dashboard] Error polling grading status:', error);
      }
    };

    // Poll every 3 seconds for grading status updates
    const interval = setInterval(pollGradingStatus, 3000);
    return () => clearInterval(interval);
  }, [user?.id, analyticsMissions, fetchAnalytics]);

  // Individual API calls removed - now using batch endpoint above
  // Fallback functions are defined above for error handling

  // Fetch yearly activity data
  useEffect(() => {
    let isMounted = true;

    const fetchYearlyActivity = async () => {
      if (!user?.id) return;

      setIsYearlyActivityLoading(true);
      try {
        const response = await api.get(`/api/user/yearly-activity`);

        if (!response.success) {
          const errorMessage = response.error || "Failed to fetch yearly activity";
          console.error("Error fetching yearly activity:", errorMessage);
          if (isMounted) {
            setYearlyActivityData(null);
          }
          return;
        }

        if (isMounted && response.data) {
          setYearlyActivityData({
            yearlyActivity: response.data.yearlyActivity,
            streakCount: response.data.streakCount,
            totalCompleted: response.data.totalCompleted,
            currentMonthActive: response.data.currentMonthActive,
            targetMissionsPerMonth: response.data.targetMissionsPerMonth,
          });
        }
      } catch (error: any) {
        console.error("Error fetching yearly activity:", error);
        if (isMounted) {
          setYearlyActivityData(null);
        }
      } finally {
        if (isMounted) {
          setIsYearlyActivityLoading(false);
        }
      }
    };

    fetchYearlyActivity();

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  // Dynamic data from API
  const dashboardData = {
    velricScore: isVelricScoreLoading ? 0 : (averageVelricScore ?? overallVelricScore ?? 0),
    percentile: 95,
    lastUpdated: "2025-10-14",
    yearlyActivity: yearlyActivityData?.yearlyActivity || [
      { month: 'Jan', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'Feb', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'Mar', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'Apr', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'May', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'Jun', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'Jul', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'Aug', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'Sep', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'Oct', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'Nov', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 },
      { month: 'Dec', active: false, activityLevel: 'none' as const, completedCount: 0, averageScore: 0, year: new Date().getFullYear(), percentageOfTarget: 0, targetMissions: 500 }
    ],
    streakCount: yearlyActivityData?.streakCount ?? 0,
    quickStats: [
      { title: "0%", subtitle: "30-Day Score Growth", icon: TrendingUp, color: "#00FF87" },
      { title: "85%", subtitle: "Profile Completeness", subtext: "Add 3 more details", icon: User, color: "#3B82F6" },
      { title: "0", subtitle: "Profile Views This Month", icon: Eye, color: "#A78BFA" }
    ]
  };

  const scoreGrowthDisplay = isQuickStatsLoading
    ? "..."
    : quickStatsData
    ? `${quickStatsData.scoreGrowth.growthPercentage > 0 ? "+" : ""}${quickStatsData.scoreGrowth.growthPercentage.toFixed(1)}%`
    : "0%";

  const scoreGrowthSubtext = isQuickStatsLoading
    ? "Calculating recent performance..."
    : quickStatsData
    ? quickStatsData.scoreGrowth.hasBaseline
      ? `Avg ${quickStatsData.scoreGrowth.currentAverage.toFixed(1)} vs ${quickStatsData.scoreGrowth.previousAverage.toFixed(1)}`
      : "Need more activity to compare"
    : "No recent missions";

  const profileCompletenessDisplay = isQuickStatsLoading
    ? "..."
    : quickStatsData
    ? `${quickStatsData.profileCompleteness.percentage}%`
    : "0%";

  const profileCompletenessSubtext = isQuickStatsLoading
    ? "Loading..."
    : quickStatsData && quickStatsData.profileCompleteness.pendingSteps.length > 0
    ? `Add ${quickStatsData.profileCompleteness.totalSteps - quickStatsData.profileCompleteness.completedSteps} more details`
    : "Profile complete";

  const profileViewsDisplay = isQuickStatsLoading
    ? "..."
    : quickStatsData
    ? quickStatsData.profileViews.count.toString()
    : "0";

  const quickStats = [
    {
      ...dashboardData.quickStats[0],
      title: scoreGrowthDisplay,
      subtext: scoreGrowthSubtext,
    },
    {
      ...dashboardData.quickStats[1],
      title: profileCompletenessDisplay,
      subtext: profileCompletenessSubtext,
    },
    {
      ...dashboardData.quickStats[2],
      title: profileViewsDisplay,
    },
  ];

  const lastUpdatedDisplay =
    formatDateTime(lastMissionCompletedAt) ||
    formatDateTime(user?.updated_at || user?.updatedAt || user?.lastUpdated) ||
    formatDateTime(dashboardData.lastUpdated);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0D0D0D]">
        <div className="text-white text-center">
          <div className="w-8 h-8 border-2 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p>Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  // Get current user ID from localStorage to ensure we always have the latest (not stale state)
  const currentUserIdFromStorage = typeof window !== 'undefined' 
    ? JSON.parse(localStorage.getItem('velric_user') || '{}')?.id 
    : null;
  const userIdToUse = currentUserIdFromStorage || user?.id;

  return (
    <>
      <Head>
        <title>Dashboard | Velric</title>
        <meta name="description" content="Your Velric dashboard - track your progress and performance" />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      {/* Key by user ID from localStorage to force remount of all child components when user changes */}
      <div key={userIdToUse || 'loading'}>
        {/* Grading Status Notification Center */}
        <GradingStatusNotificationCenter
          onGradingComplete={() => {
            // CRITICAL: When ANY grading completes, refresh dashboard immediately
            // This ensures user sees updated status and score without manual refresh
            console.log('[Dashboard] Grading complete callback - refreshing dashboard data');
            fetchDashboardBatchWithCheckPending('after grading complete');
          }}
        />

      {/* Wrapped Banner */}
      {/* {userIdToUse && <WrappedBanner userId={userIdToUse} />} */}

      {/* Welcome Message for Survey Completion */}
      <WelcomeMessage />

      {/* Interactive Tour */}
      <InteractiveTour
        userType="candidate"
        steps={candidateTourSteps}
        tourCompleted={user?.tour_completed}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        {/* Verified badge - show when user has at least one verified document */}
        {user?.isUserVerified && (
          <div className="mb-4 flex items-center justify-end">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-green-500/20 border border-green-500/40 text-green-400 text-sm font-medium">
              <ShieldCheck className="w-4 h-4" />
              Documents verified
            </span>
          </div>
        )}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column */}
                <div className="lg:col-span-5 space-y-6">
                  {/* Velric Score Card */}
                  <motion.div
                    data-tour="velric-score"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.3 }}
                    className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 hover:border-white/20 transition-all text-center"
                  >
                    <div className="mb-6">
                      <div className="relative inline-flex items-center justify-center">
                        <svg className="w-48 h-48 transform -rotate-90" viewBox="0 0 200 200">
                          <circle
                            cx="100"
                            cy="100"
                            r="88"
                            stroke="rgba(255, 255, 255, 0.1)"
                            strokeWidth="8"
                            fill="none"
                          />
                          <motion.circle
                            cx="100"
                            cy="100"
                            r="88"
                            stroke="#9333EA"
                            strokeWidth="8"
                            fill="none"
                            strokeLinecap="round"
                            strokeDasharray={`${2 * Math.PI * 88}`}
                            initial={{ strokeDashoffset: 2 * Math.PI * 88 }}
                            animate={{
                              strokeDashoffset: 2 * Math.PI * 88 * (1 - dashboardData.velricScore / 100)
                            }}
                            transition={{ duration: 2, ease: "easeOut" }}
                          />
                        </svg>

                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <div className="text-6xl font-bold text-white">
                            {dashboardData.velricScore}
                          </div>
                          <div className="text-gray-400 text-sm font-medium mt-1">Velric Score</div>
                        </div>
                      </div>
                    </div>

                    <div className="mb-4 p-4 rounded-xl bg-purple-500/20 border border-purple-500/30">
                      <div className="flex items-center justify-center space-x-2 mb-2">
                        <Trophy className="w-5 h-5 text-purple-400" />
                        <span className="text-2xl font-bold text-white">
                          {percentileData && percentileData.rank > 0 ? percentileData.topGroup : "N/A"}
                        </span>
                      </div>
                      <p className="text-gray-300 text-sm">
                        You&apos;re in the {percentileData && percentileData.rank > 0 ? `${percentileData.percentile}th` : "N/A"} percentile
                      </p>
                    </div>

                    <p className="text-gray-400 text-sm">
                      Last updated: {lastUpdatedDisplay || "N/A"}
                    </p>
                  </motion.div>

                  {/* Yearly Activity */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.3 }}
                    className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 hover:border-white/20 transition-all"
                  >
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h3 className="text-xl font-semibold text-white mb-1">Yearly Activity</h3>
                        <p className="text-gray-400 text-sm">
                          {isYearlyActivityLoading
                            ? "Loading your activity..."
                            : yearlyActivityData
                            ? `${yearlyActivityData.totalCompleted} missions completed in the last 12 months`
                            : "Your progress throughout the year"}
                        </p>
                      </div>
                      <div
                        className={`flex items-center space-x-2 px-4 py-2 rounded-full transition-all ${
                          dashboardData.streakCount > 0
                            ? 'bg-gradient-to-r from-purple-600 to-pink-600 shadow-lg shadow-purple-500/50'
                            : 'bg-gray-600'
                        }`}
                        title={dashboardData.streakCount > 0
                          ? `${dashboardData.streakCount} month streak! Keep it going!`
                          : "Complete a mission to start your streak"}
                      >
                        <Flame className={`w-5 h-5 ${dashboardData.streakCount > 0 ? 'text-white animate-pulse' : 'text-gray-400'}`} />
                        <span className="text-white font-bold text-lg">
                          {isYearlyActivityLoading ? "..." : dashboardData.streakCount}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-6 gap-2">
                      {isYearlyActivityLoading ? (
                        // Loading skeleton
                        Array.from({ length: 12 }).map((_, index) => (
                          <div key={`skeleton-${index}`} className="flex flex-col items-center">
                            <div className="w-full h-24 rounded-lg mb-2 bg-white/5 animate-pulse" />
                            <div className="h-3 w-8 bg-white/5 rounded animate-pulse" />
                          </div>
                        ))
                      ) : (
                        dashboardData.yearlyActivity.map((month, index) => {
                          const getColorClass = (activityLevel: string) => {
                            switch (activityLevel) {
                              case 'high':
                                return 'bg-purple-600 hover:bg-purple-500';
                              case 'moderate':
                                return 'bg-purple-500 hover:bg-purple-400';
                              case 'light':
                                return 'bg-purple-400 hover:bg-purple-300';
                              default:
                                return 'bg-white/5 border border-white/10 hover:bg-white/10';
                            }
                          };

                          // Calculate fill percentage (target is 500 missions per month)
                          const targetMissions = month.targetMissions || 500;
                          const fillPercentage = month.percentageOfTarget ?? Math.min(100, Math.round((month.completedCount / targetMissions) * 100));
                          
                          const tooltipText = month.active
                            ? `${month.month} ${month.year}: ${month.completedCount}/${targetMissions} missions (${fillPercentage}%), avg score ${Math.round(month.averageScore)}`
                            : `${month.month} ${month.year}: No activity (0/${targetMissions})`;

                          return (
                            <div
                              key={`${month.month}-${index}`}
                              className="flex flex-col items-center group relative"
                            >
                              {/* Container with border */}
                              <div
                                className="w-full h-24 rounded-lg mb-2 transition-all cursor-pointer bg-white/5 border border-white/10 relative overflow-hidden"
                                title={tooltipText}
                              >
                                {/* Fill bar from bottom based on percentage */}
                                <div
                                  className={`absolute bottom-0 left-0 right-0 transition-all duration-500 ${
                                    month.activityLevel === 'high' ? 'bg-purple-600' :
                                    month.activityLevel === 'moderate' ? 'bg-purple-500' :
                                    month.activityLevel === 'light' ? 'bg-purple-400' : 'bg-transparent'
                                  }`}
                                  style={{ height: `${fillPercentage}%` }}
                                />
                              </div>
                              {/* Tooltip on hover */}
                              <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-full mb-2 px-2 py-1 bg-black/90 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                                {tooltipText}
                              </div>
                              <p className="text-center text-xs text-gray-400 font-medium">{month.month}</p>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                </div>

                {/* Right Column */}
                <div className="lg:col-span-7 space-y-6">


                  {/* Quick Stats */}
                  <div data-tour="quick-stats" className="space-y-6">
                    <h3 className="text-2xl font-semibold text-white">Quick Stats</h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {quickStats.map((stat, index) => {
                        const Icon = stat.icon;

                        return (
                          <motion.div
                            key={index}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.3 }}
                            className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 hover:border-white/20 transition-all"
                          >
                            <div className="flex items-center space-x-4">
                              <div className="w-12 h-12 rounded-full bg-purple-600 flex items-center justify-center flex-shrink-0">
                                <Icon className="w-6 h-6 text-white" />
                              </div>

                              <div className="flex-1">
                                <div className="text-2xl font-bold text-white mb-1">
                                  {stat.title}
                                </div>
                                <div className="text-gray-400 text-sm font-medium mb-1">
                                  {stat.subtitle}
                                </div>
                                {stat.subtext && (
                                  <div className="text-gray-500 text-xs">
                                    {stat.subtext}
                                  </div>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Recent Activities */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.3 }}
                    className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 hover:border-white/20 transition-all min-h-[50vh]"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xl font-semibold text-white">Recent Activities</h3>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={refreshActivities}
                          disabled={isRefreshingActivities}
                          className="p-2 rounded-lg hover:bg-white/10 transition-colors disabled:opacity-50"
                          title="Refresh activities"
                        >
                          <RefreshCw className={`w-4 h-4 text-purple-400 ${isRefreshingActivities ? 'animate-spin' : ''}`} />
                        </button>
                        <button
                          onClick={() => router.push('/analytics')}
                          className="text-sm text-purple-400 hover:text-purple-300 transition-colors font-medium"
                        >
                          View All Activities
                        </button>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {analyticsMissions.length > 0 ? analyticsMissions.map((mission, index) => {
                        const getStatusColor = (status: string) => {
                          switch (status) {
                            case 'graded':
                            case 'completed':
                            case 'passed':
                              return 'text-green-400 bg-green-400/20 border-green-400/30';
                            case 'grading_in_progress':
                              return 'text-purple-400 bg-purple-400/20 border-purple-400/30';
                            case 'submitted':
                              return 'text-blue-400 bg-blue-400/20 border-blue-400/30';
                            case 'in_progress':
                            case 'started':
                              return 'text-yellow-400 bg-yellow-400/20 border-yellow-400/30';
                            case 'pending':
                            case 'suggested':
                            case 'starred':
                              return 'text-gray-400 bg-gray-400/20 border-gray-400/30';
                            case 'failed':
                              return 'text-red-400 bg-red-400/20 border-red-400/30';
                            default:
                              return 'text-gray-400 bg-gray-400/20 border-gray-400/30';
                          }
                        };

                        const getStatusLabel = (status: string) => {
                          switch (status) {
                            case 'graded':
                            case 'completed':
                            case 'passed':
                              return 'Completed';
                            case 'grading_in_progress':
                              return 'Grading in Progress';
                            case 'submitted':
                              return 'Submitted';
                            case 'in_progress':
                            case 'started':
                              return 'In Progress';
                            case 'pending':
                              return 'Pending';
                            case 'suggested':
                              return 'Suggested';
                            case 'starred':
                              return 'Starred';
                            case 'failed':
                              return 'Failed';
                            default:
                              return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
                          }
                        };

                        const timeAgo = mission.created_at
                          ? (() => {
                            const createdDate = new Date(mission.created_at);
                            const now = new Date();
                            const diffMs = now.getTime() - createdDate.getTime();
                            const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                            const diffMinutes = Math.floor(diffMs / (1000 * 60));
                            if (diffHours > 0) {
                              return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
                            } else if (diffMinutes > 0) {
                              return `${diffMinutes} minute${diffMinutes > 1 ? "s" : ""} ago`;
                            }
                            return "Just now";
                          })()
                          : "";

                        return (
                          <motion.div
                            key={mission.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05, duration: 0.3 }}
                            whileHover={{ 
                              scale: 1.02,
                              boxShadow: '0 0 20px rgba(147, 51, 234, 0.2)',
                              borderColor: 'rgba(147, 51, 234, 0.3)'
                            }}
                            className="p-4 rounded-lg border border-white/10 bg-white/5 transition-all"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <h4 className="text-white font-medium text-sm mb-1 truncate sm:whitespace-normal">
                                  {mission.title || `Mission #${mission.mission_id}`}
                                </h4>
                                <div className="flex items-center space-x-2 mb-1">
                                  <span className={`px-2 py-0.5 rounded text-xs font-medium border flex items-center gap-1 ${getStatusColor(mission.status)}`}>
                                    {mission.status === 'grading_in_progress' && (
                                      <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                      </svg>
                                    )}
                                    {getStatusLabel(mission.status)}
                                  </span>
                                  {timeAgo && (
                                    <p className="text-gray-400 text-xs">{timeAgo}</p>
                                  )}
                                </div>
                              </div>
                              {mission.velric_score && (
                                <div className="ml-4 px-3 py-1 rounded-full text-sm font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                  {mission.velric_score}
                                </div>
                              )}
                            </div>
                          </motion.div>
                        );
                      }) : (
                        <div className="p-4 text-center text-gray-500 text-sm">
                          No activity yet
                        </div>
                      )}
                    </div>
                  </motion.div>
                </div>
              </div>
      </motion.div>
      </div>
    </>
  );
}

// Add persistent layout
const UserDashboard: NextPageWithLayout = UserDashboardContent;

UserDashboard.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="dashboard">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default UserDashboard;