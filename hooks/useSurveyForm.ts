import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/router";
import {
  submitSurveyData,
  SurveyFormData,
  uploadPortfolioFile,
  parseResumeWithAI,
} from "../services/surveyApi";
import { validateStep } from "../utils/surveyValidation";
import {
  AppError,
  AuthError,
  ValidationError,
} from "../utils/surveyValidation";
import { useSnackbar } from "./useSnackbar";
import { clearAllSurveyCacheData } from "../utils/authUtils";
import SurveyProgressManager from "../lib/surveyProgressManager";
import { api } from "../utils/apiClient";

// Added missing types
interface PlatformConnection {
  connected: boolean;
  username: string;
  userId: string;
  avatar: string;
  profile: any;
  error: string | null;
  loading: boolean;
  score?: number | null;
  rank?: number | null;
}

interface SurveySubmissionResponse {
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

/** Normalize logistics_preferences from API (snake_case) to form shape (camelCase with .value) */
function normalizeLogisticsFromApi(api: any): SurveyFormData["logisticsPreferences"] {
  if (!api || typeof api !== "object") {
    return initialFormData.logisticsPreferences;
  }
  const v = (snake: string, camel?: string) => {
    const s = api[snake];
    if (s !== undefined && s !== null && s !== "") return s;
    const c = camel ? api[camel] : null;
    if (c && typeof c === "object" && "value" in c) return c.value ?? "";
    return camel && api[camel] !== undefined ? api[camel] : "";
  };
  const arr = (snake: string, camel?: string) => {
    const a = api[snake];
    if (Array.isArray(a)) return a;
    const c = camel ? api[camel] : null;
    if (c && typeof c === "object" && Array.isArray(c.value)) return c.value;
    return [];
  };
  const country = v("current_country", "currentCountry") ?? "";
  const stateVal = v("current_state", "currentState") ?? "";
  const city = v("current_city", "currentCity") ?? "";
  const regionLegacy = v("current_region", "currentRegion") ?? "";
  const regionFromParts = [city, stateVal, country].filter(Boolean).join(", ") || regionLegacy;
  const legalAuth = v("legal_authorized_work", "legalAuthorizedWork") ?? "";
  const requiresSponsorship = v("requires_sponsorship", "requiresSponsorship") ?? v("sponsorship_consideration", "sponsorshipConsideration") ?? "";
  const relOpen = v("relocation_openness", "relocationOpenness") ?? "";
  const workPref = v("work_preference", "workPreference") ?? "";

  return {
    currentCountry: { value: country, error: null, touched: true },
    currentState: { value: stateVal, error: null, touched: true },
    currentCity: { value: city, error: null, touched: true },
    currentRegion: { value: regionFromParts, error: null, touched: true },
    legalAuthorizedWork: { value: legalAuth, error: null, touched: true },
    requiresSponsorship: { value: requiresSponsorship, error: null, touched: true },
    relocationOpenness: { value: relOpen, error: null, touched: true },
    workPreference: { value: workPref, error: null, touched: true },
    legalWorkRegions: { value: arr("legal_work_regions", "legalWorkRegions"), error: null, touched: true },
    sponsorshipConsideration: { value: requiresSponsorship, error: null, touched: true },
    sponsorshipRegions: { value: arr("sponsorship_regions", "sponsorshipRegions"), error: null, touched: true },
    sponsorshipDependsText: { value: v("sponsorship_depends_text", "sponsorshipDependsText") ?? "", error: null, touched: true },
    relocationRegions: { value: v("relocation_regions", "relocationRegions") ?? "", error: null, touched: true },
    remoteWorkInternational: { value: v("remote_work_international", "remoteWorkInternational") ?? "", error: null, touched: true },
    preferredLocations: { value: arr("preferred_regions", "preferredLocations"), error: null, touched: true },
    preferredTimezone: { value: v("preferred_timezone", "preferredTimezone") ?? "", error: null, touched: true },
    error: null,
    touched: true,
  };
}

const initialFormData: SurveyFormData = {
  // Step 1: Basic Information
  fullName: {
    value: "",
    error: null,
    touched: false,
  },
  educationLevel: {
    value: "Bachelors Degree",
    error: null,
    touched: false,
  },
  industry: {
    value: "",
    error: null,
    touched: false,
  },
  
  interviewAvailability: {
    value: [],
    timezone: typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC",
    error: null,
    touched: false,
  },

  // Step 2: Type Selection (Technical or Non-Technical)
  type: {
    value: "",
    error: null,
    touched: false,
  },

  // Step 3: Programming Languages (only for technical users)
  programmingLanguages: {
    value: [],
    error: null,
    touched: false,
  },

  // Step 4: Mission Questions (dynamic)
  missionFocus: {
    value: [],
    error: null,
    touched: false,
    questionText: "",
    options: [],
  },

  // Step 3.5: Sub-Areas (new step)
  subAreas: {
    value: [],
    error: null,
    touched: false,
  },

  // Step 4: Candidate Level
  level: {
    value: "",
    error: null,
    touched: false,
  },

  // Strength Areas (optional / legacy – kept for backward compatibility)
  strengthAreas: {
    value: [],
    error: null,
    touched: false,
  },

  // Learning Preference (no longer a dedicated step)
  learningPreference: {
    value: "",
    error: null,
    touched: false,
  },

  // Step 6: Portfolio (Required - Resume)
  portfolio: {
    file: null,
    filePreview: null,
    fileError: null,
    fileProgress: 0,
    url: "",
    urlError: null,
    uploadStatus: null,
    uploadedUrl: null,
    uploadedFilename: null,
  },

  headshot: {
    file: null,
    filePreview: null,
    fileError: null,
    fileProgress: 0,
    uploadStatus: null,
    uploadedUrl: null,
    uploadedFilename: null,
  },

  // Step 7: Platform Connections (Optional)
  platformConnections: {
    github: {
      connected: false,
      username: "",
      userId: "",
      avatar: "",
      profile: {},
      error: null,
      loading: false,
    },
    codesignal: {
      connected: false,
      username: "",
      userId: "",
      avatar: "",
      score: null,
      profile: {},
      error: null,
      loading: false,
    },
    hackerrank: {
      connected: false,
      username: "",
      userId: "",
      avatar: "",
      rank: null,
      profile: {},
      error: null,
      loading: false,
    },
  },

  // Step 8: Experience Summary
  experienceSummary: {
    value: "",
    error: null,
    touched: false,
  },

  // Step 1: Year of Graduation and Joining Availability
  yearOfGraduation: {
    value: "",
    error: null,
    touched: false,
  },

  joiningAvailability: {
    value: "",
    error: null,
    touched: false,
  },

  // Step 2: Logistics & Work Eligibility
  logisticsPreferences: {
    currentCountry: { value: "", error: null, touched: false },
    currentState: { value: "", error: null, touched: false },
    currentCity: { value: "", error: null, touched: false },
    currentRegion: { value: "", error: null, touched: false },
    legalAuthorizedWork: { value: "", error: null, touched: false },
    requiresSponsorship: { value: "", error: null, touched: false },
    relocationOpenness: { value: "", error: null, touched: false },
    workPreference: { value: "", error: null, touched: false },
    legalWorkRegions: { value: [], error: null, touched: false },
    sponsorshipConsideration: { value: "", error: null, touched: false },
    sponsorshipRegions: { value: [], error: null, touched: false },
    sponsorshipDependsText: { value: "", error: null, touched: false },
    relocationRegions: { value: "", error: null, touched: false },
    remoteWorkInternational: { value: "", error: null, touched: false },
    preferredLocations: { value: [], error: null, touched: false },
    preferredTimezone: { value: "", error: null, touched: false },
    error: null,
    touched: false,
  },

  // Meta/Navigation
  currentStep: 1,
  totalSteps: 10,
  isSubmitting: false,
  submitError: null,
  completedAt: null,

  // Draft persistence
  savedAt: null,
  isDraft: true,

  // Analytics/Tracking
  startedAt: Date.now(),
  timeSpentPerStep: {},
  interactions: [],
};

export function useSurveyForm() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [formData, setFormData] = useState<SurveyFormData>(initialFormData);
  const [stepStartTime, setStepStartTime] = useState<number>(Date.now());
  const [lastUserId, setLastUserId] = useState<string | null>(null);
  const [hasRedirected, setHasRedirected] = useState(false);
  const progressManagerRef = useRef<SurveyProgressManager | null>(null);
  const [isLoadingProgress, setIsLoadingProgress] = useState(true);

  /**
   * Initialize progress manager and load saved survey data
   */
  useEffect(() => {
    const initializeProgressManager = async () => {
      setIsLoadingProgress(true);
      try {
        // Create progress manager with save callback
        progressManagerRef.current = new SurveyProgressManager(async (data) => {
          try {
            console.log("[useSurveyForm] Saving progress:", data);
            const response = await api.post("/api/survey/save-progress", data);
            if (!response.success) {
              console.error("[useSurveyForm] Error saving progress:", response.error);
            } else {
              console.log("[useSurveyForm] Progress saved successfully");
            }
            return response;
          } catch (error) {
            console.error("[useSurveyForm] Error in progress save callback:", error);
            throw error;
          }
        });

        // Load saved progress from database
        console.log("[useSurveyForm] 🔄 Loading saved survey progress...");
        
        // Always load from API - the survey_responses table will return:
        // - null: if no record exists yet (brand new user)
        // - record: if user has previous progress (returning user)
        const progressResponse = await api.get("/api/survey/save-progress");
        console.log("[useSurveyForm] API Response:", progressResponse);

        if (progressResponse.success && progressResponse.data) {
          const savedData = progressResponse.data;
          console.log("[useSurveyForm] ✅ Loaded saved progress:", {
            step: savedData.current_step,
            savedAt: savedData.updated_at,
            allFields: Object.keys(savedData),
            year_of_graduation: savedData.year_of_graduation,
            joining_availability: savedData.joining_availability,
          });

          // Create a completely new merged form data from initial
          const mergedFormData: SurveyFormData = JSON.parse(
            JSON.stringify(initialFormData)
          );

          // Restore basic info with proper structure
          if (savedData.full_name) {
            mergedFormData.fullName = {
              value: savedData.full_name,
              error: null,
              touched: true,
            };
          }
          if (savedData.education_level) {
            mergedFormData.educationLevel = {
              value: savedData.education_level,
              error: null,
              touched: true,
            };
          }
          if (savedData.industry) {
            mergedFormData.industry = {
              value: savedData.industry,
              error: null,
              touched: true,
            };
          }
          if (savedData.type) {
            mergedFormData.type = {
              value: savedData.type,
              error: null,
              touched: true,
            };
          }
          if (savedData.programming_languages) {
            mergedFormData.programmingLanguages = {
              value: savedData.programming_languages,
              error: null,
              touched: true,
            };
          }
          if (savedData.level) {
            mergedFormData.level = {
              value: savedData.level,
              error: null,
              touched: true,
            };
          }
          if (savedData.mission_focus) {
            mergedFormData.missionFocus = {
              ...mergedFormData.missionFocus,
              value: savedData.mission_focus,
              error: null,
              touched: true,
            };
          }
          if (savedData.mission_subareas) {
            mergedFormData.subAreas = {
              value: savedData.mission_subareas,
              error: null,
              touched: true,
            };
          }
          if (savedData.strength_areas) {
            mergedFormData.strengthAreas = {
              value: savedData.strength_areas,
              error: null,
              touched: true,
            };
          }
          if (savedData.learning_preference) {
            mergedFormData.learningPreference = {
              value: savedData.learning_preference,
              error: null,
              touched: true,
            };
          }
          if (savedData.experience_summary) {
            mergedFormData.experienceSummary = {
              value: savedData.experience_summary,
              error: null,
              touched: true,
            };
          }
          if (savedData.year_of_graduation) {
            mergedFormData.yearOfGraduation = {
              value: savedData.year_of_graduation,
              error: null,
              touched: true,
            };
          }
          if (savedData.joining_availability) {
            mergedFormData.joiningAvailability = {
              value: savedData.joining_availability,
              error: null,
              touched: true,
            };
          }
          if (savedData.portfolio) {
            mergedFormData.portfolio = {
              ...mergedFormData.portfolio,
              uploadedUrl: savedData.portfolio?.url || null,
              uploadedFilename: savedData.portfolio?.file || null,
              uploadStatus: savedData.portfolio ? "success" : null,
              file: null,
              filePreview: null,
              fileError: null,
              fileProgress: 0,
              url: savedData.portfolio?.url || "",
              urlError: null,
            };
          }
          if (savedData.platform_connections) {
            mergedFormData.platformConnections = savedData.platform_connections;
          }
          if (savedData.interview_availability) {
            const ia = savedData.interview_availability as {
              timezone?: string;
              timeSlots?: Array<{ day: string; startTime: string; endTime: string }>;
              value?: Array<{ day: string; startTime: string; endTime: string }>;
            };
            const slots = Array.isArray(ia.timeSlots)
              ? ia.timeSlots
              : Array.isArray(ia.value)
                ? ia.value
                : [];
            mergedFormData.interviewAvailability = {
              value: slots,
              timezone:
                ia.timezone ||
                (typeof Intl !== "undefined"
                  ? Intl.DateTimeFormat().resolvedOptions().timeZone
                  : "UTC"),
              error: null,
              touched: true,
            };
          }
          if (savedData.logistics_preferences) {
            mergedFormData.logisticsPreferences = normalizeLogisticsFromApi(
              savedData.logistics_preferences
            );
          }

          // 🔴 CRITICAL: Always restore current step first
          // BUT: If in edit mode, always start from step 1
          const isEditMode = router.query.mode === 'edit';
          const restoredStep = isEditMode ? 1 : (savedData.current_step || 1);
          mergedFormData.currentStep = restoredStep;
          mergedFormData.totalSteps = 10;

          console.log("[useSurveyForm] Setting form data with step:", restoredStep);
          console.log("[useSurveyForm] Restored yearOfGraduation:", mergedFormData.yearOfGraduation);
          console.log("[useSurveyForm] Restored joiningAvailability:", mergedFormData.joiningAvailability);
          setFormData(mergedFormData);
          
          if (progressManagerRef.current) {
            progressManagerRef.current.setCurrentStep(restoredStep);
          }
        } else {
          console.log("[useSurveyForm] No saved progress found, starting fresh");
          setFormData(initialFormData);
        }
      } catch (error) {
        console.error("[useSurveyForm] Error initializing progress manager:", error);
        // Continue with normal initialization if progress loading fails
        setFormData(initialFormData);
      } finally {
        setIsLoadingProgress(false);
        console.log("[useSurveyForm] Progress loading complete");
      }
    };

    initializeProgressManager();

    // Cleanup on unmount - flush any pending saves
    return () => {
      if (progressManagerRef.current) {
        progressManagerRef.current.destroy();
      }
    };
  }, []);

  // 🔴 CRITICAL FIX: Detect user switches and clear stale survey data
  useEffect(() => {
    // Skip check if already redirecting (prevents infinite loops)
    if (hasRedirected) return;

    const checkForUserSwitch = () => {
      try {
        const userDataStr = localStorage.getItem("velric_user");
        const storedLastUserId = localStorage.getItem("velric_survey_last_user_id");

        if (userDataStr) {
          const userData = JSON.parse(userDataStr);
          const currentUserId = userData.id;

          // 🔴 CRITICAL: If user switched to someone with completed survey, redirect away (only once)
          // BUT: Skip redirect if in edit mode (?mode=edit)
          const isEditMode = router.query.mode === 'edit';
          if ((userData.survey_completed_at || userData.surveyCompleted) && !isEditMode) {
            console.warn("🔴 USER HAS COMPLETED SURVEY: Redirecting to dashboard", {
              userId: currentUserId,
              surveyCompletedAt: userData.survey_completed_at,
              surveyCompleted: userData.surveyCompleted,
              isEditMode
            });
            setHasRedirected(true);
            router.replace('/user-dashboard');
            return;
          }

          // If user ID has changed, clear all survey-related data
          if (storedLastUserId && storedLastUserId !== currentUserId) {
            console.warn("🔴 USER SWITCH DETECTED: Clearing stale survey data", {
              oldUserId: storedLastUserId,
              newUserId: currentUserId
            });

            // Use centralized utility to clear ALL survey-related cache
            clearAllSurveyCacheData();

            // Reset form to initial state
            setFormData(initialFormData);
            setLastUserId(currentUserId);
            localStorage.setItem("velric_survey_last_user_id", currentUserId);
            return;
          }

          // First time loading or same user
          if (!storedLastUserId && currentUserId) {
            setLastUserId(currentUserId);
            localStorage.setItem("velric_survey_last_user_id", currentUserId);
          }
        }

        // Now check for new signup (user not onboarded yet)
        if (userDataStr) {
          const userData = JSON.parse(userDataStr);

          if (!userData.onboarded) {
            const surveyStateStr = localStorage.getItem("velric_survey_state");
            if (surveyStateStr) {
              const surveyState = JSON.parse(surveyStateStr);

              if (
                surveyState.currentStep !== 1 &&
                (!surveyState.completedSteps || surveyState.completedSteps.length === 0)
              ) {
                console.warn("🔴 HOOK RESET: Forcing survey back to Step 1 for new signup");

                const resetState = {
                  ...surveyState,
                  currentStep: 1,
                  currentStepIndex: 0,
                  completedSteps: [],
                };
                localStorage.setItem("velric_survey_state", JSON.stringify(resetState));
                localStorage.removeItem("velric_survey_draft");

                setFormData((prev) => ({
                  ...prev,
                  currentStep: 1,
                }));
              }
            }
          }
        }
      } catch (error) {
        console.warn("Error checking user switch or signup state:", error);
      }
    };

    checkForUserSwitch();
  }, [router, hasRedirected]);

  const updateFormData = useCallback(
    (
      updates:
        | Partial<SurveyFormData>
        | ((prevState: SurveyFormData) => Partial<SurveyFormData>)
    ) => {
      setFormData((prevState) => {
        const resolvedUpdates =
          typeof updates === "function" ? updates(prevState) : updates;

        if (
          !resolvedUpdates ||
          typeof resolvedUpdates !== "object" ||
          Object.keys(resolvedUpdates).length === 0
        ) {
          return prevState;
        }

        const newState = {
          ...prevState,
          ...resolvedUpdates,
          updatedAt: Date.now(),
        };

        newState.interactions = [
          ...prevState.interactions,
          {
            timestamp: Date.now(),
            step: prevState.currentStep,
            action: "field_update",
            data: resolvedUpdates,
          },
        ];

        return newState;
      });
    },
    []
  );

  const updateFieldData = useCallback((fieldName: string, fieldData: any) => {
    setFormData((prevState) => ({
      ...prevState,
      [fieldName]: {
        ...(prevState[fieldName as keyof SurveyFormData] as object),
        ...fieldData,
        touched: true,
      },
      updatedAt: Date.now(),
    }));
  }, []);

  // Reset subsequent steps when education level or industry changes on step 1
  const resetSubsequentSteps = useCallback(() => {
    setFormData((prevState) => {
      // Only reset if we're on step 1
      if (prevState.currentStep !== 1) {
        return prevState;
      }

      // Reset all fields from step 2 onwards
      const resetState = {
        ...prevState,
        // Step 2: Type Selection
        type: {
          value: "",
          error: null,
          touched: false,
        },
        // Step 3: Mission Questions
        missionFocus: {
          value: [],
          error: null,
          touched: false,
          questionText: "",
          options: [],
        },
        // Step 3.5: Sub-Areas
        subAreas: {
          value: [],
          error: null,
          touched: false,
        },
        // Step 4: Strength Areas
        strengthAreas: {
          value: [],
          error: null,
          touched: false,
        },
        // Step 4: Learning Preference
        learningPreference: {
          value: "",
          error: null,
          touched: false,
        },
        // Step 5: Portfolio (Optional)
        portfolio: {
          file: null,
          filePreview: null,
          fileError: null,
          fileProgress: 0,
          url: "",
          urlError: null,
          uploadStatus: null,
          uploadedUrl: null,
          uploadedFilename: null,
        },
        // Step 6: Platform Connections (Optional)
        platformConnections: {
          github: {
            connected: false,
            username: "",
            userId: "",
            avatar: "",
            profile: {},
            error: null,
            loading: false,
          },
          codesignal: {
            connected: false,
            username: "",
            userId: "",
            avatar: "",
            score: null,
            profile: {},
            error: null,
            loading: false,
          },
          hackerrank: {
            connected: false,
            username: "",
            userId: "",
            avatar: "",
            rank: null,
            profile: {},
            error: null,
            loading: false,
          },
        },
        // Step 7: Experience Summary
        experienceSummary: {
          value: "",
          error: null,
          touched: false,
        },
        // Step 8: Logistics Preferences
        logisticsPreferences: {
          currentCountry: { value: "", error: null, touched: false },
          currentState: { value: "", error: null, touched: false },
          currentCity: { value: "", error: null, touched: false },
          currentRegion: { value: "", error: null, touched: false },
          legalAuthorizedWork: { value: "", error: null, touched: false },
          requiresSponsorship: { value: "", error: null, touched: false },
          relocationOpenness: { value: "", error: null, touched: false },
          workPreference: { value: "", error: null, touched: false },
          legalWorkRegions: { value: [], error: null, touched: false },
          sponsorshipConsideration: { value: "", error: null, touched: false },
          sponsorshipRegions: { value: [], error: null, touched: false },
          sponsorshipDependsText: { value: "", error: null, touched: false },
          relocationRegions: { value: "", error: null, touched: false },
          remoteWorkInternational: { value: "", error: null, touched: false },
          preferredLocations: { value: [], error: null, touched: false },
          preferredTimezone: { value: "", error: null, touched: false },
          error: null,
          touched: false,
        },
        updatedAt: Date.now(),
      };

      // Update survey state to remove completed steps after step 1
      const surveyStateStr = localStorage.getItem("velric_survey_state");
      const surveyState = surveyStateStr ? JSON.parse(surveyStateStr) : {};
      const updatedSurveyState = {
        ...surveyState,
        completedSteps: [1], // Only keep step 1 as completed
        lastUpdated: new Date().toISOString(),
      };
      localStorage.setItem(
        "velric_survey_state",
        JSON.stringify(updatedSurveyState)
      );

      // Clear draft data for subsequent steps
      const draftData = localStorage.getItem("velric_survey_draft");
      if (draftData) {
        try {
          const draft = JSON.parse(draftData);
          // Only keep step 1 data in draft
          const cleanedDraft = {
            ...draft,
            missionFocus: resetState.missionFocus,
            subAreas: resetState.subAreas,
            strengthAreas: resetState.strengthAreas,
            learningPreference: resetState.learningPreference,
            portfolio: resetState.portfolio,
            platformConnections: resetState.platformConnections,
            experienceSummary: resetState.experienceSummary,
            currentStep: 1,
          };
          localStorage.setItem("velric_survey_draft", JSON.stringify(cleanedDraft));
        } catch (error) {
          console.warn("Failed to clean draft data:", error);
        }
      }

      return resetState;
    });
  }, []);

  const nextStep = useCallback(() => {
    const currentStepTime = Date.now() - stepStartTime;

    setFormData((prevState) => {
      const validation = validateStep(prevState.currentStep, prevState);
      if (!validation.isValid) {
        const updatedState = { ...prevState };
        Object.entries(validation.errors).forEach(([field, error]) => {
          if (updatedState[field as keyof SurveyFormData]) {
            (updatedState[field as keyof SurveyFormData] as any).error = error;
          }
        });
        return updatedState;
      }

      let newStep = Math.min(prevState.currentStep + 1, prevState.totalSteps);

      // Skip step 6 (Programming Languages) for non-technical users
      const isTechnical = prevState.type?.value === 'technical';
      if (!isTechnical && prevState.currentStep === 5) {
        // Skip from step 5 (Sub-Areas) to step 7 (Candidate Level), skipping step 6 (Programming Languages)
        newStep = 7;
      }

      // Save progress before moving to next step
      if (progressManagerRef.current) {
        progressManagerRef.current.setCurrentStep(prevState.currentStep);
        
        // Queue the step data for saving - only queue non-empty values
        const dataToSave: any = {};
        
        // Helper function to check if value is empty
        const isEmpty = (value: any): boolean => {
          if (value === null || value === undefined || value === "") return true;
          if (typeof value === "number" && isNaN(value)) return true;
          // Special case: if it's a numeric string (like "2023"), it's not empty
          if (typeof value === "string" && value.trim() !== "" && !isNaN(Number(value))) return false;
          if (Array.isArray(value) && value.length === 0) return true;
          if (typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0) return true;
          return false;
        };

        // Map step number to fields (step 2 = Logistics, step 3 = Type, ... step 10 = Experience)
        switch (prevState.currentStep) {
          case 1:
            console.log("[useSurveyForm] Queuing Step 1 data:", {
              fullName: prevState.fullName.value,
              educationLevel: prevState.educationLevel.value,
              industry: prevState.industry.value,
              yearOfGraduation: prevState.yearOfGraduation.value,
              joiningAvailability: prevState.joiningAvailability.value,
            });
            if (!isEmpty(prevState.fullName.value))
              dataToSave.full_name = prevState.fullName.value;
            if (!isEmpty(prevState.educationLevel.value))
              dataToSave.education_level = prevState.educationLevel.value;
            if (!isEmpty(prevState.industry.value))
              dataToSave.industry = prevState.industry.value;
            if (!isEmpty(prevState.yearOfGraduation.value))
              dataToSave.year_of_graduation = prevState.yearOfGraduation.value;
            if (!isEmpty(prevState.joiningAvailability.value))
              dataToSave.joining_availability = prevState.joiningAvailability.value;
            break;
          case 2:
            if (!isEmpty(prevState.logisticsPreferences)) {
              const lp = prevState.logisticsPreferences as any;
              const city = lp.currentCity?.value ?? "";
              const stateVal = lp.currentState?.value ?? "";
              const country = lp.currentCountry?.value ?? "";
              const locationParts = [city, stateVal, country].filter(Boolean);
              const current_region = locationParts.length > 0 ? locationParts.join(", ") : (lp.currentRegion?.value ?? null);
              dataToSave.logistics_preferences = {
                current_region,
                current_country: country || null,
                current_state: stateVal || null,
                current_city: city || null,
                legal_authorized_work: lp.legalAuthorizedWork?.value ?? null,
                requires_sponsorship: lp.requiresSponsorship?.value ?? null,
                relocation_openness: lp.relocationOpenness?.value ?? null,
                work_preference: lp.workPreference?.value ?? null,
                legal_work_regions: lp.legalWorkRegions?.value ?? [],
                sponsorship_consideration: lp.requiresSponsorship?.value ?? lp.sponsorshipConsideration?.value ?? null,
                sponsorship_regions: lp.sponsorshipRegions?.value ?? [],
                sponsorship_depends_text: lp.sponsorshipDependsText?.value ?? null,
                relocation_regions: lp.relocationRegions?.value ?? null,
                remote_work_international: lp.remoteWorkInternational?.value ?? null,
                preferred_regions: lp.preferredLocations?.value ?? [],
                preferred_timezone: lp.preferredTimezone?.value ?? null,
              };
            }
            break;
          case 3:
            if (!isEmpty(prevState.type.value))
              dataToSave.type = prevState.type.value;
            break;
          case 4:
            if (!isEmpty(prevState.missionFocus.value))
              dataToSave.mission_focus = prevState.missionFocus.value;
            break;
          case 5:
            if (!isEmpty(prevState.subAreas.value))
              dataToSave.mission_subareas = prevState.subAreas.value;
            break;
          case 6:
            // Programming Languages (technical users only)
            if (!isEmpty(prevState.programmingLanguages.value))
              dataToSave.programming_languages = prevState.programmingLanguages.value;
            break;
          case 7:
            if (!isEmpty(prevState.level.value))
              dataToSave.level = prevState.level.value;
            break;
          case 8:
            // Strength areas are now optional but still saved when present (for backward compatibility)
            if (prevState.strengthAreas && !isEmpty(prevState.strengthAreas.value)) {
              dataToSave.strength_areas = prevState.strengthAreas.value;
            }
            break;
          case 9:
            // Experience summary + interview availability are tied to the Experience step
            if (!isEmpty(prevState.experienceSummary.value))
              dataToSave.experience_summary = prevState.experienceSummary.value;
            if (!isEmpty(prevState.interviewAvailability)) {
              const ia = prevState.interviewAvailability;
              const hasSlots = Array.isArray(ia.value) && ia.value.length > 0;
              const hasTz = ia.timezone && String(ia.timezone).trim();
              if (hasSlots || hasTz)
                dataToSave.interview_availability = {
                  timezone: hasTz ? ia.timezone : (typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC"),
                  timeSlots: Array.isArray(ia.value) ? ia.value : [],
                };
            }
            break;
          case 10:
            // Completion step: nothing extra to save here; final submission handles remaining fields
            break;
        }

        // Only queue if there's data to save
        if (Object.keys(dataToSave).length > 0) {
          // Queue multiple fields for batched saving
          Object.entries(dataToSave).forEach(([key, value]) => {
            console.log(`[nextStep] Queueing field: ${key} = ${JSON.stringify(value)}`);
            if (progressManagerRef.current) {
              progressManagerRef.current.queueUpdate(key, value);
            }
          });
          console.log(`[nextStep] Queued step ${prevState.currentStep} data for save (${Object.keys(dataToSave).length} fields)`);
        } else {
          console.log(`[nextStep] No data to save for step ${prevState.currentStep}`);
        }
      }

      const surveyStateStr = localStorage.getItem("velric_survey_state");
      const surveyState = surveyStateStr ? JSON.parse(surveyStateStr) : {};
      const updatedSurveyState = {
        ...surveyState,
        currentStep: newStep,
        currentStepIndex: newStep - 1,
        completedSteps: [
          ...(surveyState.completedSteps || []),
          prevState.currentStep,
        ],
        lastUpdated: new Date().toISOString(),
      };
      localStorage.setItem(
        "velric_survey_state",
        JSON.stringify(updatedSurveyState)
      );

      return {
        ...prevState,
        currentStep: newStep,
        timeSpentPerStep: {
          ...prevState.timeSpentPerStep,
          [prevState.currentStep]: currentStepTime,
        },
        interactions: [
          ...prevState.interactions,
          {
            timestamp: Date.now(),
            step: prevState.currentStep,
            action: "next_step",
            timeSpent: currentStepTime,
          },
        ],
      };
    });
  }, [stepStartTime]);

  const prevStep = useCallback(() => {
    setFormData((prevState) => {
      let newStep = Math.max(prevState.currentStep - 1, 1);

      // Skip step 6 (Programming Languages) for non-technical users when going back
      const isTechnical = prevState.type?.value === 'technical';
      if (!isTechnical && prevState.currentStep === 7) {
        // Skip from step 7 (Candidate Level) to step 5 (Sub-Areas), skipping step 6 (Programming Languages)
        newStep = 5;
      }

      const surveyStateStr = localStorage.getItem("velric_survey_state");
      const surveyState = surveyStateStr ? JSON.parse(surveyStateStr) : {};
      const updatedSurveyState = {
        ...surveyState,
        currentStep: newStep,
        currentStepIndex: newStep - 1,
        lastUpdated: new Date().toISOString(),
      };
      localStorage.setItem(
        "velric_survey_state",
        JSON.stringify(updatedSurveyState)
      );

      return {
        ...prevState,
        currentStep: newStep,
        interactions: [
          ...prevState.interactions,
          {
            timestamp: Date.now(),
            step: prevState.currentStep,
            action: "prev_step",
          },
        ],
      };
    });
  }, []);

  const canProceed = useCallback(
    (step?: number) => {
      const currentStepToCheck = step || formData.currentStep;
      const validation = validateStep(currentStepToCheck, formData);
      return validation.isValid;
    },
    [formData]
  );

  // Import the parseResumeAndStore function
  // (You may need to add this import at the top of the file)
  // import { parseResumeAndStore } from "../services/surveyApi";
  const parseResumeAndStore = async (surveyResponseId: string, pdfText?: string) => {
    try {
      // If we have parsed PDF text from client-side parsing, use the new flow
      if (pdfText) {
        console.log("[useSurveyForm] Calling parseResumeWithAI with client-parsed PDF text");
        const result = await parseResumeWithAI(surveyResponseId, pdfText);
        return result;
      } else {
        // Fallback: old method (if needed)
        console.log("[useSurveyForm] No PDF text provided, skipping resume parsing");
        return null;
      }
    } catch (err) {
      console.error("[useSurveyForm] Resume parsing failed:", err);
      // Don't throw - let survey submission continue even if resume parsing fails
      return null;
    }
  };

  const submitSurvey = useCallback(async (surveyExists: boolean) => {
    console.log('[submitSurvey] ✅ SUBMISSION STARTED - surveyExists:', surveyExists);
    if (formData.isSubmitting) {
      console.warn("Survey submission already in progress");
      return;
    }

    setFormData((prev) => ({
      ...prev,
      isSubmitting: true,
      submitError: null,
    }));

    try {
      // Validate required steps:
      // Step 1: Basic Info (required)
      // Step 2: Logistics Preferences (required)
      // Step 3: Type Selection (required)
      // Step 4: Mission Questions (required)
      // Step 5: Sub-Areas (required)
      // Step 6: Programming Languages (required for technical users only)
      // Step 7: Candidate Level (required)
      // Step 8: Portfolio Upload (optional at final submission)
      // Step 9: Experience Summary (required)
      // Step 10: Completion/Review (required)
      const isTechnical = formData.type?.value === 'technical';
      const requiredSteps = isTechnical
        ? [1, 2, 3, 4, 5, 6, 7, 9, 10]  // Technical users validate all steps except optional portfolio (8)
        : [1, 2, 3, 4, 5, 7, 9, 10];    // Non-technical users skip step 6 and treat portfolio (8) as optional

      for (const step of requiredSteps) {
        const validation = validateStep(step, formData);
        if (!validation.isValid) {
          console.log('[submitSurvey] ❌ Validation failed for step:', step, validation.errors);
          throw new ValidationError(
            `Please complete step ${step} before submitting`
          );
        }
      }

      console.log('[submitSurvey] ✅ All validation passed');

      // 🔴 FIX: Attach user_id to submission
      const userDataStr = localStorage.getItem("velric_user");
      let userId = "";
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        userId = userData.id || userData.user_id || "";
        userData.onboarded = true;
        localStorage.setItem("velric_user", JSON.stringify(userData));
      }

      const submissionData = {
        ...formData,
        user_id: userId,
        completedAt: Date.now(),
        isDraft: false,
        totalTimeSpent: Object.values(formData.timeSpentPerStep).reduce(
          (sum, time) => sum + time,
          0
        ),
      };

      console.log('[submitSurvey] 📤 Submitting survey to API with experienceSummary:', submissionData.experienceSummary?.value ? `✅ Length: ${submissionData.experienceSummary.value.length}` : '❌ null/undefined');
      // Call API
      console.log('[submitSurvey] 📤 Submitting survey to API...');
      const result: SurveySubmissionResponse = await submitSurveyData(submissionData, surveyExists);

      // If survey response has an id, trigger resume parsing with client-parsed PDF text
      let surveyResponseId = result?.profile?.surveyData?.id;
      console.log('[submitSurvey] ✅ Survey submission response:', {
        success: result.success,
        hasSurveyData: !!result?.profile?.surveyData,
        surveyResponseId: surveyResponseId,
        surveyDataKeys: result?.profile?.surveyData ? Object.keys(result?.profile?.surveyData) : 'N/A'
      });
      
      // Update form to step 10 (completion page) immediately
      const surveyStateStr = localStorage.getItem("velric_survey_state");
      const surveyState = surveyStateStr ? JSON.parse(surveyStateStr) : {};
      const finalSurveyState = {
        ...surveyState,
        currentStep: 10,
        currentStepIndex: 9,
        completedSteps: [1, 2, 3, 4, 5, 6, 7, 8, 9],
        completedAt: new Date().toISOString(),
      };
      localStorage.setItem(
        "velric_survey_state",
        JSON.stringify(finalSurveyState)
      );

      setFormData((prev) => ({
        ...prev,
        currentStep: 10,
        completedAt: result.completedAt,
        isSubmitting: false,
        isDraft: false,
      }));

      // Mark survey as completed in local storage for route guards
      try {
        const userDataStr = localStorage.getItem("velric_user");
        if (userDataStr) {
          const userData = JSON.parse(userDataStr);
          userData.surveyCompleted = true;
          userData.onboarded = true;
          userData.surveyCompletedAt = new Date().toISOString();
          localStorage.setItem("velric_user", JSON.stringify(userData));
        }
      } catch {}

      // Now process resume parsing in background if available
      // Check if portfolio/resume has changed before parsing
      if (result.success && surveyResponseId) {
        // Get the parsed PDF text from form data if available
        const pdfText = (formData.portfolio as any)?.parsedPdfText;
        const currentPortfolioUrl = formData.portfolio?.uploadedUrl || formData.portfolio?.url;
        
        console.log('[submitSurvey] 📄 Resume parsing check:', {
          hasPdfText: !!pdfText,
          pdfTextLength: pdfText?.length || 0,
          surveyResponseId: surveyResponseId,
          currentPortfolioUrl: currentPortfolioUrl ? 'exists' : 'missing'
        });
        
        // Only parse resume if:
        // 1. There is PDF text available
        // 2. The survey was edited AND the portfolio file appears to be new/changed
        // 3. Or this is a new survey (not surveyExists)
        const shouldParseResume = pdfText && (!surveyExists || !currentPortfolioUrl);
        
        if (shouldParseResume) {
          // Fire off resume parsing in background WITHOUT awaiting
          // This prevents blocking the survey submission response
          console.log("[submitSurvey] 🔄 Resume parsing triggered in background (async)");
          parseResumeAndStore(surveyResponseId, pdfText).catch((parseError) => {
            console.warn('[submitSurvey] ⚠️ Resume parsing failed in background:', parseError);
            // Don't fail the survey submission if parsing fails
          });
        } else {
          if (surveyExists && currentPortfolioUrl) {
            console.log("[submitSurvey] ⏭️ Skipping resume parsing - portfolio unchanged");
          } else if (!pdfText) {
            console.log("[submitSurvey] ℹ️ No parsed PDF text available, skipping resume parsing");
          }
        }
      } else {
        console.warn('[submitSurvey] ⚠️ No survey response ID to trigger resume parsing');
      }

      // Route to appropriate location based on mode
      const isEditMode = router.query.mode === 'edit';
      const redirectUrl = isEditMode ? '/profile' : '/user-dashboard';
      console.log('[submitSurvey] 🚀 Redirecting to:', redirectUrl, '(editMode:', isEditMode, ')');
      router.push(redirectUrl);
    } catch (error) {
      console.error("❌ Survey submission error:", error);

      let errorMessage = "Failed to save survey. Please try again.";

      if (error instanceof AuthError) {
        errorMessage = "Session expired. Please sign in again.";
        showSnackbar(errorMessage, "error");
        setTimeout(() => {
          router.push("/login?redirect=/onboard/survey");
        }, 2000);
      } else if (error instanceof ValidationError) {
        errorMessage = error.message;
        showSnackbar(errorMessage, "error");
      } else if (error instanceof AppError) {
        errorMessage = error.message;
        showSnackbar(errorMessage, "error");
      } else {
        showSnackbar(errorMessage, "error");
      }

      setFormData((prev) => ({
        ...prev,
        isSubmitting: false,
        submitError: errorMessage,
      }));
    }
  }, [formData, router]);

  return {
    formData,
    currentStep: formData.currentStep,
    totalSteps: formData.totalSteps,
    isSubmitting: formData.isSubmitting,
    submitError: formData.submitError,
    isCompleted: formData.completedAt !== null,
    isLoadingProgress,
    updateFormData,
    updateFieldData,
    nextStep,
    prevStep,
    resetSubsequentSteps,
    canProceed,
    submitSurvey,
  };
}
