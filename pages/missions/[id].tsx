/**
 * Unified Mission Detail Page
 * Handles V1 (non-technical) and V3 (technical) missions.
 * V3 missions redirect to /missions/[id]/solve for the full solve experience.
 */

import { useState, useEffect, ReactElement } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Clock,
  AlertCircle,
  Play,
  Target,
  Home,
  Zap,
  ChevronRight
} from 'lucide-react';
import DashboardLayout from '@/components/layouts/DashboardLayout';
import { NextPageWithLayout } from '../_app';
import Breadcrumb from '@/components/ui/Breadcrumb';
import LoadingSpinner from '@/components/LoadingSpinner';
import GeneralInstructionsModal from '@/components/GeneralInstructionsModal';
import { api } from '@/utils/apiClient';
import { useSnackbar } from '@/hooks/useSnackbar';
import { StaticMission } from '@/data/staticMissions';
import { ProtectedDashboardRoute } from '@/components/auth/ProtectedRoute';

type MissionType = 'v1';

const difficultyColors: Record<string, { bg: string; text: string; border: string }> = {
  beginner: { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30' },
  Beginner: { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30' },
  intermediate: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30' },
  Intermediate: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30' },
  advanced: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' },
  Advanced: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' },
};

function UnifiedMissionDetailPageContent() {
  const router = useRouter();
  const { id } = router.query;
  const { showSnackbar } = useSnackbar();

  // State
  const [mission, setMission] = useState<StaticMission | null>(null);
  const [missionType, setMissionType] = useState<MissionType | null>(null);
  const [missionStatus, setMissionStatus] = useState<string>('pending');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showInstructionsModal, setShowInstructionsModal] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [isStatusLoading, setIsStatusLoading] = useState(true);
  const [isScreenProtected, setIsScreenProtected] = useState(false);

  // Get logged-in user ID from localStorage
  useEffect(() => {
    const userDataStr = localStorage.getItem('velric_user');
    if (userDataStr) {
      try {
        const user = JSON.parse(userDataStr);
        setUserId(user.id || user.user_id || null);
      } catch (error) {
        console.error('[Mission Detail] Error parsing user data:', error);
      }
    }
  }, []);

  // Fetch mission: V3 first (redirect to solve), then V1
  useEffect(() => {
    if (!id || typeof id !== 'string') return;

    const fetchMission = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // Try V3 API first (v3_generated_problems)
        const v3Response = await api.get(`/api/v3/missions/${id}`);
        const v3Data = v3Response.data || v3Response;

        if (v3Data.success && v3Data.mission) {
          // V3 mission: redirect to solve page (full editor experience)
          router.replace(`/missions/${id}/solve`);
          return;
        }
      } catch (e) {
        console.log('[Mission Detail] Not a V3 mission, trying V1...');
      }

      try {
        // Try V1 API (mission_templates table)
        console.log('[Mission Detail] Trying V1 API for mission:', id);
        const v1Response = await api.get(`/api/missions/${id}`);

        if (v1Response.success && v1Response.data) {
          const missionData = v1Response.data;
          const loadedMission = missionData.mission || missionData;
          console.log('[Mission Detail] Found V1 mission:', loadedMission.title);
          setMission(loadedMission);
          setMissionType('v1');

          // Fetch user's mission status (only if logged in)
          if (userId) {
            setIsStatusLoading(true);
            try {
              const statusResponse = await api.get(
                `/api/user/missions/${id}?userId=${userId}`
              );

              if (statusResponse.success && statusResponse.data?.userMission) {
                setMissionStatus(statusResponse.data.userMission.status);
              } else {
                setMissionStatus('suggested');
              }
            } catch (statusError) {
              console.warn('[Mission Detail] Could not fetch mission status:', statusError);
              setMissionStatus('suggested');
            } finally {
              setIsStatusLoading(false);
            }
          } else {
            // No userId yet - keep status loading until we have userId
            setIsStatusLoading(true);
          }

          setIsLoading(false);
          return;
        }
      } catch (e) {
        console.error('[Mission Detail] Failed to fetch from V1 API:', e);
      }

      // Neither worked
      setError('Mission not found in either system');
      setIsLoading(false);
    };

    fetchMission();
  }, [id, userId]);

  // Only unlock full V1 mission brief after the mission is finished
  // (completed/submitted/graded). While pending or in progress, keep it locked.
  const hasUnlockedV1Details =
    missionType === 'v1' &&
    (missionStatus === 'completed' ||
      missionStatus === 'submitted' ||
      missionStatus === 'graded');

  // Disable copy, cut, right-click, and screenshot shortcuts
  useEffect(() => {
    let protectionTimeout: NodeJS.Timeout | null = null;
    let isMetaPressed = false;
    let isShiftPressed = false;

    // Function to activate screen protection (blur content)
    const activateScreenProtection = (duration = 3000) => {
      setIsScreenProtected(true);
      if (protectionTimeout) clearTimeout(protectionTimeout);
      protectionTimeout = setTimeout(() => {
        // Only deactivate if no suspicious keys are pressed
        if (!isMetaPressed && !isShiftPressed) {
          setIsScreenProtected(false);
        }
      }, duration);
    };

    // Immediately protect when suspicious key combo starts
    const checkPreemptiveProtection = () => {
      // If Windows key + Shift are both pressed, protect immediately BEFORE S is pressed
      if (isMetaPressed && isShiftPressed) {
        setIsScreenProtected(true);
      }
    };

    // Prevent right-click context menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      return false;
    };

    // Prevent copy and cut
    const handleCopyCut = (e: ClipboardEvent) => {
      e.preventDefault();
      return false;
    };

    // Clear clipboard to prevent screenshot capture
    const clearClipboard = async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText('');
        }
      } catch (err) {
        // Clipboard API may not be available
      }
    };

    // Prevent keyboard shortcuts for copy, cut, and screenshots
    const handleKeyDown = (e: KeyboardEvent) => {
      // Track Meta/Windows key
      if (e.key === 'Meta' || e.key === 'OS' || e.code === 'MetaLeft' || e.code === 'MetaRight' || e.keyCode === 91 || e.keyCode === 92) {
        isMetaPressed = true;
        checkPreemptiveProtection();
      }

      // Track Shift key - preemptively protect when Shift is pressed WITH Meta
      if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        isShiftPressed = true;
        checkPreemptiveProtection();
      }

      // If Windows/Meta key is currently held, protect preemptively
      if (e.getModifierState('Meta') || e.metaKey) {
        isMetaPressed = true;
        if (e.shiftKey || isShiftPressed) {
          setIsScreenProtected(true);
        }
      }

      // Prevent Ctrl+C (copy), Ctrl+X (cut)
      if (e.ctrlKey && (e.key === 'c' || e.key === 'x' || e.key === 'C' || e.key === 'X')) {
        e.preventDefault();
        return false;
      }

      // Prevent Print Screen (all variations) - blur screen immediately
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        e.preventDefault();
        activateScreenProtection();
        clearClipboard();
        return false;
      }

      // Prevent Windows+Shift+S (Windows Snipping Tool) - already protected preemptively
      if ((e.key === 's' || e.key === 'S') && e.shiftKey && (e.metaKey || e.getModifierState('Meta'))) {
        e.preventDefault();
        activateScreenProtection();
        return false;
      }

      // Also check for Win key + Shift + S using key codes
      if (e.shiftKey && e.getModifierState('Meta') && (e.keyCode === 83 || e.code === 'KeyS')) {
        e.preventDefault();
        activateScreenProtection();
        return false;
      }

      // Prevent Alt+PrintScreen
      if (e.altKey && (e.key === 'PrintScreen' || e.code === 'PrintScreen')) {
        e.preventDefault();
        activateScreenProtection();
        clearClipboard();
        return false;
      }

      // Prevent Cmd+Shift+3/4/5 (Mac screenshots)
      if (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        activateScreenProtection();
        return false;
      }

      // Prevent Fn + Win (some laptop screenshot shortcuts)
      if (e.getModifierState('Fn') || e.getModifierState('Meta')) {
        if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
          e.preventDefault();
          activateScreenProtection();
          clearClipboard();
          return false;
        }
      }
    };

    // Handle keyup to track when keys are released
    const handleKeyUp = (e: KeyboardEvent) => {
      // Track Meta/Windows key release
      if (e.key === 'Meta' || e.key === 'OS' || e.code === 'MetaLeft' || e.code === 'MetaRight' || e.keyCode === 91 || e.keyCode === 92) {
        isMetaPressed = false;
        // Deactivate protection after a delay when keys are released
        setTimeout(() => {
          if (!isMetaPressed && !isShiftPressed) {
            setIsScreenProtected(false);
          }
        }, 500);
      }

      // Track Shift key release
      if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        isShiftPressed = false;
        setTimeout(() => {
          if (!isMetaPressed && !isShiftPressed) {
            setIsScreenProtected(false);
          }
        }, 500);
      }

      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        e.preventDefault();
        clearClipboard();
        return false;
      }
    };

    // Detect when window loses focus (screenshot tools open) - blur immediately
    const handleBlur = () => {
      activateScreenProtection();
      clearClipboard();
    };

    // Detect when window regains focus
    const handleFocus = () => {
      // Reset key states
      isMetaPressed = false;
      isShiftPressed = false;
      // Delayed deactivation to ensure screenshot tools are closed
      setTimeout(() => {
        if (!isMetaPressed && !isShiftPressed) {
          setIsScreenProtected(false);
        }
      }, 500);
    };

    // Detect visibility change (tab switching, snipping tool overlay)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        activateScreenProtection();
        clearClipboard();
      } else {
        // Page is visible again
        setTimeout(() => {
          if (!isMetaPressed && !isShiftPressed) {
            setIsScreenProtected(false);
          }
        }, 500);
      }
    };

    // Disable text selection via CSS
    document.body.style.userSelect = 'none';
    
    // Add event listeners
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopyCut);
    document.addEventListener('cut', handleCopyCut);
    document.addEventListener('keydown', handleKeyDown, true); // Use capture phase
    document.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Cleanup on unmount
    return () => {
      if (protectionTimeout) clearTimeout(protectionTimeout);
      document.body.style.userSelect = '';
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopyCut);
      document.removeEventListener('cut', handleCopyCut);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Handle start mission - V1 (non-technical)
  const handleStartV1Mission = async () => {
    if (!mission || !id || !userId) {
      showSnackbar('Please log in to start a mission.', 'error');
      return;
    }

    try {
      setIsStarting(true);

      const response = await api.post('/api/user/missions/start', {
        userId,
        missionId: id,
      });

      if (response.success) {
        setMissionStatus('in_progress');

        // Store start time in localStorage for timer persistence
        const startTime =
          response.data?.startedAt || response.data?.userMission?.started_at || new Date().toISOString();
        localStorage.setItem(`mission_${id}_started_at`, startTime);

        // Show instructions modal
        setShowInstructionsModal(true);
      } else {
        showSnackbar('Failed to start mission: ' + (response.error || 'Unknown error'), 'error');
      }
    } catch (error) {
      console.error('[Mission Detail] Error starting V1 mission:', error);
      showSnackbar('Failed to start mission. Please try again.', 'error');
    } finally {
      setIsStarting(false);
    }
  };

  // Handle agree to V1 instructions
  const handleAgreeToInstructions = () => {
    if (mission && id) {
      router.push(`/missions/${id}/submit`);
    }
  };

  const handleGoBack = () => {
    router.push('/missions');
  };

  // Loading state
  if (isLoading) {
    return (
      <>
        <Head>
          <title>Loading Mission | Velric</title>
        </Head>
        <div className="flex justify-center items-center min-h-[60vh]">
          <LoadingSpinner size="lg" text="Loading mission details..." />
        </div>
      </>
    );
  }

  // Error state
  if (error || !mission || !missionType) {
    return (
      <>
        <Head>
          <title>Mission Not Found | Velric</title>
        </Head>
        <div className="max-w-4xl mx-auto text-center py-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-white mb-4">Mission Not Found</h1>
            <p className="text-gray-400 mb-8">
              {error || "The mission you're looking for doesn't exist or has been removed."}
            </p>
            <button
              onClick={handleGoBack}
              className="bg-purple-600 text-white px-6 py-3 rounded-lg font-medium inline-flex items-center gap-2 hover:bg-purple-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Missions
            </button>
          </motion.div>
        </div>
      </>
    );
  }

  // V1-only at this page (V3 redirects to solve)
  const title = mission.title;
  const description = mission.description;
  const difficulty = mission.difficulty;
  const difficultyStyle = difficultyColors[difficulty] || difficultyColors.Beginner;
  const isCompleted = missionStatus === 'completed' || missionStatus === 'submitted';
  const isStarted = missionStatus === 'in_progress' || missionStatus === 'started';

  return (
    <>
      <Head>
        <title>{title} | Velric</title>
        <meta name="description" content={description} />
        <link rel="icon" href="/assets/logo.png" />
      </Head>



      <div className="mb-6">
        {/* Breadcrumb */}
        <Breadcrumb
          items={[
            { label: 'Dashboard', href: '/user-dashboard', icon: <Home strokeWidth={1.1} className="w-5 h-5" /> },
            { label: 'Missions', href: '/missions' },
            { label: title },
          ]}
        />
      </div>

      <div className="relative">
          {/* V1 Header Style */}
          {missionType === 'v1' && (
            <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 mb-6">
              <div className="flex items-center gap-3 mb-4">
                <span className="px-3 py-1 bg-white/10 border border-white/10 rounded-md text-xs font-medium text-gray-300">
                  {(mission as StaticMission).company}
                </span>
                {(mission as StaticMission).type && (
                  <span
                    className={`px-3 py-1 rounded-md text-xs font-medium border ${
                      (mission as StaticMission).type === 'technical'
                        ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                        : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                    }`}
                  >
                    {(mission as StaticMission).type === 'technical'
                      ? 'Technical Challenge'
                      : 'Professional Challenge'}
                  </span>
                )}
              </div>
              <h1 className="text-3xl font-bold text-white mb-3 leading-tight">
                {title}
              </h1>
              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-400">
                <span className={`flex items-center gap-2 px-2 py-1 rounded-md border ${difficultyStyle.bg} ${difficultyStyle.text} ${difficultyStyle.border}`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                  {difficulty}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock strokeWidth={1.1} className="w-4 h-4" />
                  {(mission as StaticMission).timeEstimate} Minutes
                </span>
              </div>
            </div>
          )}

          {/* V1 Content */}
          {missionType === 'v1' && (
            <section className="py-8">
              <div className="max-w-7xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Main Content */}
                  <div className="lg:col-span-2 space-y-6">
                    {hasUnlockedV1Details ? (
                      <>
                        {/* Mission Overview */}
                        <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8">
                          <h2 className="text-2xl font-semibold text-white mb-6 pb-4 border-b border-white/10">
                            Overview
                          </h2>
                          <p className="text-gray-300 text-base leading-relaxed">{description}</p>
                        </div>

                        {/* Context Section */}
                        {mission.context && (
                          <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8">
                            <h3 className="text-xl font-semibold text-white mb-4 pb-3 border-b border-white/10">
                              Context
                            </h3>
                            <p className="text-gray-300 text-base leading-relaxed">{mission.context}</p>
                          </div>
                        )}

                        {/* Objectives Section */}
                        {(mission as StaticMission).objectives &&
                          (mission as StaticMission).objectives!.length > 0 && (
                            <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8">
                              <h3 className="text-xl font-semibold text-white mb-4 pb-3 border-b border-white/10">
                                Objectives
                              </h3>
                              <ul className="space-y-3">
                                {(mission as StaticMission).objectives!.map((objective, index) => (
                                  <li key={index} className="flex items-start gap-3">
                                    <div className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-blue-500 mt-2"></div>
                                    <p className="text-gray-300 text-base leading-relaxed flex-1">
                                      {objective}
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                        {/* Tasks Section */}
                        {(mission as StaticMission).tasks && (
                          <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8">
                            <h3 className="text-xl font-semibold text-white mb-6 pb-3 border-b border-white/10">
                              Tasks
                            </h3>
                            <ol className="space-y-4">
                              {(mission as StaticMission).tasks.map((task, index) => (
                                <li key={index} className="flex items-start gap-4">
                                  <div className="flex-shrink-0 w-6 h-6 rounded-full bg-purple-600 flex items-center justify-center mt-0.5">
                                    <span className="text-white text-xs font-semibold">{index + 1}</span>
                                  </div>
                                  <p className="text-gray-300 text-base leading-relaxed flex-1">{task}</p>
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}

                        {/* Resources Section */}
                        {(mission as StaticMission).resources &&
                          (mission as StaticMission).resources!.length > 0 && (
                            <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8">
                              <h3 className="text-xl font-semibold text-white mb-6 pb-3 border-b border-white/10">
                                Recommended Resources
                              </h3>
                              <ul className="space-y-3">
                                {(mission as StaticMission).resources!.map((resource, index) => (
                                  <li key={index} className="flex items-start gap-3">
                                    <div className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-green-500 mt-2"></div>
                                    <p className="text-gray-300 text-base leading-relaxed flex-1">
                                      {resource}
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                        {/* Evaluation Metrics */}
                        {(mission as StaticMission).evaluationMetrics && (
                          <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8">
                            <h3 className="text-xl font-semibold text-white mb-6 pb-3 border-b border-white/10">
                              Evaluation Criteria
                            </h3>
                            <ul className="space-y-3">
                              {(mission as StaticMission).evaluationMetrics.map((metric, index) => (
                                <li key={index} className="flex items-start gap-3">
                                  <div className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-purple-600 mt-2"></div>
                                  <p className="text-gray-300 text-base leading-relaxed flex-1">{metric}</p>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-dashed border-purple-500/40 rounded-xl p-8 text-center">
                        <h2 className="text-xl font-semibold text-white mb-2">
                          Mission brief will unlock after you complete this mission
                        </h2>
                        <p className="text-gray-400 text-sm">
                          Click <span className="font-semibold text-purple-300">Start Mission</span> above to begin. You&apos;ll see the full breakdown once your submission is finished.
                        </p>
                      </div>
                    )}

                    {/* Skills Section (can be shown always) */}
                    {mission.skills && mission.skills.length > 0 && (
                      <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8">
                        <h3 className="text-xl font-semibold text-white mb-6 pb-3 border-b border-white/10">
                          Required Skills
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {mission.skills.map((skill, index) => (
                            <span
                              key={index}
                              className="px-3 py-1.5 bg-white/5 text-gray-300 rounded-md text-sm font-medium border border-white/10"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Start/Continue Mission Section */}
                    <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8">
                      {isStatusLoading ? (
                        <>
                          <h2 className="text-xl font-semibold text-white mb-6 pb-3 border-b border-white/10">
                            Loading...
                          </h2>
                          <div className="flex justify-center py-4">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
                          </div>
                        </>
                      ) : isStarted ? (
                        <>
                          <h2 className="text-xl font-semibold text-white mb-6 pb-3 border-b border-white/10">
                            Mission In Progress
                          </h2>
                          <div className="flex items-center gap-3 p-4 bg-orange-500/20 border border-orange-500/30 rounded-lg mb-6">
                            <div className="w-10 h-10 bg-orange-500/30 rounded-full flex items-center justify-center">
                              <Clock strokeWidth={1.1} className="w-5 h-5 text-orange-300" />
                            </div>
                            <div>
                              <p className="text-sm font-medium text-orange-200">Mission in Progress</p>
                              <p className="text-xs text-orange-300">
                                Continue where you left off
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => setShowInstructionsModal(true)}
                            className="w-full bg-purple-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-purple-700 transition-colors flex items-center justify-center gap-2"
                          >
                            <Zap strokeWidth={1.1} className="w-5 h-5" />
                            Continue Mission
                            <ChevronRight strokeWidth={1.1} className="w-5 h-5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <h2 className="text-xl font-semibold text-white mb-6 pb-3 border-b border-white/10">
                            Ready to Start?
                          </h2>
                          <p className="text-gray-300 mb-6">
                            Review the mission details above and click the button below to begin. You'll see important
                            guidelines before starting.
                          </p>
                          <button
                            onClick={handleStartV1Mission}
                            disabled={isStarting}
                            className="w-full bg-purple-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {isStarting ? 'Starting...' : 'Start Mission'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Sidebar */}
                  <div className="lg:col-span-1">
                    <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 sticky top-24 space-y-6">
                      <h2 className="text-lg font-semibold text-white pb-4 border-b border-white/10">
                        Mission Details
                      </h2>

                      {/* Metrics */}
                      <div className="space-y-5">
                        <div>
                          <label className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2 block">
                            Difficulty
                          </label>
                          <div className="flex items-center justify-between p-3 bg-white/5 rounded-md border border-white/10">
                            <span className="text-white font-medium">{difficulty}</span>
                            <div className="flex space-x-1.5">
                              {[...Array(3)].map((_, i) => {
                                const level =
                                  difficulty === 'Beginner' ? 1 : difficulty === 'Intermediate' ? 2 : 3;
                                return (
                                  <div
                                    key={i}
                                    className={`w-2 h-2 rounded-full ${i < level ? 'bg-purple-600' : 'bg-gray-600'}`}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2 block">
                            Time Estimate
                          </label>
                          <div className="p-3 bg-white/5 rounded-md border border-white/10">
                            <p className="text-white font-semibold text-lg">
                              {(mission as StaticMission).timeEstimate} Minutes
                            </p>
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2 block">
                            Company
                          </label>
                          <div className="p-3 bg-white/5 rounded-md border border-white/10">
                            <p className="text-white font-medium">{(mission as StaticMission).company}</p>
                          </div>
                        </div>

                        {(mission as StaticMission).field && (
                          <div>
                            <label className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2 block">
                              Field
                            </label>
                            <div className="p-3 bg-white/5 rounded-md border border-white/10">
                              <p className="text-white font-medium">{(mission as StaticMission).field}</p>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Progress Section */}
                      <div className="pt-6 border-t border-white/10">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-sm font-semibold text-white">Progress</h3>
                          <span className="text-xs text-gray-400">
                            {missionStatus === 'completed'
                              ? '100%'
                              : missionStatus === 'submitted'
                                ? '80%'
                                : missionStatus === 'in_progress'
                                  ? '25%'
                                  : '0%'}
                          </span>
                        </div>
                        <div className="bg-white/10 rounded-full h-2 mb-2 overflow-hidden border border-white/10">
                          <div
                            className={`h-2 rounded-full transition-all duration-500 ${
                              missionStatus === 'completed'
                                ? 'bg-green-500 w-full'
                                : missionStatus === 'submitted'
                                  ? 'bg-yellow-500 w-4/5'
                                  : missionStatus === 'in_progress'
                                    ? 'bg-blue-500 w-1/4'
                                    : 'bg-gray-600 w-0'
                            }`}
                          ></div>
                        </div>
                        <p className="text-xs text-gray-400 flex items-center gap-2">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              missionStatus === 'completed'
                                ? 'bg-green-500'
                                : missionStatus === 'in_progress'
                                  ? 'bg-blue-500'
                                  : missionStatus === 'submitted'
                                    ? 'bg-yellow-500'
                                    : 'bg-gray-600'
                            }`}
                          ></span>
                          {missionStatus === 'completed'
                            ? 'Complete'
                            : missionStatus === 'submitted'
                              ? 'Under Review'
                              : missionStatus === 'in_progress'
                                ? 'In Progress'
                                : 'Not Started'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>

      {/* V1 General Instructions Modal */}
      {missionType === 'v1' && (
        <GeneralInstructionsModal
          isOpen={showInstructionsModal}
          onClose={() => setShowInstructionsModal(false)}
          onAgree={handleAgreeToInstructions}
        />
      )}

    </>
  );
}

// Add persistent layout
const UnifiedMissionDetailPage: NextPageWithLayout = UnifiedMissionDetailPageContent;

UnifiedMissionDetailPage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="missions">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default UnifiedMissionDetailPage;
