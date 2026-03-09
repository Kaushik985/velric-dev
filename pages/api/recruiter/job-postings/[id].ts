import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

interface JobPostingResponse {
  success: boolean;
  data?: any;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<JobPostingResponse>
) {
  const supabase = getPooledSupabaseClient();
  const { id } = req.query;

  if (!id || typeof id !== "string") {
    return res.status(400).json({
      success: false,
      error: "Job posting ID is required",
    });
  }

  if (req.method === "GET") {
    // GET - Fetch single job posting
    try {
      const { data: jobPosting, error } = await supabase
        .from("job_postings")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        if (error.code === "PGRST116") {
          return res.status(404).json({
            success: false,
            error: "Job posting not found",
          });
        }
        console.error("[Job Posting Detail API] Error fetching:", error);
        return res.status(500).json({
          success: false,
          error: error.message || "Failed to fetch job posting",
        });
      }

      return res.status(200).json({
        success: true,
        data: jobPosting,
      });
    } catch (err: any) {
      console.error("[Job Posting Detail API] Error:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Server error",
      });
    }
  } else if (req.method === "PUT") {
    // PUT - Update job posting
    try {
      const { recruiterId } = req.query;
      const {
        jobTitle,
        jobDescription,
        department,
        location,
        employmentType,
        salaryRange,
        requiredSkills,
        preferredSkills,
        interviewStages,
        status,
      } = req.body;

      if (!recruiterId || typeof recruiterId !== "string") {
        return res.status(400).json({
          success: false,
          error: "recruiterId is required",
        });
      }

      // First, verify ownership or admin permissions
      const { data: existingPosting, error: fetchError } = await supabase
        .from("job_postings")
        .select("recruiter_id, visibility, company_code")
        .eq("id", id)
        .single();

      if (fetchError || !existingPosting) {
        return res.status(404).json({
          success: false,
          error: "Job posting not found",
        });
      }

      // Check if user is owner or admin with company-level access
      let canEdit = existingPosting.recruiter_id === recruiterId;

      if (!canEdit && existingPosting.visibility === "company" && existingPosting.company_code) {
        // Check if user is a creator (admin) in the same company
        const { data: userProfile } = await supabase
          .from("users")
          .select("company_role, company_code")
          .eq("id", recruiterId)
          .single();

        if (userProfile?.company_role === "creator" && userProfile?.company_code === existingPosting.company_code) {
          canEdit = true;
        }
      }

      if (!canEdit) {
        return res.status(403).json({
          success: false,
          error: "You can only edit your own job postings or company postings as an admin",
        });
      }

      // Build update object
      const updates: any = {};

      if (jobTitle !== undefined) {
        if (jobTitle.trim().length === 0) {
          return res.status(400).json({
            success: false,
            error: "Job title cannot be empty",
          });
        }
        updates.job_title = jobTitle;
      }

      if (jobDescription !== undefined) updates.job_description = jobDescription;
      if (department !== undefined) updates.department = department;
      if (location !== undefined) updates.location = location;
      if (employmentType !== undefined) {
        const validTypes = ["full-time", "part-time", "contract", "internship"];
        if (employmentType && !validTypes.includes(employmentType)) {
          return res.status(400).json({
            success: false,
            error: `Invalid employment type`,
          });
        }
        updates.employment_type = employmentType;
      }
      if (salaryRange !== undefined) updates.salary_range = salaryRange;
      if (requiredSkills !== undefined) updates.required_skills = requiredSkills;
      if (preferredSkills !== undefined) updates.preferred_skills = preferredSkills;
      if (interviewStages !== undefined) {
        updates.interview_stages = interviewStages;
        updates.total_stages = Array.isArray(interviewStages) ? interviewStages.length : 0;
      }
      if (status !== undefined) {
        const validStatuses = ["active", "paused", "closed", "draft"];
        if (!validStatuses.includes(status)) {
          return res.status(400).json({
            success: false,
            error: `Invalid status`,
          });
        }
        updates.status = status;
        if (status === "closed") {
          updates.closed_at = new Date().toISOString();
        }
      }

      // Update job posting
      const { data: updatedPosting, error: updateError } = await supabase
        .from("job_postings")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (updateError) {
        console.error("[Job Posting Detail API] Error updating:", updateError);
        return res.status(500).json({
          success: false,
          error: updateError.message || "Failed to update job posting",
        });
      }

      return res.status(200).json({
        success: true,
        data: updatedPosting,
      });
    } catch (err: any) {
      console.error("[Job Posting Detail API] Error:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Server error",
      });
    }
  } else if (req.method === "DELETE") {
    // DELETE - Close job posting (soft delete)
    try {
      const { recruiterId } = req.query;

      if (!recruiterId || typeof recruiterId !== "string") {
        return res.status(400).json({
          success: false,
          error: "recruiterId is required",
        });
      }

      // Verify ownership or admin permissions
      const { data: existingPosting, error: fetchError } = await supabase
        .from("job_postings")
        .select("recruiter_id, visibility, company_code")
        .eq("id", id)
        .single();

      if (fetchError || !existingPosting) {
        return res.status(404).json({
          success: false,
          error: "Job posting not found",
        });
      }

      // Check if user is owner or admin with company-level access
      let canDelete = existingPosting.recruiter_id === recruiterId;

      if (!canDelete && existingPosting.visibility === "company" && existingPosting.company_code) {
        // Check if user is a creator (admin) in the same company
        const { data: userProfile } = await supabase
          .from("users")
          .select("company_role, company_code")
          .eq("id", recruiterId)
          .single();

        if (userProfile?.company_role === "creator" && userProfile?.company_code === existingPosting.company_code) {
          canDelete = true;
        }
      }

      if (!canDelete) {
        return res.status(403).json({
          success: false,
          error: "You can only delete your own job postings or company postings as an admin",
        });
      }

      // Soft delete by marking as closed
      const { data: closedPosting, error: closeError } = await supabase
        .from("job_postings")
        .update({
          status: "closed",
          closed_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (closeError) {
        console.error("[Job Posting Detail API] Error closing:", closeError);
        return res.status(500).json({
          success: false,
          error: closeError.message || "Failed to close job posting",
        });
      }

      return res.status(200).json({
        success: true,
        data: closedPosting,
      });
    } catch (err: any) {
      console.error("[Job Posting Detail API] Error:", err);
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
