/**
 * V3 Mission Submit API
 * POST /api/v3/missions/submit
 *
 * Handles complete submission flow:
 * 1. Run tests against user's code
 * 2. Grade the submission with AI
 * 3. Save submission record to database
 * 4. Update mission status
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
  // Only use agent for HTTPS URLs
  if (url.startsWith('https://')) {
    // @ts-ignore - Node.js fetch supports agent option
    return fetch(url, { ...options, agent: httpsAgent });
  }
  return fetch(url, options);
}

interface SubmitRequest {
  mission_id: string;
  user_code: string;
  tab_switch_count?: number;
}

interface TestResult {
  name: string;
  status: 'passed' | 'failed';
  error?: string;
}

interface GradeResult {
  success: boolean;
  ai_grade: number;
  final_score: number;
  letter_grade: string;
  grades: {
    'Technical Accuracy': number;
    'Code Quality': number;
    Clarity: number;
    Creativity: number;
    Relevance: number;
  };
  feedback: string;
  summary: string;
  strengths: string[];
  improvements: string[];
  penalties: {
    tab_switch: number;
    attempts: number;
  };
}

interface SubmitResponse {
  success: boolean;
  // Test results
  tests_passed?: boolean;
  total_tests?: number;
  passed_count?: number;
  failed_count?: number;
  test_results?: TestResult[];
  // Grading results
  grade?: {
    ai_grade: number;
    final_score: number;
    letter_grade: string;
    grades: Record<string, number>;
    feedback: string;
    summary: string;
    strengths: string[];
    improvements: string[];
    penalties: {
      tab_switch: number;
      attempts: number;
    };
  };
  // Submission metadata
  submission_id?: string;
  attempt_number?: number;
  // Error
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SubmitResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  // Authenticate
  const user = await withAuth(req, res);
  if (!user) {
    return;
  }

  const { mission_id, user_code, tab_switch_count = 0 } = req.body as SubmitRequest;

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

    // Fetch mission to verify ownership
    const { data: mission, error: missionError } = await supabase
      .from('v3_generated_problems')
      .select('id, user_id, tests_code, tests_dependencies, tests_language, starter_code_language, status, challenge_title')
      .eq('id', mission_id)
      .single();

    if (missionError || !mission) {
      console.error('[V3Submit] Mission not found:', missionError);
      return res.status(404).json({ success: false, error: 'Mission not found' });
    }

    if (mission.user_id !== user.id) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    if (!mission.tests_code) {
      return res.status(400).json({ success: false, error: 'No test code available' });
    }

    console.log(`[V3Submit] Processing submission for mission ${mission_id}, user ${user.id}`);

    // Get attempt number (count existing submissions + 1)
    const { count: existingCount } = await supabase
      .from('v3_submissions')
      .select('*', { count: 'exact', head: true })
      .eq('mission_id', mission_id)
      .eq('user_id', user.id);

    const attemptNumber = (existingCount || 0) + 1;
    console.log(`[V3Submit] This is attempt #${attemptNumber}`);

    // Step 1: Run tests
    console.log('[V3Submit] Running tests...');
    const language = mission.tests_language || mission.starter_code_language || 'python';
    const dependencies = (mission.tests_dependencies && typeof mission.tests_dependencies === 'object' && !Array.isArray(mission.tests_dependencies)) ? mission.tests_dependencies : {};
    console.log(`[V3Submit] Language: ${language}`);

    const testResponse = await fetchWithSSLBypass(`${VELRIC_AGENTIC_URL}/api/run-tests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_code,
        test_code: mission.tests_code,
        dependencies,
        language,
      }),
    });

    if (!testResponse.ok) {
      const errorText = await testResponse.text();
      console.error('[V3Submit] Test execution failed:', errorText);
      return res.status(500).json({
        success: false,
        error: `Test execution failed: ${testResponse.status}`,
      });
    }

    const testResults = await testResponse.json();
    console.log(`[V3Submit] Tests: ${testResults.passed}/${testResults.total_tests} passed`);

    // Step 2: Grade the submission
    console.log('[V3Submit] Grading submission...');
    const gradeResponse = await fetchWithSSLBypass(`${VELRIC_AGENTIC_URL}/api/grade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mission_id,
        user_code,
        test_results: testResults,
        tab_switch_count,
        attempt_number: attemptNumber,
      }),
    });

    let gradeResult: GradeResult | null = null;
    if (gradeResponse.ok) {
      gradeResult = await gradeResponse.json();
      console.log(`[V3Submit] Grade: ${gradeResult?.final_score}/10 (${gradeResult?.letter_grade})`);
    } else {
      console.error('[V3Submit] Grading failed, continuing without grade');
    }

    // Step 3: Save submission to database
    const submissionData = {
      mission_id,
      user_id: user.id,
      submitted_code: user_code,
      attempt_number: attemptNumber,
      tab_switch_count,
      // Test results
      tests_passed: testResults.success,
      tests_total: testResults.total_tests,
      tests_succeeded: testResults.passed,
      tests_failed: testResults.failed,
      test_details: testResults.results || [],
      // Grading results (if available)
      ...(gradeResult && {
        ai_grade: gradeResult.ai_grade,
        final_score: gradeResult.final_score,
        letter_grade: gradeResult.letter_grade,
        grades: gradeResult.grades,
        feedback: gradeResult.feedback,
        summary: gradeResult.summary,
        strengths: gradeResult.strengths,
        improvements: gradeResult.improvements,
        penalties: gradeResult.penalties,
      }),
      status: gradeResult ? 'graded' : 'tested',
      submitted_at: new Date().toISOString(),
    };

    const { data: submission, error: submissionError } = await supabase
      .from('v3_submissions')
      .insert(submissionData)
      .select('id')
      .single();

    if (submissionError) {
      console.error('[V3Submit] Failed to save submission:', submissionError);
      // Still return results even if save fails
    } else {
      console.log(`[V3Submit] Submission saved with ID: ${submission?.id}`);
    }

    // Step 4: Update mission status after grading (regardless of test results)
    if (gradeResult) {
      const { error: updateError } = await supabase
        .from('v3_generated_problems')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
        })
        .eq('id', mission_id);

      if (updateError) {
        console.error('[V3Submit] Failed to update mission status:', updateError);
      } else {
        console.log('[V3Submit] Mission marked as completed');
      }
    }

    // Return complete results
    return res.status(200).json({
      success: true,
      // Test results
      tests_passed: testResults.success,
      total_tests: testResults.total_tests,
      passed_count: testResults.passed,
      failed_count: testResults.failed,
      test_results: testResults.results || [],
      // Grading results
      ...(gradeResult && {
        grade: {
          ai_grade: gradeResult.ai_grade,
          final_score: gradeResult.final_score,
          letter_grade: gradeResult.letter_grade,
          grades: gradeResult.grades,
          feedback: gradeResult.feedback,
          summary: gradeResult.summary,
          strengths: gradeResult.strengths,
          improvements: gradeResult.improvements,
          penalties: gradeResult.penalties,
        },
      }),
      // Metadata
      submission_id: submission?.id,
      attempt_number: attemptNumber,
    });
  } catch (error) {
    console.error('[V3Submit] Error:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
}
