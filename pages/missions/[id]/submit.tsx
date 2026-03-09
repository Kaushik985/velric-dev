"use client";
// pages/missions/[id]/submit.tsx
import { useState, useEffect, useRef, useCallback, MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { motion } from "framer-motion";
import { ProtectedDashboardRoute } from "@/components/auth/ProtectedRoute";
import LoadingSpinner from "@/components/LoadingSpinner";
import { StaticMission } from "@/data/staticMissions";
import { AlertCircle, ArrowLeft } from "lucide-react";
import NonTechSubmissionForm from "@/components/NonTechSubmissionForm";
import TechnicalInterviewIDE from "@/components/TechnicalInterviewIDE";
import MissionTimer from "@/components/missions/MissionTimer";
import MissionProblemPanel from "@/components/MissionProblemPanel";
import { FileText, CheckCircle, Send } from "lucide-react";
import { useSnackbar } from "@/hooks/useSnackbar";
import { missionNeedsIDE } from "@/lib/missionHelpers";
import SubmissionVerificationModal from "@/components/SubmissionVerificationModal";
import FullscreenExitWarningModal, { WarningType } from "@/components/FullscreenExitWarningModal";
import { api } from "@/utils/apiClient";

function MissionSubmitContent() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { id } = router.query;
  const [mission, setMission] = useState<StaticMission | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const submissionSectionRef = useRef<HTMLDivElement | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [showTabSwitchWarning, setShowTabSwitchWarning] = useState(false);
  const wasVisibleRef = useRef(true);
  const [codeFromIDE, setCodeFromIDE] = useState<string>("");
  const [languageFromIDE, setLanguageFromIDE] = useState<string>("python");
  const [deadline, setDeadline] = useState<string | null>(null);
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [pendingSubmission, setPendingSubmission] = useState<{
    submissionText: string;
    code?: string;
    language?: string;
    taskTwo?: string;
    taskThree?: string;
    taskFour?: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<'description' | 'solution' | 'submission'>('description');
  const [missionStartedAt, setMissionStartedAt] = useState<string | null>(null);
  const autoSubmitTriggered = useRef(false);

  // Non-technical submit layout: adjustable split between brief and form (desktop)
  const [nonTechSplitLeft, setNonTechSplitLeft] = useState<number>(52); // percentage of width for the brief panel

  // Fullscreen state management
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenExitCount, setFullscreenExitCount] = useState(0);
  const [penaltyPercentage, setPenaltyPercentage] = useState(0);
  const [showFullscreenWarning, setShowFullscreenWarning] = useState(false);
  const [fullscreenWarningType, setFullscreenWarningType] = useState<WarningType>("accidental");
  const [isFullscreenTrackingEnabled, setIsFullscreenTrackingEnabled] = useState(false);
  const fullscreenTrackingEnabled = useRef(false);
  const fullscreenAutoSubmitTriggered = useRef(false);

  // Start resize drag for non-technical split pane
  const handleNonTechResizeStart = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();

      const container = submissionSectionRef.current;
      if (!container) return;

      const containerRect = container.getBoundingClientRect();
      const startX = e.clientX;
      const startLeft = nonTechSplitLeft;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const deltaX = moveEvent.clientX - startX;
        const deltaPercent = (deltaX / containerRect.width) * 100;
        const next = Math.min(70, Math.max(30, startLeft + deltaPercent)); // clamp between 30% and 70%
        setNonTechSplitLeft(next);
      };

      const handleMouseUp = () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    },
    [nonTechSplitLeft]
  );

  // Get logged-in user ID from localStorage
  useEffect(() => {
    const userDataStr = localStorage.getItem("velric_user");
    if (userDataStr) {
      try {
        const user = JSON.parse(userDataStr);
        setUserId(user.id);
      } catch (error) {
        console.error("Error parsing user data:", error);
      }
    }

    // Retrieve code and language from IDE localStorage
    if (id && typeof id === "string") {
      const savedCode = localStorage.getItem(`interview_${id}_code`);
      const savedLanguage = localStorage.getItem(`interview_${id}_language`);
      if (savedCode) {
        setCodeFromIDE(savedCode);
      }
      if (savedLanguage) {
        setLanguageFromIDE(savedLanguage);
        console.log("[MissionSubmit] Loaded language from localStorage:", savedLanguage);
      }
    }
  }, [id]);

  // Listen to storage changes to detect when IDE updates the code/language
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (id && typeof id === "string") {
        if (e.key === `interview_${id}_code` && e.newValue) {
          setCodeFromIDE(e.newValue);
        }
        if (e.key === `interview_${id}_language` && e.newValue) {
          setLanguageFromIDE(e.newValue);
          console.log("[MissionSubmit] Language updated via storage event:", e.newValue);
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);

    // Also poll localStorage every 500ms to catch updates in the same tab
    const pollInterval = setInterval(() => {
      if (id && typeof id === "string") {
        const currentLanguage = localStorage.getItem(`interview_${id}_language`);
        if (currentLanguage) {
          setLanguageFromIDE((prev) => {
            if (prev !== currentLanguage) {
              console.log("[MissionSubmit] Language polled from localStorage:", currentLanguage);
              return currentLanguage;
            }
            return prev;
          });
        }
      }
    }, 500);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      clearInterval(pollInterval);
    };
  }, [id]);

  // Track tab switches using Page Visibility API
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // User switched away from the tab
        wasVisibleRef.current = false;
      } else {
        // User came back to the tab
        if (!wasVisibleRef.current) {
          // Only increment if they actually left and came back
          setTabSwitchCount((prev) => {
            const newCount = prev + 1;
            setShowTabSwitchWarning(true);
            return newCount;
          });
          wasVisibleRef.current = true;
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Initialize fullscreen tracking from localStorage
  useEffect(() => {
    const fullscreenEnabled = localStorage.getItem("velric_fullscreen_enabled");
    const savedExitCount = localStorage.getItem("velric_fullscreen_exit_count");
    
    if (fullscreenEnabled === "true") {
      fullscreenTrackingEnabled.current = true;
      setIsFullscreenTrackingEnabled(true);
      
      // Check if we're in fullscreen
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      setIsFullscreen(isCurrentlyFullscreen);
      
      if (savedExitCount) {
        const count = parseInt(savedExitCount, 10);
        setFullscreenExitCount(count);
        if (count >= 2) {
          setPenaltyPercentage(50);
        }
      }
      
      console.log("[Fullscreen] Tracking initialized:", { isCurrentlyFullscreen, savedExitCount });
      
      // If tracking is enabled but we're not in fullscreen (e.g., page was refreshed),
      // show the warning modal so user can re-enter fullscreen
      if (!isCurrentlyFullscreen) {
        console.log("[Fullscreen] Not in fullscreen on load, showing warning to re-enter");
        setFullscreenWarningType("accidental");
        setShowFullscreenWarning(true);
      }
    }
  }, []);

  // Fullscreen change detection
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );

      const wasFullscreen = isFullscreen;
      setIsFullscreen(isCurrentlyFullscreen);

      // Only track exits if tracking is enabled
      if (fullscreenTrackingEnabled.current && wasFullscreen && !isCurrentlyFullscreen && !submitSuccess) {
        // Treat ALL fullscreen exits the same - show the strict warning
        // This handles: our Exit button, browser's X button, ESC key, F11, etc.
        const newExitCount = fullscreenExitCount + 1;
        setFullscreenExitCount(newExitCount);
        localStorage.setItem("velric_fullscreen_exit_count", newExitCount.toString());

        console.log(`[Fullscreen] Exit detected (count: ${newExitCount})`);

        // Always show the intentional exit warning (strict mode)
        // This gives user a chance to go back or confirm (which grades 0)
        setFullscreenWarningType("intentional");
        setShowFullscreenWarning(true);
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
    };
  }, [isFullscreen, fullscreenExitCount, submitSuccess]);

  // Request fullscreen helper
  const requestFullscreen = useCallback(async (): Promise<boolean> => {
    try {
      const elem = document.documentElement;
      
      if (elem.requestFullscreen) {
        await elem.requestFullscreen();
      } else if ((elem as any).webkitRequestFullscreen) {
        await (elem as any).webkitRequestFullscreen();
      } else if ((elem as any).mozRequestFullScreen) {
        await (elem as any).mozRequestFullScreen();
      } else if ((elem as any).msRequestFullscreen) {
        await (elem as any).msRequestFullscreen();
      }
      
      console.log("[Fullscreen] Re-entered fullscreen mode");
      return true;
    } catch (error) {
      console.error("[Fullscreen] Failed to enter fullscreen:", error);
      return false;
    }
  }, []);

  // Handle fullscreen auto-submit with 0 grade
  const handleFullscreenViolationSubmit = useCallback(async () => {
    if (!id || typeof id !== "string" || !userId) {
      router.push("/user-dashboard");
      return;
    }

    try {
      setIsSubmitting(true);
      setShowFullscreenWarning(false);

      // Clean up fullscreen state
      localStorage.removeItem("velric_fullscreen_enabled");
      localStorage.removeItem("velric_fullscreen_exit_count");
      fullscreenTrackingEnabled.current = false;

      const freshCode = localStorage.getItem(`interview_${id}_code`) || "";
      const freshLanguage = localStorage.getItem(`interview_${id}_language`) || "python";

      const isV2Mission = mission && mission.type === 'technical';

      if (isV2Mission) {
        await api.post(`/api/v2/missions/${id}/submit`, {
          code: freshCode,
          tabSwitchCount,
          baselinePassingTests: [],
          violationType: "fullscreen_exit",
        });
      } else {
        await api.post("/api/submissions", {
          submissionText: freshCode || "No code submitted",
          code: freshCode,
          language: freshLanguage,
          missionId: id,
          userId,
          tabSwitchCount,
          violationType: "fullscreen_exit",
        });
      }

      setSubmitSuccess(true);
      showSnackbar("Mission submitted with 0 grade due to fullscreen violation.", "error");

      setTimeout(() => {
        router.push("/user-dashboard");
      }, 1500);
    } catch (e) {
      console.error("[Fullscreen] Violation submit error:", e);
      router.push("/user-dashboard");
    } finally {
      setIsSubmitting(false);
    }
  }, [id, userId, mission, tabSwitchCount, router, showSnackbar]);

  // Handle re-enter fullscreen from modal
  const handleReEnterFullscreen = useCallback(async () => {
    setShowFullscreenWarning(false);
    await requestFullscreen();
  }, [requestFullscreen]);

  // Disable fullscreen tracking and exit fullscreen after successful submission
  const disableFullscreenMode = useCallback(() => {
    fullscreenTrackingEnabled.current = false;
    setIsFullscreenTrackingEnabled(false);
    localStorage.removeItem("velric_fullscreen_enabled");
    localStorage.removeItem("velric_fullscreen_exit_count");
    
    // Exit fullscreen if currently in it
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!id || typeof id !== "string") return;

    const fetchMission = async () => {
      try {
        setIsLoading(true);
        setError("");

        // Fetch mission details
        const missionResponse = await api.get(`/api/missions/${id}`);

        if (!missionResponse.success) {
          const errorMessage = missionResponse.error || "Mission not found";
          showSnackbar(errorMessage, "error");
          setError(errorMessage);
          setIsLoading(false);
          return;
        }

        const missionData = missionResponse.data || missionResponse;
        const loadedMission = missionData.mission || missionData;
        setMission(loadedMission);

        // Fetch user mission status to get deadline and started_at
        if (userId && id) {
          try {
            const userMissionResponse = await api.get(`/api/user/missions/${id}?userId=${userId}`);
            if (userMissionResponse.success && userMissionResponse.data?.userMission) {
              const userMission = userMissionResponse.data.userMission;

              // Set deadline for timer
              if (userMission?.deadline) {
                setDeadline(userMission.deadline);
                console.log('[MissionSubmit] Mission deadline:', userMission.deadline);
              }

              // Set started_at for tracking
              if (userMission?.started_at) {
                setMissionStartedAt(userMission.started_at);
                // Also store in localStorage for persistence
                localStorage.setItem(`mission_${id}_started_at`, userMission.started_at);
              } else {
                // Check localStorage as fallback
                const savedStartTime = localStorage.getItem(`mission_${id}_started_at`);
                if (savedStartTime) {
                  setMissionStartedAt(savedStartTime);
                }
              }
            }
          } catch (err) {
            console.warn('[MissionSubmit] Could not fetch user mission:', err);
            // Fallback to localStorage for started_at
            const savedStartTime = localStorage.getItem(`mission_${id}_started_at`);
            if (savedStartTime) {
              setMissionStartedAt(savedStartTime);
            }
          }
        }

        console.log("[MissionSubmitPage] Loaded mission:", {
          id,
          hasDescription: !!loadedMission?.description,
          taskCount: loadedMission?.tasks?.length || 0,
          skillCount: loadedMission?.skills?.length || 0,
          evaluationMetricsCount:
            loadedMission?.evaluationMetrics?.length || 0,
          type: loadedMission?.type,
          language: loadedMission?.language,
          field: loadedMission?.field,
          startedAt: missionStartedAt,
        });
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load mission";
        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMission();
  }, [id, userId]);

  const handleGoBack = () => {
    router.back();
  };

  const handleSubmission = async (form: { 
    submissionText: string; 
    code?: string; 
    language?: string;
    taskTwo?: string;
    taskThree?: string;
    taskFour?: string;
  }) => {
    if (!id || typeof id !== "string" || !userId) {
      alert("Please log in to submit a mission response.");
      return;
    }

    // Get fresh language from localStorage in case user changed it
    const freshLanguage = localStorage.getItem(`interview_${id}_language`) || form.language || "python";
    const freshCode = localStorage.getItem(`interview_${id}_code`) || form.code || "";

    // Store pending submission and show verification modal
    setPendingSubmission({
      submissionText: form.submissionText,
      code: freshCode,
      language: freshLanguage,
      taskTwo: form.taskTwo,
      taskThree: form.taskThree,
      taskFour: form.taskFour,
    });
    setShowVerificationModal(true);
  };

  const confirmSubmission = async () => {
    if (!pendingSubmission || !id || typeof id !== "string" || !userId) {
      return;
    }


    try {
      setIsSubmitting(true);
      setShowVerificationModal(false);
      
      // Check if this is a V2 (technical) mission that needs V2 endpoint
      const isV2Mission = mission && mission.type === 'technical';
      
      // For V2 missions, use the V2 submit endpoint instead of V1
      if (isV2Mission) {
        // Use V2 endpoint for technical missions
        const res = await api.post(`/api/v2/missions/${id}/submit`, {
          code: pendingSubmission.code || "",
          tabSwitchCount,
          baselinePassingTests: [], // V2 endpoint expects this
        });
        
        if (!res.success) {
          const errorMessage = res.error || "Submission failed";
          showSnackbar(errorMessage, "error");
          setIsSubmitting(false);
          return;
        }
        
        const data = res.data || res;
        setSubmitSuccess(true);
        disableFullscreenMode(); // Exit fullscreen on successful submission
        showSnackbar("Submission received! Result will be updated on Analytics dashboard shortly.", "success");
        
        // Store isLast flag in localStorage if this was the last mission
        if (data.isLast === true) {
          localStorage.setItem('last_mission_submitted', 'true');
          console.log('[V2Submit] Last mission submitted - will trigger generation on dashboard');
        }
        
        // Redirect to user dashboard
        setTimeout(() => {
          router.push(data.redirectUrl || "/user-dashboard");
        }, 1500);
        return;
      }
      
      // For V1 missions, use the original V1 endpoint
      const res = await api.post("/api/submissions", {
        submissionText: pendingSubmission.submissionText,
        code: pendingSubmission.code || "",
        language: pendingSubmission.language || "python",
        missionId: id,
        userId,
        tabSwitchCount,
        // Multi-task fields for non-tech missions
        taskTwo: pendingSubmission.taskTwo || "",
        taskThree: pendingSubmission.taskThree || "",
        taskFour: pendingSubmission.taskFour || "",
      });

      if (!res.success) {
        const errorMessage = res.error || "Submission failed";
        showSnackbar(errorMessage, "error");
        setIsSubmitting(false);
        return;
      }

      const data = res.data || res;
      setSubmitSuccess(true);
      disableFullscreenMode(); // Exit fullscreen on successful submission
      showSnackbar("Submission received! Result will be updated on Analytics dashboard shortly.", "success");

      // Store isLast flag in localStorage if this was the last mission
      if (data.isLast === true) {
        localStorage.setItem('last_mission_submitted', 'true');
        console.log('[V1Submit] Last mission submitted - will trigger generation on dashboard');
      }

      // Redirect to user dashboard instead of feedback page
      setTimeout(() => {
        router.push(data.redirectUrl || "/user-dashboard");
      }, 1500);
    } catch (e) {
      console.error(e);
      alert("Submission failed. Please try again.");
    } finally {
      setIsSubmitting(false);
      setPendingSubmission(null);
    }
  };

  // Auto-submit function when time expires
  const handleAutoSubmit = async () => {
    // Prevent duplicate auto-submissions
    if (autoSubmitTriggered.current || !id || typeof id !== "string" || !userId) {
      return;
    }

    autoSubmitTriggered.current = true;
    console.log('[AutoSubmit] Time expired - triggering auto-submission');

    try {
      setIsSubmitting(true);

      // Get fresh code and language from localStorage
      const freshCode = localStorage.getItem(`interview_${id}_code`) || "";
      const freshLanguage = localStorage.getItem(`interview_${id}_language`) || "python";

      // Determine submission content based on mission type
      const isTechnical = mission && missionNeedsIDE(mission.type);
      const submissionText = isTechnical
        ? freshCode
        : "Auto-submitted due to time expiration";

      console.log('[AutoSubmit] Submitting with:', {
        isTechnical,
        hasCode: freshCode.length > 0,
        language: freshLanguage,
        missionId: id,
      });

      // Check if this is a V2 (technical) mission
      const isV2Mission = mission && mission.type === 'technical';
      
      if (isV2Mission) {
        // Use V2 endpoint for technical missions
        const res = await api.post(`/api/v2/missions/${id}/submit`, {
          code: freshCode,
          tabSwitchCount,
          baselinePassingTests: [],
        });

        if (!res.success) {
          const errorMessage = res.error || "Auto-submission failed";
          console.error('[AutoSubmit] Failed:', errorMessage);
          showSnackbar(errorMessage, "error");
          return;
        }

        const data = res.data || res;
        setSubmitSuccess(true);
        disableFullscreenMode(); // Exit fullscreen on auto-submission
        showSnackbar("Time expired! Your work has been auto-submitted.", "success");

        // Store isLast flag in localStorage if this was the last mission
        if (data.isLast === true) {
          localStorage.setItem('last_mission_submitted', 'true');
          console.log('[AutoSubmit] Last mission submitted - will trigger generation on dashboard');
        }

        // Redirect after a short delay
        setTimeout(() => {
          router.push(data.redirectUrl || "/user-dashboard");
        }, 1500);
        return;
      }

      // For V1 missions, use the original endpoint
      const res = await api.post("/api/submissions", {
        submissionText: submissionText,
        code: freshCode,
        language: freshLanguage,
        missionId: id,
        userId,
        tabSwitchCount,
      });

      if (!res.success) {
        const errorMessage = res.error || "Auto-submission failed";
        console.error('[AutoSubmit] Failed:', errorMessage);
        showSnackbar(errorMessage, "error");
        return;
      }

      const data = res.data || res;
      setSubmitSuccess(true);
      disableFullscreenMode(); // Exit fullscreen on auto-submission
      showSnackbar("Time expired! Your work has been auto-submitted.", "success");

      // Store isLast flag in localStorage if this was the last mission
      if (data.isLast === true) {
        localStorage.setItem('last_mission_submitted', 'true');
        console.log('[AutoSubmit] Last mission submitted - will trigger generation on dashboard');
      }

      // Redirect to user dashboard
      setTimeout(() => {
        router.push(data.redirectUrl || "/user-dashboard");
      }, 2000);
    } catch (e) {
      console.error('[AutoSubmit] Error:', e);
      showSnackbar("Auto-submission failed. Please try submitting manually.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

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

  if (error || !mission) {
    return (
      <>
        <Head>
          <title>Mission Not Found | Velric</title>
        </Head>
        <div className="px-4 md:px-8 lg:px-16">
          <div className="max-w-4xl mx-auto text-center py-20">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-8"
            >
              <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
              <h1 className="text-3xl font-bold mb-4 text-white">Mission Not Found</h1>
              <p className="text-gray-400 mb-8">
                {error ||
                  "The mission you're looking for doesn't exist or has been removed."}
              </p>
              <motion.button
                onClick={handleGoBack}
                className="bg-gradient-to-r from-purple-600 to-blue-500 text-white px-6 py-3 rounded-lg font-medium flex items-center gap-2 mx-auto hover:shadow-lg transition-all duration-300"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <ArrowLeft className="w-4 h-4" />
                Go Back
              </motion.button>
            </motion.div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Head>
        <title>{mission.title} - Submit | Velric</title>
        <meta
          name="description"
          content={`Submit your solution for ${mission.title}`}
        />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <div
        className={`text-white min-h-screen antialiased ${
          isFullscreen && isFullscreenTrackingEnabled
            ? 'fixed inset-0 z-[60] bg-[#0D0D0D] overflow-y-auto'
            : 'overflow-hidden -m-6 -mt-8'
        }`}
      >
        {/* Mission Timer + Tab switch count */}
        <MissionTimer
          deadline={deadline}
          onTimeExpired={handleAutoSubmit}
          tabSwitchCount={tabSwitchCount}
        />

        {/* Mission Content - Full Screen Layout */}
            {(() => {
              // Defensive check: Ensure type is explicitly set, default to non-technical if missing
              const missionType = mission?.type;
              const isTypeSet = missionType === "technical" || missionType === "non-technical";
              
              // Only check explicit type - no heuristics
              // missionNeedsIDE returns false for undefined/null, which is correct (defaults to non-technical)
              const isTechnical = missionNeedsIDE(missionType);

              // Debug logging to help diagnose type issues
              console.log("[MissionSubmit] Mission type check:", {
                missionId: mission?.id,
                missionTitle: mission?.title,
                missionField: mission?.field,
                missionCategory: mission?.category,
                explicitType: missionType,
                isTypeSet,
                isTechnical,
                willShowIDE: isTechnical,
                willShowTextbox: !isTechnical,
                missionTypeValue: typeof missionType === "string" ? `"${missionType}"` : missionType,
              });

              // Warning if type is missing or invalid
              if (mission && !isTypeSet) {
                console.warn("[MissionSubmit] WARNING: Mission type is not explicitly set:", {
                  missionId: mission.id,
                  missionTitle: mission.title,
                  missionField: mission.field,
                  currentType: missionType,
                  expectedType: "Should be 'technical' or 'non-technical'",
                  defaultingTo: "non-technical (text editor)",
                });
              }

              // Warning if technical-sounding mission has no type set
              if (mission && !isTypeSet && (
                mission.title?.toLowerCase().includes("full stack") ||
                mission.title?.toLowerCase().includes("api") ||
                mission.title?.toLowerCase().includes("backend") ||
                mission.field?.toLowerCase().includes("engineering")
              )) {
                console.warn("[MissionSubmit] WARNING: This mission looks technical but has no type set. Consider setting type='technical' in database for mission ID:", mission.id);
              }
              
              // Warning if Finance/Banking mission is incorrectly classified as technical
              if (mission && missionType === "technical") {
                const fieldLower = mission.field?.toLowerCase() || "";
                const categoryLower = mission.category?.toLowerCase() || "";
                const isFinanceBanking = fieldLower.includes("finance") || 
                                        fieldLower.includes("banking") || 
                                        categoryLower.includes("finance") || 
                                        categoryLower.includes("banking");
                
                if (isFinanceBanking) {
                  const descriptionLower = mission.description?.toLowerCase() || "";
                  const isAnalysisTask = descriptionLower.includes("analysis") || 
                                        descriptionLower.includes("report") || 
                                        descriptionLower.includes("analyze");
                  
                  if (isAnalysisTask) {
                    console.warn("[MissionSubmit] WARNING: Finance/Banking analysis mission is classified as technical but should be non-technical:", {
                      missionId: mission.id,
                      missionTitle: mission.title,
                      missionField: mission.field,
                      suggestion: "This should be a text-based analysis task, not a code editor task",
                    });
                  }
                }
              }

              // Detect language from skills or field if not explicitly set
              let detectedLanguage = mission?.language;
              if (!detectedLanguage && isTechnical && mission) {
                const allText = [
                  ...(mission.skills || []),
                  mission.field || "",
                  mission.category || "",
                ]
                  .join(" ")
                  .toLowerCase();
                if (
                  allText.includes("python") ||
                  allText.includes("django") ||
                  allText.includes("flask")
                ) {
                  detectedLanguage = "python";
                } else if (
                  allText.includes("javascript") ||
                  allText.includes("react") ||
                  allText.includes("node") ||
                  allText.includes("js")
                ) {
                  detectedLanguage = "javascript";
                } else if (
                  allText.includes("typescript") ||
                  allText.includes("ts")
                ) {
                  detectedLanguage = "typescript";
                } else if (allText.includes("java")) {
                  detectedLanguage = "java";
                } else if (allText.includes("c++") || allText.includes("cpp")) {
                  detectedLanguage = "cpp";
                } else if (
                  allText.includes("go") ||
                  allText.includes("golang")
                ) {
                  detectedLanguage = "go";
                } else if (allText.includes("rust")) {
                  detectedLanguage = "rust";
                } else {
                  // Default to python for technical missions
                  detectedLanguage = "python";
                }
              }

              if (!mission) return null;

              return (
                <div className="h-screen flex flex-col relative bg-[#0D0D0D]">
                  {/* Main Content - Two Panel Layout (matches user-dashboard background) */}
                  <div className="flex-1 flex overflow-hidden relative z-10">
                    {isTechnical ? (
                      <>
                        {/* Left Panel - Problem Description (controlled by tabs) */}
                        <div className="w-[40%] border-r border-white/10 flex-shrink-0 overflow-hidden bg-[#1C1C1E]/30 backdrop-blur-md">
                          {mission && (
                            <MissionProblemPanel 
                              mission={mission} 
                              tabSwitchCount={tabSwitchCount}
                              activeTab={activeTab}
                              onTabChange={setActiveTab}
                            />
                          )}
                        </div>

                        {/* Right Panel - Code Editor */}
                        <div className="flex-1 flex flex-col overflow-hidden bg-[#1C1C1E]/30 backdrop-blur-md">
                          <TechnicalInterviewIDE
                            interviewId={mission.id}
                            missionTitle={mission.title}
                            missionDescription={mission.description}
                            difficulty={mission.difficulty}
                            timeEstimate={mission.timeEstimate}
                            startedAt={missionStartedAt || undefined}
                            examples={mission.examples}
                            hints={mission.hints}
                            constraints={mission.constraints}
                            inputFormat={mission.inputFormat}
                            outputFormat={mission.outputFormat}
                            initialLanguage={detectedLanguage || "python"}
                            onSubmit={handleSubmission}
                            isSubmitting={isSubmitting}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex overflow-hidden min-h-0" ref={submissionSectionRef} id="submission-section">
                        {/* Two-panel: brief (scrollable) | form (sticky) — form stays in view */}
                        <div className="flex-1 flex flex-col lg:flex-row gap-0 min-h-0">
                          {/* Left: Mission brief — scrollable, compact */}
                          <div
                            className="flex-1 overflow-y-auto min-h-0 lg:min-w-0"
                            style={{ flexBasis: `${nonTechSplitLeft}%` }}
                          >
                            <div className="p-6 lg:p-8 max-w-2xl lg:max-w-none space-y-5">
                              {/* Mobile: quick jump to form */}
                              <div className="lg:hidden flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => document.getElementById('mission-submit-form')?.scrollIntoView({ behavior: 'smooth' })}
                                  className="text-xs font-medium text-purple-400 hover:text-purple-300 flex items-center gap-1.5"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  Jump to submission
                                </button>
                              </div>
                              <div>
                                <h1 className="text-2xl lg:text-3xl font-bold text-white mb-3 tracking-tight">{mission.title}</h1>
                                <div className="flex items-center gap-2 mb-3 flex-wrap">
                                  {mission.company && (
                                    <span className="px-2.5 py-1 bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-gray-300">
                                      {mission.company}
                                    </span>
                                  )}
                                  {mission.field && (
                                    <span className="px-2.5 py-1 bg-white/5 border border-white/10 rounded-lg text-xs font-medium text-gray-400">
                                      {mission.field}
                                    </span>
                                  )}
                                  {mission.category && (
                                    <span className="px-2.5 py-1 bg-white/5 border border-white/10 rounded-lg text-xs font-medium text-gray-400">
                                      {mission.category}
                                    </span>
                                  )}
                                  <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                                    mission.difficulty === 'Beginner' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                                    mission.difficulty === 'Intermediate' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                                    'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  }`}>
                                    {mission.difficulty}
                                  </span>
                                  {mission.timeEstimate && (
                                    <span className="text-xs text-gray-500">{mission.timeEstimate} min</span>
                                  )}
                                </div>
                                <p className="text-gray-400 text-sm leading-relaxed">{mission.description}</p>
                              </div>

                              {mission.context && (
                                <div className="bg-sky-500/10 border border-sky-500/20 rounded-xl p-4">
                                  <h2 className="text-xs font-semibold text-sky-300 uppercase tracking-wider mb-2 flex items-center gap-2">
                                    <FileText className="w-4 h-4" />
                                    Context
                                  </h2>
                                  <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{mission.context}</p>
                                </div>
                              )}

                              {mission.objectives && mission.objectives.length > 0 && (
                                <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                                  <h2 className="text-xs font-semibold text-emerald-300 uppercase tracking-wider mb-2 flex items-center gap-2">
                                    <CheckCircle className="w-4 h-4" />
                                    Objectives
                                  </h2>
                                  <ul className="space-y-2">
                                    {mission.objectives.map((objective, idx) => (
                                      <li key={idx} className="flex items-start gap-2 text-gray-300 text-sm">
                                        <span className="flex-shrink-0 w-1 h-1 rounded-full bg-emerald-400 mt-2" />
                                        <span className="leading-relaxed">{objective}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {mission.tasks && mission.tasks.length > 0 && (
                                <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                                  <h2 className="text-xs font-semibold text-purple-300 uppercase tracking-wider mb-3">Tasks</h2>
                                  <ol className="space-y-3">
                                    {mission.tasks.map((task, idx) => (
                                      <li key={idx} className="flex items-start gap-3">
                                        <span className="flex-shrink-0 w-6 h-6 rounded-lg bg-purple-500/30 flex items-center justify-center text-purple-300 text-xs font-semibold">
                                          {idx + 1}
                                        </span>
                                        <p className="text-gray-300 text-sm leading-relaxed flex-1">{task}</p>
                                      </li>
                                    ))}
                                  </ol>
                                </div>
                              )}

                              {mission.resources && mission.resources.length > 0 && (
                                <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                                  <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider mb-2">Resources</h2>
                                  <ul className="space-y-1.5">
                                    {mission.resources.map((resource, idx) => (
                                      <li key={idx} className="flex items-start gap-2 text-gray-400 text-sm">
                                        <span className="flex-shrink-0 w-1 h-1 rounded-full bg-cyan-400 mt-2" />
                                        <span className="leading-relaxed">{resource}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {mission.evaluationMetrics && mission.evaluationMetrics.length > 0 && (
                                <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
                                  <h2 className="text-xs font-semibold text-amber-300 uppercase tracking-wider mb-2">Evaluation</h2>
                                  <ul className="space-y-1.5">
                                    {mission.evaluationMetrics.map((metric, idx) => (
                                      <li key={idx} className="flex items-start gap-2 text-gray-300 text-sm">
                                        <span className="flex-shrink-0 w-1 h-1 rounded-full bg-amber-400 mt-2" />
                                        <span className="leading-relaxed">{metric}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Resize handle (desktop) */}
                          <div
                            className="hidden lg:flex items-center justify-center w-2 cursor-col-resize group hover:bg-white/5 border-l border-r border-white/10"
                            onMouseDown={handleNonTechResizeStart}
                          >
                            <div className="h-10 w-[3px] rounded-full bg-white/20 group-hover:bg-purple-400/70 transition-colors" />
                          </div>

                          {/* Right: Submission form — sticky, matches dashboard cards */}
                          <div
                            id="mission-submit-form"
                            className="flex-shrink-0 w-full lg:sticky lg:top-0 lg:self-start lg:max-h-screen lg:overflow-y-auto border-t lg:border-t-0 lg:border-l border-white/10 bg-[#1C1C1E]/80 backdrop-blur-md"
                            style={{ flexBasis: `${100 - nonTechSplitLeft}%` }}
                          >
                            <div className="p-6 lg:p-8">
                              <div className="flex items-center gap-2 mb-1">
                                <Send className="w-5 h-5 text-purple-400" />
                                <h2 className="text-lg font-semibold text-white tracking-tight">Your submission</h2>
                              </div>
                              <p className="text-gray-400 text-sm mb-6">Complete all 4 tasks below. Your progress is saved automatically.</p>
                  <NonTechSubmissionForm
                    tasks={mission.tasks || [
                      "Task 1: Complete the first part of the mission",
                      "Task 2: Complete the second part of the mission",
                      "Task 3: Complete the third part of the mission",
                      "Task 4: Complete the fourth part of the mission",
                    ]}
                    missionId={typeof id === 'string' ? id : undefined}
                    onSubmit={handleSubmission}
                    isLoading={isSubmitting}
                    tabSwitchCount={tabSwitchCount}
                  />
                  {submitSuccess && (
                    <div className="mt-6 p-4 bg-emerald-500/20 border border-emerald-500/40 rounded-xl">
                      <p className="text-emerald-300 text-sm font-medium text-center">
                        Submitted! Redirecting...
                      </p>
                    </div>
                  )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

        {/* Submission Verification Modal */}
        {mission && (
          <SubmissionVerificationModal
            isOpen={showVerificationModal}
            onClose={() => {
              setShowVerificationModal(false);
              setPendingSubmission(null);
            }}
            onConfirm={confirmSubmission}
            missionTitle={mission.title}
            submissionType={missionNeedsIDE(mission.type) ? "technical" : "non-technical"}
            submissionText={pendingSubmission?.submissionText}
            taskTwo={pendingSubmission?.taskTwo}
            taskThree={pendingSubmission?.taskThree}
            taskFour={pendingSubmission?.taskFour}
            code={pendingSubmission?.code}
            language={pendingSubmission?.language}
            isSubmitting={isSubmitting}
          />
        )}

        {/* Fullscreen Exit Warning Modal */}
        <FullscreenExitWarningModal
          isOpen={showFullscreenWarning}
          warningType={fullscreenWarningType}
          exitCount={fullscreenExitCount}
          penaltyPercentage={penaltyPercentage}
          onClose={() => setShowFullscreenWarning(false)}
          onConfirmExit={handleFullscreenViolationSubmit}
          onReEnterFullscreen={handleReEnterFullscreen}
        />
      </div>
    </>
  );
}

export default function MissionSubmitPage() {
  return (
    <ProtectedDashboardRoute>
      <MissionSubmitContent />
    </ProtectedDashboardRoute>
  );
}