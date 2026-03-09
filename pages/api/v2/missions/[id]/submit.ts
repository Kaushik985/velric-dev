/**
 * Mission Submission API - V2 (ASYNC VERSION)
 * POST /api/v2/missions/[id]/submit
 *
 * Accepts user code, queues test execution and grading on backend
 * Returns immediately to avoid long wait times on frontend
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import {
  getMutatedMissionById,
  updateMissionStatus,
  incrementAttemptCount,
  createSubmission,
  getLatestSubmission,
  updateSubmissionWithTestResults,
  getActiveMissionsForUser,
} from '@/lib/mutatedMissionClient';
import { MutatedMission } from '@/types/blueprint';

interface SubmitRequest {
  code: string;
  tabSwitchCount?: number;
  baselinePassingTests?: string[];
  violationType?: string;
}

interface SubmitResponse {
  success: boolean;
  submissionId: string;
  redirectUrl: string;
  message: string;
  isLast?: boolean; // True if this was the last active mission
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SubmitResponse>
) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      submissionId: '',
      redirectUrl: '',
      message: '',
      error: 'Method not allowed. Use POST.',
    });
  }

  // Authenticate user
  const user = await withAuth(req, res);
  if (!user) return;

  const { id } = req.query;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({
      success: false,
      submissionId: '',
      redirectUrl: '',
      message: '',
      error: 'Mission ID is required',
    });
  }

  try {
    console.log('[V2Submit] Full request body:', req.body);
    const { code, tabSwitchCount = 0, baselinePassingTests = [], violationType } = req.body as SubmitRequest;
    console.log('[V2Submit] Extracted: tabSwitchCount=', tabSwitchCount, 'type=', typeof tabSwitchCount, 'isNaN=', isNaN(Number(tabSwitchCount)));
    
    // Ensure tabSwitchCount is a number
    const parsedTabSwitchCount = parseInt(String(tabSwitchCount), 10) || 0;
    console.log('[V2Submit] Parsed tabSwitchCount=', parsedTabSwitchCount, 'type=', typeof parsedTabSwitchCount);

    // Handle fullscreen violation - skip AI grading and directly grade 0
    if (violationType === "fullscreen_exit") {
      console.log(`[V2Submit] Fullscreen violation detected for user ${user.id}, mission ${id}`);
      
      // Fetch mission
      const mission = await getMutatedMissionById(id);
      if (!mission) {
        return res.status(404).json({
          success: false,
          submissionId: '',
          redirectUrl: '',
          message: '',
          error: 'Mission not found',
        });
      }
      
      // Create submission with violation
      const submissionResult = await createSubmission({
        missionId: id,
        userId: user.id,
        attemptNumber: mission.attemptCount + 1,
        submittedCode: code || '',
        testsPassed: false,
        testsRun: 0,
        testsSucceeded: 0,
        testsFailed: 0,
        testOutput: '',
        testDetails: { testResults: [] },
        executionTimeMs: 0,
        tabSwitchCount: parsedTabSwitchCount,
      });
      
      if (!submissionResult.success || !submissionResult.id) {
        return res.status(500).json({
          success: false,
          submissionId: '',
          redirectUrl: '',
          message: '',
          error: 'Failed to create submission',
        });
      }
      
      const submissionId = submissionResult.id;
      console.log('[V2Submit] Created violation submission:', submissionId);
      
      // Import the updateSubmissionGrade function
      const { updateSubmissionGrade, updateMissionStatus } = await import('@/lib/mutatedMissionClient');
      
      // Directly update with 0 grade - no AI grading
      await updateSubmissionGrade(submissionId, {
        aiGrade: 0,
        aiFeedback: "This submission was automatically submitted with a grade of 0 due to a fullscreen mode violation. During the mission, you exited fullscreen mode which is against the mission guidelines. Please ensure you stay in fullscreen mode during future missions to avoid this penalty.",
        aiAnalysis: {
          violationType: "fullscreen_exit",
          reason: "User exited fullscreen mode during the mission"
        },
        finalScore: 0,
        letterGrade: "F",
        velricScoreDelta: 0,
      });
      
      // Update mission status to failed
      await updateMissionStatus(id, 'failed');
      
      console.log('[V2Submit] Fullscreen violation submission graded with 0');
      
      return res.status(200).json({
        success: true,
        submissionId: submissionId,
        redirectUrl: '/user-dashboard',
        message: 'Submission auto-submitted due to fullscreen violation.',
        isLast: false,
      });
    }

    // Validate code
    if (!code || typeof code !== 'string') {
      return res.status(400).json({
        success: false,
        submissionId: '',
        redirectUrl: '',
        message: '',
        error: 'Code is required',
      });
    }

    if (code.length > 100000) {
      return res.status(400).json({
        success: false,
        submissionId: '',
        redirectUrl: '',
        message: '',
        error: 'Code exceeds maximum length (100KB)',
      });
    }

    // Fetch user's company information
    const { getPooledAnonClient } = await import('@/lib/pooledAnonClient');
    const supabase = getPooledAnonClient();
    let userCompany: string | null = null;
    
    try {
      const { data: userData } = await supabase
        .from("users")
        .select("company")
        .eq("id", user.id)
        .single();
      
      if (userData?.company) {
        userCompany = userData.company;
        console.log('[V2Submit] User company found:', userCompany);
      }
    } catch (err) {
      console.warn('[V2Submit] Error fetching user company:', err);
    }

    // Fetch mission
    const mission = await getMutatedMissionById(id);

    if (!mission) {
      return res.status(404).json({
        success: false,
        submissionId: '',
        redirectUrl: '',
        message: '',
        error: 'Mission not found',
      });
    }

    // Security check
    if (mission.userId !== user.id) {
      return res.status(403).json({
        success: false,
        submissionId: '',
        redirectUrl: '',
        message: '',
        error: 'Access denied. This mission belongs to another user.',
      });
    }

    // Check mission status
    if (mission.status !== 'started') {
      if (mission.status === 'pending') {
        return res.status(400).json({
          success: false,
          submissionId: '',
          redirectUrl: '',
          message: '',
          error: 'Mission has not been started. Start the mission first.',
        });
      }
      if (mission.status === 'passed' || mission.status === 'failed') {
        return res.status(400).json({
          success: false,
          submissionId: '',
          redirectUrl: '',
          message: '',
          error: 'Mission is already completed. You cannot submit again.',
        });
      }
    }

    // Increment attempt count
    const attemptResult = await incrementAttemptCount(id);
    const attemptCount = attemptResult.newCount || mission.attemptCount + 1;

    console.log(`[V2Submit] User ${user.id} submitting attempt ${attemptCount} for mission ${id}`);

    // Get or create submission record
    console.log('[V2Submit] About to create/reuse submission with parsedTabSwitchCount:', parsedTabSwitchCount, 'type:', typeof parsedTabSwitchCount);
    let submission = await getLatestSubmission(id);
    let submissionId: string;

    if (submission && !submission.graded_at) {
      // Reuse existing in-progress submission
      submissionId = submission.id;
      
      // Update existing submission with company and tab switch count if not already set
      try {
        const { getPooledAnonClient } = await import('@/lib/pooledAnonClient');
        const anonClient = getPooledAnonClient();
        const updatePayload: any = {};
        
        if (userCompany && !submission.company) {
          updatePayload.company = userCompany;
        }
        
        // Always update tab_switch_count if provided
        if (parsedTabSwitchCount > 0) {
          updatePayload.tab_switch_count = parsedTabSwitchCount;
          console.log('[V2Submit] Updating existing submission tab_switch_count to:', parsedTabSwitchCount);
        }
        
        if (Object.keys(updatePayload).length > 0) {
          await anonClient
            .from('mission_submissions')
            .update(updatePayload)
            .eq('id', submissionId);
          console.log('[V2Submit] Updated existing submission:', updatePayload);
        }
      } catch (err) {
        console.warn('[V2Submit] Error updating submission:', err);
      }
    } else {
      // Create new submission
      const submissionResult = await createSubmission({
        missionId: id,
        userId: user.id,
        attemptNumber: attemptCount,
        submittedCode: code,
        testsPassed: false,
        testsRun: 0,
        testsSucceeded: 0,
        testsFailed: 0,
        testOutput: '',
        testDetails: { testResults: [] },
        executionTimeMs: 0,
        tabSwitchCount: parsedTabSwitchCount,
        company: userCompany || undefined,
      });

      if (!submissionResult.success || !submissionResult.id) {
        return res.status(500).json({
          success: false,
          submissionId: '',
          redirectUrl: '',
          message: '',
          error: submissionResult.error || 'Failed to create submission',
        });
      }

      submissionId = submissionResult.id;
    }

    console.log(`[V2Submit] Created/updated submission ${submissionId}`);

    // Check if this is the last active mission (excluding the current one being submitted)
    let isLast = false;
    try {
      const activeMissions = await getActiveMissionsForUser(user.id);
      // Filter out the current mission being submitted
      const remainingActiveMissions = activeMissions.filter(m => m.id !== id);
      isLast = remainingActiveMissions.length === 0;
      console.log(`[V2Submit] Active missions check: ${activeMissions.length} total, ${remainingActiveMissions.length} remaining (excluding current). isLast: ${isLast}`);
    } catch (error) {
      console.error('[V2Submit] Error checking active missions:', error);
      // Default to false if check fails
    }

    // Return success IMMEDIATELY
    const immediateResponse: SubmitResponse = {
      success: true,
      submissionId: submissionId,
      redirectUrl: '/user-dashboard',
      message: 'Submission received! Result will be Updated on Analytics Dashboard shortly.',
      isLast,
    };

    res.status(200).json(immediateResponse);

    // Queue backend processing (fire and forget)
    console.log(`[V2Submit] Queuing backend test execution and grading for submission ${submissionId}`);
    queueV2BackendProcessing(
      submissionId,
      user.id,
      id,
      mission,
      code,
      mission.language as 'javascript' | 'typescript' | 'python' | 'sql',
      attemptCount,
      tabSwitchCount,
      baselinePassingTests
    ).catch((err) => {
      console.error(`[V2Submit] Error queuing backend processing: ${err.message}`);
    });

  } catch (error: any) {
    console.error('[V2Submit] Error:', error);
    return res.status(500).json({
      success: false,
      submissionId: '',
      redirectUrl: '',
      message: '',
      error: 'Failed to process submission',
    });
  }
}

/**
 * Queue all backend processing (test execution + grading)
 * This runs AFTER the API response is sent to the client
 */
async function queueV2BackendProcessing(
  submissionId: string,
  userId: string,
  missionId: string,
  mission: MutatedMission,
  code: string,
  language: 'javascript' | 'typescript' | 'python' | 'sql',
  attemptCount: number,
  tabSwitchCount: number,
  baselinePassingTests: string[]
): Promise<void> {
  // Import here to avoid circular dependencies
  const { executeTests } = await import('@/lib/executionEngine');
  const { updateSubmissionWithTestResults, updateMissionStatus, updateSubmissionGrade } = await import('@/lib/mutatedMissionClient');
  const { cacheInvalidation } = await import('@/lib/cache');

  setTimeout(async () => {
    try {
      console.log(`[V2Backend] Starting backend processing for submission ${submissionId}`);

      // Step 1: Execute tests
      console.log(`[V2Backend] Executing tests...`);
      const executionResult = await executeTests({
        code,
        codeFilename: mission.sabotagedFilename,
        testCode: mission.testCode,
        testFilename: mission.testFilename,
        language: language,
        timeout: 30000, // Reduced from 60s to 30s to prevent long hangs
        testDependencies: mission.testDependencies,
      });

      const passed = executionResult.success && executionResult.passed;

      // Filter baseline tests
      const baselineSet = new Set(baselinePassingTests || []);
      const visibleTestResults = executionResult.testResults.filter(test => {
        if (baselineSet.has(test.name)) {
          return test.status === 'failed';
        }
        return true;
      });

      const visiblePassedTests = visibleTestResults.filter(t => t.status === 'passed').length;
      const visibleTotalTests = visibleTestResults.length;
      const visiblePassed = visiblePassedTests === visibleTotalTests && visibleTotalTests > 0;

      console.log(`[V2Backend] Tests completed: ${visiblePassedTests}/${visibleTotalTests} visible tests passed`);

      // Step 2: Update submission with test results
      await updateSubmissionWithTestResults(submissionId, {
        submittedCode: code,
        testsPassed: visiblePassed,
        testsRun: visibleTotalTests,
        testsSucceeded: visiblePassedTests,
        testsFailed: visibleTotalTests - visiblePassedTests,
        testOutput: executionResult.stdout + executionResult.stderr,
        testDetails: { testResults: executionResult.testResults },
        executionTimeMs: executionResult.executionTime,
        executionError: executionResult.error,
      });

      console.log(`[V2Backend] Submission updated with test results`);

      // Step 3: Update mission status
      const newStatus = visiblePassed ? 'passed' : 'failed';
      await updateMissionStatus(missionId, newStatus);

      console.log(`[V2Backend] Mission status updated to: ${newStatus}`);

      // Step 3.5: Invalidate user dashboard cache to ensure fresh mission data
      await cacheInvalidation.invalidateUserDashboard(userId).catch((err) => {
        console.warn('[V2Backend] Failed to invalidate cache:', err);
      });
      console.log(`[V2Backend] Dashboard cache invalidated for user ${userId}`);

      // Step 4: DON'T mark as graded yet - wait for AI grading to complete
      // This will be done after AI grades are saved in the background

      // Step 5: Queue AI grading (always, regardless of test results)
      console.log(`[V2Backend] Queuing AI grading for submission...`);
      const { queueV2GradingJob } = await import('@/lib/backgroundGrading');
      queueV2GradingJob(
        submissionId,
        userId,
        missionId,
        code,
        language,
        tabSwitchCount,
        executionResult
      ).catch((err) => {
        console.error(`[V2Backend] Error queuing AI grading: ${err.message}`);
      });

      console.log(`[V2Backend] Backend processing completed for submission ${submissionId}`);

    } catch (error: any) {
      console.error(`[V2Backend] Error in backend processing: ${error.message}`);

      try {
        // Mark submission as failed
        await updateSubmissionWithTestResults(submissionId, {
          submittedCode: code,
          testsPassed: false,
          testsRun: 0,
          testsSucceeded: 0,
          testsFailed: 0,
          testOutput: `Error during test execution: ${error.message}`,
          testDetails: { error: error.message },
          executionTimeMs: 0,
          executionError: error.message,
        });
      } catch (updateErr) {
        console.error(`[V2Backend] Failed to update submission with error:`, updateErr);
      }
    }
  }, 100); // Small delay to ensure API response is sent first
}

// Increase payload limit for code submissions
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '1mb',
    },
  },
};
