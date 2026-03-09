import { Star } from "lucide-react";

interface CandidateFeedbackSectionProps {
  overallRating: number | null;
  setOverallRating: (rating: number | null) => void;
  professionalismRating: number | null;
  setProfessionalismRating: (rating: number | null) => void;
  roleClarityRating: number | null;
  setRoleClarityRating: (rating: number | null) => void;
  interestLevelRating: number | null;
  setInterestLevelRating: (rating: number | null) => void;
  communicationRating: number | null;
  setCommunicationRating: (rating: number | null) => void;
  processFeedback: string;
  setProcessFeedback: (value: string) => void;
  additionalComments: string;
  setAdditionalComments: (value: string) => void;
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

export default function CandidateFeedbackSection({
  overallRating,
  setOverallRating,
  professionalismRating,
  setProfessionalismRating,
  roleClarityRating,
  setRoleClarityRating,
  interestLevelRating,
  setInterestLevelRating,
  communicationRating,
  setCommunicationRating,
  processFeedback,
  setProcessFeedback,
  additionalComments,
  setAdditionalComments,
}: CandidateFeedbackSectionProps) {
  return (
    <div className="space-y-6">
      {/* Ratings Section */}
      <div className="p-6 rounded-xl border border-white/10 bg-gradient-to-br from-purple-500/5 to-transparent">
        <h3 className="text-lg font-semibold text-white mb-4">
          Rate Your Interview Experience
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <RatingInput
            label="Overall Experience"
            value={overallRating}
            onChange={setOverallRating}
          />
          <RatingInput
            label="Interviewer Professionalism"
            value={professionalismRating}
            onChange={setProfessionalismRating}
          />
          <RatingInput
            label="Role Clarity"
            value={roleClarityRating}
            onChange={setRoleClarityRating}
          />
          <RatingInput
            label="Communication Quality"
            value={communicationRating}
            onChange={setCommunicationRating}
          />
          <div className="md:col-span-2">
            <RatingInput
              label="Interest Level in Opportunity"
              value={interestLevelRating}
              onChange={setInterestLevelRating}
            />
          </div>
        </div>
      </div>

      {/* Qualitative Feedback */}
      <div className="p-6 rounded-xl border border-white/10 bg-gradient-to-br from-purple-500/5 to-transparent space-y-5">
        <h3 className="text-lg font-semibold text-white">Your Feedback</h3>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Feedback on the Interview Process
          </label>
          <textarea
            value={processFeedback}
            onChange={(e) => setProcessFeedback(e.target.value)}
            placeholder="How was your interview experience? Any suggestions for improvement..."
            rows={4}
            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Additional Comments (Optional)
          </label>
          <textarea
            value={additionalComments}
            onChange={(e) => setAdditionalComments(e.target.value)}
            placeholder="Any other thoughts or questions about the role or company..."
            rows={3}
            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 resize-none"
          />
        </div>
      </div>
    </div>
  );
}
