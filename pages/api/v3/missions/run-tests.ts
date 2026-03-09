/**
 * V3 Mission Run Tests API
 * POST /api/v3/missions/run-tests
 *
 * Executes tests for user's code submission against a V3 mission.
 * Fetches test data from database and forwards to velric-agentic.
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import https from 'https';
import { withAuth } from '@/lib/apiAuth';
import { getPooledServiceClient } from '@/lib/pooledServiceClient';

const VELRIC_AGENTIC_URL = process.env.VELRIC_AGENTIC_URL || 'http://localhost:5001';

// HTTPS agent that bypasses SSL verification (for ngrok tunnels)
const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
});

// Helper to fetch with SSL bypass for HTTPS URLs
async function fetchWithSSLBypass(url: string, options: RequestInit): Promise<Response> {
  if (url.startsWith('https://')) {
    // @ts-ignore - Node.js fetch supports agent option
    return fetch(url, { ...options, agent: httpsAgent });
  }
  return fetch(url, options);
}

interface RunTestsRequest {
  mission_id: string;
  user_code: string;
}

interface TestResult {
  name: string;
  status: 'passed' | 'failed';
  error?: string;
}

interface RunTestsResponse {
  success: boolean;
  passed?: boolean;
  total_tests?: number;
  passed_count?: number;
  failed_count?: number;
  results?: TestResult[];
  output?: string;
  stdout?: string;
  console_output?: string;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<RunTestsResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  // Authenticate using token
  const user = await withAuth(req, res);
  if (!user) {
    return;
  }

  const { mission_id, user_code } = req.body as RunTestsRequest;

  if (!mission_id) {
    return res.status(400).json({ success: false, error: 'Mission ID required' });
  }

  if (!user_code || typeof user_code !== 'string') {
    return res.status(400).json({ success: false, error: 'User code required' });
  }

  try {
    const supabase = getPooledServiceClient();
    if (!supabase) {
      return res.status(500).json({ success: false, error: 'Database unavailable' });
    }

    // Fetch mission to verify ownership and get test data
    const { data: mission, error: missionError } = await supabase
      .from('v3_generated_problems')
      .select('id, user_id, tests_code, tests_dependencies, tests_language, starter_code_language, status')
      .eq('id', mission_id)
      .single();

    if (missionError || !mission) {
      console.error('[V3RunTests] Mission not found:', missionError);
      return res.status(404).json({ success: false, error: 'Mission not found' });
    }

    // Verify ownership
    if (mission.user_id !== user.id) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    // Check if mission has test code
    if (!mission.tests_code) {
      console.error('[V3RunTests] Mission missing test code:', {
        mission_id,
        has_tests_code: !!mission.tests_code,
        tests_language: mission.tests_language,
        starter_code_language: mission.starter_code_language,
        status: mission.status,
      });
      return res.status(400).json({
        success: false,
        error: 'No test code available for this mission',
      });
    }

    const language = mission.tests_language || mission.starter_code_language || 'python';
    console.log(`[V3RunTests] Running tests for mission ${mission_id}, user ${user.id}, language: ${language}`);

    // Call velric-agentic to run tests
    const response = await fetchWithSSLBypass(`${VELRIC_AGENTIC_URL}/api/run-tests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_code,
        test_code: mission.tests_code,
        dependencies: (mission.tests_dependencies && typeof mission.tests_dependencies === 'object' && !Array.isArray(mission.tests_dependencies)) ? mission.tests_dependencies : {},
        language,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[V3RunTests] velric-agentic error:', errorText);
      return res.status(500).json({
        success: false,
        error: `Test execution failed: ${response.status}`,
      });
    }

    const testResults = await response.json();

    console.log(`[V3RunTests] Tests completed: ${testResults.passed}/${testResults.total_tests} passed`);

    // IMPORTANT:
    // - A 200 from velric-agentic means the test runner executed successfully,
    //   even if some or all tests failed.
    // - Frontend relies on:
    //     if (data.success) { show results; if (data.passed) success toast else warning }
    //     else { show 'Failed to run tests' }
    //   So for normal failing tests we MUST keep success=true and use `passed`
    //   to reflect test outcomes.

    return res.status(200).json({
      success: true,
      passed: !!testResults.success,
      total_tests: testResults.total_tests || 0,
      passed_count: testResults.passed || 0,
      failed_count: testResults.failed || 0,
      results: testResults.results || [],
      output: testResults.stdout || testResults.compile_output || '',
      stdout: testResults.stdout || '',
      stderr: testResults.stderr || '',
      compile_output: testResults.compile_output || '',
      // Use dedicated console_output field if available, otherwise filter from stdout
      console_output: testResults.console_output || '',
      error: testResults.error || null,
    });

  } catch (error) {
    console.error('[V3RunTests] Error:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
}
