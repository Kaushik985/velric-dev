import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

// MSM department codes that roll up to the main "msm" company
const MSM_DEPARTMENTS = ["msm", "msm-finance", "msm-productmanagement", "msm-marketing", "msm-technology", "msm-education"];

type MonthlyUserCount = {
  month: string;
  year: number;
  count: number;
};

type CompanyUsersActivityResponse =
  | {
      success: true;
      companyUsersActivity: MonthlyUserCount[];
      totalUsers: number;
      company: string;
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
  res: NextApiResponse<CompanyUsersActivityResponse>
) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  try {
    const { recruiterId, departmentFilter } = req.query;

    if (!recruiterId || typeof recruiterId !== "string") {
      return res.status(400).json({ success: false, error: "Recruiter ID is required" });
    }

    const supabase = getPooledSupabaseClient();

    // Get the recruiter's company
    const { data: recruiter, error: recruiterError } = await supabase
      .from("users")
      .select("company")
      .eq("id", recruiterId)
      .single();

    if (recruiterError) {
      console.error("[Company Users Activity] Error fetching recruiter:", recruiterError);
      return res.status(500).json({ success: false, error: "Failed to fetch recruiter data" });
    }

    if (!recruiter?.company) {
      return res.status(200).json({
        success: true,
        companyUsersActivity: [],
        totalUsers: 0,
        company: "",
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

    // Get all users from the company/companies (excluding recruiters)
    const { data: companyUsers, error: usersError } = await supabase
      .from("users")
      .select("id, created_at")
      .in("company", companiesToQuery)
      .eq("is_recruiter", false);

    if (usersError) {
      console.error("[Company Users Activity] Error fetching company users:", usersError);
      return res.status(500).json({ success: false, error: "Failed to fetch company users" });
    }

    // Initialize months array for the current year (Jan-Dec)
    const now = new Date();
    const currentYear = now.getFullYear();
    
    const months: MonthlyUserCount[] = [];
    for (let i = 0; i < 12; i++) {
      months.push({
        month: getMonthName(i),
        year: currentYear,
        count: 0,
      });
    }

    // Count users by month of signup
    if (companyUsers && companyUsers.length > 0) {
      companyUsers.forEach((user: any) => {
        if (user.created_at) {
          const createdDate = new Date(user.created_at);
          const userMonth = createdDate.getMonth();
          const userYear = createdDate.getFullYear();

          // Only count users from current year
          if (userYear === currentYear && userMonth >= 0 && userMonth < 12) {
            months[userMonth].count++;
          }
        }
      });
    }

    const totalUsers = companyUsers?.length || 0;

    console.log(`[Company Users Activity] Company: ${company}, Total Users: ${totalUsers}, Selected: ${selectedDepartment || 'N/A'}`);

    return res.status(200).json({
      success: true,
      companyUsersActivity: months,
      totalUsers,
      company,
      ...(availableDepartments && { availableDepartments }),
      ...(selectedDepartment && { selectedDepartment }),
    });
  } catch (err: any) {
    console.error("[Company Users Activity] Unexpected error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}
