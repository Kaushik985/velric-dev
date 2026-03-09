// pages/api/user/missions/check-expired.ts
import { NextApiRequest, NextApiResponse } from 'next';
import {
  updateSubmission,
  getUserVelricScore,
  updateUserOverallVelricScore,
  updateUserMissionStatus,
} from "@/lib/supabaseClient";
import { getMutatedMissionById, getLatestSubmission, updateMissionStatus, incrementAttemptCount, createSubmission, updateSubmissionWithTestResults } from '@/lib/mutatedMissionClient';
import { executeTests, extractPrimaryError } from '@/lib/executionEngine';
import { withAuth } from '@/lib/apiAuth';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

const OPENAI_KEY = process.env.OPENAI_API_KEY;

// Helper functions for grading (from submissions.ts)
async function analyzeSubmissionText(text: string): Promise<string> {
  if (!OPENAI_KEY) {
    throw new Error("OpenAI API key not set");
  }

  const system = `You are a submission analyzer. Analyze the provided submission text and extract key information about what the user is trying to accomplish. Return ONLY a brief analysis (2-3 sentences) that identifies the core task, approach, and any notable strengths or weaknesses visible in the submission.`;

  const user = `Analyze this submission text:\n\n${text}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.15,
      max_tokens: 300,
    }),
  });

  if (!res.ok) {
    const textErr = await res.text();
    throw new Error(`OpenAI error: ${res.status} ${textErr}`);
  }

  const data = await res.json();
  return data?.choices?.[0]?.message?.content || "";
}

function calculateTabSwitchDeduction(tabSwitchCount: number): number {
  if (tabSwitchCount === 0) return 0;
  else if (tabSwitchCount === 1) return 10;
  else if (tabSwitchCount === 2) return 20;
  else return 50;
}

async function generateGradingResponse(
  text: string,
  analysis: string,
  tabSwitchCount: number = 0,
  code: string = "",
  language: string = ""
): Promise<any> {
  if (!OPENAI_KEY) {
    throw new Error("OpenAI API key not set");
  }

  const tabSwitchDeduction = calculateTabSwitchDeduction(tabSwitchCount);
  const tabSwitchNote = tabSwitchCount === 0 
    ? "The user did not switch tabs during the mission, which is excellent."
    : `The user switched tabs ${tabSwitchCount} time(s) during the mission. Apply a ${tabSwitchDeduction}% deduction to the final grade as a result.`;

  const codeSection = code 
    ? `\n\nCode Submitted:\nLanguage: ${language}\n\`\`\`${language}\n${code}\n\`\`\``
    : "";

  const system = `You are an HR panelist and expert evaluator acting as a STRICT, ZERO-TOLERANCE GRADER.
You must grade a submission based ONLY on the provided analysis and submission text.

---

## CRITICAL GRADING RULES (MANDATORY)

1. No effort = No score.
   * If the submission is irrelevant, empty, generic, copied, filler, or unrelated, the score MUST be 0.
   * Do NOT give points for effort alone if the submission doesn't address the mission.

2. Quality matters.
   * Score 1-3: Poor quality, minimal effort, major gaps
   * Score 4-6: Average quality, some effort, minor gaps
   * Score 7-9: Good quality, solid effort, minor issues
   * Score 10: Excellent quality, exceptional effort, no issues

3. Apply tab switch deduction: ${tabSwitchNote}

4. Return a JSON object with:
   - grade: number (0-10, integer)
   - letter_grade: string (A+, A, A-, B+, B, B-, C+, C, C-, D, F)
   - feedback: string (comprehensive feedback)
   - summary: string (brief summary)
   - grades: object with breakdown (e.g., { "clarity": 8, "completeness": 7 })
   - rubric: object with criteria descriptions
   - positive_templates: array of positive feedback points
   - improvement_templates: array of improvement suggestions

Return ONLY valid JSON, no other text.`;

  const user = `Submission Text:\n${text}\n\nAnalysis:\n${analysis}${codeSection}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.15,
      response_format: { type: "json_object" },
    }),
  });

  if (!res.ok) {
    const textErr = await res.text();
    throw new Error(`OpenAI error: ${res.status} ${textErr}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || "{}";
  
  try {
    return JSON.parse(content);
  } catch {
    return { grade: 0, letter_grade: "F", feedback: "Failed to parse grading response", summary: "", grades: {}, rubric: {}, positive_templates: [], improvement_templates: [] };
  }
}

// Process V1 expired mission
async function processExpiredV1Mission(mission: any) {
  try {
    const supabase = getPooledSupabaseClient();
    const { data: fullMission, error: fetchError } = await supabase
      .from('user_mission')
      .select('*')
      .eq('id', mission.id)
      .single();

    if (fetchError || !fullMission) {
      console.error(`[Check Expired] Error fetching V1 mission ${mission.id}:`, fetchError);
      return { success: false, error: 'Failed to fetch mission data' };
    }

    const submissionText = fullMission.submission_text || '';
    const tabSwitchCount = fullMission.tab_switch_count || 0;
    const code = fullMission.code_input || '';
    const language = fullMission.code_language || '';

    if (!submissionText.trim()) {
      // Still create a submission record with 0 score
      try {
        await updateSubmission(fullMission.id.toString(), {
          feedback: 'Mission expired and auto-submitted with no submission text.',
          overall_score: 0,
          grades: null,
          summary: 'Auto-submitted due to expiration.',
          letter_grade: 'F',
          rubric: null,
          positiveTemplates: null,
          improvementTemplates: null,
          velricScore: 0,
          status: "graded",
        });
      } catch (submissionError: any) {
        console.error(`[Check Expired] Error creating submission record for V1 mission ${mission.id}:`, submissionError);
      }

      // Update user_mission status to 'graded' (not just 'submitted')
      try {
        await updateUserMissionStatus(mission.user_id, mission.mission_id.toString(), 'graded');
      } catch (statusError: any) {
        console.error(`[Check Expired] Error updating user_mission status for V1 mission ${mission.id}:`, statusError);
      }

      const updateResult = await supabase
        .from('user_mission')
        .update({ 
          time_expired: true,
          status: 'graded',
          submitted_at: new Date().toISOString(),
        })
        .eq('id', mission.id);

      if (updateResult.error) {
        console.error(`[Check Expired] Error updating V1 mission ${mission.id}:`, updateResult.error);
        return { success: false, error: updateResult.error.message };
      }

      return { success: true, graded: true };
    }
    
    // Analyze submission
    let analysis: string;
    try {
      analysis = await analyzeSubmissionText(submissionText);
    } catch (analysisError: any) {
      console.error(`[Check Expired] Error analyzing submission for V1 mission ${mission.id}:`, analysisError);
      analysis = 'Submission analysis failed.';
    }
    
    // Generate grading
    let grading: any;
    try {
      grading = await generateGradingResponse(
        submissionText,
        analysis,
        tabSwitchCount,
        code,
        language
      );
    } catch (gradingError: any) {
      console.error(`[Check Expired] Error generating grade for V1 mission ${mission.id}:`, gradingError);
      grading = {
        grade: 0,
        letter_grade: 'F',
        feedback: 'Auto-submission: Grading failed due to error.',
        summary: 'Mission expired and auto-submitted.',
        grades: {},
        rubric: {},
        positive_templates: [],
        improvement_templates: [],
      };
    }

    const velricMissionScore = grading.grade || 0;

    // Update user velric score
    try {
      const currentVelricScore = await getUserVelricScore(mission.user_id);
      const updatedVelricScore = currentVelricScore && currentVelricScore > 0
        ? (currentVelricScore + velricMissionScore) / 2
        : velricMissionScore;
      const finalVelricScore = Math.round(updatedVelricScore * 10) / 10;
      await updateUserOverallVelricScore(mission.user_id, finalVelricScore);
    } catch (e) {
      console.error(`[Check Expired] Failed to update velric score:`, e);
    }

    // Update submission with grading details
    try {
      await updateSubmission(fullMission.id.toString(), {
        feedback: grading.feedback || analysis || null,
        overall_score: grading.grade || null,
        grades: grading.grades || null,
        summary: grading.summary || null,
        letter_grade: grading.letter_grade ?? null,
        rubric: grading.rubric ?? null,
        positiveTemplates: grading.positive_templates || null,
        improvementTemplates: grading.improvement_templates || null,
        velricScore: velricMissionScore,
        status: "graded",
      });
    } catch (submissionError: any) {
      console.error(`[Check Expired] Error updating submission for V1 mission ${mission.id}:`, submissionError);
    }

    // Update user_mission status
    try {
      await updateUserMissionStatus(mission.user_id, mission.mission_id.toString(), 'graded');
    } catch (statusError: any) {
      console.error(`[Check Expired] Error updating user_mission status for V1 mission ${mission.id}:`, statusError);
    }

    // Mark as expired
    const expireResult = await supabase
      .from('user_mission')
      .update({ 
        time_expired: true,
        submitted_at: new Date().toISOString(),
      })
      .eq('id', mission.id);

    if (expireResult.error) {
      console.error(`[Check Expired] Error marking V1 mission ${mission.id} as expired:`, expireResult.error);
    }

    return { success: true, graded: true };
  } catch (error: any) {
    console.error(`[Check Expired] Error processing V1 mission ${mission.id}:`, error);
    console.error(`[Check Expired] Error stack:`, error.stack);
    return { success: false, error: error.message };
  }
}

// Process V2 expired technical mission - auto-submit with code
// This is the original function that was working - kept the same logic
async function processExpiredV2TechnicalMission(mission: any) {
  try {
    const missionData = await getMutatedMissionById(mission.id);
    if (!missionData) {
      console.error(`[Check Expired] V2 mission ${mission.id} not found`);
      return { success: false, error: 'Mission not found' };
    }

    if (missionData.status === 'passed' || missionData.status === 'failed') {
      return { success: true, submitted: false, reason: 'already_completed' };
    }

    const latestSubmission = await getLatestSubmission(mission.id);
    const code = latestSubmission?.submitted_code || missionData.sabotagedCode || '';

    if (!code.trim()) {
      await updateMissionStatus(mission.id, 'failed');
      const supabase = getPooledSupabaseClient();
      await supabase
        .from('mutated_missions')
        .update({ completed_at: new Date().toISOString() })
        .eq('id', mission.id);
      return { success: true, submitted: true, reason: 'no_code', status: 'failed' };
    }
    
    // Increment attempt count
    const attemptResult = await incrementAttemptCount(mission.id);
    const attemptCount = attemptResult.newCount || missionData.attemptCount + 1;

    // Execute tests
    const executionResult = await executeTests({
      code,
      codeFilename: missionData.sabotagedFilename,
      testCode: missionData.testCode,
      testFilename: missionData.testFilename,
      language: missionData.language as 'javascript' | 'typescript' | 'python' | 'sql',
      timeout: 60000,
      testDependencies: missionData.testDependencies,
    });

    const passed = executionResult.success && executionResult.passed;
    const visiblePassed = executionResult.passedTests === executionResult.totalTests && executionResult.totalTests > 0;

    // Extract error information
    const output = executionResult.stdout + '\n' + executionResult.stderr;
    const primaryError = extractPrimaryError(output);
    let targetErrorMatched: boolean | undefined = undefined;
    if (missionData.targetError && primaryError) {
      targetErrorMatched = !primaryError.includes(missionData.targetError);
    } else if (missionData.targetError && !primaryError && passed) {
      targetErrorMatched = true;
    }

    // Create submission record (or use existing if duplicate key - e.g. retry or race)
    let submissionResult = await createSubmission({
      missionId: mission.id,
      userId: mission.user_id,
      attemptNumber: attemptCount,
      submittedCode: code,
      testsPassed: passed,
      testsRun: executionResult.totalTests,
      testsSucceeded: executionResult.passedTests,
      testsFailed: executionResult.failedTests,
      testOutput: output,
      testDetails: { testResults: executionResult.testResults },
      executionTimeMs: executionResult.executionTime,
      executionError: executionResult.error,
      tabSwitchCount: latestSubmission?.tab_switch_count || 0,
      primaryError: primaryError || undefined,
      targetErrorMatched,
    });

    let submissionId = submissionResult.id ?? null;
    const isDuplicateKey =
      !submissionId &&
      submissionResult.error &&
      (String(submissionResult.error).includes('duplicate key') || String(submissionResult.error).includes('23505'));

    if (isDuplicateKey) {
      const supabase = getPooledSupabaseClient();
      const { data: existing } = await supabase
        .from('mission_submissions')
        .select('id')
        .eq('mutated_mission_id', mission.id)
        .eq('user_id', mission.user_id)
        .eq('attempt_number', attemptCount)
        .maybeSingle();
      if (existing?.id) {
        submissionId = existing.id;
        await updateSubmissionWithTestResults(submissionId, {
          submittedCode: code,
          testsPassed: passed,
          testsRun: executionResult.totalTests,
          testsSucceeded: executionResult.passedTests,
          testsFailed: executionResult.failedTests,
          testOutput: output,
          testDetails: { testResults: executionResult.testResults },
          executionTimeMs: executionResult.executionTime,
          executionError: executionResult.error,
          primaryError: primaryError || undefined,
          targetErrorMatched,
        });
      }
    }

    if (!submissionId) {
      throw new Error('Failed to create submission record');
    }

    // Grade if tests passed (simplified - just mark as passed/failed)
    // Full grading would require AI, but for auto-submission we'll keep it simple
    let newStatus: 'passed' | 'failed' = visiblePassed ? 'passed' : 'failed';
    
    // Update mission status
    await updateMissionStatus(mission.id, newStatus);
    
    // Set completed_at timestamp
    const supabase = getPooledSupabaseClient();
    await supabase
      .from('mutated_missions')
      .update({ completed_at: new Date().toISOString() })
      .eq('id', mission.id);

    return { success: true, submitted: true, status: newStatus };
  } catch (error: any) {
    console.error(`[Check Expired] Error processing V2 technical mission ${mission.id}:`, error);
    // Mark as failed on error
    try {
      await updateMissionStatus(mission.id, 'failed');
      const supabase = getPooledSupabaseClient();
      await supabase
        .from('mutated_missions')
        .update({ completed_at: new Date().toISOString() })
        .eq('id', mission.id);
    } catch (e) {
      console.error(`[Check Expired] Failed to mark mission as failed:`, e);
    }
    return { success: false, error: error.message };
  }
}


/**
 * API endpoint to check and auto-submit expired missions
 * This should be called periodically (e.g., via cron job or client polling)
 * Only processes missions for the authenticated user
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    // Authenticate user - only process missions for logged-in user
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const supabase = getPooledSupabaseClient();
    const now = new Date().toISOString();

    // Find all in_progress missions with expired deadlines
    const { data: expiredMissions, error: fetchError } = await supabase
      .from('user_mission')
      .select('id, user_id, mission_id, deadline')
      .eq('status', 'in_progress')
      .eq('time_expired', false)
      .not('deadline', 'is', null)
      .lt('deadline', now);

    if (fetchError) {
      console.error('[Check Expired] Error fetching expired missions:', fetchError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch expired missions'
      });
    }

    const results = {
      v1: { processed: 0, graded: 0, errors: 0 },
      v2: { processed: 0, submitted: 0, errors: 0 },
    };

    // ========== V1 MISSIONS ==========
    // Find all in_progress missions that have expired FOR THIS USER ONLY
    // Check both: missions with deadline, and missions with started_at + time_limit_minutes
    const { data: inProgressV1Missions, error: v1FetchError } = await supabase
      .from('user_mission')
      .select(`
        id, 
        user_id, 
        mission_id, 
        deadline, 
        started_at,
        submission_text, 
        tab_switch_count,
        missions!inner(time_limit_minutes)
      `)
      .eq('status', 'in_progress')
      .eq('time_expired', false)
      .eq('user_id', user.id); // Filter by authenticated user

    if (v1FetchError) {
      console.error('[Check Expired] Error fetching V1 missions:', v1FetchError);
    } else if (inProgressV1Missions && inProgressV1Missions.length > 0) {
      // Filter expired missions: either deadline < now, or (started_at + time_limit) < now
      const expiredV1Missions = inProgressV1Missions.filter((mission: any) => {
        // Check if deadline exists and is expired
        if (mission.deadline) {
          return new Date(mission.deadline) < new Date(now);
        }
        
        // If no deadline, check started_at + time_limit_minutes
        if (mission.started_at && mission.missions?.time_limit_minutes) {
          const startTime = new Date(mission.started_at).getTime();
          const timeLimit = mission.missions.time_limit_minutes * 60 * 1000;
          const elapsed = Date.now() - startTime;
          return elapsed > timeLimit;
        }
        
        return false;
      });

      if (expiredV1Missions.length > 0) {
        for (const mission of expiredV1Missions) {
          try {
            const result = await processExpiredV1Mission(mission);
            results.v1.processed++;
            if (result.success) {
              if (result.graded) {
                results.v1.graded++;
              } else {
                results.v1.graded++;
              }
            } else {
              results.v1.errors++;
              console.error(`[Check Expired] Failed to process V1 mission ${mission.id}:`, result.error);
            }
          } catch (error: any) {
            console.error(`[Check Expired] Exception processing V1 mission ${mission.id}:`, error);
            results.v1.processed++;
            results.v1.errors++;
          }
        }
      }
    }

    // ========== V2 MISSIONS ==========
    // Find all started V2 missions that have expired FOR THIS USER ONLY
    // Original simple approach - process all as technical missions
    try {
      const { data: startedV2Missions, error: v2FetchError } = await supabase
        .from('mutated_missions')
        .select('id, user_id, started_at, time_limit_minutes, status')
        .eq('user_id', user.id)
        .eq('status', 'started')
        .not('started_at', 'is', null)
        .not('time_limit_minutes', 'is', null);

      if (v2FetchError) {
        console.error('[Check Expired] Error fetching V2 missions:', v2FetchError);
      } else if (startedV2Missions && startedV2Missions.length > 0) {
        const expiredV2Missions = startedV2Missions.filter((mission: any) => {
          if (!mission.started_at || !mission.time_limit_minutes) return false;
          const startTime = new Date(mission.started_at).getTime();
          const timeLimit = mission.time_limit_minutes * 60 * 1000;
          const elapsed = Date.now() - startTime;
          return elapsed > timeLimit;
        });

        if (expiredV2Missions.length > 0) {
          for (const mission of expiredV2Missions) {
            const result = await processExpiredV2TechnicalMission({
              id: mission.id,
              user_id: mission.user_id,
            });

            results.v2.processed++;
            if (result.success) {
              if (result.submitted) results.v2.submitted++;
            } else {
              results.v2.errors++;
            }
          }
        }
      }
    } catch (v2Error) {
      console.error('[Check Expired] Error processing V2 missions:', v2Error);
    }

    const totalProcessed = results.v1.processed + results.v2.processed;
    const totalGraded = results.v1.graded + results.v2.submitted;
    const totalErrors = results.v1.errors + results.v2.errors;

    if (totalProcessed === 0) {
      return res.status(200).json({
        success: true,
        message: 'No expired missions found',
        expiredCount: 0,
        results,
      });
    }

    res.status(200).json({
      success: true,
      message: `Processed ${totalProcessed} expired mission(s): ${totalGraded} graded/submitted, ${totalErrors} errors`,
      expiredCount: totalProcessed,
      results,
    });
  } catch (error) {
    console.error('[Check Expired] Unexpected error:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to check expired missions'
    });
  }
}
