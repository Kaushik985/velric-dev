"use client";

import Head from "next/head";
import { useState, useEffect, ReactElement } from "react";
import { useRouter } from "next/router";
import { motion } from "framer-motion";
import {
  Search,
  Sparkles,
  Inbox,
  Briefcase,
  TrendingUp,
  TrendingDown,
  Users,
  UserCheck,
  Calendar,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Bar, BarChart, Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ProtectedDashboardRoute } from "../components/auth/ProtectedRoute";
import { WelcomeMessage } from "../components/dashboard/WelcomeMessage";
import { InteractiveTour } from "../components/dashboard/InteractiveTour";
import { recruiterTourSteps } from "../components/dashboard/tourConfig";
import RecruiterDashboardLayout from "../components/layouts/RecruiterDashboardLayout";
import AIJobMatchModal from "../components/recruiter/AIJobMatchModal";
import { AccessCodeGuard } from "../components/recruiter/AccessCodeGuard";
import CompanyInfoBanner from "../components/recruiter/CompanyInfoBanner";
import PendingApprovals from "../components/recruiter/PendingApprovals";
import PendingFeedbackBanner from "@/components/dashboard/PendingFeedbackBanner";
import Breadcrumb from "../components/ui/Breadcrumb";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, CardAction } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../components/ui/table";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "../components/ui/chart";
import { api } from "@/utils/apiClient";
import { NextPageWithLayout } from "./_app";
import InterviewPipelineTable from "../components/recruiter/InterviewPipelineTable";
import { StatCardSkeleton, ChartSkeleton, RecentPlacementsSkeleton } from "../components/dashboard/DashboardSkeleton";
import { Skeleton } from "../components/ui/Skeleton";

// Chart configurations
const recruitmentTrendsConfig = {
  candidates: {
    label: "Candidates",
    color: "#a855f7",
  },
  placements: {
    label: "Placements",
    color: "#10b981",
  },
} as ChartConfig;

const interviewActivityConfig = {
  scheduled: {
    label: "Scheduled",
    color: "#a855f7",
  },
  completed: {
    label: "Completed",
    color: "#10b981",
  },
} as ChartConfig;

const companyUsersConfig = {
  count: {
    label: "New Users",
    color: "#a855f7",
  },
} as ChartConfig;

const companyMissionsConfig = {
  completed: {
    label: "Missions Completed",
    color: "#10b981",
  },
  avgScore: {
    label: "Avg Score",
    color: "#f59e0b",
  },
} as ChartConfig;

// Default chart data with all 12 months
const defaultRecruitmentTrends = [
  { month: "Jan", candidates: 45, placements: 12 },
  { month: "Feb", candidates: 52, placements: 15 },
  { month: "Mar", candidates: 48, placements: 14 },
  { month: "Apr", candidates: 61, placements: 18 },
  { month: "May", candidates: 55, placements: 16 },
  { month: "Jun", candidates: 67, placements: 21 },
  { month: "Jul", candidates: 72, placements: 24 },
  { month: "Aug", candidates: 68, placements: 22 },
  { month: "Sep", candidates: 74, placements: 26 },
  { month: "Oct", candidates: 81, placements: 29 },
  { month: "Nov", candidates: 78, placements: 27 },
  { month: "Dec", candidates: 85, placements: 31 },
];

const defaultInterviewActivity = [
  { month: "Jan", scheduled: 32, completed: 28 },
  { month: "Feb", scheduled: 38, completed: 35 },
  { month: "Mar", scheduled: 35, completed: 31 },
  { month: "Apr", scheduled: 44, completed: 41 },
  { month: "May", scheduled: 40, completed: 37 },
  { month: "Jun", scheduled: 48, completed: 45 },
  { month: "Jul", scheduled: 52, completed: 50 },
  { month: "Aug", scheduled: 49, completed: 46 },
  { month: "Sep", scheduled: 55, completed: 53 },
  { month: "Oct", scheduled: 61, completed: 58 },
  { month: "Nov", scheduled: 58, completed: 55 },
  { month: "Dec", scheduled: 64, completed: 61 },
];

// TypeScript interface for analytics data
interface DashboardAnalytics {
  stats: {
    totalPlacementsValue: number;
    totalPlacementsChange: number;
    activeCandidatesValue: number;
    activeCandidatesChange: number;
    interviewRateValue: number;
    interviewRateChange: number;
    avgVelricScoreValue: number;
    avgVelricScoreChange: number;
  };
  recruitmentTrends: Array<{ month: string; candidates: number; placements: number }>;
  interviewActivity: Array<{ month: string; scheduled: number; completed: number }>;
  recentPlacements: Array<{
    id: string;
    name: string;
    position: string;
    company: string;
    placementDate: string;
    velricScore: number;
    status: string;
  }>;
}

function RecruiterDashboardContent() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isJobMatchOpen, setIsJobMatchOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [tourCompleted, setTourCompleted] = useState<boolean>(false);

  // Analytics data state
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  // Company users activity state
  const [companyUsersData, setCompanyUsersData] = useState<{
    companyUsersActivity: Array<{ month: string; year: number; count: number }>;
    totalUsers: number;
    company: string;
    availableDepartments?: string[];
    selectedDepartment?: string;
  } | null>(null);
  const [companyUsersLoading, setCompanyUsersLoading] = useState(true);
  const [companyUsersDepartmentFilter, setCompanyUsersDepartmentFilter] = useState<string>("all");

  // Company missions activity state
  const [companyMissionsData, setCompanyMissionsData] = useState<{
    companyMissionsActivity: Array<{ month: string; year: number; completed: number; avgScore: number }>;
    usersMissionsData: Array<{
      userId: string;
      name: string;
      email: string;
      profileImage: string | null;
      totalMissions: number;
      avgScore: number;
      monthlyActivity: Array<{ month: string; count: number }>;
    }>;
    totalMissions: number;
    avgVelricScore: number;
    company: string;
    activeUsers: number;
    pagination: {
      page: number;
      limit: number;
      totalUsers: number;
      totalPages: number;
    };
    availableDepartments?: string[];
    selectedDepartment?: string;
  } | null>(null);
  const [companyMissionsLoading, setCompanyMissionsLoading] = useState(true);
  const [companyMissionsDepartmentFilter, setCompanyMissionsDepartmentFilter] = useState<string>("all");

  // Company members count for the banner
  const [companyMembersCount, setCompanyMembersCount] = useState(1);

  // Pagination state for company missions table
  const [missionTablePage, setMissionTablePage] = useState(1);
  const [missionTableLimit, setMissionTableLimit] = useState(5);
  const PAGE_LIMIT_OPTIONS = [5, 10, 20, 50];

  // Check authentication and fetch user data
  useEffect(() => {
    const checkAuth = async () => {
      const userDataString = localStorage.getItem("velric_user");

      if (!userDataString) {
        router.push("/login");
        return;
      }

      try {
        const parsedUser = JSON.parse(userDataString);

        // Safety check: if user is not a recruiter, redirect
        const isRecruiter = Boolean(parsedUser.isRecruiter || parsedUser.is_recruiter);
        if (!isRecruiter) {
          if (parsedUser.onboarded === true) {
            router.push("/user-dashboard");
          } else {
            router.push("/onboard/survey");
          }
          return;
        }

        setUser(parsedUser);

        // Fetch fresh user data from API to get tour_completed and company
        if (parsedUser?.id) {
          try {
            const response = await api.get(`/api/user`);

            if (response.success && response.data?.user) {
              const freshUserData = response.data.user;

              if (freshUserData.company_approval_status === "pending") {
                router.replace("/pending-approval");
                return;
              }

              setTourCompleted(freshUserData.tour_completed || false);
              setUser((prev: any) => ({
                ...prev,
                ...freshUserData,
              }));
              localStorage.setItem("velric_user", JSON.stringify({ ...parsedUser, ...freshUserData }));

              // Fetch company members count for the banner
              if (freshUserData.company_code && freshUserData.company_role === "creator") {
                try {
                  const membersRes = await api.get(`/api/recruiter/company-members?recruiterId=${freshUserData.id || parsedUser.id}`);
                  if (membersRes.success) {
                    setCompanyMembersCount((membersRes.data?.members?.length || 0) + 1); // +1 for self
                  }
                } catch {
                  // Non-critical — keep default count
                }
              }
            }
          } catch (apiError) {
            console.error("Error fetching user data from API:", apiError);
            // Continue with localStorage data if API fails
          }
        }
      } catch (error) {
        console.error("Error parsing user data:", error);
        router.push("/login");
        return;
      }

      setIsLoading(false);
    };

    checkAuth();
  }, [router]);

  // Sync local user state when role changes in real-time via Socket.IO
  useEffect(() => {
    const handleRoleChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.company_role) {
        setUser((prev: any) =>
          prev ? { ...prev, company_role: detail.company_role } : prev
        );
      }
    };
    window.addEventListener("velric-role-changed", handleRoleChange);
    return () => window.removeEventListener("velric-role-changed", handleRoleChange);
  }, []);

  // Fetch dashboard analytics data
  useEffect(() => {
    const fetchDashboardAnalytics = async () => {
      if (!user?.id || isLoading) return;

      setAnalyticsLoading(true);
      setAnalyticsError(null);

      try {
        const response = await api.get(`/api/recruiter/dashboard-analytics?recruiterId=${user.id}`);

        if (!response.success) {
          throw new Error(response.error || "Failed to load analytics");
        }

        const data = response.data || response;
        
        // Always use default chart data for better visualization
        // Merge API stats with default chart data
        const analyticsWithDefaults = {
          stats: data?.stats || {
            totalPlacementsValue: 0,
            totalPlacementsChange: 0,
            activeCandidatesValue: 0,
            activeCandidatesChange: 0,
            interviewRateValue: 0,
            interviewRateChange: 0,
            avgVelricScoreValue: 0,
            avgVelricScoreChange: 0,
          },
          recruitmentTrends: defaultRecruitmentTrends,
          interviewActivity: defaultInterviewActivity,
          recentPlacements: data?.recentPlacements || [],
        };
        
        setAnalytics(analyticsWithDefaults);
      } catch (error: any) {
        console.error("Error fetching dashboard analytics:", error);
        setAnalyticsError(error.message || "Failed to load analytics");
        
        // Set default analytics data on error so charts still display
        setAnalytics({
          stats: {
            totalPlacementsValue: 0,
            totalPlacementsChange: 0,
            activeCandidatesValue: 0,
            activeCandidatesChange: 0,
            interviewRateValue: 0,
            interviewRateChange: 0,
            avgVelricScoreValue: 0,
            avgVelricScoreChange: 0,
          },
          recruitmentTrends: defaultRecruitmentTrends,
          interviewActivity: defaultInterviewActivity,
          recentPlacements: [],
        });
      } finally {
        setAnalyticsLoading(false);
      }
    };

    if (user && !isLoading) {
      fetchDashboardAnalytics();
    }
  }, [user, isLoading]);

  // Fetch company users activity data - only if user has a company
  useEffect(() => {
    const fetchCompanyUsersActivity = async () => {
      if (!user?.id || !user?.company || isLoading) return;

      setCompanyUsersLoading(true);

      try {
        const departmentParam = companyUsersDepartmentFilter !== "all" ? `&departmentFilter=${companyUsersDepartmentFilter}` : "";
        const response = await api.get(`/api/recruiter/company-users-activity?recruiterId=${user.id}${departmentParam}`);

        if (!response.success) {
          console.error("Error fetching company users activity:", response.error);
          setCompanyUsersData(null);
          return;
        }

        const data = response.data || response;
        setCompanyUsersData((prev) => ({
          companyUsersActivity: data.companyUsersActivity || [],
          totalUsers: data.totalUsers || 0,
          company: data.company || "",
          // Preserve availableDepartments from previous state if not in new response
          availableDepartments: data.availableDepartments || prev?.availableDepartments,
          selectedDepartment: data.selectedDepartment,
        }));
      } catch (error: any) {
        console.error("Error fetching company users activity:", error);
        setCompanyUsersData(null);
      } finally {
        setCompanyUsersLoading(false);
      }
    };

    if (user?.company && !isLoading) {
      fetchCompanyUsersActivity();
    } else {
      setCompanyUsersLoading(false);
    }
  }, [user, isLoading, companyUsersDepartmentFilter]);

  // Fetch company missions activity data - only if user has a company
  useEffect(() => {
    const fetchCompanyMissionsActivity = async () => {
      if (!user?.id || !user?.company || isLoading) return;

      setCompanyMissionsLoading(true);

      try {
        const departmentParam = companyMissionsDepartmentFilter !== "all" ? `&departmentFilter=${companyMissionsDepartmentFilter}` : "";
        const response = await api.get(`/api/recruiter/company-missions-activity?recruiterId=${user.id}&page=${missionTablePage}&limit=${missionTableLimit}${departmentParam}`);

        if (!response.success) {
          console.error("Error fetching company missions activity:", response.error);
          setCompanyMissionsData(null);
          return;
        }

        const data = response.data || response;
        setCompanyMissionsData((prev) => ({
          companyMissionsActivity: data.companyMissionsActivity || [],
          usersMissionsData: data.usersMissionsData || [],
          totalMissions: data.totalMissions || 0,
          avgVelricScore: data.avgVelricScore || 0,
          company: data.company || "",
          activeUsers: data.activeUsers || 0,
          pagination: data.pagination || { page: 1, limit: missionTableLimit, totalUsers: 0, totalPages: 0 },
          // Preserve availableDepartments from previous state if not in new response
          availableDepartments: data.availableDepartments || prev?.availableDepartments,
          selectedDepartment: data.selectedDepartment,
        }));
      } catch (error: any) {
        console.error("Error fetching company missions activity:", error);
        setCompanyMissionsData(null);
      } finally {
        setCompanyMissionsLoading(false);
      }
    };

    if (user?.company && !isLoading) {
      fetchCompanyMissionsActivity();
    } else {
      setCompanyMissionsLoading(false);
    }
  }, [user, isLoading, missionTablePage, missionTableLimit, companyMissionsDepartmentFilter]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0D0D0D] relative overflow-hidden">
        {/* Subtle Background Gradient */}
        <div className="fixed inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-[800px] h-[800px] bg-purple-500/5 rounded-full blur-[120px]" />
          <div className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-purple-600/3 rounded-full blur-[100px]" />
        </div>
        <div className="text-white text-center relative z-10">
          <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-4"></div>
          <p>Loading Recruiter Dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Recruiter Dashboard | Velric</title>
        <meta
          name="description"
          content="Your Velric recruiter dashboard - find talent and manage jobs"
        />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <WelcomeMessage />

      {/* Pending Feedback Banner */}
      {user?.id && <PendingFeedbackBanner userId={user.id} />}

      {/* Company Info Banner */}
      {user?.company_code && user?.company_role === 'creator' && (
        <CompanyInfoBanner
          companyCode={user.company_code}
          companyName={user.company || `${user.name}'s Company`}
          companyRole={user.company_role}
          recruitersCount={companyMembersCount}
        />
      )}

      {/* Pending Approvals Table (only for company creators) */}
      {user?.company_code && user?.company_role === 'creator' && (
        <PendingApprovals creatorUserId={user?.id} />
      )}

      {/* Interactive Tour */}
      <InteractiveTour
        userType="recruiter"
        steps={recruiterTourSteps}
        tourCompleted={tourCompleted}
      />

      {/* Main Content */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className=""
      >
        {/* Breadcrumb */}
        <div className="mb-4">
          <Breadcrumb
            items={[
              { label: 'Recruiter Dashboard', icon: <Briefcase strokeWidth={1.1} className="w-5 h-5" /> },
            ]}
          />
        </div>

        <h1 className="text-3xl font-serif font-[400] text-white mb-6">
          Recruiter Analytics
        </h1>

        {/* Error Display */}
        {analyticsError && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 backdrop-blur-sm">
            <p className="text-red-400 text-sm">
              Failed to load analytics data. {analyticsError}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-2 text-xs text-red-300 hover:text-red-200 underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Stats Cards */}
        {analyticsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          <Card className="bg-gradient-to-br from-purple-500/10 to-transparent border-white/10 backdrop-blur-sm">
            <CardHeader>
              <CardDescription className="text-gray-400">Total Placements</CardDescription>
              <CardTitle className="text-4xl font-semibold text-white tabular-nums">
                {(analytics?.stats.totalPlacementsValue || 0).toLocaleString()}
              </CardTitle>
              <CardAction>
                <Badge variant="outline" className={`${
                  (analytics?.stats.totalPlacementsChange || 0) >= 0
                    ? 'border-green-500/30 bg-green-500/10 text-green-400'
                    : 'border-red-500/30 bg-red-500/10 text-red-400'
                }`}>
                  {(analytics?.stats.totalPlacementsChange || 0) >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {analyticsLoading ? "..." : `${(analytics?.stats.totalPlacementsChange ?? 0) >= 0 ? '+' : ''}${analytics?.stats.totalPlacementsChange?.toFixed(1) || 0}%`}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm border-t border-white/5 pt-4">
              <div className="flex gap-2 items-center font-medium text-white">
                {(analytics?.stats.totalPlacementsChange || 0) >= 0 ? 'Strong growth this year' : 'Focus on conversions'}
                {(analytics?.stats.totalPlacementsChange || 0) >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              </div>
              <div className="text-gray-400 text-xs">vs last year performance</div>
            </CardFooter>
          </Card>

          <Card className="bg-gradient-to-br from-purple-500/10 to-transparent border-white/10 backdrop-blur-sm">
            <CardHeader>
              <CardDescription className="text-gray-400">Active Candidates</CardDescription>
              <CardTitle className="text-4xl font-semibold text-white tabular-nums">
                {(analytics?.stats.activeCandidatesValue || 0).toLocaleString()}
              </CardTitle>
              <CardAction>
                <Badge variant="outline" className={`${
                  (analytics?.stats.activeCandidatesChange || 0) >= 0
                    ? 'border-green-500/30 bg-green-500/10 text-green-400'
                    : 'border-red-500/30 bg-red-500/10 text-red-400'
                }`}>
                  {(analytics?.stats.activeCandidatesChange || 0) >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {analyticsLoading ? "..." : `${(analytics?.stats.activeCandidatesChange ?? 0) >= 0 ? '+' : ''}${analytics?.stats.activeCandidatesChange?.toFixed(1) || 0}%`}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm border-t border-white/5 pt-4">
              <div className="flex gap-2 items-center font-medium text-white">
                {(analytics?.stats.activeCandidatesChange || 0) >= 0 ? 'Pipeline expanding steadily' : 'Pipeline contracting'}
                {(analytics?.stats.activeCandidatesChange || 0) >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              </div>
              <div className="text-gray-400 text-xs">Last 30 days activity</div>
            </CardFooter>
          </Card>

          <Card className="bg-gradient-to-br from-purple-500/10 to-transparent border-white/10 backdrop-blur-sm">
            <CardHeader>
              <CardDescription className="text-gray-400">Interview Rate</CardDescription>
              <CardTitle className="text-4xl font-semibold text-white tabular-nums">
                {`${analytics?.stats.interviewRateValue?.toFixed(1) || 0}%`}
              </CardTitle>
              <CardAction>
                <Badge variant="outline" className={`${
                  (analytics?.stats.interviewRateChange || 0) >= 0
                    ? 'border-green-500/30 bg-green-500/10 text-green-400'
                    : 'border-red-500/30 bg-red-500/10 text-red-400'
                }`}>
                  {(analytics?.stats.interviewRateChange || 0) >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {analyticsLoading ? "..." : `${(analytics?.stats.interviewRateChange ?? 0) >= 0 ? '+' : ''}${analytics?.stats.interviewRateChange?.toFixed(1) || 0}%`}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm border-t border-white/5 pt-4">
              <div className="flex gap-2 items-center font-medium text-white">
                {(analytics?.stats.interviewRateChange || 0) >= 0 ? 'High completion rate' : 'Follow up on interviews'}
                {(analytics?.stats.interviewRateChange || 0) >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              </div>
              <div className="text-gray-400 text-xs">Interviews scheduled vs completed</div>
            </CardFooter>
          </Card>

          <Card className="bg-gradient-to-br from-purple-500/10 to-transparent border-white/10 backdrop-blur-sm">
            <CardHeader>
              <CardDescription className="text-gray-400">Avg Velric Score</CardDescription>
              <CardTitle className="text-4xl font-semibold text-white tabular-nums">
                {analytics?.stats.avgVelricScoreValue?.toFixed(1) || "0"}
              </CardTitle>
              <CardAction>
                <Badge variant="outline" className={`${
                  (analytics?.stats.avgVelricScoreChange || 0) >= 0
                    ? 'border-green-500/30 bg-green-500/10 text-green-400'
                    : 'border-red-500/30 bg-red-500/10 text-red-400'
                }`}>
                  {(analytics?.stats.avgVelricScoreChange || 0) >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {analyticsLoading ? "..." : `${(analytics?.stats.avgVelricScoreChange ?? 0) >= 0 ? '+' : ''}${analytics?.stats.avgVelricScoreChange?.toFixed(1) || 0}%`}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm border-t border-white/5 pt-4">
              <div className="flex gap-2 items-center font-medium text-white">
                {(analytics?.stats.avgVelricScoreChange || 0) >= 0 ? 'Quality improving' : 'Quality declining'}
                {(analytics?.stats.avgVelricScoreChange || 0) >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              </div>
              <div className="text-gray-400 text-xs">Of placed candidates</div>
            </CardFooter>
          </Card>
        </div>
        )}

        {/* Charts Section */}

        {/* Company Sections - Only show if recruiter has a company */}
        {(companyUsersData?.company || companyMissionsData?.company) && (
          <>
            {/* Company Users Activity Chart */}
            {companyUsersData?.company && (
              <div className="grid grid-cols-1 gap-6 mb-6">
                <Card className="bg-gradient-to-br from-purple-500/5 to-transparent border-white/10 backdrop-blur-sm">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-white flex items-center gap-2">
                          <Users className="w-5 h-5 text-purple-400" />
                          Company Users Activity
                        </CardTitle>
                        <CardDescription className="text-gray-400">
                          New user signups from {companyUsersDepartmentFilter === "all" ? companyUsersData.company.toUpperCase() : companyUsersDepartmentFilter.toUpperCase()} over the year
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-6">
                        {/* Department Filter Dropdown - Only show for MSM main recruiters */}
                        {companyUsersData.availableDepartments && companyUsersData.availableDepartments.length > 1 && (
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-400">Filter:</span>
                            <select
                              value={companyUsersDepartmentFilter}
                              onChange={(e) => setCompanyUsersDepartmentFilter(e.target.value)}
                              disabled={companyUsersLoading}
                              className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-purple-500 disabled:opacity-50 cursor-pointer"
                            >
                              <option value="all" className="bg-gray-900">All Departments</option>
                              {companyUsersData.availableDepartments.map((dept) => (
                                <option key={dept} value={dept} className="bg-gray-900">
                                  {dept.toUpperCase()}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        <div className="text-right">
                          <div className="text-2xl font-bold text-white">{companyUsersData.totalUsers}</div>
                          <div className="text-xs text-gray-400">Total Users</div>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {companyUsersLoading ? (
                      <div className="w-full h-[350px] flex items-center justify-center">
                        <div className="w-6 h-6 border-2 border-white/20 border-t-purple-400 rounded-full animate-spin"></div>
                      </div>
                    ) : (
                      <div className="w-full h-[350px] min-h-[350px]">
                        <ChartContainer config={companyUsersConfig} className="w-full h-full aspect-auto">
                          <BarChart data={companyUsersData.companyUsersActivity}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                            <XAxis
                              dataKey="month"
                              stroke="#9ca3af"
                              tick={{ fill: '#9ca3af' }}
                            />
                            <YAxis stroke="#9ca3af" tick={{ fill: '#9ca3af' }} />
                            <ChartTooltip content={<ChartTooltipContent />} />
                            <Bar dataKey="count" fill="#a855f7" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ChartContainer>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Company Missions Activity Table */}
            {companyMissionsData?.company && (
          <div className="grid grid-cols-1 gap-6 mb-6">
            <Card className="bg-gradient-to-br from-green-500/5 to-transparent border-white/10 backdrop-blur-sm">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-white flex items-center gap-2">
                      <Briefcase className="w-5 h-5 text-green-400" />
                      Company Users Mission Activity
                    </CardTitle>
                    <CardDescription className="text-gray-400">
                      Mission activity by {companyMissionsDepartmentFilter === "all" ? companyMissionsData.company.toUpperCase() : companyMissionsDepartmentFilter.toUpperCase()} users (sorted by highest missions)
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-6">
                    {/* Department Filter Dropdown - Only show for MSM main recruiters */}
                    {companyMissionsData.availableDepartments && companyMissionsData.availableDepartments.length > 1 && (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-400">Filter:</span>
                        <select
                          value={companyMissionsDepartmentFilter}
                          onChange={(e) => {
                            setCompanyMissionsDepartmentFilter(e.target.value);
                            setMissionTablePage(1); // Reset to first page when filter changes
                          }}
                          disabled={companyMissionsLoading}
                          className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-green-500 disabled:opacity-50 cursor-pointer"
                        >
                          <option value="all" className="bg-gray-900">All Departments</option>
                          {companyMissionsData.availableDepartments.map((dept) => (
                            <option key={dept} value={dept} className="bg-gray-900">
                              {dept.toUpperCase()}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="text-right">
                      <div className="text-2xl font-bold text-white">{companyMissionsData.totalMissions}</div>
                      <div className="text-xs text-gray-400">Total Missions</div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-green-400">{companyMissionsData.avgVelricScore}</div>
                      <div className="text-xs text-gray-400">Avg Score</div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-purple-400">{companyMissionsData.activeUsers}</div>
                      <div className="text-xs text-gray-400">Active Users</div>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {companyMissionsLoading ? (
                  <div className="w-full h-[350px] flex items-center justify-center">
                    <div className="w-6 h-6 border-2 border-white/20 border-t-green-400 rounded-full animate-spin"></div>
                  </div>
                ) : companyMissionsData.usersMissionsData.length === 0 ? (
                  <div className="w-full py-8 text-center text-gray-400">
                    No user mission activity found
                  </div>
                ) : (
                  <div>
                    <Table>
                      <TableHeader>
                        <TableRow className="border-white/10 hover:bg-transparent">
                          <TableHead className="text-gray-300 w-[50px]">#</TableHead>
                          <TableHead className="text-gray-300">User</TableHead>
                          <TableHead className="text-gray-300 text-center">Missions</TableHead>
                          <TableHead className="text-gray-300 text-center">Avg Score</TableHead>
                          <TableHead className="text-gray-300 w-[200px]">Monthly Activity</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {companyMissionsData.usersMissionsData.map((user, index) => (
                          <TableRow key={user.userId} className="border-white/10 hover:bg-white/5">
                            <TableCell className="text-gray-400 font-medium">
                              {(missionTablePage - 1) * missionTableLimit + index + 1}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center text-white text-sm font-medium overflow-hidden">
                                  {user.profileImage ? (
                                    <img src={user.profileImage} alt={user.name} className="w-full h-full object-cover" />
                                  ) : (
                                    user.name?.charAt(0)?.toUpperCase() || '?'
                                  )}
                                </div>
                                <div>
                                  <div className="text-white font-medium">{user.name}</div>
                                  <div className="text-gray-400 text-xs">{user.email}</div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                                {user.totalMissions}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <span className={`font-medium ${user.avgScore >= 70 ? 'text-green-400' : user.avgScore >= 50 ? 'text-yellow-400' : 'text-gray-400'}`}>
                                {user.avgScore || '-'}
                              </span>
                            </TableCell>
                            <TableCell>
                              <div className="w-[160px] h-[40px] bg-white/5 rounded-md overflow-hidden">
                                <AreaChart 
                                  width={160} 
                                  height={40} 
                                  data={user.monthlyActivity}
                                  margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
                                >
                                  <defs>
                                    <linearGradient id={`sparkline-${user.userId}`} x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#a855f7" stopOpacity={0.4}/>
                                      <stop offset="95%" stopColor="#a855f7" stopOpacity={0.1}/>
                                    </linearGradient>
                                  </defs>
                                  <Area
                                    type="monotone"
                                    dataKey="count"
                                    stroke="#a855f7"
                                    fillOpacity={1}
                                    fill={`url(#sparkline-${user.userId})`}
                                    strokeWidth={2}
                                  />
                                </AreaChart>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    
                    {/* Pagination Controls */}
                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/10">
                      <div className="flex items-center gap-4">
                        <div className="text-sm text-gray-400">
                          Showing {(missionTablePage - 1) * missionTableLimit + 1} to {Math.min(missionTablePage * missionTableLimit, companyMissionsData.pagination.totalUsers)} of {companyMissionsData.pagination.totalUsers} users
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-400">Per page:</span>
                          <select
                            value={missionTableLimit}
                            onChange={(e) => {
                              setMissionTableLimit(Number(e.target.value));
                              setMissionTablePage(1); // Reset to first page when limit changes
                            }}
                            disabled={companyMissionsLoading}
                            className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-sm text-white focus:outline-none focus:border-purple-500 disabled:opacity-50"
                          >
                            {PAGE_LIMIT_OPTIONS.map((option) => (
                              <option key={option} value={option} className="bg-gray-900">
                                {option}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      {companyMissionsData.pagination.totalPages > 1 && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setMissionTablePage(prev => Math.max(1, prev - 1))}
                            disabled={missionTablePage === 1 || companyMissionsLoading}
                            className="p-2 rounded-lg border border-white/10 text-gray-400 hover:bg-white/5 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <div className="flex items-center gap-1">
                            {Array.from({ length: companyMissionsData.pagination.totalPages }, (_, i) => i + 1).map((page) => (
                              <button
                                key={page}
                                onClick={() => setMissionTablePage(page)}
                                disabled={companyMissionsLoading}
                                className={`w-8 h-8 rounded-lg text-sm font-medium transition-all ${
                                  missionTablePage === page
                                    ? 'bg-purple-500 text-white'
                                    : 'text-gray-400 hover:bg-white/5 hover:text-white'
                                } disabled:opacity-50`}
                              >
                                {page}
                              </button>
                            ))}
                          </div>
                          <button
                            onClick={() => setMissionTablePage(prev => Math.min(companyMissionsData.pagination.totalPages, prev + 1))}
                            disabled={missionTablePage === companyMissionsData.pagination.totalPages || companyMissionsLoading}
                            className="p-2 rounded-lg border border-white/10 text-gray-400 hover:bg-white/5 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
            )}
          </>
        )}


        {/* Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div data-tour="ai-job-match" className="min-w-0">
            <motion.div
              className="p-6 rounded-xl cursor-pointer border border-white/10 bg-gradient-to-br from-purple-500/10 to-transparent hover:border-purple-500/50 hover:from-purple-500/20 transition-all h-full"
              onClick={() => setIsJobMatchOpen(true)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="w-12 h-12 rounded-lg bg-purple-600 flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-xl font-bold mb-2 text-white">AI Job Match</h2>
              <p className="text-gray-400 text-sm">
                Get AI-powered candidate matches ranked by fit
              </p>
            </motion.div>
          </div>

          <motion.div
            data-tour="find-candidates"
            className="p-6 rounded-xl cursor-pointer border border-white/10 bg-gradient-to-br from-purple-500/10 to-transparent hover:border-purple-500/50 hover:from-purple-500/20 transition-all"
            onClick={() => router.push("/recruiter/candidates")}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <div className="w-12 h-12 rounded-lg bg-purple-600 flex items-center justify-center mb-4">
              <Search className="w-6 h-6 text-white" />
            </div>
            <h2 className="text-xl font-bold mb-2 text-white">Find Candidates</h2>
            <p className="text-gray-400 text-sm">
              Search by Velric Score and skill clusters
            </p>
          </motion.div>

          <motion.div
            data-tour="inbox-card"
            className="p-6 rounded-xl cursor-pointer border border-white/10 bg-gradient-to-br from-purple-500/10 to-transparent hover:border-purple-500/50 hover:from-purple-500/20 transition-all"
            onClick={() => router.push("/recruiter/inbox")}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <div className="w-12 h-12 rounded-lg bg-purple-600 flex items-center justify-center mb-4">
              <Inbox className="w-6 h-6 text-white" />
            </div>
            <h2 className="text-xl font-bold mb-2 text-white">Inbox</h2>
            <p className="text-gray-400 text-sm">
              Manage interview requests and status
            </p>
          </motion.div>
        </div>

        {/* Interview Pipeline Table */}
        <InterviewPipelineTable 
          recruiterId={user?.recruiter_id || user?.id} 
          companyWide={user?.company_role === 'creator'}
        />
        {process.env.NODE_ENV === 'development' && (
          <div className="mt-2 text-xs text-gray-500">
            Debug - recruiterId: {user?.recruiter_id || user?.id} (user.recruiter_id: {user?.recruiter_id}, user.id: {user?.id})
          </div>
        )}
      </motion.div>

      {/* AI Job Match Modal */}
      <AIJobMatchModal
        isOpen={isJobMatchOpen}
        onClose={() => setIsJobMatchOpen(false)}
      />
    </>
  );
}

const RecruiterDashboard: NextPageWithLayout = () => {
  return (
    <ProtectedDashboardRoute>
      <AccessCodeGuard>
        <RecruiterDashboardContent />
      </AccessCodeGuard>
    </ProtectedDashboardRoute>
  );
};

RecruiterDashboard.getLayout = function getLayout(page: ReactElement) {
  return <RecruiterDashboardLayout activeTab="dashboard">{page}</RecruiterDashboardLayout>;
};

export default RecruiterDashboard;
