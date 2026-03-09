import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

// MSM department codes that roll up to the main "msm" company
const MSM_DEPARTMENTS = ["msm", "msm-finance", "msm-productmanagement", "msm-marketing", "msm-technology", "msm-education"];

type MonthlyMissionData = {
  month: string;
  year: number;
  completed: number;
  avgScore: number;
};

type UserMissionData = {
  userId: string;
  name: string;
  email: string;
  profileImage: string | null;
  totalMissions: number;
  avgScore: number;
  monthlyActivity: Array<{ month: string; count: number }>;
};

type CompanyMissionsActivityResponse =
  | {
      success: true;
      companyMissionsActivity: MonthlyMissionData[];
      usersMissionsData: UserMissionData[];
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
      // For MSM recruiters, return available department filters
      availableDepartments?: string[];
      selectedDepartment?: string;
    }
  | {
      success: false;
      error: string;
    };

function getMonthName(monthIndex: number): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[monthIndex];
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CompanyMissionsActivityResponse>
) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  try {
    const { recruiterId, page: pageParam, limit: limitParam, departmentFilter } = req.query;

    if (!recruiterId || typeof recruiterId !== "string") {
      return res.status(400).json({ success: false, error: "Recruiter ID is required" });
    }

    // Pagination parameters
    const page = parseInt(pageParam as string) || 1;
    const limit = parseInt(limitParam as string) || 5;

    const supabase = getPooledSupabaseClient();

    // Get the recruiter's company
    const { data: recruiter, error: recruiterError } = await supabase
      .from("users")
      .select("company")
      .eq("id", recruiterId)
      .single();

    if (recruiterError) {
      console.error("[Company Missions Activity] Error fetching recruiter:", recruiterError);
      return res.status(500).json({ success: false, error: "Failed to fetch recruiter data" });
    }

    if (!recruiter?.company) {
      return res.status(200).json({
        success: true,
        companyMissionsActivity: [],
        usersMissionsData: [],
        totalMissions: 0,
        avgVelricScore: 0,
        company: "",
        activeUsers: 0,
        pagination: { page, limit, totalUsers: 0, totalPages: 0 },
      });
    }

    const company = recruiter.company;
    
    // Determine if this is an MSM recruiter (main company "msm" can see all departments)
    const isMsmMainRecruiter = company === "msm";
    const isMsmDepartmentRecruiter = MSM_DEPARTMENTS.includes(company) && company !== "msm";
    
    // Determine which companies to query
    let companiesToQuery: string[] = [company];
    let availableDepartments: string[] | undefined;
    let selectedDepartment: string | undefined;
    
    if (isMsmMainRecruiter) {
      // MSM main recruiter can see all departments
      availableDepartments = MSM_DEPARTMENTS;
      
      if (departmentFilter && typeof departmentFilter === "string" && MSM_DEPARTMENTS.includes(departmentFilter)) {
        // Filter by specific department
        companiesToQuery = [departmentFilter];
        selectedDepartment = departmentFilter;
      } else {
        // Show all MSM users
        companiesToQuery = MSM_DEPARTMENTS;
        selectedDepartment = "all";
      }
    } else if (isMsmDepartmentRecruiter) {
      // MSM department recruiter can only see their own department
      companiesToQuery = [company];
    }

    // Get all users from the company/companies (excluding recruiters) with their details
    const { data: companyUsers, error: usersError } = await supabase
      .from("users")
      .select("id, name, email, profile_image")
      .in("company", companiesToQuery)
      .eq("is_recruiter", false);

    if (usersError) {
      console.error("[Company Missions Activity] Error fetching company users:", usersError);
      return res.status(500).json({ success: false, error: "Failed to fetch company users" });
    }

    const userIds = (companyUsers || []).map((u: any) => u.id);

    if (userIds.length === 0) {
      return res.status(200).json({
        success: true,
        companyMissionsActivity: [],
        usersMissionsData: [],
        totalMissions: 0,
        avgVelricScore: 0,
        company,
        activeUsers: 0,
        pagination: { page, limit, totalUsers: 0, totalPages: 0 },
      });
    }

    // Create user map for quick lookup
    const userMap = new Map<string, any>();
    (companyUsers || []).forEach((u: any) => {
      userMap.set(u.id, u);
    });

    // Initialize months array for the current year (Jan-Dec)
    const now = new Date();
    const currentYear = now.getFullYear();
    
    const months: MonthlyMissionData[] = [];
    for (let i = 0; i < 12; i++) {
      months.push({
        month: getMonthName(i),
        year: currentYear,
        completed: 0,
        avgScore: 0,
      });
    }

    // Track scores for averaging
    const monthScores: { [key: number]: number[] } = {};
    for (let i = 0; i < 12; i++) {
      monthScores[i] = [];
    }

    // Track per-user data
    const userMissionsMap = new Map<string, {
      totalMissions: number;
      scores: number[];
      monthlyActivity: { [key: number]: number };
    }>();

    // Initialize user data
    userIds.forEach((userId: string) => {
      const monthlyActivity: { [key: number]: number } = {};
      for (let i = 0; i < 12; i++) {
        monthlyActivity[i] = 0;
      }
      userMissionsMap.set(userId, {
        totalMissions: 0,
        scores: [],
        monthlyActivity,
      });
    });

    let totalMissions = 0;
    let allScores: number[] = [];
    const activeUserIds = new Set<string>();

    // Fetch V1 missions (from user_mission table)
    const { data: v1Missions, error: v1Error } = await supabase
      .from("user_mission")
      .select("user_id, completed_at, velric_score, status")
      .in("user_id", userIds)
      .in("status", ["completed", "graded"])
      .not("completed_at", "is", null);

    if (v1Error) {
      console.error("[Company Missions Activity] Error fetching V1 missions:", v1Error);
    }

    // Process V1 missions
    if (v1Missions && v1Missions.length > 0) {
      v1Missions.forEach((mission: any) => {
        const completedDate = new Date(mission.completed_at);
        const missionMonth = completedDate.getMonth();
        const missionYear = completedDate.getFullYear();

        if (missionYear === currentYear && missionMonth >= 0 && missionMonth < 12) {
          months[missionMonth].completed++;
          totalMissions++;
          activeUserIds.add(mission.user_id);

          // Track per-user data
          const userData = userMissionsMap.get(mission.user_id);
          if (userData) {
            userData.totalMissions++;
            userData.monthlyActivity[missionMonth]++;
          }

          if (mission.velric_score !== null && mission.velric_score !== undefined) {
            const score = typeof mission.velric_score === 'number' 
              ? mission.velric_score 
              : parseFloat(mission.velric_score);
            if (!isNaN(score)) {
              monthScores[missionMonth].push(score);
              allScores.push(score);
              if (userData) {
                userData.scores.push(score);
              }
            }
          }
        }
      });
    }

    // Fetch V2 missions (from mutated_missions table)
    const { data: v2Missions, error: v2Error } = await supabase
      .from("mutated_missions")
      .select("id, user_id, status, updated_at")
      .in("user_id", userIds)
      .in("status", ["passed", "failed"]);

    if (v2Error) {
      console.error("[Company Missions Activity] Error fetching V2 missions:", v2Error);
    }

    // Fetch V2 mission scores
    const v2MissionIds = (v2Missions || []).map((m: any) => m.id);
    const v2ScoresMap = new Map<string, { score: number; completedAt: string }>();

    if (v2MissionIds.length > 0) {
      const { data: v2Submissions, error: v2SubmissionsError } = await supabase
        .from("mission_submissions")
        .select("mutated_mission_id, final_score, attempt_number, graded_at")
        .in("mutated_mission_id", v2MissionIds)
        .not("final_score", "is", null)
        .order("attempt_number", { ascending: false });

      if (v2SubmissionsError) {
        console.error("[Company Missions Activity] Error fetching V2 submissions:", v2SubmissionsError);
      } else if (v2Submissions) {
        const missionSubmissionsMap = new Map<string, any>();
        v2Submissions.forEach((sub: any) => {
          const missionId = sub.mutated_mission_id;
          const existing = missionSubmissionsMap.get(missionId);
          if (!existing || sub.attempt_number > existing.attempt_number) {
            missionSubmissionsMap.set(missionId, sub);
          }
        });

        missionSubmissionsMap.forEach((submission, missionId) => {
          const score = typeof submission.final_score === 'number'
            ? submission.final_score
            : Number(submission.final_score);

          if (!isNaN(score)) {
            v2ScoresMap.set(missionId, {
              score,
              completedAt: submission.graded_at
            });
          }
        });
      }
    }

    // Process V2 missions
    if (v2Missions && v2Missions.length > 0) {
      v2Missions.forEach((mission: any) => {
        const submissionData = v2ScoresMap.get(mission.id);
        const completedAt = submissionData?.completedAt || mission.updated_at;
        const completedDate = new Date(completedAt);
        const missionMonth = completedDate.getMonth();
        const missionYear = completedDate.getFullYear();

        if (missionYear === currentYear && missionMonth >= 0 && missionMonth < 12) {
          months[missionMonth].completed++;
          totalMissions++;
          activeUserIds.add(mission.user_id);

          // Track per-user data
          const userData = userMissionsMap.get(mission.user_id);
          if (userData) {
            userData.totalMissions++;
            userData.monthlyActivity[missionMonth]++;
          }

          if (submissionData?.score !== undefined) {
            monthScores[missionMonth].push(submissionData.score);
            allScores.push(submissionData.score);
            if (userData) {
              userData.scores.push(submissionData.score);
            }
          }
        }
      });
    }

    // Calculate average scores per month
    months.forEach((month, index) => {
      const scores = monthScores[index];
      if (scores.length > 0) {
        month.avgScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
      }
    });

    // Calculate overall average score
    const avgVelricScore = allScores.length > 0
      ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length)
      : 0;

    // Build per-user missions data
    const usersMissionsData: UserMissionData[] = [];
    userMissionsMap.forEach((data, odataId) => {
      const user = userMap.get(odataId);
      if (user) {
        const monthlyActivity = [];
        for (let i = 0; i < 12; i++) {
          monthlyActivity.push({
            month: getMonthName(i),
            count: data.monthlyActivity[i],
          });
        }

        const avgScore = data.scores.length > 0
          ? Math.round(data.scores.reduce((a, b) => a + b, 0) / data.scores.length)
          : 0;

        usersMissionsData.push({
          userId: odataId,
          name: user.name || 'Unknown',
          email: user.email || '',
          profileImage: user.profile_image || null,
          totalMissions: data.totalMissions,
          avgScore,
          monthlyActivity,
        });
      }
    });

    // Sort by total missions descending (highest first)
    usersMissionsData.sort((a, b) => b.totalMissions - a.totalMissions);

    // Calculate pagination
    const totalUsers = usersMissionsData.length;
    const totalPages = Math.ceil(totalUsers / limit);
    const startIndex = (page - 1) * limit;
    const paginatedUsers = usersMissionsData.slice(startIndex, startIndex + limit);

    console.log(`[Company Missions Activity] Company: ${company}, Total Missions: ${totalMissions}, Active Users: ${activeUserIds.size}, Page: ${page}/${totalPages}, Selected: ${selectedDepartment || 'N/A'}`);

    return res.status(200).json({
      success: true,
      companyMissionsActivity: months,
      usersMissionsData: paginatedUsers,
      totalMissions,
      avgVelricScore,
      company,
      activeUsers: activeUserIds.size,
      pagination: {
        page,
        limit,
        totalUsers,
        totalPages,
      },
      ...(availableDepartments && { availableDepartments }),
      ...(selectedDepartment && { selectedDepartment }),
    });
  } catch (err: any) {
    console.error("[Company Missions Activity] Unexpected error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}
