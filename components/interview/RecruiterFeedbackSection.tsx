import { useState, useEffect } from "react";
import { Star } from "lucide-react";
import { api } from "@/utils/apiClient";

interface RecruiterFeedbackSectionProps {
  overallRating: number | null;
  setOverallRating: (rating: number | null) => void;
  technicalRating: number | null;
  setTechnicalRating: (rating: number | null) => void;
  communicationRating: number | null;
  setCommunicationRating: (rating: number | null) => void;
  culturalFitRating: number | null;
  setCulturalFitRating: (rating: number | null) => void;
  strengths: string;
  setStrengths: (value: string) => void;
  areasForImprovement: string;
  setAreasForImprovement: (value: string) => void;
  recommendation: string;
  setRecommendation: (value: string) => void;
  notes: string;
  setNotes: (value: string) => void;
}

const RatingInput = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (rating: number) => void;
}) => {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-2">
        {label}
      </label>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((rating) => (
          <button
            key={rating}
            type="button"
            onClick={() => onChange(rating)}
            className="focus:outline-none transition-transform hover:scale-110"
          >
            <Star
              className={`w-8 h-8 ${
                value && rating <= value
                  ? "fill-purple-500 text-purple-500"
                  : "text-gray-500"
              }`}
            />
          </button>
        ))}
        {value !== null && (
          <span className="ml-2 text-gray-400 self-center text-sm">
            {value}/5
          </span>
        )}
      </div>
    </div>
  );
};

export default function RecruiterFeedbackSection({
  overallRating,
  setOverallRating,
  technicalRating,
  setTechnicalRating,
  communicationRating,
  setCommunicationRating,
  culturalFitRating,
  setCulturalFitRating,
  strengths,
  setStrengths,
  areasForImprovement,
  setAreasForImprovement,
  recommendation,
  setRecommendation,
  notes,
  setNotes,
}: RecruiterFeedbackSectionProps) {
  return (
    <div className="space-y-6">
      {/* Ratings Section */}
      <div className="p-6 rounded-xl border border-white/10 bg-gradient-to-br from-purple-500/5 to-transparent">
        <h3 className="text-lg font-semibold text-white mb-4">
          Rate the Candidate
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <RatingInput
            label="Overall Performance"
            value={overallRating}
            onChange={setOverallRating}
          />
          <RatingInput
            label="Technical Skills"
            value={technicalRating}
            onChange={setTechnicalRating}
          />
          <RatingInput
            label="Communication"
            value={communicationRating}
            onChange={setCommunicationRating}
          />
          <RatingInput
            label="Cultural Fit"
            value={culturalFitRating}
            onChange={setCulturalFitRating}
          />
        </div>
      </div>

      {/* Qualitative Feedback */}
      <div className="p-6 rounded-xl border border-white/10 bg-gradient-to-br from-purple-500/5 to-transparent space-y-5">
        <h3 className="text-lg font-semibold text-white">Detailed Feedback</h3>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Strengths
          </label>
          <textarea
            value={strengths}
            onChange={(e) => setStrengths(e.target.value)}
            placeholder="What did the candidate do well? Highlight key strengths..."
            rows={3}
            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Areas for Improvement
          </label>
          <textarea
            value={areasForImprovement}
            onChange={(e) => setAreasForImprovement(e.target.value)}
            placeholder="What could the candidate improve on? Constructive feedback..."
            rows={3}
            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Recommendation
          </label>
          <select
            value={recommendation}
            onChange={(e) => setRecommendation(e.target.value)}
            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-purple-500/50"
          >
            <option value="" className="bg-[#1a0b2e]">
              Select recommendation...
            </option>
            <option value="strong-yes" className="bg-[#1a0b2e]">
              Strong Yes - Hire immediately
            </option>
            <option value="yes" className="bg-[#1a0b2e]">
              Yes - Good fit, proceed
            </option>
            <option value="maybe" className="bg-[#1a0b2e]">
              Maybe - Needs more assessment
            </option>
            <option value="no" className="bg-[#1a0b2e]">
              No - Not the right fit
            </option>
            <option value="strong-no" className="bg-[#1a0b2e]">
              Strong No - Do not proceed
            </option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Additional Notes (Optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any other observations or comments..."
            rows={3}
            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 resize-none"
          />
        </div>
      </div>
    </div>
  );
}
