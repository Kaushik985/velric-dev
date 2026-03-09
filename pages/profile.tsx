import Head from "next/head";
import { useState, useEffect, ReactElement } from "react";
import { useRouter } from "next/router";
import { motion } from "framer-motion";
import DashboardLayout from "@/components/layouts/DashboardLayout";
import { ProtectedDashboardRoute } from "../components/auth/ProtectedRoute";
import {
  CheckCircle,
  Briefcase,
  Building2,
  Globe,
  ChevronDown,
  Edit2,
  Plus,
  GraduationCap,
  Link as LinkIcon,
  Target,
  Zap,
  BookOpen,
  User,
  Sparkles,
  ExternalLink,
  X,
  ShieldCheck
} from "lucide-react";
import { api } from "@/utils/apiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { createClient } from "@supabase/supabase-js";
import { NextPageWithLayout } from "./_app";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ProfileDisplay } from "@/components/profile/ProfileDisplay";
import ProfileCard from "@/components/ProfileCard";
import SurveyData from "@/components/SurveyData";

// --- Components ---
import { getPooledAnonClient } from '@/lib/pooledAnonClient';

function ProfileContent() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { userId: viewingUserId } = router.query;
  const supabase = getPooledAnonClient();

  const [loggedInUser, setLoggedInUser] = useState<any>(null);
  const [profileData, setProfileData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOwnProfile, setIsOwnProfile] = useState(true);
  const [isRecruiterView, setIsRecruiterView] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [profileImage, setProfileImage] = useState<File | null>(null);
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // Initialize logged-in user from localStorage
  useEffect(() => {
    const userDataStr = localStorage.getItem('velric_user');
    if (userDataStr) {
      try {
        const user = JSON.parse(userDataStr);
        setLoggedInUser(user);

        // Determine viewing mode
        if (router.isReady) {
          setIsOwnProfile(!viewingUserId || viewingUserId === user.id);
          setIsRecruiterView(!!viewingUserId && user.role === 'recruiter');
        }
      } catch (err) {
        console.error('Error parsing user data:', err);
      }
    }
  }, [viewingUserId, router.isReady]);

  // Fetch profile data (user API etc.). Called on initial load and after successful profile update only.
  const fetchProfileData = async () => {
    setIsLoading(true);
    try {
      const [userResponse, surveyResponse, velricStatsResponse, quickStatsResponse, interviewsResponse] = await Promise.all([
        api.get('/api/user'),
        api.get('/api/survey'),
        api.get('/api/user/velric-stats'),
        api.get('/api/user/quick-stats'),
        api.get('/api/user/interview-requests')
      ]);

      const userData = userResponse.data?.user || userResponse.data;
      const surveyData = surveyResponse.data?.surveyData;
      const velricStats = velricStatsResponse.data?.stats || {
        averageVelricScore: 0,
        missionsCompleted: 0
      };
      const stats = quickStatsResponse.data?.stats;
      const interviews = interviewsResponse.data?.interviewRequests || [];

      const completedInterviewsCount = interviews.filter((i: any) =>
        i.interview_status === 'completed' || i.status === 'completed'
      ).length;

      const ongoingInterviewsCount = interviews.filter((i: any) =>
        (i.status === 'accepted' || i.status === 'scheduled') && i.interview_status !== 'completed'
      ).length;

      const combined = {
        ...userData,
        surveyData,
        education_level: surveyData?.education_level,
        industry: surveyData?.industry,
        experience_summary: surveyData?.experience_summary,
        portfolio: surveyData?.portfolio,
        mission_focus: surveyData?.mission_focus,
        strength_areas: surveyData?.strength_areas,
        learning_preference: surveyData?.learning_preference,
        is_dev: surveyData?.is_dev,
        interviews: interviews,
        interviewStats: {
          total: interviews.length,
          completed: completedInterviewsCount,
          ongoing: ongoingInterviewsCount
        },
        stats: {
          averageVelricScore: velricStats.averageVelricScore,
          missionsCompleted: velricStats.missionsCompleted,
          profileViews: stats?.profileViews?.count || 0
        }
      };
      setProfileData(combined);
      setUserData({ ...userData, avatar: userData?.profile_image ?? userData?.avatar });

      // Sync profile_image to localStorage so navbar and other components show updated avatar
      try {
        const stored = localStorage.getItem('velric_user');
        if (stored && userData?.profile_image !== undefined) {
          const parsed = JSON.parse(stored);
          parsed.profile_image = userData.profile_image;
          localStorage.setItem('velric_user', JSON.stringify(parsed));
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('velric_user_updated'));
          }
        }
      } catch (e) {
        // ignore
      }
    } catch (err) {
      console.error('Error fetching profile:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Load profile once when page is ready and user is set
  useEffect(() => {
    if (!router.isReady || !loggedInUser) return;
    fetchProfileData();
  }, [loggedInUser, router.isReady]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      showSnackbar('Image size must be less than 5MB', 'error');
      return;
    }

    setProfileImage(file);
    
    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setProfileImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setProfileImage(null);
    // Reset preview to current profile image or null
    const currentAvatar = (userData?.avatar || userData?.profile_image || profileData?.profile_image || profileData?.avatar) &&
      (userData?.avatar || userData?.profile_image || profileData?.profile_image || profileData?.avatar) !== "/assets/default-avatar.png"
      ? (userData?.avatar || userData?.profile_image || profileData?.profile_image || profileData?.avatar)
      : null;
    setProfileImagePreview(currentAvatar);
  };

  const handleEditSurveyClick = async () => {
    try {
      // Check if user has any in_progress missions from both V1 and V2 tables
      const response = await api.get<{ hasInProgress: boolean; mission?: any }>('/api/user/check-in-progress');
      
      console.log('Check in-progress response:', response);

      // Extract hasInProgress from response data
      const hasInProgress = response.data?.hasInProgress ?? false;

      if (hasInProgress) {
        console.log('Found in_progress mission:', response.data?.mission);
        showSnackbar('Cannot edit survey. Please complete the in-progress mission first.', 'error');
        return;
      }

      // No in-progress missions, proceed to survey with edit mode flag
      console.log('No in-progress missions found, proceeding to survey in edit mode');
      router.push('/onboard/survey?mode=edit');
    } catch (err: any) {
      console.error('Error checking mission status:', err);
      // Don't allow navigation on error to avoid blocking user from discovering in-progress missions
      showSnackbar('Unable to verify mission status. Please try again.', 'error');
    }
  };

  const handleImageUpload = async () => {
    if (!profileImage) return;

    try {
      setIsUploadingImage(true);
      const fileName = `profile_${Date.now()}_${profileImage.name}`;
      
      const { data, error } = await supabase.storage
        .from("portfolio_uploads")
        .upload(fileName, profileImage, {
          upsert: false,
          contentType: profileImage.type,
        });

      if (error) {
        showSnackbar("Failed to upload image. Please try again.", "error");
        return null;
      }

      const { data: urlData } = supabase.storage
        .from("portfolio_uploads")
        .getPublicUrl(fileName);

      // Update user profile image
      const userDataStr = localStorage.getItem('velric_user');
      if (!userDataStr) {
        showSnackbar('User not authenticated. Please log in again.', "error");
        return null;
      }

      const localUser = JSON.parse(userDataStr);
      const userId = localUser.id;

      const response = await api.post('/api/user/upload-avatar', {
        userId,
        imageUrl: urlData.publicUrl,
      });

      if (!response.success) {
        const errorMessage = response.error || 'Failed to update profile image';
        showSnackbar(errorMessage, "error");
        return null;
      }

      showSnackbar("Profile picture updated", "success");
      setProfileImage(null);
      // Refetch profile so user API is called after successful update
      await fetchProfileData();
    } catch (error: any) {
      console.error('Error uploading profile image:', error);
      showSnackbar(error.message || 'Failed to upload image. Please try again.', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  return (
    <>
      <Head>
        <title>Profile | Velric</title>
      </Head>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="pb-12"
      >
        {/* Breadcrumb-ish Header */}
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-6 flex-wrap">
          <span>Candidates</span>
          <span className="text-gray-700">/</span>
          <span className="text-white font-medium">{profileData?.name || 'User'}</span>
          {profileData?.isUserVerified && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-500/20 border border-green-500/40 text-green-400 text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified
            </span>
          )}
        </div>

        {/* Profile Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          {/* Left Column - Profile Card */}
          <div className="lg:col-span-1 space-y-4">
            {isLoading ? (
              <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8 text-center">
                <div className="animate-pulse">
                  <div className="w-24 h-24 mx-auto mb-4 bg-white/10 rounded-full"></div>
                  <div className="h-4 bg-white/10 rounded w-3/4 mx-auto mb-2"></div>
                  <div className="h-4 bg-white/10 rounded w-1/2 mx-auto"></div>
                </div>
              </div>
            ) : error ? (
              <div className="bg-red-500/20 border border-red-500/30 rounded-xl p-8 text-center">
                <p className="text-red-300">{error}</p>
              </div>
            ) : (
                  <>
                    <ProfileCard 
                      user={profileData} 
                      onImageClick={() => {
                        const input = document.getElementById('profileImageUpload') as HTMLInputElement;
                        input?.click();
                      }}
                    />
                    {/* Hidden file input */}
                    <input
                      type="file"
                      id="profileImageUpload"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                    {/* Image upload modal/preview */}
                    {profileImage && (
                      <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6">
                        <h3 className="text-lg font-semibold text-white mb-4">Update Profile Picture</h3>
                        <div className="flex items-center space-x-4 mb-4">
                          <div className="relative w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden">
                            {profileImagePreview && (
                              <img
                                src={profileImagePreview}
                                alt="Profile preview"
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="flex-1">
                            <p className="text-sm text-gray-300 mb-2">{profileImage.name}</p>
                            <p className="text-xs text-gray-400">Max 5MB, JPG/PNG</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={handleImageUpload}
                            disabled={isUploadingImage}
                            className="flex-1 flex items-center justify-center px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {isUploadingImage ? "Uploading..." : "Save Image"}
                          </button>
                          <button
                            onClick={removeImage}
                            className="flex items-center justify-center px-4 py-2 bg-white/5 border border-white/10 text-white rounded-lg hover:bg-white/10 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

          {/* Right Column - Quick Stats */}
          <div className="lg:col-span-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Quick Stats Cards */}
              <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 hover:border-white/20 transition-all">
                <h3 className="text-lg font-semibold text-white mb-2">
                  Average Velric Score
                </h3>
                {isLoading ? (
                  <div className="text-3xl font-bold text-purple-400 mb-1">-</div>
                ) : (
                  <div className="text-3xl font-bold text-purple-400 mb-1">
                    {(profileData?.stats?.averageVelricScore || 0) > 0 ? (profileData?.stats?.averageVelricScore || 0).toFixed(1) : '0.0'}
                  </div>
                )}
                <p className="text-gray-400 text-sm">Across all missions</p>
              </div>

              <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 hover:border-white/20 transition-all">
                <h3 className="text-lg font-semibold text-white mb-2">
                  Missions Completed
                </h3>
                {isLoading ? (
                  <div className="text-3xl font-bold text-blue-400 mb-1">-</div>
                ) : (
                  <div className="text-3xl font-bold text-blue-400 mb-1">{profileData?.stats?.missionsCompleted || 0}</div>
                )}
                <p className="text-gray-400 text-sm">Total completed</p>
              </div>

              <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6 md:col-span-2 hover:border-white/20 transition-all">
                <h3 className="text-lg font-semibold text-white mb-2">
                  Profile Views
                </h3>
                {isLoading ? (
                  <div className="text-3xl font-bold text-orange-400 mb-1">-</div>
                ) : (
                  <div className="text-3xl font-bold text-orange-400 mb-1">{profileData?.stats?.profileViews || 0}</div>
                )}
                <p className="text-gray-400 text-sm">This month</p>
              </div>
            </div>
          </div>
        </div>

        {/* Survey Data Section */}
        <div className="mb-8">
          {isLoading ? (
            <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8">
              <div className="animate-pulse">
                <div className="h-6 bg-white/10 rounded w-1/3 mb-4"></div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="h-20 bg-white/10 rounded"></div>
                  <div className="h-20 bg-white/10 rounded"></div>
                  <div className="h-20 bg-white/10 rounded"></div>
                  <div className="h-20 bg-white/10 rounded"></div>
                </div>
              </div>
            </div>
          ) : profileData?.surveyData ? (
            <div>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-semibold text-white">Survey Information</h2>
                <button
                  onClick={handleEditSurveyClick}
                  className="px-6 py-3 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Edit Survey
                </button>
              </div>
              <SurveyData surveyData={{
                fullName: profileData?.surveyData?.full_name ?? profileData?.name,
                educationLevel: profileData?.surveyData?.education_level ?? profileData?.education_level,
                industry: profileData?.surveyData?.industry ?? profileData?.industry,
                type: profileData?.surveyData?.type,
                level: profileData?.surveyData?.level,
                missionFocus: profileData?.surveyData?.mission_focus ?? profileData?.mission_focus,
                missionSubareas: profileData?.surveyData?.mission_subareas,
                strengthAreas: profileData?.surveyData?.strength_areas ?? profileData?.strength_areas,
                learningPreference: profileData?.surveyData?.learning_preference ?? profileData?.learning_preference,
                programmingLanguages: profileData?.surveyData?.programming_languages,
                yearOfGraduation: profileData?.surveyData?.year_of_graduation,
                joiningAvailability: profileData?.surveyData?.joining_availability,
                experienceSummary: profileData?.surveyData?.experience_summary ?? profileData?.experience_summary,
                portfolio: profileData?.surveyData?.portfolio ?? profileData?.portfolio,
                interviewAvailability: profileData?.surveyData?.interview_availability,
                logisticsPreferences: profileData?.surveyData?.logistics_preferences,
                platformConnections: profileData?.surveyData?.platform_connections,
              }} />
            </div>
          ) : (
            <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-8 text-center">
              <p className="text-gray-400 mb-4">No survey data available. Please complete your onboarding survey.</p>
              <button
                onClick={() => router.push('/onboard/survey')}
                className="px-6 py-3 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors"
              >
                Complete Survey
              </button>
            </div>
          )}
        </div>

      </motion.div>
    </>
  );
}

const ProfilePage: NextPageWithLayout = ProfileContent;

ProfilePage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="profile">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default ProfilePage;