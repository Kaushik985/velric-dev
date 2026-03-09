/**
 * Hook to manage mission generation from user-dashboard
 * Starts generation on mount if missions don't exist
 * Updates Redux state during generation
 * Shows snackbar with status
 */

import { useEffect, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState, AppDispatch } from '@/store';
import {
  startMissionGeneration,
  completeMissionGeneration,
  failMissionGeneration,
  setTotalMissionsAvailable,
} from '@/store/slices/missionGenerationSlice';
import { useSnackbar } from './useSnackbar';
import { api } from '@/utils/apiClient';

interface UseDashboardMissionGenerationProps {
  userId?: string;
  userType?: 'technical' | 'non-technical' | null;
  surveyData?: any;
  hasActiveMissions?: boolean; // Whether user has active missions (in_progress, started, or available)
  hasFetchedMissions?: boolean; // Whether dashboard-batch AND check-pending APIs have completed
  onGenerationStart?: () => void;
  onGenerationComplete?: (missionCount?: number) => void | Promise<void>;
  onGenerationError?: (error: string) => void;
}

export function useDashboardMissionGeneration({
  userId,
  userType,
  surveyData,
  hasActiveMissions = false,
  hasFetchedMissions = false,
  onGenerationStart,
  onGenerationComplete,
  onGenerationError,
}: UseDashboardMissionGenerationProps) {
  const dispatch = useDispatch<AppDispatch>();
  const { showSnackbar } = useSnackbar();
  const { isGenerating } = useSelector((state: RootState) => state.missionGeneration);
  const hasInitiatedGeneration = useRef(false);
  const generationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const generateMissionsInternal = useCallback(async () => {
    if (!userType || !surveyData || !userId) {
      console.log('[Dashboard] Missing requirements for mission generation:', {
        hasUserType: !!userType,
        hasSurveyData: !!surveyData,
        hasUserId: !!userId,
      });
      return;
    }

    // Note: check-pending API is now called after analytics completes in user-dashboard.tsx
    // for both technical and non-technical users. The hasActiveMissions check (based on 
    // analyticsMissions updated with check-pending results) should already prevent generation
    // if pending missions exist, so no need for duplicate check here.

    try {
      dispatch(startMissionGeneration());
      onGenerationStart?.();
      
      showSnackbar('Please wait till the missions are being generated for you', 'info');

      if (userType === 'technical') {
        // V3 Mission Generation (async job – user tracks progress on /missions)
        const response = await api.post('/api/v3/missions/generate', { count: 1 });
        const data = response.data || response;

        if (data.success && data.job_id) {
          dispatch(completeMissionGeneration({ missionCount: 1 }));
          showSnackbar('Mission generation started. Go to Missions to track progress.', 'success');
          onGenerationComplete?.();
          console.log('[Dashboard] ✅ V3 mission generation started, job_id:', data.job_id);
        } else if (data.success && data.resumed && data.job_id) {
          dispatch(completeMissionGeneration({ missionCount: 1 }));
          showSnackbar('Generation in progress. Go to Missions to track progress.', 'info');
          onGenerationComplete?.();
        } else {
          const errorMsg = data.error || 'Failed to start mission generation';
          console.error('[Dashboard] V3 generation failed:', errorMsg);
          dispatch(failMissionGeneration({ error: errorMsg }));
          showSnackbar(errorMsg, 'error');
          onGenerationError?.(errorMsg);
        }
      } else {
        // V1 Mission Generation
        const missionFocus = Array.isArray(surveyData.mission_focus) ? surveyData.mission_focus : [];
        const strengthAreas = Array.isArray(surveyData.strength_areas) ? surveyData.strength_areas : [];
        const interests = [...missionFocus, ...strengthAreas];
        const industry = surveyData.industry;
        const difficulty = surveyData.metadata?.difficulty || 'Intermediate';
        const userBackground =
          surveyData.experience_summary || `${surveyData.education_level || ''} ${industry || ''}`.trim();

        const response = await api.post('/api/missions/generate', {
          resume_json: userBackground,
          mission_prompt: `Generate missions for a ${difficulty} level candidate with the following background: ${userBackground}. Interests: ${interests.join(', ')}. Industry: ${industry}. Create missions that are appropriate for a ${difficulty} level professional.`,
          count: 3,
          userId,
          userBackground,
          interests,
          industry,
          difficulty,
        });

        if (response.success && response.data?.missions) {
          dispatch(completeMissionGeneration({ missionCount: response.data.missions.length }));
          showSnackbar('Successfully generated missions!', 'success');
          onGenerationComplete?.();
          console.log('[Dashboard] ✅ V1 missions generated successfully');
        } else {
          const errorMsg = response.error || 'Failed to generate missions';
          console.error('[Dashboard] V1 generation failed:', errorMsg);
          dispatch(failMissionGeneration({ error: errorMsg }));
          showSnackbar(errorMsg, 'error');
          onGenerationError?.(errorMsg);
        }
      }
    } catch (error: any) {
      const errorMsg = error.message || 'Failed to generate missions. Please try again.';
      console.error('[Dashboard] Error generating missions:', error);
      dispatch(failMissionGeneration({ error: errorMsg }));
      showSnackbar(errorMsg, 'error');
      onGenerationError?.(errorMsg);
    }
  }, [userType, surveyData, userId, dispatch, showSnackbar, onGenerationStart, onGenerationComplete, onGenerationError]);

  // Auto-trigger mission generation on mount if NO active missions exist
  useEffect(() => {
    // Log current state for debugging
    console.log('[Dashboard] Mission generation check:', {
      userId: !!userId,
      userType,
      hasSurveyData: !!surveyData,
      hasActiveMissions,
      hasFetchedMissions,
      isGenerating,
      hasInitiatedGeneration: hasInitiatedGeneration.current,
    });

    // CRITICAL: If user has active missions, NEVER generate - this is the first check
    // NOTE: Do NOT reset hasInitiatedGeneration here - that causes race conditions
    if (hasActiveMissions) {
      console.log('[Dashboard] ℹ️ User has active missions - skipping generation entirely');
      return;
    }

    // Early exit if basic requirements not met
    if (!userId || !userType || !surveyData || isGenerating) {
      return;
    }

    // CRITICAL: Skip if dashboard-batch API and check-pending API haven't completed yet
    // hasFetchedMissions is passed as (hasFetchedDashboardBatch && hasCheckedPending) from dashboard
    // So it's true only when BOTH dashboard-batch AND check-pending have completed
    // Flow: dashboard-batch → check-pending → generate
    // Generate API should ONLY be called AFTER check-pending completes
    if (!hasFetchedMissions) {
      console.log('[Dashboard] ⏳ Waiting for dashboard-batch and check-pending APIs to complete before generating...');
      return;
    }

    // Only initiate if:
    // 1. No active missions exist (already checked above)
    // 2. Haven't already initiated in this session
    // 3. Dashboard-batch API AND check-pending API have both completed (hasFetchedMissions = true)
    if (!hasInitiatedGeneration.current && hasFetchedMissions && !hasActiveMissions) {
      console.log('[Dashboard] 🚀 Auto-initiating mission generation - dashboard-batch and check-pending completed, no active missions found');
      hasInitiatedGeneration.current = true;

      // Add a small delay to ensure check-pending data is fully processed
      generationTimeoutRef.current = setTimeout(() => {
        generateMissionsInternal();
      }, 500);
    }
  }, [userId, userType, surveyData, hasActiveMissions, hasFetchedMissions, isGenerating]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (generationTimeoutRef.current) {
        clearTimeout(generationTimeoutRef.current);
      }
    };
  }, []);

  return {
    isGenerating,
    generateMissionsManually: generateMissionsInternal,
  };
}
