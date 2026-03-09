import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

interface JobPostingResponse {
  success: boolean;
  data?: any;
  jobPostings?: any[];
  total?: number;
  pagination?: {
    page: number;
    limit: number;
    totalPages: number;
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<JobPostingResponse>
) {
  const supabase = getPooledSupabaseClient();

  if (req.method === "GET") {
    // GET - List recruiter's job postings + company-level postings
    try {
      const { recruiterId, status, page = "1", limit = "10", companyCode } = req.query;

      if (!recruiterId || typeof recruiterId !== "string") {
        return res.status(400).json({
          success: false,
          error: "recruiterId is required",
        });
      }

      const pageNum = parseInt(page as string);
      const limitNum = parseInt(limit as string);
      const offset = (pageNum - 1) * limitNum;

      // Determine company_code from recruiterId
      let company_code = companyCode as string | undefined;
      if (!company_code) {
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("company_code")
          .eq("id", recruiterId)
          .single();

        if (!userError && userData?.company_code) {
          company_code = userData.company_code;
        }
      }

      // Build query for recruiter's own postings
      let recruiterQuery = supabase
        .from("job_postings")
        .select("*")
        .eq("recruiter_id", recruiterId);

      if (status && typeof status === "string" && status !== "all") {
        recruiterQuery = recruiterQuery.eq("status", status);
      }

      const { data: recruiterPostings, error: recruiterError } = await recruiterQuery
        .order("created_at", { ascending: false });

      if (recruiterError) {
        console.error("[Job Postings API] Error fetching recruiter postings:", recruiterError);
        return res.status(500).json({
          success: false,
          error: recruiterError.message || "Failed to fetch job postings",
        });
      }

      // Build query for company-level postings (visibility='company')
      let companyQuery = supabase
        .from("job_postings")
        .select("*")
        .eq("visibility", "company");

      if (company_code) {
        companyQuery = companyQuery.eq("company_code", company_code);
      }

      if (status && typeof status === "string" && status !== "all") {
        companyQuery = companyQuery.eq("status", status);
      }

      const { data: companyPostings, error: companyError } = await companyQuery
        .order("created_at", { ascending: false });

      if (companyError) {
        console.error("[Job Postings API] Error fetching company postings:", companyError);
      }

      // Combine both arrays and remove duplicates
      const allPostings = [
        ...(recruiterPostings || []),
        ...(companyPostings || [])
      ].filter((posting, index, array) => 
        array.findIndex(p => p.id === posting.id) === index
      );

      // Sort by created_at
      allPostings.sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      // Apply pagination after combining
      const paginatedPostings = allPostings.slice(offset, offset + limitNum);
      const totalPages = Math.ceil(allPostings.length / limitNum);

      return res.status(200).json({
        success: true,
        jobPostings: paginatedPostings,
        total: allPostings.length,
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalPages,
        },
      });
    } catch (err: any) {
      console.error("[Job Postings API] Error:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Server error",
      });
    }
  } else if (req.method === "POST") {
    // POST - Create new job posting
    try {
      const {
        recruiterId,
        jobTitle,
        jobDescription,
        department,
        location,
        employmentType,
        salaryRange,
        requiredSkills,
        preferredSkills,
        interviewStages,
        status = "active",
        visibility = "recruiter", // 'recruiter' or 'company'
        companyCode,
      } = req.body;

      // Validation
      if (!recruiterId || !jobTitle) {
        return res.status(400).json({
          success: false,
          error: "recruiterId and jobTitle are required",
        });
      }

      if (jobTitle.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: "Job title cannot be empty",
        });
      }

      // Validate employment type
      const validEmploymentTypes = [
        "full-time",
        "part-time",
        "contract",
        "internship",
      ];
      if (employmentType && !validEmploymentTypes.includes(employmentType)) {
        return res.status(400).json({
          success: false,
          error: `Invalid employment type. Must be one of: ${validEmploymentTypes.join(", ")}`,
        });
      }

      // Validate status
      const validStatuses = ["active", "paused", "closed", "draft"];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
        });
      }

      // Validate visibility
      const validVisibility = ["recruiter", "company"];
      if (!validVisibility.includes(visibility)) {
        return res.status(400).json({
          success: false,
          error: `Invalid visibility. Must be one of: ${validVisibility.join(", ")}`,
        });
      }

      // Get company_code if not provided
      let company = companyCode;
      if (visibility === "company" && !company) {
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("company_code")
          .eq("id", recruiterId)
          .single();

        if (!userError && userData?.company_code) {
          company = userData.company_code;
        }
      }

      // Insert job posting
      const { data: jobPosting, error } = await supabase
        .from("job_postings")
        .insert({
          recruiter_id: recruiterId,
          job_title: jobTitle,
          job_description: jobDescription || null,
          department: department || null,
          location: location || null,
          employment_type: employmentType || null,
          salary_range: salaryRange || null,
          required_skills: requiredSkills || [],
          preferred_skills: preferredSkills || [],
          interview_stages: interviewStages || [],
          total_stages: (interviewStages && Array.isArray(interviewStages)) ? interviewStages.length : 0,
          status,
          visibility,
          company_code: visibility === "company" ? company : null,
        })
        .select()
        .single();

      if (error) {
        console.error("[Job Postings API] Error creating:", error);
        return res.status(500).json({
          success: false,
          error: error.message || "Failed to create job posting",
        });
      }

      return res.status(201).json({
        success: true,
        data: jobPosting,
      });
    } catch (err: any) {
      console.error("[Job Postings API] Error:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Server error",
      });
    }
  } else {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }
}
