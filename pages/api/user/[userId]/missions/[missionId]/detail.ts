import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { userId, missionId } = req.query;

    console.log('[Mission Detail] Request for userId:', userId, 'missionId:', missionId);

    if (!userId || typeof userId !== 'string' || !missionId || typeof missionId !== 'string') {
      return res.status(400).json({ success: false, error: 'User ID and Mission ID are required' });
    }

    // Get the requesting user from the session
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user: requestingUser }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !requestingUser) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }

    // Try to fetch as V2 mission first
    const { data: v2Mission, error: v2Error } = await supabase
      .from('mutated_missions')
      .select(`
        id,
        user_id,
        status,
        started_at,
        completed_at,
        time_limit_minutes,
        sabotage_type,
        sabotaged_filename,
        blueprints (
          id,
          name,
          description,
          category,
          difficulty,
          language
        )
      `)
      .eq('id', missionId)
      .eq('user_id', userId)
      .maybeSingle();

    console.log('[Mission Detail] Looking for V2 mission:', missionId);
    console.log('[Mission Detail] V2 Mission found:', !!v2Mission);
    console.log('[Mission Detail] V2 Error:', v2Error);
    if (v2Mission) {
      console.log('[Mission Detail] V2 Mission data:', JSON.stringify(v2Mission, null, 2));
    }

    if (v2Mission) {
      // It's a V2 mission - fetch submission details
      const { data: submission, error: submissionError } = await supabase
        .from('mission_submissions')
        .select('*')
        .eq('mutated_mission_id', missionId)
        .not('final_score', 'is', null)
        .order('attempt_number', { ascending: false })
        .limit(1)
        .maybeSingle();

      console.log('[Mission Detail] V2 Submission found:', !!submission);
      console.log('[Mission Detail] V2 Submission error:', submissionError);
      if (submission) {
        console.log('[Mission Detail] V2 Submission has final_score:', submission.final_score);
      }

      if (!submission) {
        return res.status(404).json({ success: false, error: 'Submission not found' });
      }

      // Parse JSON fields
      let aiAnalysis: any = {};
      if (submission.ai_analysis) {
        try {
          aiAnalysis = typeof submission.ai_analysis === 'string'
            ? JSON.parse(submission.ai_analysis)
            : submission.ai_analysis;
        } catch (e) {
          console.error('Failed to parse ai_analysis:', e);
        }
      }

      const blueprintData = v2Mission.blueprints;
      const finalScore = parseFloat(submission.final_score);

      return res.status(200).json({
        success: true,
        mission: {
          type: 'v2',
          id: v2Mission.id,
          title: blueprintData?.name || 'Untitled V2 Mission',
          description: blueprintData?.description || '',
          category: blueprintData?.category || 'General',
          difficulty: blueprintData?.difficulty || 'Unknown',
          score: finalScore, // Keep 0-10 scale
          finalScore: finalScore,
          letterGrade: submission.letter_grade || '',
          submission: {
            code: submission.submitted_code || '',
            language: blueprintData?.language || 'javascript',
            testsRun: submission.tests_run || 0,
            testsSucceeded: submission.tests_succeeded || 0,
            testsFailed: submission.tests_failed || 0,
            testsPassed: submission.tests_passed || false,
            testOutput: submission.test_output || '',
            testDetails: submission.test_details || null,
            executionTimeMs: submission.execution_time_ms || 0,
            tabSwitchCount: submission.tab_switch_count || 0,
          },
          feedback: submission.ai_feedback || '',
          analysis: {
            codeQuality: aiAnalysis.codeQuality || 0,
            efficiency: aiAnalysis.efficiency || 0,
            security: aiAnalysis.security || 0,
            bestPractices: aiAnalysis.bestPractices || 0,
            strengths: aiAnalysis.strengths || [],
            improvements: aiAnalysis.improvements || [],
          },
          completedAt: v2Mission.completed_at,
          attemptNumber: submission.attempt_number,
          timeLimit: v2Mission.time_limit_minutes,
          bugType: v2Mission.sabotage_type,
          sabotagedFile: v2Mission.sabotaged_filename,
        },
      });
    }

    // Try V1 mission
    const { data: v1Mission, error: v1Error } = await supabase
      .from('user_mission')
      .select(`
        id,
        user_id,
        mission_id,
        status,
        started_at,
        completed_at,
        grade,
        velric_score,
        submission_text,
        task_two,
        task_three,
        task_four,
        feedback_text,
        letter_grade,
        positive_templates,
        improvement_templates,
        missions (
          id,
          title,
          description,
          category,
          difficulty,
          skills
        )
      `)
      .eq('id', missionId)
      .eq('user_id', userId)
      .maybeSingle();

    console.log('[Mission Detail] Looking for V1 mission:', missionId);
    console.log('[Mission Detail] V1 Mission found:', !!v1Mission);
    console.log('[Mission Detail] V1 Error:', v1Error);
    if (v1Mission) {
      console.log('[Mission Detail] V1 Mission data:', JSON.stringify(v1Mission, null, 2));
    }

    if (v1Mission) {
      // V1 mission - all data is in the user_mission table
      const missionData = v1Mission.missions as any;
      const velricScore = parseFloat(v1Mission.velric_score || 0);

      // Parse positive and improvement templates
      let strengthsArray: string[] = [];
      let improvementsArray: string[] = [];

      try {
        if (v1Mission.positive_templates) {
          const parsed = typeof v1Mission.positive_templates === 'string'
            ? JSON.parse(v1Mission.positive_templates)
            : v1Mission.positive_templates;
          strengthsArray = Array.isArray(parsed) ? parsed : [];
        }
      } catch (e) {
        console.error('Failed to parse positive_templates:', e);
      }

      try {
        if (v1Mission.improvement_templates) {
          const parsed = typeof v1Mission.improvement_templates === 'string'
            ? JSON.parse(v1Mission.improvement_templates)
            : v1Mission.improvement_templates;
          improvementsArray = Array.isArray(parsed) ? parsed : [];
        }
      } catch (e) {
        console.error('Failed to parse improvement_templates:', e);
      }

      return res.status(200).json({
        success: true,
        mission: {
          type: 'v1',
          id: v1Mission.id,
          title: missionData?.title || 'Untitled Mission',
          description: missionData?.description || '',
          category: missionData?.category || 'General',
          difficulty: missionData?.difficulty || 'Unknown',
          score: velricScore, // Keep 0-10 scale
          finalScore: velricScore,
          letterGrade: v1Mission.letter_grade || v1Mission.grade || '',
          submissionText: v1Mission.submission_text || '',
          taskTwo: v1Mission.task_two || '',
          taskThree: v1Mission.task_three || '',
          taskFour: v1Mission.task_four || '',
          feedback: v1Mission.feedback_text || '',
          analysis: {
            strengths: strengthsArray,
            improvements: improvementsArray,
          },
          completedAt: v1Mission.completed_at,
          skills: missionData?.skills || [],
        },
      });
    }

    // Mission not found in V1 or V2 - try V3
    const { data: v3Mission, error: v3Error } = await supabase
      .from('v3_generated_problems')
      .select(`
        id,
        user_id,
        problem_id,
        challenge_title,
        challenge_description,
        challenge_difficulty,
        key_concepts,
        target_skills,
        status,
        completed_at,
        created_at,
        starter_code_text,
        starter_code_language,
        solution_text,
        solution_language,
        requirements_summary,
        requirements_constraints,
        requirements_specifications
      `)
      .eq('id', missionId)
      .eq('user_id', userId)
      .maybeSingle();

    console.log('[Mission Detail] Looking for V3 mission:', missionId);
    console.log('[Mission Detail] V3 Mission found:', !!v3Mission);
    console.log('[Mission Detail] V3 Error:', v3Error);

    if (v3Mission) {
      // Fetch V3 submission
      const { data: v3Submission, error: v3SubmissionError } = await supabase
        .from('v3_submissions')
        .select('*')
        .eq('mission_id', missionId)
        .eq('user_id', userId)
        .order('attempt_number', { ascending: false })
        .limit(1)
        .maybeSingle();

      console.log('[Mission Detail] V3 Submission found:', !!v3Submission);
      if (v3SubmissionError) {
        console.log('[Mission Detail] V3 Submission error:', v3SubmissionError);
      }

      const finalScore = v3Submission?.final_score != null ? parseFloat(v3Submission.final_score) : 0;

      // Parse grades JSON if present
      let grades: any = {};
      if (v3Submission?.grades) {
        try {
          grades = typeof v3Submission.grades === 'string'
            ? JSON.parse(v3Submission.grades)
            : v3Submission.grades;
        } catch (e) {
          console.error('Failed to parse v3 grades:', e);
        }
      }

      // Parse strengths and improvements
      const strengths = Array.isArray(v3Submission?.strengths) ? v3Submission.strengths : [];
      const improvements = Array.isArray(v3Submission?.improvements) ? v3Submission.improvements : [];

      return res.status(200).json({
        success: true,
        mission: {
          type: 'v3',
          id: v3Mission.id,
          problemId: v3Mission.problem_id,
          title: v3Mission.challenge_title || `Problem #${v3Mission.problem_id}`,
          description: v3Mission.challenge_description || '',
          category: v3Mission.key_concepts?.[0] || 'General',
          difficulty: v3Mission.challenge_difficulty || 'Unknown',
          score: finalScore,
          finalScore: finalScore,
          letterGrade: v3Submission?.letter_grade || '',
          submission: v3Submission ? {
            code: v3Submission.submitted_code || '',
            language: v3Mission.starter_code_language || 'javascript',
            testsTotal: v3Submission.tests_total || 0,
            testsSucceeded: v3Submission.tests_succeeded || 0,
            testsFailed: v3Submission.tests_failed || 0,
            testsPassed: v3Submission.tests_passed || false,
            testDetails: v3Submission.test_details || null,
            tabSwitchCount: v3Submission.tab_switch_count || 0,
          } : null,
          feedback: v3Submission?.feedback || v3Submission?.summary || '',
          analysis: {
            codeQuality: grades.codeQuality || grades.code_quality || 0,
            efficiency: grades.efficiency || 0,
            security: grades.security || 0,
            bestPractices: grades.bestPractices || grades.best_practices || 0,
            strengths: strengths,
            improvements: improvements,
          },
          completedAt: v3Mission.completed_at || v3Submission?.submitted_at,
          attemptNumber: v3Submission?.attempt_number || 1,
          keyConceptS: v3Mission.key_concepts || [],
          targetSkills: v3Mission.target_skills || [],
          requirementsSummary: v3Mission.requirements_summary || '',
          requirementsConstraints: v3Mission.requirements_constraints || [],
          requirementsSpecifications: v3Mission.requirements_specifications || [],
          starterCode: v3Mission.starter_code_text || '',
          solutionCode: v3Mission.solution_text || '',
        },
      });
    }

    // Mission not found
    console.log('[Mission Detail] Mission not found in V1, V2, or V3 tables');
    return res.status(404).json({ success: false, error: 'Mission not found' });
  } catch (error) {
    console.error('Error fetching mission details:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
}
