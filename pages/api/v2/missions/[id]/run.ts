/**
 * Run Tests API
 * POST /api/v2/missions/[id]/run
 *
 * Executes tests on user code WITHOUT creating a submission.
 * Use this for practice runs before final submission.
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getMutatedMissionById } from '@/lib/mutatedMissionClient';
import { executeTests, TestResult } from '@/lib/executionEngine';

interface RunTestsRequest {
  code: string;
}

interface RunTestsResponse {
  success: boolean;
  passed?: boolean;
  results?: {
    totalTests: number;
    passedTests: number;
    failedTests: number;
    testResults: TestResult[];
    executionTime: number;
  };
  error?: string;
  stdout?: string;
  stderr?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<RunTestsResponse>
) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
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
      error: 'Mission ID is required',
    });
  }

  try {
    const { code } = req.body as RunTestsRequest;

    // Validate code
    if (!code || typeof code !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Code is required',
      });
    }

    if (code.length > 100000) {
      return res.status(400).json({
        success: false,
        error: 'Code exceeds maximum length (100KB)',
      });
    }

    // Fetch mission
    const mission = await getMutatedMissionById(id);

    if (!mission) {
      return res.status(404).json({
        success: false,
        error: 'Mission not found',
      });
    }

    // Security check
    if (mission.userId !== user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. This mission belongs to another user.',
      });
    }

    // Check mission status - must be started
    if (mission.status !== 'started') {
      if (mission.status === 'pending') {
        return res.status(400).json({
          success: false,
          error: 'Mission has not been started. Start the mission first.',
        });
      }
      if (mission.status === 'passed' || mission.status === 'failed') {
        return res.status(400).json({
          success: false,
          error: 'Mission is already completed.',
        });
      }
    }

    // Check timer expiration
    if (mission.startedAt) {
      const startTime = new Date(mission.startedAt).getTime();
      const timeLimit = (mission.timeLimitMinutes || 30) * 60 * 1000;
      const elapsed = Date.now() - startTime;

      if (elapsed > timeLimit) {
        return res.status(400).json({
          success: false,
          error: 'Time limit exceeded. You cannot run tests on an expired mission.',
        });
      }
    }

    console.log(`[RunTests] User ${user.id} running tests for mission ${id}`);

    // Execute tests (NO submission, NO grading, NO attempt increment)
    const executionResult = await executeTests({
      code,
      codeFilename: mission.sabotagedFilename,
      testCode: mission.testCode,
      testFilename: mission.testFilename,
      language: mission.language as 'javascript' | 'typescript' | 'python' | 'sql', // Use mission's language
      timeout: 60000, // 60 second timeout
      testDependencies: mission.testDependencies,
    });

    const passed = executionResult.success && executionResult.passed;

    console.log(`[RunTests] Results: ${executionResult.passedTests}/${executionResult.totalTests} passed`);

    return res.status(200).json({
      success: true,
      passed,
      results: {
        totalTests: executionResult.totalTests,
        passedTests: executionResult.passedTests,
        failedTests: executionResult.failedTests,
        testResults: executionResult.testResults,
        executionTime: executionResult.executionTime,
      },
      stdout: executionResult.stdout,
      stderr: executionResult.stderr,
    });

  } catch (error: any) {
    console.error('[RunTests] Error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to run tests',
    });
  }
}

// Increase payload limit for code
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '1mb',
    },
  },
};
