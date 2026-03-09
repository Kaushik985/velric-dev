import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquare, X, AlertCircle, Clock } from "lucide-react";
import { api } from "@/utils/apiClient";

interface PendingFeedback {
  interviewRequestId: string;
  interviewType: string;
  context: string;
  scheduledEndTime: string;
  recruiterName?: string | null;
  candidateName?: string | null;
  daysSinceInterview: number;
}

interface PendingFeedbackBannerProps {
  userId: string;
  onDismiss?: () => void;
}

export default function PendingFeedbackBanner({
  userId,
  onDismiss,
}: PendingFeedbackBannerProps) {
  const router = useRouter();
  const [pendingFeedback, setPendingFeedback] = useState<PendingFeedback[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (userId && !dismissed) {
      fetchPendingFeedback();
    }
  }, [userId, dismissed]);

  const fetchPendingFeedback = async () => {
    try {
      console.log("[PendingFeedbackBanner DEBUG] Fetching pending feedback for user:", userId);
      const response = await api.get(`/api/user/pending-feedback`);
      console.log("[PendingFeedbackBanner DEBUG] Response:", response);
      
      if (response.success && response.data?.pendingFeedback) {
        console.log("[PendingFeedbackBanner DEBUG] Found pending feedback:", response.data.pendingFeedback);
        setPendingFeedback(response.data.pendingFeedback);
      } else {
        console.log("[PendingFeedbackBanner DEBUG] No pending feedback or response failed");
      }
    } catch (error) {
      console.error("[PendingFeedbackBanner DEBUG] Error fetching pending feedback:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  const handleFeedbackClick = (interviewRequestId: string) => {
    router.push(`/interview/${interviewRequestId}/feedback`);
  };

  if (isLoading || dismissed || pendingFeedback.length === 0) {
    return null;
  }

  const mostRecent = pendingFeedback[0];
  const count = pendingFeedback.length;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="mx-4 mt-4 mb-6 rounded-xl bg-gradient-to-r from-purple-500/20 via-blue-500/20 to-cyan-500/20 border border-purple-500/30 backdrop-blur-sm shadow-lg"
      >
        <div className="p-4">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3 flex-1">
              <div className="p-2 rounded-lg bg-purple-500/20 border border-purple-500/30">
                <MessageSquare className="w-5 h-5 text-purple-300" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-semibold text-white">
                    {count === 1
                      ? "Feedback Requested"
                      : `${count} Feedback Requests Pending`}
                  </h3>
                  {count > 1 && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-500/30 text-purple-200 text-xs font-medium">
                      {count}
                    </span>
                  )}
                </div>
                <p className="text-sm text-white/70 mb-2">
                  {count === 1 ? (
                    <>
                      Please provide feedback for your{" "}
                      <span className="font-medium text-white">
                        {mostRecent.interviewType}
                      </span>{" "}
                      interview with{" "}
                      <span className="font-medium text-white">
                        {mostRecent.recruiterName || mostRecent.candidateName || "the other party"}
                      </span>
                      {mostRecent.daysSinceInterview > 0 && (
                        <span className="text-white/50">
                          {" "}
                          ({mostRecent.daysSinceInterview} day
                          {mostRecent.daysSinceInterview !== 1 ? "s" : ""} ago)
                        </span>
                      )}
                    </>
                  ) : (
                    `You have ${count} interviews waiting for your feedback.`
                  )}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleFeedbackClick(mostRecent.interviewRequestId)}
                    className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium transition-colors flex items-center gap-2"
                  >
                    <MessageSquare className="w-4 h-4" />
                    {count === 1 ? "Submit Feedback" : "View Feedback Requests"}
                  </button>
                  {count > 1 && (
                    <button
                      onClick={() => router.push("/inbox")}
                      className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors border border-white/20"
                    >
                      View All
                    </button>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={handleDismiss}
              className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors ml-2"
              aria-label="Dismiss"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

