import Head from "next/head";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { api } from "@/utils/apiClient";
import { motion, AnimatePresence } from "framer-motion";
import { SurveyLayout } from "../../components/survey/SurveyLayout";
import { ProgressBar } from "../../components/survey/ProgressBar";
import { StepBasicInfo } from "../../components/survey/StepBasicInfo";
import { StepTypeSelection } from "../../components/survey/StepTypeSelection";
import { StepProgrammingLanguages } from "../../components/survey/StepProgrammingLanguages";
import { StepMissionQuestions } from "../../components/survey/StepMissionQuestions";
import { StepSubAreas } from "../../components/survey/StepSubAreas";
import { StepCandidateLevel } from "../../components/survey/StepCandidateLevel";
import { StepPortfolioUpload } from "../../components/survey/StepPortfolioUpload";
import { StepExperience } from "../../components/survey/StepExperience";
import { StepLogisticsPreferences } from "../../components/survey/StepLogisticsPreferences";
import { StepCompletion } from "../../components/survey/StepCompletion";
import { useSurveyForm } from "../../hooks/useSurveyForm";
import { AppError, AuthError } from "../../utils/surveyValidation";
import { ProtectedSurveyRoute } from "../../components/auth/ProtectedRoute";
import LoadingSpinner from "../../components/LoadingSpinner";

function SurveyPageContent() {
  const router = useRouter();
  const [isLoadingSurvey, setIsLoadingSurvey] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editMode,setEditMode] = useState(false);
  const [hasRedirected, setHasRedirected] = useState(false);
  const {
    formData,
    currentStep,
    totalSteps,
    isSubmitting,
    submitError,
    updateFormData,
    nextStep,
    prevStep,
    submitSurvey,
    canProceed,
    isCompleted,
    resetSubsequentSteps,
    isLoadingProgress
  } = useSurveyForm();

  // Load survey data using userId from localStorage
  useEffect(() => {
    let lastUserId: string | null = null;

    // 🔴 CRITICAL FIX: Detect user switches on survey page and reload
    const checkUserSwitch = () => {
      try {
        const userDataStr = localStorage.getItem('velric_user');
        if (userDataStr) {
          const userData = JSON.parse(userDataStr);
          const currentUserId = userData.id;

          // First time, just store the user ID
          if (!lastUserId) {
            lastUserId = currentUserId;
            return;
          }

          // If user ID changed, reinitialize survey and clear stale data
          if (lastUserId !== currentUserId) {
            console.warn('🔴 SURVEY PAGE: User switched, clearing stale survey data and reinitializing', {
              previousUserId: lastUserId,
              newUserId: currentUserId
            });
            // Clear stale survey data from previous user
            localStorage.removeItem("velric_survey_draft");
            localStorage.removeItem("velric_survey_state");
            localStorage.removeItem("velric_survey_last_user_id");
            // Store new user ID for survey tracking
            localStorage.setItem("velric_survey_last_user_id", currentUserId);
            
            lastUserId = currentUserId;
            setEditMode(false);
            setIsLoadingSurvey(false);
            setLoadError(null);
            return;
          }
        }
      } catch (error) {
        console.warn('Error checking user switch:', error);
      }
    };

    // Check for user switch periodically
    const interval = setInterval(checkUserSwitch, 1000);

    const initializeSurvey = () => {
      try {
        console.log('Initializing survey...');
        const newState = {
          currentStep: 1,
          currentStepIndex: 0,
          totalSteps: 12,
          completedSteps: [],
          surveyData: {},
          startedAt: new Date().toISOString()
        };
        localStorage.setItem('velric_survey_state', JSON.stringify(newState));
        setEditMode(false);
        return;
      } catch (error) {
        console.warn("Failed to initialize survey:", error);
        localStorage.removeItem("velric_survey_draft");
        localStorage.removeItem("velric_survey_state");
      }
    };

    const loadSurveyDataNow = async () => {
      try {
        console.log('[Survey Page] loadSurveyDataNow called, router.isReady:', router.isReady, 'router.query:', router.query);
        setIsLoadingSurvey(true);
        setLoadError(null);

        // Wait for router to be ready before deciding redirect (needed for ?mode=edit from profile)
        if (!router.isReady) {
          setIsLoadingSurvey(false);
          return;
        }

        // Get userId from localStorage
        const userDataStr = localStorage.getItem('velric_user');
        if (!userDataStr) {
          initializeSurvey();
          setIsLoadingSurvey(false);
          return;
        }

        const user = JSON.parse(userDataStr);
        const userId = user.id;

        if (!userId) {
          initializeSurvey();
          setIsLoadingSurvey(false);
          return;
        }

        // 🔴 CRITICAL FIX: Check if current user's survey is already completed
        // BUT: Allow edit mode if ?mode=edit is in query string
        const isEditMode = router.query.mode === 'edit';
        console.log('[Survey Page] Checking edit mode: router.isReady=', router.isReady, 'router.query.mode=', router.query.mode, 'isEditMode=', isEditMode);
        if ((user.survey_completed_at || user.surveyCompleted) && !isEditMode) {
          console.log('[Survey Page] User already completed survey, redirecting to dashboard', {
            userId,
            surveyCompletedAt: user.survey_completed_at,
            surveyCompleted: user.surveyCompleted,
            isEditMode
          });
          router.replace('/user-dashboard');
          return;
        }

        // Set edit mode if in edit query parameter
        if (isEditMode) {
          console.log('[Survey Page] Edit mode enabled via query parameter');
          setEditMode(true);
        } else {
          console.log('[Survey Page] Edit mode NOT enabled, isEditMode:', isEditMode, 'router.query.mode:', router.query.mode);
        }

        // 🔴 NEW: Don't load survey data from API here - let useSurveyForm hook handle it
        // The hook will load from /api/survey/save-progress and restore the step
        console.log('[Survey Page] Letting hook handle progress loading');
        // Don't call initializeSurvey() here as it resets editMode to false!
        setIsLoadingSurvey(false);
      } catch (error) {
        console.error('Error in loadSurveyData:', error);
        setLoadError('Failed to load survey data. Please try again.');
        setIsLoadingSurvey(false);
      }
    };

    // Initial load
    loadSurveyDataNow();

    // Cleanup interval on unmount
    return () => {
      clearInterval(interval);
    };
  }, [updateFormData, router.query.mode, router.isReady]);

  // Auto-save draft to localStorage
  useEffect(() => {
    if (formData.currentStep > 1 && !isCompleted) {
      try {
        localStorage.setItem("velric_survey_draft", JSON.stringify({
          ...formData,
          savedAt: Date.now(),
          isDraft: true
        }));
      } catch (error) {
        console.warn("Failed to save survey draft:", error);
      }
    }
  }, [formData, isCompleted]);

  const handleNext = async () => {
    console.log('[Survey] handleNext called, currentStep:', currentStep);
    try {
        // On the final step (Completion), submit the survey instead of advancing
        if (currentStep === totalSteps) {
          console.log('[Survey] On final step, submitting survey');
        if (isSubmitting) {
          console.warn("Survey submission already in progress");
          return;
        }
        await submitSurvey(editMode);
        localStorage.removeItem("velric_survey_draft");
      } else {
        console.log('[Survey] Moving to next step from step', currentStep);
        nextStep();
      }
    } catch (error) {
      console.error("Navigation error:", error);
      if (error instanceof AuthError) {
        router.push("/login?redirect=/onboard/survey");
      }
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      prevStep();
    }
  };

  const handleSkip = () => {
    // Only allow skipping optional step: Candidate Level (7)
    if (currentStep === 7) {
      nextStep();
    }
  };

  const renderStep = () => {
    const baseStepProps = {
      formData,
      updateFormData,
      onNext: handleNext,
      onPrev: handlePrev,
      onSkip: handleSkip,
      isSubmitting,
      resetSubsequentSteps
    };

    switch (currentStep) {
      case 1:
        return <StepBasicInfo {...baseStepProps} canProceed={canProceed()} editMode={editMode} />;
      case 2:
        return <StepLogisticsPreferences {...baseStepProps} canProceed={canProceed()} />;
      case 3:
        return <StepTypeSelection {...baseStepProps} canProceed={canProceed()} />;
      case 4:
        return <StepMissionQuestions {...baseStepProps} canProceed={canProceed()} />;
      case 5:
        return <StepSubAreas {...baseStepProps} canProceed={canProceed()} />;
      case 6:
        // Programming Languages - only for technical users (skipped for non-technical)
        return <StepProgrammingLanguages {...baseStepProps} canProceed={canProceed()} />;
      case 7:
        return <StepCandidateLevel {...baseStepProps} canProceed={canProceed()} />;
      case 8:
        return <StepPortfolioUpload {...baseStepProps} canProceed={canProceed()} />;
      case 9:
        return <StepExperience {...baseStepProps} canProceed={canProceed()} />;
      case 10:
        return <StepCompletion {...baseStepProps} canProceed={canProceed()} />;
      default:
        return <StepBasicInfo {...baseStepProps} canProceed={canProceed()} />;
    }
  };

  if (isLoadingSurvey || isLoadingProgress) {
    return (
      <>
        <Head>
          <title>Loading Survey | Velric</title>
        </Head>
        <div className="min-h-screen bg-[#0D0D0D] flex items-center justify-center">
          <LoadingSpinner size="lg" text="Loading your survey..." />
        </div>
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Complete Your Profile | Velric</title>
        <meta name="description" content="Complete your Velric profile to get personalized missions and track your progress" />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <SurveyLayout>
        {/* Progress Bar */}
        <ProgressBar 
          currentStep={currentStep} 
          totalSteps={totalSteps}
          completedSteps={currentStep - 1}
        />

        {/* Error Display */}
        <AnimatePresence>
          {(submitError || loadError) && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 max-w-md w-full mx-4"
            >
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 backdrop-blur-sm">
                <div className="flex items-center space-x-3">
                  <div className="w-6 h-6 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-white text-sm font-bold">!</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-red-400 text-sm font-medium">
                      {submitError || loadError}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Step Content */}
        <div className="flex-1 flex items-center justify-center px-4 py-8">
          <div className="w-full max-w-4xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
              >
                {renderStep()}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </SurveyLayout>
    </>
  );
}

export default function SurveyPage() {
  return (
    <ProtectedSurveyRoute>
      <SurveyPageContent />
    </ProtectedSurveyRoute>
  );
}
