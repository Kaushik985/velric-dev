/**
 * Unified Missions Page
 * Intelligently handles both V1 (non-technical) and V3 (technical) missions
 * based on user industry from survey data. Technical users get V3 AI-generated missions.
 */

import Head from 'next/head';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useRef, useCallback, ReactElement } from 'react';
import { useRouter } from 'next/router';
import { Loader2, AlertCircle, RefreshCw, Zap, Home, Sparkles } from 'lucide-react';

import DashboardLayout from '@/components/layouts/DashboardLayout';
import { NextPageWithLayout } from './_app';
import UnifiedMissionCard from '@/components/missions/UnifiedMissionCard';
import PreGenerationFeedbackModal from '@/components/PreGenerationFeedbackModal';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { useSnackbar } from '@/hooks/useSnackbar';
import { api } from '@/utils/apiClient';
import { StaticMission } from '@/data/staticMissions';
import { determineUserType, getMissionDetailUrl } from '@/lib/missionHelpers';
import { useV3MissionGeneration, formatElapsedTime } from '@/hooks/useV3MissionGeneration';
import { ProtectedDashboardRoute } from '@/components/auth/ProtectedRoute';

type UserType = 'technical' | 'non-technical';

/** V3 mission shape from API */
export interface V3MissionSummary {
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

function UnifiedMissionsPageContent() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

  // Refs
  const hasAttemptedGeneration = useRef(false);

  // State
  const [userType, setUserType] = useState<UserType | null>(null);
  const [missions, setMissions] = useState<(StaticMission | MutatedMission | V3MissionSummary)[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [surveyData, setSurveyData] = useState<any>(null);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackModalSubmitting, setFeedbackModalSubmitting] = useState(false);
  const [checkingFeedback, setCheckingFeedback] = useState(false);
  const [activeTab, setActiveTab] = useState<'active' | 'completed'>('active');

  // V3 mission generation (technical users only)
  const {
    status: v3GenerationStatus,
    elapsedTime: v3ElapsedTime,
    error: v3GenerationError,
    generate: v3Generate,
    reset: v3ResetGeneration,
  } = useV3MissionGeneration({
    autoRedirect: false,
    onGenerationComplete: () => {
      setGenerating(false);
      showSnackbar('Mission generated successfully!', 'success');
      fetchMissions();
    },
    onGenerationError: (err) => {
      showSnackbar(err || 'Failed to generate mission', 'error');
      setGenerating(false);
    },
  });

  // Load user from localStorage
  useEffect(() => {
    const userDataStr = localStorage.getItem('velric_user');
    if (userDataStr) {
      try {
        const user = JSON.parse(userDataStr);
        setUserId(user.id || user.user_id || null);
      } catch (error) {
        console.error('[Missions] Error parsing user data:', error);
      }
    }
  }, []);

  // Fetch survey data and determine user type
  useEffect(() => {
    if (!userId) return;

    const fetchSurveyData = async () => {
      try {
        const response = await api.get('/api/survey');
        if (response.success && response.data?.surveyData) {
          const survey = response.data.surveyData;
          setSurveyData(survey);

          // Determine if user is technical or non-technical
          // PRIORITY: User's explicit type selection from survey takes precedence
          const type = determineUserType(survey.industry, survey.mission_focus, survey.type);
          setUserType(type);
        } else {
          // No survey data - redirect to survey
          console.warn('[Missions] No survey data found, redirecting to survey');
          router.replace('/onboard/survey?redirect=/missions');
        }
      } catch (error) {
        console.error('[Missions] Error fetching survey data:', error);
        setError('Failed to load survey data. Please complete your survey.');
        setLoading(false);
      }
    };

    fetchSurveyData();
  }, [userId, router]);

  // Fetch missions based on user type (ONLY fetches, does not auto-generate)
  // Memoize to prevent recreation on every render - MUST be declared before useEffects that use it
  const fetchMissions = useCallback(async () => {
    if (!userType) return;

    try {
      setLoading(true);
      setError(null);

      if (userType === 'technical') {
        // Fetch V3 missions
        const response = await api.get('/api/v3/missions');
        const data = response.data || response;

        if (data.success && data.missions) {
          setMissions(data.missions);
        } else {
          setMissions([]);
        }
      } else {
        const response = await api.get('/api/missions/user');

        if (response.success && response.data) {
          const { missions: userMissions } = response.data;
          setMissions(userMissions || []);
        } else {
          setMissions([]);
        }
      }
    } catch (err: any) {
      console.error('[Missions] Error fetching missions:', err);
      setError(err.message || 'Failed to load missions');
      setMissions([]);
    } finally {
      setLoading(false);
    }
  }, [userType]); // Only recreate when userType changes

  // Fetch missions once user type is determined
  useEffect(() => {
    if (!userId || !userType) return;

    fetchMissions();

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchMissions();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [userId, userType, fetchMissions]);

  useEffect(() => {
    if (!userId || !userType) return;

    const hasActiveMissions = missions.some((m: any) => {
      if ('challenge_title' in m) {
        return m.status === 'active'; // V3
      }
      return m.status === 'pending' || m.status === 'started' || m.status === 'in_progress';
    });

    if (!hasActiveMissions) {
      return;
    }

    const checkExpiredMissions = async () => {
      try {
        const response = await api.get('/api/user/missions/check-expired');
        if (response.success && response.data?.expiredCount > 0) {
          await fetchMissions();
        }
      } catch (error) {
        // Silently fail
      }
    };

    const interval = setInterval(checkExpiredMissions, 60000);
    return () => clearInterval(interval);
  }, [userId, userType, missions, fetchMissions]);

  // Auto-generate missions if no ACTIVE missions exist (only once on mount)
  useEffect(() => {
    const isV3Mission = (m: any) => 'challenge_title' in m;
    const activeMissions = missions.filter((m) => {
      if (isV3Mission(m)) return m.status === 'active';
      const status = m.status;
      return (
        status === 'pending' ||
        status === 'started' ||
        status === 'in_progress' ||
        status === 'suggested' ||
        status === 'starred'
      );
    });

    const completedMissions = missions.filter((m) => {
      if (isV3Mission(m)) return m.status === 'completed' || m.status === 'abandoned';
      const status = m.status;
      return status === 'passed' || status === 'failed' || status === 'completed' || status === 'submitted' || status === 'graded';
    });

    if (missions.length > 0) {
      console.log('[Missions] Mission statuses:');
      missions.forEach((m: any, idx: number) => {
        console.log(`  Mission ${idx}: "${m.title?.substring(0, 40)}" - Status: "${m.status}"`);
      });
    }

    console.log('[Missions] Auto-generate check:', {
      loading,
      activeMissionsCount: activeMissions.length,
      completedMissionsCount: completedMissions.length,
      hasAttempted: hasAttemptedGeneration.current,
      userType,
      totalMissions: missions.length,
      hasSurveyData: !!surveyData,
    });

    // Show feedback modal if no active missions but have completed ones
    // Only show if feedback doesn't already exist for the missions
    if (!loading && activeMissions.length === 0 && completedMissions.length > 0 && !showFeedbackModal && !hasAttemptedGeneration.current) {
      (async () => {
        setCheckingFeedback(true);
        try {
          const recentMissions = getLastCompletedMissions(3);
          if (recentMissions.length > 0 && await shouldShowFeedbackModal(recentMissions)) {
            setShowFeedbackModal(true);
          } else {
            hasAttemptedGeneration.current = true;
            generateMissions();
          }
        } catch (error) {
          console.error('[Missions] Error checking feedback:', error);
        } finally {
          setCheckingFeedback(false);
        }
      })();
      return;
    }

    // Auto-generate if no missions at all and survey data is available
    if (!loading && activeMissions.length === 0 && completedMissions.length === 0 && !hasAttemptedGeneration.current && userType && surveyData) {
      console.log('[Missions] ✅ No missions available, auto-generating...');
      hasAttemptedGeneration.current = true;
      generateMissions();
    } else if (!loading && activeMissions.length === 0 && completedMissions.length === 0 && !hasAttemptedGeneration.current) {
      console.log('[Missions] ⚠️ No missions available but missing requirements for auto-generation:', {
        userType,
        hasSurveyData: !!surveyData,
      });
    }
  }, [loading, missions, userType, showFeedbackModal, surveyData]);

  // Reset generation flag on unmount to allow auto-generation on next visit
  useEffect(() => {
    return () => {
      hasAttemptedGeneration.current = false;
    };
  }, []);


  // Handle feedback submission
  const handleFeedbackSubmit = async (feedbackList: any[]) => {
    try {
      setFeedbackModalSubmitting(true);
      
      // Send feedback to API to save in database
      if (userId) {
        const response = await api.post('/api/missions/feedback', { feedbackList, userId });
        if (!response.success) {
          throw new Error(response.error || 'Failed to save feedback');
        }
      }

      showSnackbar('Thank you for your feedback!', 'success');
      setShowFeedbackModal(false);
      hasAttemptedGeneration.current = true;
      
      // Now auto-generate new missions
      await generateMissions();
    } catch (err: any) {
      console.error('[Missions] Error submitting feedback:', err);
      showSnackbar(err.message || 'Failed to submit feedback', 'error');
    } finally {
      setFeedbackModalSubmitting(false);
    }
  };

  // Check if feedback already exists for a mission
  const checkFeedbackExists = async (missionId: string): Promise<boolean> => {
    try {
      const response = await api.get(`/api/missions/${missionId}/feedback?userId=${userId}`);
      return response.data?.exists || response.data?.feedbackCount > 0 || false;
    } catch (error) {
      console.error('[Missions] Error checking feedback:', error);
      return false;
    }
  };

  // Check if feedback exists for completed missions
  const shouldShowFeedbackModal = async (missions: (StaticMission | MutatedMission)[]): Promise<boolean> => {
    if (missions.length === 0) return false;

    try {
      // Check if feedback already exists for the most recent mission
      const mission = missions[0];
      const feedbackExists = await checkFeedbackExists(mission.id);
      
      if (feedbackExists) {
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('[Missions] Error in shouldShowFeedbackModal:', error);
      return true; // Show modal by default if check fails
    }
  };

  // Generate missions based on user type
  const generateMissions = async () => {
    if (!userType) return;
    if (userType === 'technical') {
      setGenerating(true);
      setError(null);
      v3Generate();
      return; // V3 generation is async; callbacks handle completion/error
    }
    if (!surveyData) return;

    try {
      setGenerating(true);
      setError(null);

        const missionFocus = Array.isArray(surveyData.mission_focus) ? surveyData.mission_focus : [];
        const strengthAreas = Array.isArray(surveyData.strength_areas) ? surveyData.strength_areas : [];
        const interests = [...missionFocus, ...strengthAreas];
        const industry = surveyData.industry;
        const difficulty = surveyData.metadata?.difficulty || 'Intermediate';
        const userBackground =
          surveyData.experience_summary || `${surveyData.education_level || ''} ${industry || ''}`.trim();

        const resume_json = userBackground;
        const mission_prompt = `Generate missions for a ${difficulty} level candidate with the following background: ${userBackground}. Interests: ${interests.join(', ')}. Industry: ${industry}. Create missions that are appropriate for a ${difficulty} level professional.`;

        const response = await api.post('/api/missions/generate', {
          resume_json,
          mission_prompt,
          count: 3,
          userId,
          userBackground,
          interests,
          industry,
          difficulty,
        });

        if (response.success && response.data?.missions) {
          await fetchMissions();
          showSnackbar('Successfully generated mission!', 'success');
        } else {
          const errorMsg = response.error || 'Failed to generate missions';
          console.error('[Missions] V1 generation failed:', errorMsg);
          showSnackbar(errorMsg, 'error');
          await fetchMissions();
        }
    } catch (err: any) {
      console.error('[Missions] Error generating missions:', err);
      // Don't set error state - just show snackbar so missions list still displays
      showSnackbar(err.message || 'Failed to generate missions. Please try again.', 'error');
      // Still refresh missions to ensure we have the latest list
      await fetchMissions();
    } finally {
      setGenerating(false);
    }
  };

  // Handle mission card click
  const handleMissionClick = (mission: StaticMission | MutatedMission | V3MissionSummary) => {
    const isV3 = 'challenge_title' in mission;
    const isCompleted = isV3
      ? mission.status === 'completed' || mission.status === 'abandoned'
      : ['passed', 'failed', 'completed', 'submitted', 'graded'].includes(mission.status || '');
    const isTechnical = userType === 'technical';

    if (isCompleted && !isV3) {
      // V1 completed: show results page
      router.push(`/missions/${mission.id}/results`);
    } else {
      // V3 or active: go to detail (V3 will redirect to solve)
      router.push(getMissionDetailUrl(mission as StaticMission));
    }
  };

  // Filter missions into active and completed (V3: active/completed/abandoned; V1: pending|started|passed|failed|completed|graded)
  const isV3Mission = (m: any) => 'challenge_title' in m;
  const completedMissions = missions.filter((m) => {
    if (isV3Mission(m)) return m.status === 'completed' || m.status === 'abandoned';
    return ['passed', 'failed', 'completed', 'graded'].includes(m.status || '');
  });

  const activeMissions = missions.filter((m) => {
    if (isV3Mission(m)) return m.status === 'active';
    return !['passed', 'failed', 'completed', 'graded'].includes(m.status || '');
  });


  // Get the most recently completed mission
  const getMostRecentCompletedMission = () => {
    if (completedMissions.length === 0) return null;
    
    // Sort by createdAt or submittedAt in descending order to get the most recent
    const sortedCompleted = [...completedMissions].sort((a: any, b: any) => {
      const dateA = new Date(a.createdAt || a.submittedAt || a.completedAt || 0).getTime();
      const dateB = new Date(b.createdAt || b.submittedAt || b.completedAt || 0).getTime();
      return dateB - dateA; // Descending order (most recent first)
    });
    
    return sortedCompleted[0];
  };

  // Get the last N completed V1 missions for feedback (exclude V2 missions)
  const getLastCompletedMissions = (count: number = 3) => {
    if (completedMissions.length === 0) return [];
    
    const v1Missions = completedMissions.filter((m: any) => m.type === 'v1');
    
    if (v1Missions.length === 0) {
      return [];
    }
    
    const sortedCompleted = [...v1Missions].sort((a: any, b: any) => {
      const dateA = new Date(a.createdAt || a.submittedAt || a.completedAt || 0).getTime();
      const dateB = new Date(b.createdAt || b.submittedAt || b.completedAt || 0).getTime();
      return dateB - dateA; // Descending order (most recent first)
    });
    
    return sortedCompleted.slice(0, count);
  };

  return (
    <>
      <Head>
        <title>Missions - Velric</title>
        <meta name="description" content="Velric missions" />
      </Head>

      {/* Feedback Modal - shows when available missions are 0 but completed missions exist */}
      {completedMissions.length > 0 && getLastCompletedMissions(3).length > 0 && (
        <PreGenerationFeedbackModal
          isOpen={showFeedbackModal}
          onClose={() => setShowFeedbackModal(false)}
          onSubmit={handleFeedbackSubmit}
          isLoading={feedbackModalSubmitting}
          missions={getLastCompletedMissions(3)}
        />
      )}

      <>
          {/* Header with Breadcrumb */}
          <div className="mb-6">
            {/* Breadcrumb */}
            <div className="mb-4">
              <Breadcrumb
                items={[
                  { label: 'Dashboard', href: '/user-dashboard', icon: <Home strokeWidth={1.1} className="w-5 h-5" /> },
                  { label: 'Missions' },
                ]}
              />
            </div>

            {/* Title */}
            <h1 className="text-3xl font-serif font-[400] text-white mb-6">Missions</h1>

            {/* Tabs */}
            <div className="flex items-center">
              <div className="flex border border-white/10 rounded-lg overflow-hidden bg-white/5">
                <button
                  onClick={() => setActiveTab('active')}
                  className={`px-4 py-2 font-medium text-sm transition-colors ${
                    activeTab === 'active'
                      ? 'bg-white/10 text-white'
                      : 'text-gray-400 hover:bg-white/5'
                  }`}
                >
                  Active
                </button>
                <button
                  onClick={() => setActiveTab('completed')}
                  className={`px-4 py-2 font-medium text-sm transition-colors border-l border-white/10 ${
                    activeTab === 'completed'
                      ? 'bg-white/10 text-white'
                      : 'text-gray-400 hover:bg-white/5'
                  }`}
                >
                  Completed
                </button>
              </div>
            </div>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
              <span className="ml-3 text-gray-400">Loading your missions...</span>
            </div>
          )}

          {/* Error State */}
          {(error || v3GenerationError) && !loading && (
            <div className="text-center py-20">
              <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
              <p className="text-gray-400 mb-4">{error || v3GenerationError}</p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => fetchMissions()}
                  className="px-4 py-2 bg-white/5 border border-white/10 text-white rounded-lg hover:bg-white/10 transition-colors flex items-center gap-2"
                >
                  <RefreshCw strokeWidth={1.1} className="w-4 h-4" />
                  Retry
                </button>
                {v3GenerationError && (
                  <button
                    onClick={() => { v3ResetGeneration(); setGenerating(false); }}
                    className="px-4 py-2 bg-white/5 border border-white/10 text-white rounded-lg hover:bg-white/10 transition-colors"
                  >
                    Try again
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Main Content - Mutually Exclusive States */}
          {!loading && !error && (
            <>
              {(generating || v3GenerationStatus === 'pending' || v3GenerationStatus === 'generating') ? (
                // Generating State (V1: short wait; V3: 2-5 min with progress)
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-center py-20"
                >
                  <Loader2 className="w-12 h-12 animate-spin text-purple-400 mx-auto mb-4" />
                  <p className="text-white mb-2">
                    {userType === 'technical'
                      ? 'Generating your personalized mission...'
                      : 'Generating your personalized missions...'}
                  </p>
                  <p className="text-sm text-gray-400">
                    {userType === 'technical'
                      ? `Usually takes 2-5 minutes • ${formatElapsedTime(v3ElapsedTime)}`
                      : 'This may take 10-20 seconds'}
                  </p>
                  {userType === 'technical' && (
                    <div className="mt-6 max-w-xs mx-auto flex justify-between gap-2">
                      {['Analyzing', 'Designing', 'Creating', 'Reviewing'].map((label, i) => (
                        <div key={i} className="flex-1 h-1 rounded-full bg-gray-700 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              v3ElapsedTime >= (i + 1) * 30 ? 'bg-purple-500 w-full' : 'bg-gray-600 w-0'
                            }`}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              ) : (
                // Missions Grid - Filtered by Active Tab
                <>
                  {activeTab === 'active' && activeMissions.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mb-8"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {activeMissions.map((mission) => (
                          <UnifiedMissionCard key={mission.id} mission={mission} onClick={() => handleMissionClick(mission)} />
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'completed' && completedMissions.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {completedMissions.map((mission) => (
                          <UnifiedMissionCard key={mission.id} mission={mission} onClick={() => handleMissionClick(mission)} />
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {/* Empty State */}
                  {((activeTab === 'active' && activeMissions.length === 0) ||
                    (activeTab === 'completed' && completedMissions.length === 0)) && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mb-8 text-center py-12"
                    >
                      <div className="w-16 h-16 mx-auto mb-4 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
                        <Zap strokeWidth={1.1} className="w-8 h-8 text-purple-400" />
                      </div>
                      <h2 className="text-xl font-semibold text-white mb-2">
                        {activeTab === 'active' ? 'Ready for a Challenge?' : 'No Completed Missions Yet'}
                      </h2>
                      <p className="text-gray-400 mb-6 max-w-md mx-auto">
                        {activeTab === 'active'
                          ? "We'll generate a personalized mission for you based on your skills and experience."
                          : 'Complete your first mission to see it here.'}
                      </p>
                      {activeTab === 'active' && (
                        <button
                          onClick={generateMissions}
                          disabled={generating || v3GenerationStatus === 'pending' || v3GenerationStatus === 'generating'}
                          className="px-8 py-4 bg-white text-black rounded-lg font-semibold text-lg flex items-center gap-3 hover:bg-gray-100 transition-colors mx-auto disabled:opacity-50"
                        >
                          {userType === 'technical' ? (
                            <Sparkles strokeWidth={1.1} className="w-6 h-6" />
                          ) : (
                            <Zap strokeWidth={1.1} className="w-6 h-6" />
                          )}
                          Generate Mission
                        </button>
                      )}
                    </motion.div>
                  )}
                </>
              )}
            </>
          )}

      </>
    </>
  );
}

// Add persistent layout
const UnifiedMissionsPage: NextPageWithLayout = UnifiedMissionsPageContent;

UnifiedMissionsPage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="missions">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default UnifiedMissionsPage;
