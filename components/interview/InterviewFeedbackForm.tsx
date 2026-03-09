import { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, XCircle, Loader2, Send } from "lucide-react";
import { api } from "@/utils/apiClient";
import RecruiterFeedbackSection from "./RecruiterFeedbackSection";
import CandidateFeedbackSection from "./CandidateFeedbackSection";

interface InterviewFeedbackFormProps {
  interviewRequestId: string;
  userId: string;
  userType: "recruiter" | "candidate";
  interviewRequest: any;
  onSuccess?: () => void;
}

export default function InterviewFeedbackForm({
  interviewRequestId,
  userId,
  userType,
  interviewRequest,
  onSuccess,
}: InterviewFeedbackFormProps) {
  const [interviewTookPlace, setInterviewTookPlace] = useState<boolean | null>(null);
  const [noShowReason, setNoShowReason] = useState("");
  const [wouldReschedule, setWouldReschedule] = useState(false);

  // Recruiter-specific fields
  const [overallRating, setOverallRating] = useState<number | null>(null);
  const [technicalRating, setTechnicalRating] = useState<number | null>(null);
  const [communicationRating, setCommunicationRating] = useState<number | null>(null);
  const [culturalFitRating, setCulturalFitRating] = useState<number | null>(null);
  const [strengths, setStrengths] = useState("");
  const [areasForImprovement, setAreasForImprovement] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [notes, setNotes] = useState("");

  // Candidate-specific fields
  const [professionalismRating, setProfessionalismRating] = useState<number | null>(null);
  const [roleClarityRating, setRoleClarityRating] = useState<number | null>(null);
  const [interestLevelRating, setInterestLevelRating] = useState<number | null>(null);
  const [processFeedback, setProcessFeedback] = useState("");
  const [additionalComments, setAdditionalComments] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (interviewTookPlace === null) {
      setError("Please indicate whether the interview took place");
      return;
    }

    if (!interviewTookPlace && !noShowReason.trim()) {
      setError("Please provide a reason for the no-show");
      return;
    }

    // Validate that at least one rating is provided if interview took place
    if (interviewTookPlace) {
      if (userType === "recruiter") {
        if (
          overallRating === null &&
          technicalRating === null &&
          communicationRating === null &&
          culturalFitRating === null
        ) {
          setError("Please provide at least one rating for the interview");
          return;
        }
      } else if (userType === "candidate") {
        if (
          professionalismRating === null &&
          roleClarityRating === null &&
          interestLevelRating === null &&
          communicationRating === null
        ) {
          setError("Please provide at least one rating for the interview");
          return;
        }
      }
    }

    setIsSubmitting(true);

    try {
      const feedbackData: any = {
        userId,
        userType,
        interviewTookPlace,
        noShowReason: interviewTookPlace ? null : noShowReason,
      };

      // Add recruiter-specific feedback
      if (userType === "recruiter" && interviewTookPlace) {
        feedbackData.overallRating = overallRating;
        feedbackData.technicalRating = technicalRating;
        feedbackData.communicationRating = communicationRating;
        feedbackData.culturalFitRating = culturalFitRating;
        feedbackData.strengths = strengths;
        feedbackData.areasForImprovement = areasForImprovement;
        feedbackData.recommendation = recommendation;
        feedbackData.notes = notes;
      }

      // Add candidate-specific feedback
      if (userType === "candidate" && interviewTookPlace) {
        feedbackData.professionalismRating = professionalismRating;
        feedbackData.roleClarityRating = roleClarityRating;
        feedbackData.interestLevelRating = interestLevelRating;
        feedbackData.communicationRating = communicationRating;
        feedbackData.notes = processFeedback;
        feedbackData.areasForImprovement = additionalComments;
      }

      const response = await api.post(
        `/api/interview/${interviewRequestId}/feedback`,
        feedbackData
      );

      if (!response.success) {
        throw new Error(response.error || "Failed to submit feedback");
      }

      setSuccess(true);
      onSuccess?.();
    } catch (err: any) {
      console.error("Error submitting feedback:", err);
      setError(err.message || "Failed to submit feedback");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center py-12"
      >
        <CheckCircle2 className="w-16 h-16 text-green-400 mx-auto mb-4" />
        <h3 className="text-2xl font-semibold text-white mb-2">
          Feedback Submitted Successfully
        </h3>
        <p className="text-gray-400">
          Thank you for providing your feedback on this interview.
        </p>
      </motion.div>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            {error}
          </div>
        )}

      {/* Step 1: Did the interview take place? */}
      <div className="p-6 rounded-xl border border-white/10 bg-gradient-to-br from-purple-500/5 to-transparent">
        <h3 className="text-lg font-semibold text-white mb-4">
          Did the interview take place?
        </h3>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => setInterviewTookPlace(true)}
            className={`flex-1 p-4 rounded-lg border transition-all ${
              interviewTookPlace === true
                ? "border-green-500/50 bg-green-500/10 text-green-400"
                : "border-white/10 bg-white/5 text-gray-400 hover:bg-white/10"
            }`}
          >
            <CheckCircle2 className="w-6 h-6 mx-auto mb-2" />
            <span className="font-medium">Yes, it took place</span>
          </button>
          <button
            type="button"
            onClick={() => setInterviewTookPlace(false)}
            className={`flex-1 p-4 rounded-lg border transition-all ${
              interviewTookPlace === false
                ? "border-red-500/50 bg-red-500/10 text-red-400"
                : "border-white/10 bg-white/5 text-gray-400 hover:bg-white/10"
            }`}
          >
            <XCircle className="w-6 h-6 mx-auto mb-2" />
            <span className="font-medium">No, someone didn't show up</span>
          </button>
        </div>
      </div>

      {/* No-show details */}
      {interviewTookPlace === false && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-6 rounded-xl border border-white/10 bg-gradient-to-br from-purple-500/5 to-transparent space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              What happened? <span className="text-red-400">*</span>
            </label>
            <textarea
              value={noShowReason}
              onChange={(e) => setNoShowReason(e.target.value)}
              placeholder="Please describe the reason for the no-show..."
              rows={3}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 resize-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="reschedule"
              checked={wouldReschedule}
              onChange={(e) => setWouldReschedule(e.target.checked)}
              className="w-4 h-4 rounded border-white/10 bg-white/5 text-purple-600 focus:ring-purple-500"
            />
            <label htmlFor="reschedule" className="text-sm text-gray-300">
              I would like to reschedule this interview
            </label>
          </div>
        </motion.div>
      )}

      {/* Feedback sections (only if interview took place) */}
      {interviewTookPlace === true && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {userType === "recruiter" ? (
            <RecruiterFeedbackSection
              overallRating={overallRating}
              setOverallRating={setOverallRating}
              technicalRating={technicalRating}
              setTechnicalRating={setTechnicalRating}
              communicationRating={communicationRating}
              setCommunicationRating={setCommunicationRating}
              culturalFitRating={culturalFitRating}
              setCulturalFitRating={setCulturalFitRating}
              strengths={strengths}
              setStrengths={setStrengths}
              areasForImprovement={areasForImprovement}
              setAreasForImprovement={setAreasForImprovement}
              recommendation={recommendation}
              setRecommendation={setRecommendation}
              notes={notes}
              setNotes={setNotes}
            />
          ) : (
            <CandidateFeedbackSection
              overallRating={overallRating}
              setOverallRating={setOverallRating}
              professionalismRating={professionalismRating}
              setProfessionalismRating={setProfessionalismRating}
              roleClarityRating={roleClarityRating}
              setRoleClarityRating={setRoleClarityRating}
              interestLevelRating={interestLevelRating}
              setInterestLevelRating={setInterestLevelRating}
              communicationRating={communicationRating}
              setCommunicationRating={setCommunicationRating}
              processFeedback={processFeedback}
              setProcessFeedback={setProcessFeedback}
              additionalComments={additionalComments}
              setAdditionalComments={setAdditionalComments}
            />
          )}
        </motion.div>
      )}

      {/* Submit Button */}
      {interviewTookPlace !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex justify-end"
        >
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Submitting...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>Submit Feedback</span>
              </>
            )}
          </button>
        </motion.div>
      )}
      </form>
    </>
  );
}
