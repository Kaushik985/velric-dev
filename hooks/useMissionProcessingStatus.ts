// hooks/useMissionProcessingStatus.ts
/**
 * Hook to check if missions are currently being processed
 * Uses localStorage and surveys_responses table to determine processing status
 * 
 * How it works:
 * 1. When survey is submitted, localStorage flag is set: processing_mission_${userId}
 * 2. Dashboard polls survey_responses to check if mission_prompt is filled
 * 3. When mission_prompt appears in DB, processing is complete, button is enabled
 * 4. localStorage flag is cleared
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { api } from '@/utils/apiClient';

export interface MissionProcessingStatus {
  isProcessing: boolean;
  hasMissionPrompt: boolean;
}

export function useMissionProcessingStatus(userId?: string, pollingInterval: number = 2000) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasMissionPrompt, setHasMissionPrompt] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const pollTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  const checkMissionStatus = useCallback(async () => {
    if (!userId) return;

    try {
      setIsLoading(true);

      // Check if localStorage indicates processing
      const processingFlag = localStorage.getItem(`processing_mission_${userId}`);
      
      if (!processingFlag) {
        setIsProcessing(false);
        return;
      }

      // Check if survey has mission_prompt yet
      const response = await api.get('/api/survey/get-latest');
      
      if (response.success && response.data) {
        const hasMissionPrompt = !!response.data.mission_prompt;
        setHasMissionPrompt(hasMissionPrompt);

        // If mission_prompt exists, processing is done
        if (hasMissionPrompt) {
          setIsProcessing(false);
          // Clear the processing flag
          localStorage.removeItem(`processing_mission_${userId}`);
          console.log('[Mission Status] ✅ Mission processing complete - missions button enabled');
          return;
        }

        // Still processing
        setIsProcessing(true);
      }
    } catch (error) {
      console.error('Error checking mission processing status:', error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  // Poll for status updates
  useEffect(() => {
    if (!userId) return;

    // Initial check
    checkMissionStatus();

    // Set up polling
    const poll = () => {
      checkMissionStatus();
      if (isProcessing) {
        pollTimeoutRef.current = setTimeout(poll, pollingInterval);
      }
    };

    pollTimeoutRef.current = setTimeout(poll, pollingInterval);

    return () => {
      if (pollTimeoutRef.current) {
        clearTimeout(pollTimeoutRef.current);
      }
    };
  }, [userId, checkMissionStatus, isProcessing, pollingInterval]);

  return {
    isProcessing,
    hasMissionPrompt,
    isLoading,
  };
}
