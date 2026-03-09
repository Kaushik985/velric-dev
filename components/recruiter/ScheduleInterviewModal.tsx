import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Calendar, Search, Sparkles, User } from "lucide-react";
import { useSnackbar } from "@/hooks/useSnackbar";
import ScheduleInterviewFormModal from "./ScheduleInterviewFormModal";
import { api } from "@/utils/apiClient";
import { GradientButton } from "@/components/v2/ui/gradient-button";

interface ScheduleInterviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScheduleInterview?: (userId: string, userName: string) => void;
}

interface SearchResult {
  id: string;
  name: string;
  email: string;
  velricScore?: number;
  domain?: string;
  location?: string;
  matchReason?: string;
}

export default function ScheduleInterviewModal({
  isOpen,
  onClose,
  onScheduleInterview,
}: ScheduleInterviewModalProps) {
  const { showSnackbar } = useSnackbar();
  const [aiPrompt, setAiPrompt] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<{
    id: string;
    name: string;
    email?: string;
  } | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);

  const handleSearch = async () => {
    if (!aiPrompt.trim()) {
      showSnackbar("Please enter a search prompt", "error");
      return;
    }

    setIsSearching(true);
    setHasSearched(true);

    try {
      console.log("Sending prompt to API:", aiPrompt);

      const response = await api.post("/api/recruiter/search-candidates", {
        prompt: aiPrompt,
      });

      if (!response.success) {
        const errorMessage = response.error || "Failed to search candidates";
        console.error("Search failed:", response.error);
        showSnackbar(errorMessage, "error");
        setSearchResults([]);
        return;
      }

      // Access candidates from response (api client spreads the response)
      const candidates = response.candidates || [];
      console.log("Search successful, found candidates:", candidates.length);
      setSearchResults(candidates);

      // Show success message
      if (candidates.length > 0) {
        showSnackbar(`Found ${candidates.length} candidate${candidates.length !== 1 ? 's' : ''}`, "success");
      } else {
        showSnackbar("No candidates found. Try adjusting your search prompt.", "info");
      }
    } catch (err: any) {
      console.error("Error searching candidates:", err);
      
      // Determine error message based on error type
      let errorMessage = "Failed to search candidates. Please try again.";
      
      if (err instanceof TypeError && err.message.includes("fetch")) {
        errorMessage = "Network error. Please check your connection and try again.";
      } else if (err instanceof SyntaxError) {
        errorMessage = "Invalid response from server. Please try again.";
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      showSnackbar(errorMessage, "error");
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleScheduleInterview = (userId: string, userName: string, userEmail?: string) => {
    setSelectedCandidate({ id: userId, name: userName, email: userEmail });
    setIsFormModalOpen(true);
  };

  const handleClose = () => {
    setAiPrompt("");
    setSearchResults([]);
    setHasSearched(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onClick={handleClose}
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-lg border border-[#6A0DAD]/30 bg-[#1C1C1E] backdrop-blur-sm"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-[#6A0DAD]/30">
            <div className="flex items-center space-x-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#9333EA]">
                <Calendar className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-[400] text-white">Schedule Interview</h2>
                <p className="text-sm text-white/60 font-[400]">Search candidates using AI-powered prompt</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-white transition-colors shrink-0 p-1 rounded hover:bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)] custom-scroll">
            {/* AI Prompt Input */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-white/80 mb-2">
                Enter Search Prompt (This will be analyzed by AI to find matching candidates)
              </label>
              <textarea
                value={aiPrompt}
                onChange={(e) => {
                  setAiPrompt(e.target.value);
                }}
                placeholder="Enter your search prompt here. Examples:
- 'show all candidate with arvind khandal name'
- 'Looking for a Senior Frontend Developer with React, TypeScript experience'
- 'Find candidates with Python and Machine Learning skills in Technology industry'
- 'Search for developers with 5+ years experience in Backend Development'"
                className="w-full h-32 px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-purple-600 resize-none"
              />
              <GradientButton
                onClick={handleSearch}
                disabled={!aiPrompt.trim() || isSearching}
                className="mt-4 w-full flex items-center justify-center gap-2"
              >
                {isSearching ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Searching Candidates...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-5 h-5" />
                    <span>Search Candidates</span>
                  </>
                )}
              </GradientButton>
            </div>

            {/* Results */}
            {hasSearched && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-white">
                    {searchResults.length} Candidate{searchResults.length !== 1 ? 's' : ''} Found
                  </h3>
                </div>

                {searchResults.length === 0 ? (
                  <div className="p-8 text-center rounded-xl bg-white/5 border border-white/10">
                    <p className="text-white/60">No candidates found. Try adjusting your search prompt.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {searchResults.map((candidate, index) => (
                      <motion.div
                        key={candidate.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="p-5 rounded-xl bg-white/5 border border-white/10 hover:border-purple-400/30 transition-all"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-2">
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#9333EA] to-[#C084FC] flex items-center justify-center">
                                <User className="w-5 h-5 text-white" />
                              </div>
                              <div>
                                <h4 className="text-lg font-semibold text-white">
                                  {candidate.name}
                                </h4>
                                <p className="text-sm text-white/60">{candidate.email}</p>
                              </div>
                            </div>
                            {candidate.domain && (
                              <p className="text-sm text-white/60 mb-1">
                                {candidate.domain}
                                {candidate.velricScore && ` • Velric Score: ${candidate.velricScore}`}
                              </p>
                            )}
                            {candidate.location && (
                              <p className="text-xs text-white/50">{candidate.location}</p>
                            )}
                            {candidate.matchReason && (
                              <p className="text-xs text-purple-400 mt-2">{candidate.matchReason}</p>
                            )}
                          </div>
                          <GradientButton
                            onClick={() => handleScheduleInterview(candidate.id, candidate.name, candidate.email)}
                            className="px-4 py-2 flex items-center gap-2"
                          >
                            <Calendar className="w-4 h-4" />
                            <span>Schedule</span>
                          </GradientButton>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>

        {/* Schedule Interview Form Modal */}
        {selectedCandidate && (
          <ScheduleInterviewFormModal
            isOpen={isFormModalOpen}
            onClose={() => {
              setIsFormModalOpen(false);
              setSelectedCandidate(null);
            }}
            candidateId={selectedCandidate.id}
            candidateName={selectedCandidate.name}
            candidateEmail={selectedCandidate.email}
          />
        )}
      </div>
    </AnimatePresence>
  );
}

