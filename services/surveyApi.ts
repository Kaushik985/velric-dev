import {
  AppError,
  AuthError,
  HttpError,
  TimeoutError,
  ServerError,
  ValidationError,
} from "../utils/surveyValidation";
import { supabase, USE_DUMMY } from "../lib/supabaseClient";
import { getLocalStorageItem } from "../utils/envSafe";
import { api } from "../utils/apiClient";

/**
 * =========================
 * TYPE DEFINITIONS
 * =========================
 */
export interface PlatformConnection {
  connected: boolean;
  username: string;
  userId: string | null;
  avatar: string;
  profile: any;
  error: string | null;
  loading: boolean;
  score?: number | null;
  rank?: number | null; // changed to number | null for consistency
}

export interface SurveyFormData {
  fullName: { value: string; error: string | null; touched: boolean };
  educationLevel: { value: string; error: string | null; touched: boolean };
  industry: { value: string; error: string | null; touched: boolean };
  interviewAvailability: {
    value: Array<{ day: string; startTime: string; endTime: string }>;
    timezone: string;
    error: string | null;
    touched: boolean;
  };
  type: { value: string; error: string | null; touched: boolean };
  programmingLanguages: { value: string[]; error: string | null; touched: boolean };
  missionFocus: {
    value: string[];
    error: string | null;
    touched: boolean;
    questionText: string;
    options: string[];
  };
  subAreas: { value: string[]; error: string | null; touched: boolean };
  strengthAreas: { value: string[]; error: string | null; touched: boolean };
  level: { value: string; error: string | null; touched: boolean };
  learningPreference: { value: string; error: string | null; touched: boolean };
  portfolio: {
    file: File | null;
    filePreview: string | null;
    fileError: string | null;
    fileProgress: number;
    url: string;
    urlError: string | null;
    uploadStatus: "uploading" | "success" | "error" | null;
    uploadedUrl: string | null;
    uploadedFilename: string | null;
  };
  headshot: {
    file: File | null;
    filePreview: string | null;
    fileError: string | null;
    fileProgress: number;
    uploadStatus: "uploading" | "success" | "error" | null;
    uploadedUrl: string | null;
    uploadedFilename: string | null;
  };
  platformConnections: {
    github: PlatformConnection;
    codesignal: PlatformConnection;
    hackerrank: PlatformConnection;
  };
  experienceSummary: { value: string; error: string | null; touched: boolean };
  yearOfGraduation: { value: number | string; error: string | null; touched: boolean };
  joiningAvailability: { value: string; error: string | null; touched: boolean };
  logisticsPreferences: {
    currentCountry?: { value: string; error: string | null; touched: boolean };
    currentState?: { value: string; error: string | null; touched: boolean };
    currentCity?: { value: string; error: string | null; touched: boolean };
    currentRegion: { value: string; error: string | null; touched: boolean };
    legalAuthorizedWork?: { value: string; error: string | null; touched: boolean };
    requiresSponsorship?: { value: string; error: string | null; touched: boolean };
    relocationOpenness: { value: string; error: string | null; touched: boolean };
    workPreference?: { value: string; error: string | null; touched: boolean };
    legalWorkRegions: { value: string[]; error: string | null; touched: boolean };
    sponsorshipConsideration: { value: string; error: string | null; touched: boolean };
    sponsorshipRegions: { value: string[]; error: string | null; touched: boolean };
    sponsorshipDependsText: { value: string; error: string | null; touched: boolean };
    relocationRegions: { value: string; error: string | null; touched: boolean };
    remoteWorkInternational?: { value: string; error: string | null; touched: boolean };
    preferredLocations?: { value: string[]; error: string | null; touched: boolean };
    preferredTimezone?: { value: string; error: string | null; touched: boolean };
    error: string | null;
    touched: boolean;
  };
  currentStep: number;
  totalSteps: number;
  isSubmitting: boolean;
  submitError: string | null;
  completedAt: number | null;
  savedAt: number | null;
  isDraft: boolean;
  startedAt: number;
  timeSpentPerStep: { [key: number]: number };
  interactions: Array<{
    timestamp: number;
    step: number;
    action: string;
    data?: any;
    timeSpent?: number;
  }>;
}

export interface SurveySubmissionResponse {
  success: boolean;
  userId: string | null;
  message: string;
  profile: {
    onboarded: boolean;
    completedAt: string;
    surveyData: any;
  };
  redirectUrl: string;
  completedAt: number;
}

/**
 * =========================
 * SUPABASE SUBMISSION
 * =========================
 */

export async function submitSurveyData(
  formData: SurveyFormData,
  surveyExists: boolean
): Promise<SurveySubmissionResponse> {
  try {
    const userData = getLocalStorageItem("velric_user");
    const userId = userData ? JSON.parse(userData).id : "guest";

    console.log('[submitSurveyData] 🚀 Starting survey submission for userId:', userId);

    // Validate minimal required data
    if (!formData.fullName.value || !formData.industry.value) {
      throw new ValidationError("Missing required fields before submission");
    }

    // Prepare payload for Supabase
    const payload = {
      user_id: userId,
      full_name: formData.fullName.value,
      education_level: formData.educationLevel.value,
      industry: formData.industry.value,
      type: formData.type.value || null,
      programming_languages: formData.programmingLanguages?.value || [],
      level: formData.level?.value || null,
      mission_focus: formData.missionFocus.value,
      mission_subareas: formData.subAreas?.value || [],
      strength_areas: formData.strengthAreas.value,
      learning_preference: formData.learningPreference.value,
      portfolio: {
        file: formData.portfolio.uploadedFilename || null,
        url: formData.portfolio.uploadedUrl || formData.portfolio.url || null,
      },
      headshot: {
        file: formData.headshot?.uploadedFilename || null,
        url: formData.headshot?.uploadedUrl || null,
      },
      experience_summary: formData.experienceSummary.value,
      year_of_graduation: formData.yearOfGraduation?.value ? parseInt(String(formData.yearOfGraduation.value)) : null,
      joining_availability: formData.joiningAvailability?.value || null,
      interview_availability: formData.interviewAvailability ? {
        timeSlots: formData.interviewAvailability.value,
        timezone: formData.interviewAvailability.timezone,
      } : null,
      platform_connections: formData.platformConnections,
      logistics_preferences: formData.logisticsPreferences ? (() => {
        const lp = formData.logisticsPreferences;
        const city = lp.currentCity?.value ?? "";
        const stateVal = lp.currentState?.value ?? "";
        const country = lp.currentCountry?.value ?? "";
        const locationParts = [city, stateVal, country].filter(Boolean);
        const current_region = locationParts.length > 0 ? locationParts.join(", ") : (lp.currentRegion?.value || null);
        return {
          current_region,
          current_country: country || null,
          current_state: stateVal || null,
          current_city: city || null,
          legal_authorized_work: lp.legalAuthorizedWork?.value || null,
          requires_sponsorship: lp.requiresSponsorship?.value || null,
          relocation_openness: lp.relocationOpenness?.value || null,
          work_preference: lp.workPreference?.value || null,
          legal_work_regions: lp.legalWorkRegions?.value || [],
          sponsorship_consideration: lp.requiresSponsorship?.value ?? lp.sponsorshipConsideration?.value ?? null,
          sponsorship_regions: lp.sponsorshipRegions?.value || [],
          sponsorship_depends_text: lp.sponsorshipDependsText?.value || null,
          relocation_regions: lp.relocationRegions?.value || null,
          remote_work_international: lp.remoteWorkInternational?.value || null,
          preferred_regions: lp.preferredLocations?.value || [],
          preferred_timezone: lp.preferredTimezone?.value || null,
        };
      })() : null,
      metadata: {
        total_time_spent: Object.values(formData.timeSpentPerStep).reduce(
          (a, b) => a + b,
          0
        ),
        // Only send first 10 and last 10 interactions to keep payload size manageable
        interactions: formData.interactions && formData.interactions.length > 20 
          ? [
              ...formData.interactions.slice(0, 10),
              { timestamp: Date.now(), step: 'summary', action: `...${formData.interactions.length - 20} interactions omitted...` },
              ...formData.interactions.slice(-10)
            ]
          : formData.interactions,
        started_at: formData.startedAt,
        completed_at: Date.now(),
      },
      created_at: new Date().toISOString(),
    };

    // Handle dummy mode or invalid API keys - use API endpoint instead
    if (USE_DUMMY) {
      console.warn("⚠️ Using dummy mode - survey data not persisted");
      // Return mock response for dummy mode
      return {
        success: true,
        userId,
        message: "Survey submitted successfully (demo mode)",
        profile: {
          onboarded: true,
          completedAt: new Date().toISOString(),
          surveyData: payload,
        },
        redirectUrl: "/user-dashboard",
        completedAt: Date.now(),
      };
    }

    // 🔴 CRITICAL: Always use API endpoint to ensure mission_prompt generation happens on server-side
    console.log('[submitSurveyData] 🔄 Using API endpoint for survey submission (enables mission prompt generation)');
    return await submitViaAPIEndpoint(payload, userId, surveyExists);
  } catch (error: any) {
    console.error("❌ submitSurveyData error:", error);

    if (error instanceof ValidationError) throw error;
    if (error instanceof AuthError) throw error;
    if (error instanceof ServerError) throw error;
    if (error instanceof HttpError) throw error;
    if (error instanceof TimeoutError) throw error;

    throw new AppError(
      error.message || "Failed to submit survey. Please try again."
    );
  }
}

// Submit survey via API endpoint (used for both create and update)
async function submitViaAPIEndpoint(
  payload: any,
  userId: string,
  surveyExists: boolean
): Promise<SurveySubmissionResponse> {
  try {
    // Transform payload to API format
    const apiPayload = {
      fullName: payload.full_name,
      educationLevel: payload.education_level,
      industry: payload.industry,
      type: payload.type,
      level: payload.level,
      missionFocus: payload.mission_focus,
      subAreas: payload.mission_subareas,
      strengthAreas: payload.strength_areas,
      learningPreference: payload.learning_preference,
      programmingLanguages: payload.programming_languages || [],
      portfolioFile: payload.portfolio?.file || null,
      portfolioUrl: payload.portfolio?.url || null,
      headshotUrl: payload.headshot?.url || null,
      experienceSummary: payload.experience_summary,
      interviewAvailability: payload.interview_availability || null,
      platformConnections: payload.platform_connections,
      logisticsPreferences: payload.logistics_preferences || null,
      yearOfGraduation: payload.year_of_graduation || null,
      joiningAvailability: payload.joining_availability || null,
      metadata: payload.metadata,
    };

    const payloadSize = JSON.stringify(apiPayload).length;
    console.log(`[submitViaAPIEndpoint] Payload size: ${(payloadSize / 1024).toFixed(2)} KB (interactions: ${apiPayload.metadata?.interactions?.length || 0})`);
    console.log('[submitViaAPIEndpoint] Sub-areas in payload:', {
      subAreas: apiPayload.subAreas,
      count: apiPayload.subAreas?.length || 0
    });
    console.log('[submitViaAPIEndpoint] Year and Joining fields in payload:', {
      yearOfGraduation: apiPayload.yearOfGraduation,
      joiningAvailability: apiPayload.joiningAvailability
    });

    // Use PUT if survey exists, POST if it doesn't
    console.log(`[submitViaAPIEndpoint] Using ${surveyExists ? 'PUT' : 'POST'} method (survey exists: ${surveyExists})`);

    // Use common API client which handles authentication automatically
    const response = surveyExists 
      ? await api.put("/api/survey/submit", apiPayload)
      : await api.post("/api/survey/submit", apiPayload);

    if (!response.success) {
      console.error('[submitViaAPIEndpoint] ❌ API returned failure:', response);
      const data = response.data || response;
      const errorMsg = data.message || response.error || "Failed to save survey data";
      const errors = data.errors || response.errors;
      const errorsDetail = errors
        ? Object.entries(errors)
            .map(([k, v]) => `${k}: ${v}`)
            .join("; ")
        : "";
      const fullMsg = errorsDetail ? `${errorMsg}: ${errorsDetail}` : errorMsg;
      if (data.code === "VALIDATION_ERROR" || response.code === "VALIDATION_ERROR") {
        throw new ValidationError(fullMsg);
      }
      throw new ServerError(fullMsg);
    }

    const result = response.data || response;
    console.log('[submitViaAPIEndpoint] ✅ Survey successfully submitted via API for userId:', userId);

    return {
      success: true,
      userId: result.userId || userId,
      message: result.message || (surveyExists ? "Survey updated successfully" : "Survey submitted successfully"),
      profile: result.profile || {
        onboarded: true,
        completedAt: new Date().toISOString(),
        surveyData: result.surveyData,
      },
      redirectUrl: result.redirectUrl || "/user-dashboard",
      completedAt: result.completedAt || Date.now(),
    };
  } catch (error: any) {
    console.error('[submitViaAPIEndpoint] Error:', error);
    if (
      error instanceof ServerError ||
      error instanceof AuthError ||
      error instanceof ValidationError
    ) {
      throw error;
    }
    throw new ServerError(
      error.message || "Failed to submit survey via API endpoint"
    );
  }
}

/* FILE UPLOAD (Supabase Storage) */

export async function uploadPortfolioFile(
  file: File,
  onProgress?: (progress: number) => void
): Promise<{
  success: boolean;
  filename: string;
  url: string;
  size: number;
  type: string;
  uploadedAt: string;
}> {
  try {
    const maxSize = 10 * 1024 * 1024;
    const allowedTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (file.size > maxSize)
      throw new ValidationError("File too large (max 10MB)");
    if (!allowedTypes.includes(file.type))
      throw new ValidationError("Unsupported file type");

    const fileName = `${Date.now()}_${file.name}`;
    
    console.log("[uploadPortfolioFile] Starting upload:", {
      fileName,
      fileSize: file.size,
      fileType: file.type
    });

    // Add timeout wrapper
    const uploadPromise = supabase.storage
      .from("portfolio_uploads")
      .upload(fileName, file, {
        upsert: false,
        contentType: file.type,
      });

    // Create a timeout promise
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Upload timeout after 30 seconds")), 30000)
    );

    const { data, error } = await Promise.race([uploadPromise, timeoutPromise]) as any;

    if (error) {
      console.error("[uploadPortfolioFile] Supabase error:", error);
      throw new AppError("Upload failed: " + error.message);
    }

    console.log("[uploadPortfolioFile] Upload successful, fetching public URL");

    const { data: urlData } = supabase.storage
      .from("portfolio_uploads")
      .getPublicUrl(fileName);

    console.log("[uploadPortfolioFile] Public URL:", urlData.publicUrl);

    return {
      success: true,
      filename: file.name,
      url: urlData.publicUrl,
      size: file.size,
      type: file.type,
      uploadedAt: new Date().toISOString(),
    };
  } catch (error: any) {
    console.error("[uploadPortfolioFile] Upload error:", error);
    throw new AppError(error.message || "Failed to upload file");
  }
}

/**
 * Parse resume text using OpenAI
 * This function expects the PDF to already be parsed into text on the client-side
 * 
 * @param surveyResponseId - The ID of the survey response record
 * @param pdfText - The extracted text from the PDF (parsed on client-side)
 * @returns Promise with resume_json structured data
 */
export async function parseResumeWithAI(
  surveyResponseId: string,
  pdfText: string
): Promise<{
  success: boolean;
  message: string;
  resume_json: any;
}> {
  try {
    if (!surveyResponseId) {
      throw new ValidationError("Survey response ID is required");
    }

    if (!pdfText || typeof pdfText !== "string") {
      throw new ValidationError("PDF text is required and must be a string");
    }

    console.log("[parseResumeWithAI] 🚀 Starting resume parsing", {
      surveyResponseId,
      textLength: pdfText.length,
      textPreview: pdfText.substring(0, 100)
    });

    const response = await fetch("/api/survey/parseResume", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        surveyResponseId,
        pdfText,
      }),
    });

    console.log("[parseResumeWithAI] API Response status:", response.status);
    const result = await response.json();

    if (!response.ok || !result.success) {
      console.error("[parseResumeWithAI] ❌ Error response:", result);
      throw new ServerError(
        result.error || result.message || "Failed to parse resume"
      );
    }

    console.log("[parseResumeWithAI] ✅ Resume parsed successfully", {
      resumeJsonKeys: result.resume_json ? Object.keys(result.resume_json) : 'No keys',
      resumeJsonPreview: result.resume_json ? JSON.stringify(result.resume_json).substring(0, 100) : 'N/A'
    });

    return {
      success: true,
      message: result.message || "Resume parsed successfully",
      resume_json: result.resume_json,
    };
  } catch (error: any) {
    console.error("[parseResumeWithAI] Error:", error);

    if (error instanceof ValidationError) throw error;
    if (error instanceof ServerError) throw error;

    throw new AppError(
      error.message || "Failed to parse resume. Please try again."
    );
  }
}

/*
// Type Definitions
export interface SurveyFormData {
  fullName: {
    value: string;
    error: string | null;
    touched: boolean;
  };
  educationLevel: {
    value: string;
    error: string | null;
    touched: boolean;
  };
  industry: {
    value: string;
    error: string | null;
    touched: boolean;
  };
  missionFocus: {
    value: string[];
    error: string | null;
    touched: boolean;
    questionText: string;
    options: string[];
  };
  strengthAreas: {
    value: string[];
    error: string | null;
    touched: boolean;
  };
  learningPreference: {
    value: string;
    error: string | null;
    touched: boolean;
  };
  portfolio: {
    file: File | null;
    filePreview: string | null;
    fileError: string | null;
    fileProgress: number;
    url: string;
    urlError: string | null;
    uploadStatus: 'uploading' | 'success' | 'error' | null;
  };
  platformConnections: {
    github: PlatformConnection;
    codesignal: PlatformConnection;
    hackerrank: PlatformConnection;
  };
  // Step 7: Experience Summary
  experienceSummary: {
    value: string;
    error: string | null;
    touched: boolean;
  };
  currentStep: number;
  totalSteps: number;
  isSubmitting: boolean;
  submitError: string | null;
  completedAt: number | null;
  savedAt: number | null;
  isDraft: boolean;
  startedAt: number;
  timeSpentPerStep: { [key: number]: number };
  interactions: Array<{
    timestamp: number;
    step: number;
    action: string;
    data?: any;
    timeSpent?: number;
  }>;
}

export interface PlatformConnection {
  connected: boolean;
  username: string;
  userId: string;
  avatar: string;
  profile: any;
  error: string | null;
  loading: boolean;
  score?: number | null;
  rank?: string | null;
}

export interface SurveySubmissionResponse {
  success: boolean;
  userId: string;
  message: string;
  profile: {
    onboarded: boolean;
    completedAt: string;
    surveyData: any;
  };
  redirectUrl: string;
  completedAt: number;
}

// Utility Functions
const getAuthToken = (): string => {
  try {
    const userData = localStorage.getItem("velric_user");
    if (!userData) {
      throw new AuthError("No authentication token found");
    }
    
    const user = JSON.parse(userData);
    return user.token || user.id || "demo_token"; // Fallback for demo
  } catch (error) {
    throw new AuthError("Invalid authentication data");
  }
};

const fetchWithRetry = async (
  url: string,
  options: RequestInit = {},
  maxRetries: number = 3,
  delayMs: number = 1000
): Promise<Response> => {
  let lastError: Error;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`,
          ...options.headers
        }
      });

      clearTimeout(timeoutId);

      if (response.ok) return response;

      // Don't retry on 4xx errors (except 429)
      if (response.status >= 400 && response.status < 500 && response.status !== 429) {
        const errorData = await response.json().catch(() => ({}));
        throw new HttpError(
          `HTTP ${response.status}: ${errorData.message || response.statusText}`,
          response.status,
          errorData
        );
      }

      lastError = new HttpError(`HTTP ${response.status}`, response.status);
    } catch (error) {
      lastError = error as Error;
      
      if (error instanceof DOMException && error.name === 'AbortError') {
        lastError = new TimeoutError('Request timed out. Please check your connection and try again.');
      }
    }

    // Wait before retry (exponential backoff)
    if (attempt < maxRetries) {
      const delay = delayMs * Math.pow(2, attempt);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw new AppError(`Failed after ${maxRetries} retries: ${lastError.message}`);
};


export async function getSurveyStatus(): Promise<{
  success: boolean;
  userId: string;
  isCompleted: boolean;
  onboarded: boolean;
  lastModified: string | null;
  data: any;
}> {
  try {
    const response = await fetchWithRetry('/api/survey/status');
    const data = await response.json();

    if (!data.success) {
      throw new AppError(data.message || 'Failed to get survey status');
    }

    return data;
  } catch (error) {
    console.error('Survey status error:', error);
    
    if (error instanceof HttpError && error.status === 401) {
      throw new AuthError('Session expired. Please sign in again.');
    }
    
    throw new AppError('Failed to check survey status. Please try again.');
  }
}

export async function updateSurveyData(updates: Partial<SurveyFormData>): Promise<{
  success: boolean;
  message: string;
  updatedAt: string;
  data: any;
}> {
  try {
    if (!updates || typeof updates !== 'object') {
      throw new ValidationError('Invalid update data');
    }

    const response = await fetchWithRetry('/api/survey/update', {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });

    const data = await response.json();

    if (!data.success) {
      throw new AppError(data.message || 'Failed to update survey');
    }

    return data;
  } catch (error) {
    console.error('Survey update error:', error);
    
    if (error instanceof HttpError && error.status === 401) {
      throw new AuthError('Session expired. Please sign in again.');
    }
    
    throw new AppError('Failed to update survey. Please try again.');
  }
}

// File Upload Function
export async function uploadPortfolioFile(
  file: File,
  onProgress?: (progress: number) => void
): Promise<{
  success: boolean;
  filename: string;
  url: string;
  size: number;
  type: string;
  uploadedAt: string;
}> {
  return new Promise((resolve, reject) => {
    try {
      // Validate file
      const maxSize = 10 * 1024 * 1024; // 10MB
      const allowedTypes = [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ];

      if (file.size > maxSize) {
        throw new ValidationError(
          `File too large. Maximum size is 10MB, but you uploaded ${(file.size / 1024 / 1024).toFixed(2)}MB`
        );
      }

      if (!allowedTypes.includes(file.type)) {
        throw new ValidationError(
          `File type not allowed. Supported types: PDF, PNG, JPG, DOC, DOCX`
        );
      }

      // Create FormData
      const formData = new FormData();
      formData.append('file', file);
      formData.append('timestamp', Date.now().toString());
      formData.append('originalName', file.name);

      // Upload with progress tracking
      const xhr = new XMLHttpRequest();

      // Track progress
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const percentComplete = (e.loaded / e.total) * 100;
          onProgress?.(percentComplete);
        }
      });

      // Handle completion
      xhr.addEventListener('load', () => {
        if (xhr.status === 200) {
          try {
            const response = JSON.parse(xhr.responseText);
            if (response.success) {
              resolve(response);
            } else {
              reject(new AppError(response.message || 'Upload failed'));
            }
          } catch (e) {
            reject(new AppError('Invalid response from server'));
          }
        } else {
          reject(new HttpError(`Upload failed: HTTP ${xhr.status}`, xhr.status));
        }
      });

      // Handle errors
      xhr.addEventListener('error', () => {
        reject(new AppError('Network error during upload'));
      });

      xhr.addEventListener('abort', () => {
        reject(new AppError('Upload cancelled'));
      });

      // Send request
      xhr.open('POST', '/api/upload/portfolio');
      xhr.setRequestHeader('Authorization', `Bearer ${getAuthToken()}`);
      xhr.send(formData);

    } catch (error) {
      reject(error);
    }
  });

*/
