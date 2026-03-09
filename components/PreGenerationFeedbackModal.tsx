import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Star, ChevronDown, ChevronUp } from "lucide-react";
import { GradientButton } from "@/components/v2/ui/gradient-button";

interface Mission {
  id: string;
  title: string;
  company?: string;
  description?: string;
}

interface MissionFeedback {
  missionId: string;
  rating: number | null;
  comment: string;
}

interface PreGenerationFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (feedbackList: MissionFeedback[]) => Promise<void>;
  isLoading?: boolean;
  missions?: Mission[];
}

export default function PreGenerationFeedbackModal({
  isOpen,
  onClose,
  onSubmit,
  isLoading = false,
  missions = [],
}: PreGenerationFeedbackModalProps) {
  const [feedbackList, setFeedbackList] = useState<MissionFeedback[]>(
    missions.map(m => ({ missionId: m.id, rating: null, comment: "" }))
  );
  const [expandedMission, setExpandedMission] = useState<string>(missions[0]?.id || "");
  const [submitting, setSubmitting] = useState(false);

  const handleRatingChange = (missionId: string, rating: number) => {
    setFeedbackList(prev =>
      prev.map(f =>
        f.missionId === missionId ? { ...f, rating } : f
      )
    );
  };

  const handleCommentChange = (missionId: string, comment: string) => {
    setFeedbackList(prev =>
      prev.map(f =>
        f.missionId === missionId ? { ...f, comment: comment.slice(0, 500) } : f
      )
    );
  };

  const validateFeedback = () => {
    return feedbackList.every(f => f.rating !== null);
  };

  const handleSubmit = async () => {
    if (!validateFeedback()) {
      alert("Please rate all missions");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(feedbackList);
      // Reset form after successful submission
      setFeedbackList(missions.map(m => ({ missionId: m.id, rating: null, comment: "" })));
      setExpandedMission(missions[0]?.id || "");
      onClose();
    } catch (error) {
      console.error("Error submitting feedback:", error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setFeedbackList(missions.map(m => ({ missionId: m.id, rating: null, comment: "" })));
    setExpandedMission(missions[0]?.id || "");
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-7xl max-h-[90vh] bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-2xl p-8 shadow-2xl backdrop-blur-sm overflow-y-auto"
          >
            {/* Close Button */}
            <button
              onClick={handleClose}
              className="absolute top-6 right-6 text-gray-400 hover:text-white transition-colors shrink-0 p-1 rounded hover:bg-white/5"
              disabled={submitting}
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="mb-8">
              <h2 className="text-3xl font-bold text-[#F5F5F5] mb-2">
                {missions.length === 1 ? "Rate this mission" : "Rate each mission"}
              </h2>
              <p className="text-[#F5F5F5]/60 text-sm">
                {missions.length === 1 
                  ? "Your feedback helps us improve our mission generation"
                  : "Your feedback helps us understand which missions are most helpful"
                }
              </p>
            </div>

            {/* Missions Grid - responsive based on mission count */}
            <div className={`mb-8 gap-6 ${
              missions.length === 1 
                ? "flex justify-center" 
                : "grid grid-cols-3"
            }`}>
              {missions.map((mission, index) => {
                const missionFeedback = feedbackList.find(f => f.missionId === mission.id);
                const rating = missionFeedback?.rating || null;
                const comment = missionFeedback?.comment || "";

                return (
                  <motion.div
                    key={mission.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className={`bg-[#2C2C2E] border border-[#6A0DAD]/20 rounded-lg p-6 space-y-4 flex flex-col ${
                      missions.length === 1 ? "w-full max-w-md" : ""
                    }`}
                  >
                    {/* Mission Header */}
                    <div className="pb-4 border-b border-[#6A0DAD]/20">
                      <div className="text-sm text-[#F5F5F5]/60 mb-1">
                        Mission {index + 1}
                      </div>
                      <div className="text-[#F5F5F5] font-semibold mb-2">
                        {mission.title}
                      </div>
                      <div className="text-xs text-[#00D9FF]">
                        {mission.company}
                      </div>
                    </div>

                    {/* Rating Stars */}
                    <div className="flex-1">
                      <label className="block text-[#F5F5F5] text-xs font-semibold mb-3">
                        Rate this mission
                      </label>
                      <div className="flex gap-2 mb-3">
                        {[1, 2, 3, 4, 5].map(star => (
                          <button
                            key={star}
                            onClick={() =>
                              handleRatingChange(mission.id, star)
                            }
                            disabled={submitting}
                            className="transition-transform duration-200 hover:scale-110"
                          >
                            <Star
                              className={`w-7 h-7 transition-colors duration-200 ${
                                rating !== null && star <= rating
                                  ? "fill-[#00D9FF] stroke-[#00D9FF]"
                                  : "stroke-[#F5F5F5]/40 fill-none"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      {rating && (
                        <p className="text-xs text-[#00D9FF] font-semibold">
                          {rating === 1 && "Poor"}
                          {rating === 2 && "Fair"}
                          {rating === 3 && "Good"}
                          {rating === 4 && "Very Good"}
                          {rating === 5 && "Excellent"}
                        </p>
                      )}
                    </div>

                    {/* Comment Section */}
                    <div>
                      <label className="block text-[#F5F5F5] text-xs font-semibold mb-2">
                        Feedback (Optional)
                      </label>
                      <textarea
                        value={comment}
                        onChange={e =>
                          handleCommentChange(mission.id, e.target.value)
                        }
                        placeholder="What could be improved..."
                        disabled={submitting}
                        rows={4}
                        className="w-full px-3 py-2 bg-[#1C1C1E] border border-[#6A0DAD]/20 rounded text-[#F5F5F5] text-xs placeholder-[#F5F5F5]/40 focus:outline-none focus:border-[#6A0DAD]/50 focus:ring-2 focus:ring-[#6A0DAD]/20 resize-none transition-colors"
                      />
                      <p className="text-[#F5F5F5]/40 text-xs mt-1">
                        {comment.length}/500
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-6 border-t border-[#6A0DAD]/30">
              <GradientButton
                onClick={handleSubmit}
                disabled={submitting || isLoading || !validateFeedback()}
                className="w-full"
              >
                {submitting || isLoading ? "Submitting..." : "Submit Feedback"}
              </GradientButton>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
