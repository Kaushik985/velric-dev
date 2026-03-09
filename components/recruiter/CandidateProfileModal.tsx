import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Mail, MapPin, GraduationCap, Briefcase, Code, Trophy, Linkedin, Github, Calendar, User, Globe, BarChart3, Award, Target, Sparkles, Shield, Clock, Lock } from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import CandidateAnalyticsModal from "./CandidateAnalyticsModal";

interface CandidateProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateId: string;
  candidateName: string;
  candidateEmail?: string;
  candidateVelricScore?: number;
}

interface CandidateProfile {
  id: string;
  name: string;
  email: string;
  velricScore: number;
  missionsCompleted?: number;
  domain?: string;
  industry?: string;
  location?: string;
  education_level?: string;
  mission_focus?: string[];
  strength_areas?: string[];
  experience_summary?: string;
  learning_preference?: string;
  skills?: string[];
  profile_image?: string | null;
  interview_availability?: {
    timeSlots?: Array<{ day: string; startTime: string; endTime: string }>;
    timezone?: string;
  };
  logistics_preferences?: {
    current_region?: string;
    current_country?: string;
    current_state?: string;
    current_city?: string;
    legal_authorized_work?: string;
    requires_sponsorship?: string;
    relocation_openness?: string;
    work_preference?: string;
    legal_work_regions?: string[];
    sponsorship_consideration?: string;
    sponsorship_regions?: string[];
    sponsorship_depends_text?: string;
    relocation_regions?: string;
    remote_work_international?: string;
  };
}

export default function CandidateProfileModal({
  isOpen,
  onClose,
  candidateId,
  candidateName,
  candidateEmail,
  candidateVelricScore,
}: CandidateProfileModalProps) {
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAnalyticsModalOpen, setIsAnalyticsModalOpen] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<"skipped" | "pending" | null>(null);
  const { can } = usePermissions();

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !candidateId) return;

    const fetchProfile = async () => {
      setIsLoading(true);
      try {
        const { api } = await import("@/utils/apiClient");

        // Record the view
        const recruiterData = localStorage.getItem("velric_user");
        const recruiterId = recruiterData ? JSON.parse(recruiterData).id : null;

        await api.post("/api/user/view-profile", {
          candidateId,
          recruiterId,
        });

        // Fetch candidate profile data
        const [userResponse, surveyResponse, missionsResponse] = await Promise.all([
          api.get(`/api/user/${candidateId}`),
          api.get(`/api/survey/${candidateId}`),
          api.get(`/api/recruiter/candidate-missions?userId=${candidateId}`).catch(() => ({ success: false, data: null })),
        ]);

        const userData = userResponse.success ? userResponse.data : null;
        const surveyData = surveyResponse.success ? surveyResponse.data : null;
        let missionsCompleted = 0;

        if (missionsResponse.success && missionsResponse.data?.count !== undefined) {
          missionsCompleted = missionsResponse.data.count;
        }

        if (userData && surveyData) {
          setProfile({
            id: userData.user?.id || userData.id,
            name: userData.user?.name || userData.name || candidateName,
            email: userData.user?.email || userData.email || candidateEmail || "",
            velricScore: candidateVelricScore || 0,
            missionsCompleted,
            domain: surveyData.surveyData?.mission_focus?.[0] || surveyData.mission_focus?.[0],
            industry: surveyData.surveyData?.industry || surveyData.industry,
            location: undefined,
            education_level: surveyData.surveyData?.education_level,
            mission_focus: Array.isArray(surveyData.surveyData?.mission_focus)
              ? surveyData.surveyData.mission_focus
              : [],
            strength_areas: Array.isArray(surveyData.surveyData?.strength_areas)
              ? surveyData.surveyData.strength_areas
              : [],
            experience_summary: surveyData.surveyData?.experience_summary,
            learning_preference: surveyData.surveyData?.learning_preference,
            skills: [],
            profile_image: userData.user.profile_image || null,
            interview_availability: surveyData.surveyData?.interview_availability || null,
            logistics_preferences: surveyData.surveyData?.logistics_preferences || null,
          });

          // Get verification status from localStorage (frontend-only)
          // In a real scenario, this would come from the backend
          try {
            // Note: This reads from the current user's localStorage, not the candidate's
            // In a real implementation, this would be fetched from the backend
            const currentUserData = localStorage.getItem('velric_user');
            if (currentUserData) {
              const parsed = JSON.parse(currentUserData);
              // For demo purposes, check if viewing own profile or use candidateId to determine
              // Since we can't access other users' localStorage, we'll use a mock approach
              // In production, this would come from the API response
              const candidateUserId = userData.user?.id || userData.id;
              const viewerUserId = parsed.id;
              
              // If viewing own profile, use actual localStorage data
              if (candidateUserId === viewerUserId && parsed.verificationStatus) {
                setVerificationStatus(parsed.verificationStatus);
              } else {
                // For other candidates, we'd normally fetch from backend
                // For frontend-only demo, we'll leave as null or use mock data
                setVerificationStatus(null);
              }
            }
          } catch (error) {
            console.error('Error reading verification status:', error);
          }
        }
      } catch (error) {
        console.error("Error fetching candidate profile:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [isOpen, candidateId, candidateName, candidateEmail]);

  if (!isOpen) return null;

  const getScoreColor = (score: number) => {
    if (score >= 90) return "from-green-500 to-emerald-600";
    if (score >= 75) return "from-purple-500 to-purple-600";
    if (score >= 60) return "from-blue-500 to-blue-600";
    return "from-gray-500 to-gray-600";
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 90) return "bg-green-500/10 border-green-500/20";
    if (score >= 75) return "bg-purple-500/10 border-purple-500/20";
    if (score >= 60) return "bg-blue-500/10 border-blue-500/20";
    return "bg-gray-500/10 border-gray-500/20";
  };

  const getScoreRating = (score: number) => {
    if (score >= 90) return "Exceptional";
    if (score >= 75) return "Strong";
    if (score >= 60) return "Good";
    return "Developing";
  };

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100]"
            />

            {/* Modal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", duration: 0.5 }}
              className="fixed inset-0 z-[101] flex items-center justify-center p-4 pointer-events-none"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="relative w-full max-w-5xl mx-4 sm:mx-auto max-h-[92vh] overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#0D0D0D] via-purple-950/5 to-[#0D0D0D] pointer-events-auto shadow-2xl"
              >
                {/* Subtle Background Gradient Orbs */}
                <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/5 rounded-full blur-[120px] pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-500/5 rounded-full blur-[100px] pointer-events-none" />

                {/* Header */}
                <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0D0D0D]/95 backdrop-blur-xl">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-400" />
                    <h2 className="text-xl font-semibold text-white">Candidate Profile</h2>
                  </div>
                  <button
                    onClick={onClose}
                    className="text-gray-400 hover:text-white transition-colors shrink-0 p-2 rounded-lg hover:bg-white/5"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Content */}
                <div className="overflow-y-auto max-h-[calc(92vh-80px)] p-6 relative z-10">
                  {isLoading ? (
                    <div className="flex items-center justify-center py-32">
                      <div className="relative">
                        <div className="w-12 h-12 border-3 border-purple-600/30 border-t-purple-500 rounded-full animate-spin"></div>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Sparkles className="w-5 h-5 text-purple-400 animate-pulse" />
                        </div>
                      </div>
                    </div>
                  ) : profile ? (
                    <div className="space-y-6">
                      {/* Hero Section - Profile Header */}
                      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-purple-500/10 via-transparent to-blue-500/5 p-8">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 rounded-full blur-[80px]" />

                        <div className="relative flex flex-col md:flex-row items-start md:items-center gap-6">
                          {/* Profile Image */}
                          <motion.div
                            whileHover={{ scale: 1.05 }}
                            className="relative"
                          >
                            <div className="relative w-24 h-24 rounded-2xl bg-gradient-to-br from-purple-600/30 to-blue-600/30 p-1 shadow-lg shadow-purple-500/20">
                              <div className="w-full h-full rounded-xl bg-[#0D0D0D] flex items-center justify-center overflow-hidden">
                                {profile.profile_image ? (
                                  <img
                                    src={profile.profile_image}
                                    alt={profile.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <User className="w-12 h-12 text-purple-400" />
                                )}
                              </div>
                            </div>
                            {/* Status Badge */}
                            <div className="absolute -bottom-2 -right-2 px-2 py-1 rounded-full bg-green-500/20 border border-green-500/30 backdrop-blur-sm">
                              <span className="text-[10px] font-semibold text-green-400">Active</span>
                            </div>
                          </motion.div>

                          {/* Info */}
                          <div className="flex-1">
                            <h3 className="text-2xl font-bold text-white mb-2 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
                              {profile.name}
                            </h3>
                            <div className="flex flex-wrap gap-3 mb-3">
                              {profile.email && (
                                <a
                                  href={`mailto:${profile.email}`}
                                  className="flex items-center gap-2 text-sm text-gray-400 hover:text-purple-400 transition-colors group"
                                >
                                  <Mail className="w-4 h-4 group-hover:scale-110 transition-transform" />
                                  <span>{profile.email}</span>
                                </a>
                              )}
                              {profile.location && (
                                <div className="flex items-center gap-2 text-sm text-gray-400">
                                  <MapPin className="w-4 h-4" />
                                  {profile.location}
                                </div>
                              )}
                            </div>

                            {/* Quick Stats */}
                            <div className="flex flex-wrap gap-2">
                              {profile.domain && (
                                <span className="px-3 py-1.5 rounded-lg text-xs font-medium bg-purple-500/10 text-purple-300 border border-purple-500/20">
                                  {profile.domain}
                                </span>
                              )}
                              {profile.industry && (
                                <span className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/10 text-blue-300 border border-blue-500/20">
                                  {profile.industry}
                                </span>
                              )}
                              {profile.missionsCompleted !== undefined && profile.missionsCompleted > 0 && (
                                <span className="px-3 py-1.5 rounded-lg text-xs font-medium bg-green-500/10 text-green-300 border border-green-500/20 flex items-center gap-1">
                                  <Target className="w-3 h-3" />
                                  {profile.missionsCompleted} Missions
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Velric Score Card */}
                      <motion.div
                        whileHover={{ scale: 1.01 }}
                        className={`relative overflow-hidden rounded-2xl border p-6 ${getScoreBgColor(profile.velricScore)} backdrop-blur-sm`}
                      >
                        <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br ${getScoreColor(profile.velricScore)} opacity-5 rounded-full blur-3xl" />

                        <div className="relative flex items-center justify-between mb-6">
                          <div>
                            <div className="flex items-center gap-2 mb-2">
                              <p className="text-sm font-medium text-gray-300">Velric Score</p>
                            </div>
                            <div className="flex items-end gap-3">
                              <p className={`text-5xl font-bold bg-gradient-to-r ${getScoreColor(profile.velricScore)} bg-clip-text text-transparent`}>
                                {profile.velricScore.toFixed(1)}
                              </p>
                              <span className="text-base text-gray-400 mb-2">/ 10</span>
                            </div>
                            <p className="text-xs text-gray-400 mt-1">{getScoreRating(profile.velricScore)} Candidate</p>
                          </div>

                        </div>

                        {/* View Analytics Button */}
                        <button
                          onClick={() => setIsAnalyticsModalOpen(true)}
                          disabled={!can("candidates", "viewScores")}
                          title={!can("candidates", "viewScores") ? "You don't have permission to view candidate scores" : ""}
                          className={`w-full px-4 py-3 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-2 shadow-lg hover:scale-[1.02] group ${
                            can("candidates", "viewScores")
                              ? "bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-500 hover:to-purple-600 shadow-purple-500/20 hover:shadow-purple-500/30 cursor-pointer"
                              : "bg-gray-600/30 text-gray-400 cursor-not-allowed opacity-60"
                          }`}
                        >
                          <BarChart3 className={`w-4 h-4 transition-transform ${can("candidates", "viewScores") ? "group-hover:scale-110" : ""}`} />
                          <span>View Detailed Analytics</span>
                        </button>
                      </motion.div>

                      {/* Two Column Layout */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Interview Availability */}
                        {profile.interview_availability && (
                          <motion.div
                            whileHover={{ scale: 1.01 }}
                            className="p-6 rounded-2xl bg-gradient-to-br from-white/5 to-transparent border border-white/10 backdrop-blur-sm"
                          >
                            <div className="flex items-center gap-2 mb-4">
                              <div className="p-2 rounded-lg bg-purple-500/10">
                                <Calendar className="w-4 h-4 text-purple-400" />
                              </div>
                              <h3 className="text-base font-semibold text-white">Interview Availability</h3>
                            </div>

                            {profile.interview_availability.timezone && (
                              <div className="mb-4 p-3 rounded-lg bg-white/5 border border-white/5">
                                <p className="text-xs text-gray-400 mb-1">Timezone</p>
                                <div className="flex items-center gap-2">
                                  <Clock className="w-3 h-3 text-purple-400" />
                                  <p className="text-sm font-medium text-white">{profile.interview_availability.timezone}</p>
                                </div>
                              </div>
                            )}

                            {profile.interview_availability.timeSlots &&
                             profile.interview_availability.timeSlots.length > 0 && (
                              <div>
                                <p className="text-xs text-gray-400 mb-2">Available Slots</p>
                                <div className="space-y-2">
                                  {profile.interview_availability.timeSlots.map((slot, idx) => (
                                    <div
                                      key={idx}
                                      className="p-3 rounded-lg bg-gradient-to-r from-purple-500/5 to-transparent border border-purple-500/10 hover:border-purple-500/20 transition-colors"
                                    >
                                      <div className="flex items-center justify-between">
                                        <span className="text-sm font-medium text-white capitalize">
                                          {slot.day}
                                        </span>
                                        <span className="text-xs text-purple-400 font-mono">
                                          {slot.startTime} - {slot.endTime}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                            {(!profile.interview_availability.timeSlots ||
                              profile.interview_availability.timeSlots.length === 0) && (
                              <p className="text-sm text-gray-400">No specific time slots provided</p>
                            )}
                          </motion.div>
                        )}
                      </div>

                      {/* Education */}
                      {profile.education_level && (
                        <motion.div
                          whileHover={{ scale: 1.01 }}
                          className="p-5 rounded-2xl bg-gradient-to-br from-white/5 to-transparent border border-white/10"
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-purple-500/10">
                              <GraduationCap className="w-4 h-4 text-purple-400" />
                            </div>
                            <div>
                              <p className="text-xs text-gray-400">Education Level</p>
                              <p className="text-sm font-medium text-white">{profile.education_level}</p>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {/* Mission Focus */}
                      {profile.mission_focus && profile.mission_focus.length > 0 && (
                        <motion.div
                          whileHover={{ scale: 1.01 }}
                          className="p-5 rounded-2xl bg-gradient-to-br from-purple-500/5 to-transparent border border-purple-500/20"
                        >
                          <div className="flex items-center gap-2 mb-3">
                            <div className="p-2 rounded-lg bg-purple-500/10">
                              <Code className="w-4 h-4 text-purple-400" />
                            </div>
                            <p className="text-sm font-semibold text-white">Mission Focus</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {profile.mission_focus.map((focus, idx) => (
                              <motion.span
                                key={idx}
                                whileHover={{ scale: 1.05 }}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-purple-500/30 bg-gradient-to-r from-purple-500/10 to-purple-600/5 text-purple-300 hover:border-purple-500/50 transition-colors cursor-default"
                              >
                                {focus}
                              </motion.span>
                            ))}
                          </div>
                        </motion.div>
                      )}

                      {/* Strength Areas */}
                      {profile.strength_areas && profile.strength_areas.length > 0 && (
                        <motion.div
                          whileHover={{ scale: 1.01 }}
                          className="p-5 rounded-2xl bg-gradient-to-br from-green-500/5 to-transparent border border-green-500/20"
                        >
                          <div className="flex items-center gap-2 mb-3">
                            <div className="p-2 rounded-lg bg-green-500/10">
                              <Briefcase className="w-4 h-4 text-green-400" />
                            </div>
                            <p className="text-sm font-semibold text-white">Strength Areas</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {profile.strength_areas.map((area, idx) => (
                              <motion.span
                                key={idx}
                                whileHover={{ scale: 1.05 }}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-green-500/30 bg-gradient-to-r from-green-500/10 to-green-600/5 text-green-300 hover:border-green-500/50 transition-colors cursor-default"
                              >
                                {area}
                              </motion.span>
                            ))}
                          </div>
                        </motion.div>
                      )}

                      {/* Experience Summary */}
                      {profile.experience_summary && (
                        <motion.div
                          whileHover={{ scale: 1.01 }}
                          className="p-5 rounded-2xl bg-gradient-to-br from-white/5 to-transparent border border-white/10"
                        >
                          <p className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                            <Briefcase className="w-4 h-4 text-gray-400" />
                            Experience Summary
                          </p>
                          <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">{profile.experience_summary}</p>
                        </motion.div>
                      )}

                      {/* Learning Preference */}
                      {profile.learning_preference && (
                        <motion.div
                          whileHover={{ scale: 1.01 }}
                          className="p-5 rounded-2xl bg-gradient-to-br from-white/5 to-transparent border border-white/10"
                        >
                          <p className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                            <GraduationCap className="w-4 h-4 text-gray-400" />
                            Learning Preference
                          </p>
                          <p className="text-sm text-gray-300">{profile.learning_preference}</p>
                        </motion.div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-32 text-gray-400">
                      <p>Failed to load candidate profile</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Analytics Modal */}
      {isAnalyticsModalOpen && (
        <CandidateAnalyticsModal
          isOpen={isAnalyticsModalOpen}
          onClose={() => setIsAnalyticsModalOpen(false)}
          candidateId={candidateId}
          candidateName={profile?.name || candidateName}
        />
      )}
    </>
  );
}
