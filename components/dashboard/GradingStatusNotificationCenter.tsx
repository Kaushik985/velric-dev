import { useState, useEffect } from "react";
import { AlertCircle, CheckCircle2, Loader2, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/utils/apiClient";

interface GradingStatusNotification {
  submissionId: string;
  missionTitle: string;
  status: "grading" | "completed" | "failed";
  score?: number;
  letterGrade?: string;
  showUntil?: number; // Timestamp when to hide this notification
}

interface GradingStatusNotificationCenterProps {
  onGradingComplete?: () => void; // Callback when a submission is graded
}

export function GradingStatusNotificationCenter({ onGradingComplete }: GradingStatusNotificationCenterProps) {
  const [notifications, setNotifications] = useState<GradingStatusNotification[]>([]);
  const [shownSubmissionIds, setShownSubmissionIds] = useState<Set<string>>(new Set());
  const [lastCheckTime, setLastCheckTime] = useState<number>(Date.now());
  const [isChecking, setIsChecking] = useState(true);
  const [hasTriggeredAnimation, setHasTriggeredAnimation] = useState(false);
  const [hasNotification, setHasNotification] = useState(false);

  // Check for grading status
  useEffect(() => {
    const checkGradingStatus = async () => {
      try {
        // Poll for newly graded submissions
        const response = await api.get("/api/user/submissions?status=graded");
        
        // Check top-level isLast flag from API response
        if (response.data?.isLast === true) {
          localStorage.setItem('last_mission_submitted', 'true');
          console.log('[GradingStatus] Last mission graded (from API response) - will trigger generation on dashboard');
        }
        
        if (response.data?.submissions) {
          const newNotifications: GradingStatusNotification[] = [];
          const now = Date.now();
          const recentThreshold = 15000; // Only show notifications for submissions graded in last 15 seconds
          
          response.data.submissions.forEach((sub: any) => {
            // Check if submission was graded recently (within last 15 seconds)
            const gradedAt = new Date(sub.updatedAt).getTime();
            const timeSinceGraded = now - gradedAt;
            
            // Only show notification if:
            // 1. Graded within last 15 seconds (recent)
            // 2. We haven't already shown this notification
            if (timeSinceGraded < recentThreshold && !shownSubmissionIds.has(sub.id)) {
              const letterGrade = sub.letterGrade || (sub.testsPassed ? 'Pass' : 'Fail');
              const score = sub.finalScore || (sub.testsPassed ? 100 : 0);
              
              // Also check individual submission isLast flag (fallback)
              if (sub.isLast === true) {
                localStorage.setItem('last_mission_submitted', 'true');
                console.log('[GradingStatus] Last mission graded (from submission) - will trigger generation on dashboard');
              }
              
              // Use actual mission title from API response, fallback to generic text
              const missionTitle = sub.missionTitle || 'Mission';
              
              newNotifications.push({
                submissionId: sub.id,
                missionTitle: missionTitle,
                status: "completed" as const,
                score: score,
                letterGrade: letterGrade,
                showUntil: Date.now() + 5000, // Show for 5 seconds
              });

              // Mark this submission as shown
              setShownSubmissionIds((prev) => new Set([...prev, sub.id]));
            }
          });

          // Add new notifications to existing ones
          if (newNotifications.length > 0) {
            setNotifications((prev) => [...prev, ...newNotifications]);
            
            // Trigger vibration animation on analytics buttons
            if (!hasTriggeredAnimation) {
              triggerAnalyticsButtonVibration();
              setHasTriggeredAnimation(true);
              // Reset after 1 second to allow re-triggering
              setTimeout(() => setHasTriggeredAnimation(false), 1000);
            }
            
            // Trigger callback to refresh dashboard data
            if (onGradingComplete) {
              onGradingComplete();
            }
          }
        }
      } catch (err) {
        console.warn("[GradingStatus] Error checking grading status:", err);
      } finally {
        setIsChecking(false);
        setLastCheckTime(Date.now());
      }
    };

    // Initial check
    checkGradingStatus();

    // Listen for clear notification event when analytics is opened
    const handleClearNotification = () => {
      clearAnalyticsNotification();
    };

    window.addEventListener('clearAnalyticsNotification', handleClearNotification);

    // Poll every 10 seconds for updates
    const interval = setInterval(checkGradingStatus, 10000);
    return () => {
      clearInterval(interval);
      window.removeEventListener('clearAnalyticsNotification', handleClearNotification);
    };
  }, []);

  // Auto-dismiss notifications after 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setNotifications((prev) =>
        prev.filter((notif) => !notif.showUntil || notif.showUntil > Date.now())
      );
    }, 500); // Check every 500ms

    return () => clearInterval(timer);
  }, []);

  // Show red dot notification on analytics button
  const triggerAnalyticsButtonVibration = () => {
    // Show the red dot notification
    setHasNotification(true);
    
    // Dispatch event to update Sidebar and TopBar
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('analyticsNotificationUpdate', {
        detail: { hasNotification: true }
      }));
    }
  };

  // Clear notification when user opens analytics
  const clearAnalyticsNotification = () => {
    setHasNotification(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('analyticsNotificationUpdate', {
        detail: { hasNotification: false }
      }));
    }
  };

  // Handle manual close
  const handleClose = (submissionId: string) => {
    setNotifications((prev) =>
      prev.filter((notif) => notif.submissionId !== submissionId)
    );
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 max-w-md space-y-2">
      <AnimatePresence>
        {notifications.map((notif) => (
          <motion.div
            key={notif.submissionId}
            initial={{ opacity: 0, x: 400, y: 0 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 400 }}
            className={`p-4 rounded-lg backdrop-blur-md border flex items-start gap-3 ${
              notif.status === "grading"
                ? "bg-blue-500/10 border-blue-500/30 text-blue-200"
                : notif.status === "completed"
                ? "bg-green-500/10 border-green-500/30 text-green-200"
                : "bg-red-500/10 border-red-500/30 text-red-200"
            }`}
          >
            {notif.status === "grading" && (
              <Loader2 className="w-5 h-5 animate-spin flex-shrink-0 mt-0.5" />
            )}
            {notif.status === "completed" && (
              <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
            )}
            {notif.status === "failed" && (
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            )}

            <div className="flex-1">
              <p className="font-medium text-sm">
                {notif.status === "grading" && `Grading: ${notif.missionTitle}`}
                {notif.status === "completed" &&
                  `Graded: ${notif.missionTitle}${
                    notif.score ? ` - Score: ${notif.score}` : ""
                  }`}
                {notif.status === "failed" &&
                  `Grading Failed: ${notif.missionTitle}`}
              </p>
              {notif.status === "grading" && (
                <p className="text-xs mt-1 opacity-75">
                  Your submission is being graded. Check the analytics tab for
                  results.
                </p>
              )}
            </div>

            {/* Close button */}
            <button
              onClick={() => handleClose(notif.submissionId)}
              className="flex-shrink-0 ml-2 opacity-60 hover:opacity-100 transition-opacity"
              aria-label="Close notification"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
