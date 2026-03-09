import Head from "next/head";
import { useState, useEffect, ReactElement } from "react";
import { useRouter } from "next/router";
import { motion } from "framer-motion";
import DashboardLayout from "@/components/layouts/DashboardLayout";
import RecruiterDashboardLayout from "@/components/layouts/RecruiterDashboardLayout";
import { ProtectedDashboardRoute } from "../../components/auth/ProtectedRoute";
import { api } from "@/utils/apiClient";
import { NextPageWithLayout } from "../_app";
import {
  Calendar,
  User,
  Building2,
  Briefcase,
  GraduationCap,
  Target,
  Zap,
  BookOpen,
  Globe,
  Link as LinkIcon,
  ExternalLink,
  Mail,
  MapPin,
  Download,
  ArrowLeft,
  StickyNote,
  Plus,
  Pencil,
  Eye,
  Lock
} from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import ScheduleInterviewFormModal from "@/components/recruiter/ScheduleInterviewFormModal";
import JobPostingSelector from "@/components/recruiter/JobPostingSelector";
import { ProfileDisplay } from "@/components/profile/ProfileDisplay";
import { downloadProfilePDF } from "@/lib/profile/pdfGenerator";
import { useSnackbar } from "@/hooks/useSnackbar";

function ViewProfileContent() {
  const router = useRouter();
  const { userId } = router.query;
  const [profileData, setProfileData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isRecruiter, setIsRecruiter] = useState(false);
  const { can } = usePermissions();
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [missionsData, setMissionsData] = useState<any>(null);
  const [candidateNotes, setCandidateNotes] = useState<any[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [addNoteModalOpen, setAddNoteModalOpen] = useState(false);
  const [editNoteModal, setEditNoteModal] = useState<{
    id: string;
    job_posting_id: string;
    job_title: string;
    content: string;
  } | null>(null);
  const [viewNoteModal, setViewNoteModal] = useState<{
    recruiter_name: string;
    job_title: string;
    content: string;
  } | null>(null);
  const [noteFormJobId, setNoteFormJobId] = useState<string>("");
  const [noteFormContent, setNoteFormContent] = useState("");
  const [noteFormSaving, setNoteFormSaving] = useState(false);
  const { showSnackbar } = useSnackbar();

  // Function to handle back navigation with page reset
  const handleBackNavigation = () => {
    const returnUrl = router.query.returnUrl as string;

    if (returnUrl) {
      // Decode the URL (in case it was encoded)
      try {
        const decodedUrl = decodeURIComponent(returnUrl);
        // Reset to page 1 to show all candidates in sequence (1, 2, 3, ...)
        const url = new URL(decodedUrl, window.location.origin);
        url.searchParams.delete('page'); // Remove page parameter to default to page 1
        router.push(url.pathname + url.search);
      } catch (e) {
        // If decoding fails, go to candidates page
        router.push('/recruiter/candidates');
      }
    } else {
      // No return URL, go to candidates page without state
      router.push('/recruiter/candidates');
    }
  };

  // Handle browser back button (popstate event)
  useEffect(() => {
    const handlePopState = () => {
      handleBackNavigation();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [router]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!userId || typeof userId !== 'string') return;

      try {
        setLoading(true);

        // Get current user to check role
        const currentUserResponse = await api.get('/api/user');
        setCurrentUser(currentUserResponse.data.user);
        setIsRecruiter(currentUserResponse.data.user.role === 'recruiter');

        // Record the view if viewing someone else's profile
        const currentUser = currentUserResponse.data.user;
        if (currentUser && currentUser.id !== userId) {
          try {
            await api.post("/api/user/view-profile", {
              candidateId: userId,
              recruiterId: currentUser.id,
            });
          } catch (err) {
            console.error('Failed to record profile view:', err);
            // Don't block profile loading if view recording fails
          }
        }

        // Fetch the profile data for the user being viewed
        const profileResponse = await api.get(`/api/user/${userId}/profile`);
        const interviewsResponse = await api.get(`/api/user/${userId}/interview-requests`);

        // Fetch missions data (don't block profile display if it fails)
        try {
          const missionsResponse = await api.get(`/api/user/${userId}/missions`);
          if (missionsResponse.data && missionsResponse.data.success) {
            setMissionsData(missionsResponse.data);
          } else {
            console.error('Missions API returned error:', missionsResponse.data?.error);
            console.error('Full error response:', missionsResponse.data);
          }
        } catch (error) {
          console.error('Failed to fetch missions:', error);
        }

        const userData = profileResponse.data.user;
        const surveyData = profileResponse.data.survey;

        if (!userData) {
          console.error('User data is missing from profile response', {
            responseData: profileResponse.data,
            userId,
            fullResponse: profileResponse
          });
          router.push('/recruiter/candidates');
          return;
        }

        setProfileData({
          ...userData,
          surveyData: surveyData,
          // Merge survey fields into user object for ProfileDisplay component
          education_level: surveyData?.education_level || userData?.education_level,
          industry: surveyData?.industry || userData?.industry,
          experience_summary: surveyData?.experience_summary || userData?.experience_summary,
          portfolio: surveyData?.portfolio || userData?.portfolio,
          mission_focus: surveyData?.mission_focus || userData?.mission_focus,
          strength_areas: surveyData?.strength_areas || userData?.strength_areas,
          learning_preference: surveyData?.learning_preference || userData?.learning_preference,
          velricStats: profileResponse.data.velricStats,
          stats: profileResponse.data.stats,
          interviews: interviewsResponse.data.interviewRequests || []
        });
      } catch (error) {
        console.error('Failed to fetch profile:', error);
        router.push('/recruiter/candidates'); // Redirect on error
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [userId, router]);

  const fetchCandidateNotes = async () => {
    if (!userId || typeof userId !== "string" || !isRecruiter) return;
    setLoadingNotes(true);
    try {
      const res = await api.get(
        `/api/recruiter/candidate-notes?candidateId=${encodeURIComponent(userId)}`
      );
      const data = res?.data ?? res;
      if (data?.success && Array.isArray(data.notes)) {
        setCandidateNotes(data.notes);
      }
    } catch (e) {
      console.error("Failed to fetch candidate notes:", e);
    } finally {
      setLoadingNotes(false);
    }
  };

  useEffect(() => {
    if (isRecruiter && userId && typeof userId === "string") {
      fetchCandidateNotes();
    }
  }, [isRecruiter, userId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
        <span className="text-white ml-3">Loading profile...</span>
      </div>
    );
  }

  if (!profileData) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center">
        <div className="text-center">
          <User className="w-16 h-16 text-gray-600 mx-auto mb-4" />
          <p className="text-white text-lg">Profile not found</p>
          <button
            onClick={() => router.push('/recruiter/candidates')}
            className="mt-4 text-purple-400 hover:text-purple-300"
          >
            ← Back to candidates
          </button>
        </div>
      </div>
    );
  }

  const user = profileData;
  const surveyData = profileData.surveyData;
  const velricStats = profileData.velricStats || { averageVelricScore: 0, missionsCompleted: 0 };
  const stats = profileData.stats || { profileViews: 0, profileComplete: false };
  const displayInterviews = profileData.interviews || [];

  // Schedule eligibility (same logic as candidates page / batch-status API)
  const pendingRequestsFromRecruiter = (displayInterviews as any[]).filter(
    (i) =>
      i.recruiter_id === currentUser?.id &&
      ["pending", "accepted", "scheduled", "in-progress", "awaiting-feedback"].includes(i.status)
  );
  const missionsCompleted = velricStats.missionsCompleted ?? 0;
  const velricScore = velricStats.averageVelricScore ?? 0;
  let canSchedule = true;
  let scheduleDisabledReason: string | undefined;
  if (pendingRequestsFromRecruiter.length > 0) {
    canSchedule = false;
    scheduleDisabledReason = `You have ${pendingRequestsFromRecruiter.length} pending interview request(s) with this candidate`;
  } else if (missionsCompleted === 0) {
    canSchedule = false;
    scheduleDisabledReason = "Candidate has not completed any missions yet";
  } else if (velricScore === 0) {
    canSchedule = false;
    scheduleDisabledReason = "Candidate has 0 Velric score. They need to complete missions to get a score.";
  }

  // Calculate interview stats
  const completedInterviewsCount = displayInterviews.filter((i: any) =>
    i.interview_status === 'completed' || i.status === 'completed'
  ).length;

  const ongoingInterviewsCount = displayInterviews.filter((i: any) =>
    (i.status === 'accepted' || i.status === 'scheduled') && i.interview_status !== 'completed'
  ).length;

  // Parse array values
  const parseArrayValue = (value: any): string[] => {
    if (!value) return [];
    if (Array.isArray(value)) {
      return value.map((item: any) =>
        typeof item === 'string' ? item : item?.name || item?.value || ''
      ).filter(Boolean);
    }
    return [String(value)];
  };

  const displaySkills = parseArrayValue(user.tools_skills);
  const displayMissionFocus = parseArrayValue(user.mission_focus || surveyData?.mission_focus);
  const displayStrengthAreas = parseArrayValue(user.strength_areas || surveyData?.strength_areas);

  // Handle PDF download
  const handleDownloadPDF = async () => {
    if (!profileData) return;
    
    try {
      setIsGeneratingPDF(true);
      downloadProfilePDF({
        user: user,
        velricStats: velricStats,
        stats: stats,
        interviews: displayInterviews,
        surveyData: surveyData
      }, user.name || 'candidate');
    } catch (error) {
      console.error('Failed to generate PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  return (
    <>
      <Head>
        <title>{user.name} - Velric Profile</title>
      </Head>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="min-h-screen text-white pb-12"
      >
        <div className=" px-4 sm:px-6 lg:px-8 pt-8">

          {/* Back Button */}
          <div className="flex items-center gap-4 mb-6">
            <button
              onClick={handleBackNavigation}
              className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors group"
            >
              <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
              <span className="font-medium">Back to Candidates</span>
            </button>
          </div>

          {/* Recruiter Actions Bar (only show for recruiters) */}
          {/* {isRecruiter && ( */}
            <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-purple-500/10 border border-purple-500/30 rounded-xl p-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Viewing Candidate Profile</h2>
                <p className="text-sm text-gray-400">You can schedule an interview with this candidate</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleDownloadPDF}
                  disabled={isGeneratingPDF}
                  className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-6 py-3 rounded-xl font-medium transition-all whitespace-nowrap border border-white/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="w-5 h-5" />
                  {isGeneratingPDF ? 'Generating PDF...' : 'Download PDF'}
                </button>
                <button
                  onClick={() => {
                    if (!can("interviews", "schedule")) {
                      showSnackbar("You don't have permission to schedule interviews", "error");
                      return;
                    }
                    if (!canSchedule) {
                      showSnackbar(scheduleDisabledReason || "Cannot schedule interview", "error");
                      return;
                    }
                    setIsScheduleModalOpen(true);
                  }}
                  disabled={!canSchedule || !can("interviews", "schedule")}
                  title={!can("interviews", "schedule") ? "You don't have permission to schedule interviews" : scheduleDisabledReason}
                  className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                    (canSchedule && can("interviews", "schedule"))
                      ? "bg-purple-600 hover:bg-purple-700 text-white"
                      : "bg-gray-600/50 text-gray-400 cursor-not-allowed"
                  }`}
                >
                  <Calendar className="w-5 h-5" />
                  Schedule Interview
                </button>
              </div>
            </div>
          {/* )} */}


          <ProfileDisplay
            user={user}
            surveyData={surveyData}
            velricStats={velricStats}
            stats={stats}
            interviews={displayInterviews}
            missions={missionsData}
            isOwnProfile={false}
            isRecruiterView={isRecruiter}
            router={router}
            canScheduleInterview={canSchedule && can("interviews", "schedule")}
            scheduleDisabledReason={!can("interviews", "schedule") ? "You don't have permission to schedule interviews" : scheduleDisabledReason}
            onScheduleInterview={() => {
              if (!can("interviews", "schedule")) {
                showSnackbar("You don't have permission to schedule interviews", "error");
                return;
              }
              if (!canSchedule) {
                showSnackbar(scheduleDisabledReason || "Cannot schedule interview", "error");
                return;
              }
              setIsScheduleModalOpen(true);
            }}
          />

          {/* Recruiter notes table (only for recruiters) */}
          {isRecruiter && (
            <div className="mt-8 bg-[#1C1C1E] border border-white/10 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                  <StickyNote className="w-5 h-5 text-purple-400" />
                  Recruiter notes
                </h2>
                <button
                  type="button"
                  disabled={!can("candidates", "addNotes")}
                  title={!can("candidates", "addNotes") ? "You don't have permission to add notes" : ""}
                  onClick={() => {
                    setNoteFormJobId("");
                    setNoteFormContent("");
                    setEditNoteModal(null);
                    setAddNoteModalOpen(true);
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-purple-600"
                >
                  <Plus className="w-4 h-4" />
                  Add note
                </button>
              </div>
              {loadingNotes ? (
                <div className="py-8 text-center text-gray-400">Loading notes...</div>
              ) : candidateNotes.length === 0 ? (
                <p className="text-gray-400 py-6">No notes yet. Add feedback for a hiring role above.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-white/10">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-white/10">
                        <TableHead className="text-gray-400">Hiring role</TableHead>
                        <TableHead className="text-gray-400">Note</TableHead>
                        <TableHead className="text-gray-400">Date</TableHead>
                        <TableHead className="text-gray-400 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {candidateNotes.map((note: any) => (
                        <TableRow key={note.id} className="border-white/10">
                          <TableCell className="text-white font-medium">
                            {note.job_posting?.job_title ?? "-"}
                          </TableCell>
                          <TableCell className="text-gray-300 max-w-xs truncate">
                              {note.content}
                            </TableCell>
                            <TableCell className="text-gray-400 text-sm">
                              {note.updated_at
                                ? new Date(note.updated_at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short', hour12: true })
                                : new Date(note.created_at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short', hour12: true })}
                            </TableCell>
                            <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setViewNoteModal({
                                    recruiter_name: note.recruiter_name ?? "Recruiter",
                                    job_title: note.job_posting?.job_title ?? "-",
                                    content: note.content,
                                  })
                                }
                                className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                                title="View note"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {note.recruiter_id === currentUser?.id && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditNoteModal({
                                      id: note.id,
                                      job_posting_id: note.job_posting_id,
                                      job_title: note.job_posting?.job_title ?? "",
                                      content: note.content,
                                    });
                                    setNoteFormJobId(note.job_posting_id);
                                    setNoteFormContent(note.content);
                                    setAddNoteModalOpen(false);
                                  }}
                                  className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                                  title="Edit note"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>

      {/* Add / Edit note modal */}
      {(addNoteModalOpen || editNoteModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70" onClick={() => { setAddNoteModalOpen(false); setEditNoteModal(null); }} />
          <div className="relative bg-[#1C1C1E] border border-white/20 rounded-2xl p-6 w-full max-w-lg shadow-xl">
            <h3 className="text-lg font-semibold text-white mb-4">
              {editNoteModal ? "Edit note" : "Add note"}
            </h3>
            <div className="space-y-4">
              <JobPostingSelector
                value={noteFormJobId || null}
                onChange={(id) => setNoteFormJobId(id)}
                label="Hiring role"
                placeholder="Select a hiring role"
              />
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Note (feedback)</label>
                <textarea
                  value={noteFormContent}
                  onChange={(e) => setNoteFormContent(e.target.value)}
                  placeholder="Add your feedback for this candidate..."
                  rows={4}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:border-purple-500/50 focus:outline-none resize-y"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => { setAddNoteModalOpen(false); setEditNoteModal(null); }}
                className="px-4 py-2 rounded-xl border border-white/20 text-gray-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!noteFormJobId.trim() || !noteFormContent.trim() || noteFormSaving || !can("candidates", "addNotes")}
                onClick={async () => {
                  if (!userId || typeof userId !== "string") return;
                  if (!can("candidates", "addNotes")) {
                    showSnackbar("You don't have permission to add notes", "error");
                    return;
                  }
                  setNoteFormSaving(true);
                  try {
                    if (editNoteModal) {
                      await api.patch("/api/recruiter/candidate-notes", {
                        id: editNoteModal.id,
                        content: noteFormContent.trim(),
                        jobPostingId: noteFormJobId.trim() || undefined,
                      });
                      showSnackbar("Note updated", "success");
                    } else {
                      await api.post("/api/recruiter/candidate-notes", {
                        candidateId: userId,
                        jobPostingId: noteFormJobId.trim(),
                        content: noteFormContent.trim(),
                      });
                      showSnackbar("Note added", "success");
                    }
                    setAddNoteModalOpen(false);
                    setEditNoteModal(null);
                    setNoteFormJobId("");
                    setNoteFormContent("");
                    await fetchCandidateNotes();
                  } catch (e: any) {
                    showSnackbar(e?.message || "Failed to save note", "error");
                  } finally {
                    setNoteFormSaving(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {noteFormSaving ? "Saving..." : editNoteModal ? "Update" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View note modal */}
      {viewNoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70" onClick={() => setViewNoteModal(null)} />
          <div className="relative bg-[#1C1C1E] border border-white/20 rounded-2xl p-6 w-full max-w-lg shadow-xl">
            <h3 className="text-lg font-semibold text-white mb-4">Note</h3>
            <div className="space-y-3 text-sm">
              <p><span className="text-gray-400">Recruiter:</span> <span className="text-white">{viewNoteModal.recruiter_name}</span></p>
              <p><span className="text-gray-400">Hiring role:</span> <span className="text-white">{viewNoteModal.job_title}</span></p>
              <div>
                <span className="text-gray-400 block mb-1">Note:</span>
                <p className="text-white bg-white/5 rounded-lg p-3 border border-white/10 whitespace-pre-wrap">{viewNoteModal.content}</p>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setViewNoteModal(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Interview Modal */}
      {isScheduleModalOpen && (
        <ScheduleInterviewFormModal
          isOpen={isScheduleModalOpen}
          onClose={() => setIsScheduleModalOpen(false)}
          candidateId={userId as string}
          candidateName={user.name}
          candidateEmail={user.email}
        />
      )}
    </>
  );
}

const ViewProfilePage: NextPageWithLayout = ViewProfileContent;

ViewProfilePage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <RecruiterDashboardLayout activeTab="candidates">
        {page}
      </RecruiterDashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default ViewProfilePage;
