import { useRouter } from 'next/router';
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
  Calendar
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { SkillTag } from './SkillTag';
import { SurveyField } from './SurveyField';
import { SurveyTagsField } from './SurveyTagsField';
import ProfileAvatar from './ProfileAvatar';
// @ts-ignore - TypeScript sometimes has issues with default exports in .tsx files
import CandidateMissions from './CandidateMissions';
import { MissionsData } from '@/types';

interface ProfileDisplayProps {
  user: any;
  surveyData?: any;
  velricStats: {
    averageVelricScore: number;
    missionsCompleted: number;
  };
  stats: {
    profileViews: number;
    profileComplete?: boolean;
  };
  interviews: any[];
  missions?: MissionsData | null;
  isOwnProfile: boolean;
  isRecruiterView: boolean;
  router: any;
  onScheduleInterview?: () => void;
  canScheduleInterview?: boolean;
  scheduleDisabledReason?: string;
}

export function ProfileDisplay({
  user,
  surveyData,
  velricStats,
  stats,
  interviews,
  missions,
  isOwnProfile,
  isRecruiterView,
  router,
  onScheduleInterview,
  canScheduleInterview = true,
  scheduleDisabledReason,
}: ProfileDisplayProps) {
  // Helper function to parse array values
  const parseArrayValue = (value: any): string[] => {
    if (!value) return [];
    if (Array.isArray(value)) {
      return value.map((item: any) =>
        typeof item === 'string' ? item : item?.name || item?.value || ''
      ).filter(Boolean);
    }
    return [String(value)];
  };

  // Display values
  const displayName = user?.name || 'User';
  const displayRole = user?.role === "recruiter" ? "Recruiter" : "Developer";
  const displayAvatar = user?.profile_image || "/assets/default-avatar.png";
  const displaySkills = parseArrayValue(user?.tools_skills);
  // Get location from user, survey logistics_preferences, or survey location
  const displayLocation = user?.location || 
    surveyData?.logistics_preferences?.current_region || 
    surveyData?.location || 
    "Location not specified";
  // Get timezone from user, survey interview_availability, or survey timezone
  const displayTimezone = user?.timezone || 
    surveyData?.interview_availability?.timezone || 
    surveyData?.timezone || 
    "Timezone not set";
  const displayInterviews = interviews || [];
  const displayWorkExperience = user?.work_experience || [];
  const displayJobApplications: any[] = []; // TODO: Fetch from API if needed
  const displayPositionPrefs = parseArrayValue(user?.position_preferences);
  const linkedinUrl = user?.linkedin_url;
  const displayEducation = user?.education_level || surveyData?.education_level;
  const displayIndustry = user?.industry || surveyData?.industry;
  const displayExperienceSummary = user?.experience_summary || surveyData?.experience_summary;
  const displayPortfolio = user?.portfolio || surveyData?.portfolio;
  const displayCompany = user?.company;
  const displayMissionFocus = user?.mission_focus || surveyData?.mission_focus;
  const displayStrengthAreas = user?.strength_areas || surveyData?.strength_areas;
  const displayLearningPreference = user?.learning_preference || surveyData?.learning_preference;
  const displayGraduationYear = surveyData?.year_of_graduation;
  const displayJoiningAvailability = surveyData?.joining_availability;

  // Calculate interview stats
  const totalInterviews = displayInterviews.length;
  const completedInterviews = displayInterviews.filter((i: any) =>
    i.interview_status === 'completed' || i.status === 'completed'
  ).length;
  const ongoingInterviews = displayInterviews.filter((i: any) =>
    (i.status === 'accepted' || i.status === 'scheduled') && i.interview_status !== 'completed'
  ).length;

  // Check if survey section should be shown
  const hasSurveyData = surveyData || displayEducation || displayIndustry ||
    displayMissionFocus || displayStrengthAreas || displayLearningPreference;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

      {/* --- LEFT COLUMN (Profile Info) --- */}
      <div className="lg:col-span-4 space-y-6">

        {/* Main Profile Card */}
        <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6 relative overflow-hidden">
          {/* Header Gradient Background */}
          <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-r from-purple-900/40 to-blue-900/40" />

          <div className="relative mt-4 mb-6">
            <div className="mb-4">
              <ProfileAvatar
                imageUrl={user?.profile_image}
                name={displayName}
                size="md"
              />
            </div>

            <div className="mb-2">
              <h1 className="text-2xl font-bold text-white mb-2">{displayName}</h1>
              <div className="flex items-center gap-2">
                {user?.verification_status === 'verified' && (
                  <span className="flex items-center gap-1 text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full text-[10px] font-bold border border-blue-500/20">
                    <CheckCircle className="w-3 h-3" /> Verified
                  </span>
                )}
              </div>
              {linkedinUrl && (
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-400 hover:text-blue-300 mt-2 inline-flex items-center gap-1"
                >
                  <Globe className="w-3 h-3" />
                  LinkedIn Profile
                </a>
              )}
            </div>

            

            {/* Bio/Description */}
            {user?.bio && (
              <div className="mb-6 p-3 bg-white/5 rounded-lg border border-white/10">
                <p className="text-sm text-gray-300 leading-relaxed">{user.bio}</p>
              </div>
            )}
          </div>

          {/* Education & Industry */}
          {(displayEducation || displayIndustry) && (
            <div className="mb-6 grid grid-cols-2 gap-3">
              {displayEducation ? (
                <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                  <div className="flex items-center gap-2 mb-2">
                    <GraduationCap className="w-4 h-4 text-purple-400" />
                    <span className="text-xs text-gray-500">Education</span>
                  </div>
                  <div className="text-sm text-white font-medium capitalize">{displayEducation}</div>
                </div>
              ) : (
                displayIndustry && <div className="col-span-1"></div>
              )}
              {displayIndustry && (
                <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                  <div className="flex items-center gap-2 mb-2">
                    <Building2 className="w-4 h-4 text-purple-400" />
                    <span className="text-xs text-gray-500">Industry</span>
                  </div>
                  <div className="text-sm text-white font-medium capitalize">{displayIndustry}</div>
                </div>
              )}
            </div>
          )}

          {/* Skills */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-400">Skills & Technologies</h3>
              {isOwnProfile && (
                <button className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1">
                  <Edit2 className="w-3 h-3" />
                  Edit
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {/* Show industry as a tag inside Skills & Technologies */}
              {displayIndustry && <SkillTag key={`industry:${displayIndustry}`}>{displayIndustry}</SkillTag>}

              {displaySkills.length > 0 ? (
                displaySkills.map((skill: string) => (
                  <SkillTag key={skill}>{skill}</SkillTag>
                ))
              ) : !displayIndustry ? (
                <p className="text-sm text-gray-500">No skills added yet</p>
              ) : null}
            </div>
          </div>

          {/* Position Preferences */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-400">Work Preferences</h3>
              {isOwnProfile && (
                <button className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1">
                  <Edit2 className="w-3 h-3" />
                  Edit
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {(() => {
                const missionFocus = parseArrayValue(displayMissionFocus);
                const combined = Array.from(
                  new Set([...(displayPositionPrefs || []), ...missionFocus].map((v) => String(v).trim()).filter(Boolean))
                );

                if (combined.length === 0) {
                  return <p className="text-sm text-gray-500">No preferences set</p>;
                }

                return combined.map((prefOrFocus: string) => (
                  <Badge
                    key={prefOrFocus}
                    className="bg-purple-500/10 text-purple-300 border border-purple-500/30 capitalize"
                  >
                    {prefOrFocus}
                  </Badge>
                ));
              })()}
            </div>
          </div>


          {/* Experience Summary */}
          {displayExperienceSummary && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-400">Experience Overview</h3>
                {isOwnProfile && (
                  <button className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1">
                    <Edit2 className="w-3 h-3" />
                    Edit
                  </button>
                )}
              </div>
              <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                <p className="text-sm text-gray-300 leading-relaxed">{displayExperienceSummary}</p>
              </div>
            </div>
          )}

          {/* Portfolio Links */}
          {displayPortfolio && Object.keys(displayPortfolio).length > 0 && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-400">Portfolio & Links</h3>
                {isOwnProfile && (
                  <button className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1">
                    <Edit2 className="w-3 h-3" />
                    Edit
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {Object.entries(displayPortfolio).map(([key, value]: [string, any]) => (
                  value && (
                    <a
                      key={key}
                      href={value}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-2.5 bg-white/5 rounded-lg border border-white/10 hover:bg-white/10 hover:border-purple-500/30 transition-colors group"
                    >
                      <LinkIcon className="w-4 h-4 text-gray-400 group-hover:text-purple-400" />
                      <span className="text-sm text-gray-300 group-hover:text-white capitalize">{key.replace(/_/g, ' ')}</span>
                    </a>
                  )
                ))}
              </div>
            </div>
          )}

        </div>
      </div>

      {/* --- RIGHT COLUMN (Stats & Pipelines) --- */}
      <div className="lg:col-span-8 space-y-6">

        {/* Quick Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Average Velric Score */}
          <div className="bg-[#1C1C1E] border border-white/10 rounded-xl p-6 hover:border-white/20 transition-all">
            <h3 className="text-sm font-medium text-gray-400 mb-2">
              Average Velric Score
            </h3>
            <div className="text-3xl font-bold text-purple-400 mb-1">
              {velricStats?.averageVelricScore?.toFixed(1) || '0.0'}
            </div>
            <p className="text-xs text-gray-500">Across all missions</p>
          </div>

          {/* Missions Completed */}
          <div className="bg-[#1C1C1E] border border-white/10 rounded-xl p-6 hover:border-white/20 transition-all">
            <h3 className="text-sm font-medium text-gray-400 mb-2">
              Missions Completed
            </h3>
            <div className="text-3xl font-bold text-blue-400 mb-1">
              {velricStats?.missionsCompleted || 0}
            </div>
            <p className="text-xs text-gray-500">Total completed</p>
          </div>

          {/* Profile Views */}
          <div className="bg-[#1C1C1E] border border-white/10 rounded-xl p-6 hover:border-white/20 transition-all">
            <h3 className="text-sm font-medium text-gray-400 mb-2">
              Profile Views
            </h3>
            <div className="text-3xl font-bold text-orange-400 mb-1">
              {stats?.profileViews || 0}
            </div>
            <p className="text-xs text-gray-500">This month</p>
          </div>
        </div>

        {/* Survey Information */}
        {hasSurveyData && (
          <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6">
            {/* Section Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-400" />
                <h3 className="text-lg font-bold text-white">Profile Details</h3>
              </div>
              {isOwnProfile && (
                <button
                  onClick={() => router.push('/onboard/survey')}
                  className="text-sm text-purple-400 hover:text-purple-300 flex items-center gap-1.5 transition-colors"
                >
                  <Edit2 className="w-4 h-4" />
                  Edit
                </button>
              )}
            </div>

            {/* Grid Layout */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Full Name */}
              {user?.name && (
                <SurveyField
                  icon={<User className="w-4 h-4" />}
                  label="Full Name"
                  value={user.name}
                />
              )}

              {/* Education Level */}
              {displayEducation && (
                <SurveyField
                  icon={<GraduationCap className="w-4 h-4" />}
                  label="Education"
                  value={displayEducation.replace(/_/g, ' ')}
                />
              )}

              {/* Industry */}
              {displayIndustry && (
                <SurveyField
                  icon={<Building2 className="w-4 h-4" />}
                  label="Industry"
                  value={displayIndustry}
                />
              )}

              {/* Learning Preference */}
              {displayLearningPreference && (
                <SurveyField
                  icon={<BookOpen className="w-4 h-4" />}
                  label="Learning Style"
                  value={displayLearningPreference.replace(/-/g, ' ')}
                />
              )}

              {/* Mission Focus - Tags */}
              {displayMissionFocus && parseArrayValue(displayMissionFocus).length > 0 && (
                <SurveyTagsField
                  icon={<Target className="w-4 h-4" />}
                  label="Mission Focus"
                  values={parseArrayValue(displayMissionFocus)}
                />
              )}

              {/* Strength Areas - Tags (spans 2 columns on large screens) */}
              {displayStrengthAreas && parseArrayValue(displayStrengthAreas).length > 0 && (
                <div className="lg:col-span-2">
                  <SurveyTagsField
                    icon={<Zap className="w-4 h-4" />}
                    label="Strengths"
                    values={parseArrayValue(displayStrengthAreas)}
                  />
                </div>
              )}

              {/* Right column for Graduation Year and Joining Availability */}
              <div className="flex flex-col gap-4 lg:row-span-2">
                {/* Graduation Year */}
                {displayGraduationYear && (
                  <SurveyField
                    icon={<GraduationCap className="w-4 h-4" />}
                    label="Graduation Year"
                    value={displayGraduationYear.toString()}
                  />
                )}

                {/* Joining Availability */}
                {displayJoiningAvailability && (
                  <SurveyField
                    icon={<Calendar className="w-4 h-4" />}
                    label="Joining Availability"
                    value={displayJoiningAvailability}
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Interview Availability */}
        {(surveyData?.interview_availability || user?.interview_availability) && (
          <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="w-5 h-5 text-purple-400" />
              <h3 className="text-lg font-bold text-white">Interview Availability</h3>
            </div>
            
            {(() => {
              const interviewAvailability = surveyData?.interview_availability || user?.interview_availability;
              return (
                <div className="space-y-4">
                  {interviewAvailability?.timezone && (
                    <div className="p-3 bg-white/5 rounded-lg border border-white/5">
                      <p className="text-xs text-gray-400 mb-1">Timezone</p>
                      <p className="text-sm font-medium text-white">{interviewAvailability.timezone}</p>
                    </div>
                  )}
                  
                  {interviewAvailability?.timeSlots && interviewAvailability.timeSlots.length > 0 && (
                    <div>
                      <p className="text-xs text-gray-400 mb-2">Available Time Slots</p>
                      <div className="space-y-2">
                        {interviewAvailability.timeSlots.map((slot: any, idx: number) => (
                          <div
                            key={idx}
                            className="p-3 rounded-lg bg-gradient-to-r from-purple-500/5 to-transparent border border-purple-500/10"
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
                  
                  {(!interviewAvailability?.timeSlots || interviewAvailability.timeSlots.length === 0) && (
                    <p className="text-sm text-gray-400">No specific time slots provided</p>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* Interview History */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">Interview History</h3>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-gray-400">
                Total: <span className="text-white font-semibold">{totalInterviews}</span>
              </span>
              <span className="text-gray-400">
                Completed: <span className="text-green-400 font-semibold">{completedInterviews}</span>
              </span>
              <span className="text-gray-400">
                Ongoing: <span className="text-purple-400 font-semibold">{ongoingInterviews}</span>
              </span>
              {isRecruiterView && !isOwnProfile && onScheduleInterview && (
                <button
                  onClick={onScheduleInterview}
                  disabled={!canScheduleInterview}
                  title={scheduleDisabledReason}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                    canScheduleInterview
                      ? "bg-purple-600 hover:bg-purple-700 text-white"
                      : "bg-gray-600/50 text-gray-400 cursor-not-allowed"
                  }`}
                >
                  <Calendar className="w-4 h-4" />
                  Schedule Interview
                </button>
              )}
            </div>
          </div>

          <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  <TableHead className="text-gray-300">Interview Type</TableHead>
                  <TableHead className="text-gray-300">Date</TableHead>
                  <TableHead className="text-gray-300">Status</TableHead>
                  <TableHead className="text-gray-300">Recruiter</TableHead>
                  <TableHead className="text-gray-300">Job Title</TableHead>
                  {!isRecruiterView && <TableHead className="text-gray-300">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayInterviews.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isRecruiterView ? 5 : 6} className="text-center text-gray-400 py-8">
                      <p>No interviews yet</p>
                      <p className="text-sm text-gray-500 mt-2">Interview history will appear here</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  displayInterviews.map((interview: any, index: number) => (
                    <TableRow
                      key={index}
                      className="border-white/10 hover:bg-white/5 transition-colors"
                    >
                      {/* Column 1: Interview Type */}
                      <TableCell className="font-medium text-white">
                        <Badge variant="outline" className="border-white/20">
                          {interview.interview_type}
                        </Badge>
                      </TableCell>

                      {/* Column 2: Date */}
                      <TableCell className="text-gray-300">
                        <div>
                          <div className="text-sm">
                            {new Date(interview.preferred_date).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric'
                            })}
                          </div>
                          {interview.preferred_time && (
                            <div className="text-xs text-gray-400">
                              {new Date(`2000-01-01T${interview.preferred_time}`).toLocaleTimeString('en-US', {
                                hour: 'numeric',
                                minute: '2-digit',
                                hour12: true
                              })}
                            </div>
                          )}
                        </div>
                      </TableCell>

                      {/* Column 3: Status */}
                      <TableCell>
                        {(() => {
                          const status = interview.interview_status || interview.status;
                          if (status === 'completed') {
                            return (
                              <Badge className="border-green-500/30 bg-green-500/10 text-green-400">
                                Completed
                              </Badge>
                            );
                          } else if (status === 'scheduled' || status === 'accepted') {
                            return (
                              <Badge className="border-blue-500/30 bg-blue-500/10 text-blue-400">
                                {status === 'scheduled' ? 'Scheduled' : 'Accepted'}
                              </Badge>
                            );
                          } else if (status === 'pending') {
                            return (
                              <Badge className="border-yellow-500/30 bg-yellow-500/10 text-yellow-400">
                                Pending
                              </Badge>
                            );
                          } else if (status === 'rejected' || status === 'cancelled') {
                            return (
                              <Badge className="border-red-500/30 bg-red-500/10 text-red-400">
                                {status === 'rejected' ? 'Rejected' : 'Cancelled'}
                              </Badge>
                            );
                          } else {
                            return (
                              <Badge variant="outline" className="border-white/20 text-gray-400">
                                {status}
                              </Badge>
                            );
                          }
                        })()}
                      </TableCell>

                      {/* Column 4: Recruiter/Company */}
                      <TableCell className="text-gray-300">
                        <div>
                          <div className="font-medium text-white">
                            {interview.recruiter_name || 'Recruiter'}
                          </div>
                          {interview.recruiter_company && (
                            <div className="text-sm text-gray-400">
                              {interview.recruiter_company}
                            </div>
                          )}
                        </div>
                      </TableCell>

                      {/* Column 5: Job Title */}
                      <TableCell className="text-gray-300">
                        {interview.job_posting?.job_title || '-'}
                      </TableCell>

                      {/* Column 6: Actions */}
                      {!isRecruiterView && (
                        <TableCell>
                          {interview.google_meet_link ? (
                            <a
                              href={interview.google_meet_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-purple-400 hover:text-purple-300 transition-colors"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ExternalLink className="w-4 h-4" />
                              <span className="text-sm">Join</span>
                            </a>
                          ) : (
                            <span className="text-gray-500 text-sm">-</span>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Completed Missions Section */}
        {missions && missions.success && missions.missions && (
          <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6">
            {missions.missions.combined && missions.missions.combined.length > 0 ? (
              <CandidateMissions
                missions={missions.missions.combined}
                stats={missions.stats}
              />
            ) : (
              <div className="text-center py-12">
                <h3 className="text-xl font-semibold text-white mb-2">
                  Completed Missions
                </h3>
                <p className="text-gray-400 text-lg">No completed missions yet</p>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
