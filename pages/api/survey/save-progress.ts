import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledServiceClient } from "@/lib/pooledServiceClient";
import { withAuth } from "@/lib/apiAuth";

/**
 * POST /api/survey/save-progress
 * 
 * Saves survey progress step-by-step to avoid repeated database calls
 * This is called after each step is completed to persist data
 * 
 * Body:
 * {
 *   step: number,
 *   fieldName: string,
 *   fieldValue: any,
 *   partialFormData: object (optional, for batch updates)
 * }
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // Only allow POST and GET
  if (req.method !== "POST" && req.method !== "GET") {
    res.setHeader("Allow", "POST, GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    // Authenticate user
    const user = await withAuth(req, res);
    if (!user) {
      // Error already sent by withAuth
      return;
    }

    const userId = user.id;
    const supabase = getPooledServiceClient();

    // GET: Retrieve current progress
    if (req.method === "GET") {
      console.log(`[Survey Progress GET] Fetching progress for user: ${userId}`);
      
      const { data, error } = await supabase
        .from("survey_responses")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error && error.code !== "PGRST116") {
        console.error("[Survey Progress GET] Error fetching progress:", error);
        return res.status(500).json({
          success: false,
          error: error.message,
        });
      }

      if (data) {
        console.log(`[Survey Progress GET] Found survey record for user ${userId}:`, {
          current_step: data.current_step,
          created_at: data.created_at,
          updated_at: data.updated_at,
          recordUserId: data.user_id,
        });
      } else {
        console.log(`[Survey Progress GET] No survey found for user ${userId} - starting fresh`);
      }

      return res.status(200).json({
        success: true,
        data: data || null,
      });
    }

    // POST: Save progress
    const { step, fieldName, fieldValue, partialFormData } = req.body;

    if (!step) {
      return res.status(400).json({
        success: false,
        error: "step is required",
      });
    }

    console.log("[Survey Progress POST] Received request with:", {
      step,
      fieldName,
      hasFieldValue: fieldValue !== undefined,
      partialFormDataKeys: partialFormData ? Object.keys(partialFormData) : null,
      userId,
    });

    // Check if survey exists
    const { data: existingSurvey, error: fetchError } = await supabase
      .from("survey_responses")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchError && fetchError.code !== "PGRST116") {
      console.error("[Survey Progress] Error checking if survey exists:", fetchError);
      return res.status(500).json({
        success: false,
        error: fetchError.message,
      });
    }

    // Helper function to filter out null/empty values
    const filterEmptyValues = (obj: any): any => {
      const filtered: any = {};
      Object.entries(obj).forEach(([key, value]) => {
        // Skip null, undefined, empty strings, or NaN
        if (value === null || value === undefined || value === "" || (typeof value === "number" && isNaN(value))) {
          return;
        }
        // For arrays, skip if empty
        if (Array.isArray(value) && value.length === 0) {
          return;
        }
        // For objects, skip if empty
        if (typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0) {
          return;
        }
        filtered[key] = value;
      });
      return filtered;
    };

    // Prepare the data to save - only include non-empty values
    let dataToSave: any = {};

    if (partialFormData) {
      // Batch update with multiple fields - filter out empty values
      console.log("[Survey Progress] partialFormData received:", JSON.stringify(partialFormData));
      const filteredData = filterEmptyValues(partialFormData);
      console.log("[Survey Progress] After filterEmptyValues, filteredData:", JSON.stringify(filteredData));
      console.log("[Survey Progress] Filtered out fields:", Object.keys(partialFormData).filter(k => !Object.keys(filteredData).includes(k)));
      dataToSave = {
        ...filteredData,
        current_step: step,
        updated_at: new Date().toISOString(),
      };
    } else if (fieldName && fieldValue !== undefined && fieldValue !== null && fieldValue !== "") {
      // Single field update - only if not empty
      dataToSave = {
        [fieldName]: fieldValue,
        current_step: step,
        updated_at: new Date().toISOString(),
      };
    } else {
      // Just update the step
      dataToSave = {
        current_step: step,
        updated_at: new Date().toISOString(),
      };
    }

    // Add user_id to ensure consistency
    dataToSave.user_id = userId;

    let result: any;

    if (existingSurvey) {
      // Update existing record - merge with existing data
      console.log("[Survey Progress] Updating existing survey with dataToSave:", dataToSave);
      
      const { data: updatedData, error: updateError } = await supabase
        .from("survey_responses")
        .update(dataToSave)
        .eq("user_id", userId)
        .select()
        .single();

      if (updateError) {
        console.error("[Survey Progress] Error updating survey:", updateError);
        return res.status(500).json({
          success: false,
          error: updateError.message,
        });
      }

      console.log("[Survey Progress] Update successful, returned data:", {
        current_step: updatedData.current_step,
        year_of_graduation: updatedData.year_of_graduation,
        joining_availability: updatedData.joining_availability,
      });

      result = updatedData;
    } else {
      // Create new record - start with minimal required fields
      console.log("[Survey Progress] Creating new survey with fields:", Object.keys(dataToSave));
      
      // For new records, we need to ensure we have some default values for NOT NULL columns
      const newRecord: any = {
        user_id: userId,
        current_step: step,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        // Add empty defaults for required fields that will be filled later
        full_name: "",
        education_level: "",
        industry: "",
        mission_focus: [],
        strength_areas: [],
      };

      // Merge with the data being saved (overrides defaults)
      Object.entries(dataToSave).forEach(([key, value]) => {
        if (key !== "user_id" && key !== "created_at" && key !== "updated_at") {
          newRecord[key] = value;
        }
      });

      const { data: createdData, error: createError } = await supabase
        .from("survey_responses")
        .insert(newRecord)
        .select()
        .single();

      if (createError) {
        console.error("[Survey Progress] Error creating survey:", createError);
        return res.status(500).json({
          success: false,
          error: createError.message,
        });
      }

      result = createdData;
    }

    return res.status(200).json({
      success: true,
      message: existingSurvey ? "Progress updated successfully" : "Progress saved successfully",
      data: result,
    });
  } catch (error: any) {
    console.error("[Survey Progress] Unexpected error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "An unexpected error occurred",
    });
  }
}
