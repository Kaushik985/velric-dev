/**
 * Grading Engine
 * AI-powered code grading for V2 missions
 *
 * Uses Claude (Anthropic) for AI-powered code review and grading
 */

import { getClaudeClient, CLAUDE_CONFIG } from './claudeClient';
import Anthropic from '@anthropic-ai/sdk';
import { buildGraderPrompt } from './v2Prompts';
import { MutatedMission } from '@/types/blueprint';
import { ExecutionResult } from './executionEngine';

// ============================================
// TYPES
// ============================================

export interface AIGradeResult {
  codeQuality: number;      // 0-10
  efficiency: number;       // 0-10
  security: number;         // 0-10
  bestPractices: number;    // 0-10
  overallGrade: number;     // 0-10 (average)
  letterGrade: string;      // A+, A, B+, B, C+, C, D, F
  strengths: string[];      // What they did well
  improvements: string[];   // Suggestions
  feedback: string;         // Detailed paragraph
}

export interface FinalScore {
  baseScore: number;        // 0-100 from AI grade
  penalties: {
    tabSwitch: number;      // Deduction for tab switches
    attempts: number;       // Deduction for multiple attempts
    time: number;           // Bonus/penalty for time
  };
  finalScore: number;       // Final 0-100 score
  letterGrade: string;
  velricScoreDelta: number; // Impact on Velric score
}

export interface GradeResult {
  success: boolean;
  aiGrade?: AIGradeResult;
  finalScore?: FinalScore;
  error?: string;
}

export interface GradeSubmissionParams {
  mission: MutatedMission;
  submittedCode: string;
  testResults: ExecutionResult;
  tabSwitchCount?: number;
  timeTakenSeconds?: number;
}

// ============================================
// MAIN GRADING FUNCTION
// ============================================

/**
 * Grade a submission using AI (regardless of test results)
 */
export async function gradeSubmission(params: GradeSubmissionParams): Promise<GradeResult> {
  const {
    mission,
    submittedCode,
    testResults,
    tabSwitchCount = 0,
    timeTakenSeconds,
  } = params;

  // Grade regardless of test results - AI can provide feedback on code quality even if tests fail

  const claude = getClaudeClient();
  if (!claude) {
    return { success: false, error: 'Claude client not configured. Set ANTHROPIC_API_KEY.' };
  }

  try {
    console.log(`[GradingEngine] Grading submission for mission ${mission.id}`);

    // Step 1: Get AI grade
    const aiGrade = await getAIGrade(claude, mission, submittedCode);
    console.log(`[GradingEngine] AI grade: ${aiGrade.overallGrade}/10`);

    // Step 2: Calculate final score with penalties
    const timeLimitSeconds = (mission.timeLimitMinutes || 30) * 60;
    const actualTimeTaken = timeTakenSeconds || calculateTimeTaken(mission);

    const finalScore = calculateFinalScore({
      aiGrade,
      testResults,
      tabSwitchCount,
      attemptCount: mission.attemptCount,
      timeTaken: actualTimeTaken,
      timeLimit: timeLimitSeconds,
    });

    console.log(`[GradingEngine] Final score: ${finalScore.finalScore} (${finalScore.letterGrade})`);

    return {
      success: true,
      aiGrade,
      finalScore,
    };

  } catch (error: any) {
    console.error('[GradingEngine] Error:', error);
    return {
      success: false,
      error: error.message || 'Failed to grade submission',
    };
  }
}

// ============================================
// AI GRADING
// ============================================

/**
 * Get AI grade using Claude
 */
async function getAIGrade(
  claude: Anthropic,
  mission: MutatedMission,
  submittedCode: string
): Promise<AIGradeResult> {
  const prompt = buildGraderPrompt(
    mission.sabotagedCode,
    submittedCode,
    mission.solutionCode,
    mission.sabotageDescription,
    'javascript' // All current blueprints are JavaScript
  );

  const systemPrompt = 'You are a senior code reviewer. Respond ONLY with valid JSON, no markdown or explanation.';

  const response = await claude.messages.create({
    model: CLAUDE_CONFIG.grading.model,
    max_tokens: CLAUDE_CONFIG.grading.maxTokens,
    temperature: CLAUDE_CONFIG.grading.temperature,
    system: systemPrompt,
    messages: [
      { role: 'user', content: prompt },
    ],
  });

  // Extract text content from Claude response
  const textBlock = response.content.find(block => block.type === 'text');
  const content = textBlock && 'text' in textBlock ? textBlock.text : null;

  if (!content) {
    throw new Error('Empty response from grader');
  }

  try {
    // Clean potential markdown formatting
    const cleanedContent = content.replace(/```json\n?|\n?```/g, '').trim();
    const result = JSON.parse(cleanedContent);

    // Validate and normalize the result
    return {
      codeQuality: normalizeScore(result.codeQuality),
      efficiency: normalizeScore(result.efficiency),
      security: normalizeScore(result.security),
      bestPractices: normalizeScore(result.bestPractices),
      overallGrade: normalizeScore(result.overallGrade),
      letterGrade: result.letterGrade || calculateLetterGrade(result.overallGrade * 10),
      strengths: Array.isArray(result.strengths) ? result.strengths : [],
      improvements: Array.isArray(result.improvements) ? result.improvements : [],
      feedback: result.feedback || 'Great job fixing the bug!',
    };
  } catch (e) {
    console.error('[GradingEngine] Failed to parse AI response:', content);
    throw new Error('Failed to parse grading response');
  }
}

/**
 * Normalize score to 0-10 range
 */
function normalizeScore(score: any): number {
  const num = parseFloat(score);
  if (isNaN(num)) return 5; // Default to middle score
  return Math.max(0, Math.min(10, num));
}

// ============================================
// SCORE CALCULATION
// ============================================

interface CalculateFinalScoreParams {
  aiGrade: AIGradeResult;
  testResults: ExecutionResult;
  tabSwitchCount: number;
  attemptCount: number;
  timeTaken: number;  // seconds
  timeLimit: number;  // seconds
}

/**
 * Calculate final score with penalties
 */
export function calculateFinalScore(params: CalculateFinalScoreParams): FinalScore {
  const { aiGrade, tabSwitchCount, attemptCount, timeTaken, timeLimit } = params;

  // Base score from AI (0-100)
  const baseScore = aiGrade.overallGrade * 10;

  // Calculate penalties
  const tabPenalty = getTabSwitchPenalty(tabSwitchCount);
  const attemptPenalty = getAttemptPenalty(attemptCount);
  const timeModifier = getTimeModifier(timeTaken, timeLimit);

  // Apply penalties
  let finalScore = baseScore;
  finalScore = finalScore * (1 - tabPenalty);
  finalScore = finalScore * (1 - attemptPenalty);
  finalScore = finalScore * (1 + timeModifier);

  // Clamp to 0-100
  finalScore = Math.max(0, Math.min(100, Math.round(finalScore * 10) / 10));

  // Calculate Velric score delta (impact on user's overall score)
  const velricScoreDelta = calculateVelricScoreDelta(finalScore);

  return {
    baseScore,
    penalties: {
      tabSwitch: tabPenalty * 100,   // Convert to percentage
      attempts: attemptPenalty * 100,
      time: timeModifier * 100,
    },
    finalScore,
    letterGrade: calculateLetterGrade(finalScore),
    velricScoreDelta,
  };
}

/**
 * Get tab switch penalty
 */
function getTabSwitchPenalty(tabSwitchCount: number): number {
  if (tabSwitchCount === 0) return 0;
  if (tabSwitchCount === 1) return 0.10; // -10%
  if (tabSwitchCount === 2) return 0.20; // -20%
  return 0.50; // -50% for 3+
}

/**
 * Get attempt penalty
 */
function getAttemptPenalty(attemptCount: number): number {
  if (attemptCount <= 1) return 0;
  if (attemptCount <= 3) return 0.05; // -5%
  if (attemptCount <= 5) return 0.10; // -10%
  return 0.15; // -15% for 6+
}

/**
 * Get time modifier (bonus or penalty)
 */
function getTimeModifier(timeTaken: number, timeLimit: number): number {
  if (timeLimit === 0) return 0;

  const ratio = timeTaken / timeLimit;

  if (ratio < 0.50) return 0.05;  // +5% bonus for finishing fast
  if (ratio < 0.80) return 0;     // No modifier
  if (ratio <= 1.00) return -0.05; // -5% for using most of the time
  return 0; // Shouldn't reach here (would be timed out)
}

/**
 * Calculate Velric score delta
 * Higher scores have more positive impact, lower scores less impact
 */
function calculateVelricScoreDelta(finalScore: number): number {
  // Score above 80: positive impact
  // Score 60-80: neutral
  // Score below 60: slight negative impact
  if (finalScore >= 90) return 5;
  if (finalScore >= 80) return 3;
  if (finalScore >= 70) return 1;
  if (finalScore >= 60) return 0;
  if (finalScore >= 50) return -1;
  return -2;
}

/**
 * Calculate letter grade from 0-100 score
 */
export function calculateLetterGrade(score: number): string {
  if (score >= 97) return 'A+';
  if (score >= 93) return 'A';
  if (score >= 90) return 'A-';
  if (score >= 87) return 'B+';
  if (score >= 83) return 'B';
  if (score >= 80) return 'B-';
  if (score >= 77) return 'C+';
  if (score >= 73) return 'C';
  if (score >= 70) return 'C-';
  if (score >= 67) return 'D+';
  if (score >= 63) return 'D';
  if (score >= 60) return 'D-';
  return 'F';
}

/**
 * Calculate time taken from mission timestamps
 */
function calculateTimeTaken(mission: MutatedMission): number {
  if (!mission.startedAt) return 0;

  const startTime = new Date(mission.startedAt).getTime();
  const endTime = mission.completedAt
    ? new Date(mission.completedAt).getTime()
    : Date.now();

  return Math.floor((endTime - startTime) / 1000);
}

// ============================================
// UTILITY EXPORTS
// ============================================

/**
 * Create a default grade result for failed submissions
 */
export function createFailedGradeResult(): GradeResult {
  return {
    success: false,
    error: 'Tests did not pass',
  };
}

/**
 * Grade result to database format
 */
export function gradeResultToDbFormat(result: GradeResult): {
  ai_grade: number | null;
  ai_feedback: string | null;
  ai_analysis: object | null;
  final_score: number | null;
  letter_grade: string | null;
  velric_score_delta: number | null;
} {
  if (!result.success || !result.aiGrade || !result.finalScore) {
    return {
      ai_grade: null,
      ai_feedback: null,
      ai_analysis: null,
      final_score: null,
      letter_grade: null,
      velric_score_delta: null,
    };
  }

  return {
    ai_grade: result.aiGrade.overallGrade,
    ai_feedback: result.aiGrade.feedback,
    ai_analysis: {
      codeQuality: result.aiGrade.codeQuality,
      efficiency: result.aiGrade.efficiency,
      security: result.aiGrade.security,
      bestPractices: result.aiGrade.bestPractices,
      strengths: result.aiGrade.strengths,
      improvements: result.aiGrade.improvements,
    },
    final_score: result.finalScore.finalScore,
    letter_grade: result.finalScore.letterGrade,
    velric_score_delta: result.finalScore.velricScoreDelta,
  };
}

// ============================================
// NON-TECHNICAL GRADING
// ============================================

export interface NonTechnicalGradeParams {
  missionType: 'case_study' | 'written_response';
  mission: any; // Database mission object
  answers?: Record<string, string>; // For case studies
  response?: string; // For written responses
  wordCount?: number;
}

export interface NonTechnicalGradeResult {
  type: string;
  overallScore: number; // 0-100
  letterGrade: string;
  criteriaScores: {
    name: string;
    score: number;
    weight: number;
    feedback: string;
  }[];
  strengths: string[];
  improvements: string[];
  feedback: string;
}

/**
 * Grade non-technical mission using AI
 */
export async function gradeNonTechnicalMission(
  params: NonTechnicalGradeParams
): Promise<NonTechnicalGradeResult> {
  const { missionType, mission, answers, response } = params;

  const claude = getClaudeClient();
  if (!claude) {
    throw new Error('Claude client not configured. Set ANTHROPIC_API_KEY.');
  }

  // Get rubric from mission
  const rubric = mission.non_technical_content?.gradingRubric;
  const questions = mission.non_technical_content?.questions || [];
  const document = mission.non_technical_content?.document;
  const writtenPrompt = mission.non_technical_content?.writtenPrompt;

  // Build the grading prompt
  let prompt = '';

  if (missionType === 'case_study') {
    prompt = buildCaseStudyGradingPrompt(document, questions, answers || {}, rubric);
  } else if (missionType === 'written_response') {
    prompt = buildWrittenResponseGradingPrompt(writtenPrompt, response || '', rubric);
  }

  const systemPrompt = `You are an expert grader for professional assessments.
Evaluate responses based on the provided rubric criteria.
Respond ONLY with valid JSON in this exact format:
{
  "overallScore": <0-100>,
  "criteriaScores": [
    {"name": "<criterion name>", "score": <0-10>, "weight": <0-1>, "feedback": "<specific feedback>"}
  ],
  "strengths": ["<strength 1>", "<strength 2>"],
  "improvements": ["<improvement 1>", "<improvement 2>"],
  "feedback": "<overall paragraph of feedback>"
}`;

  try {
    console.log(`[GradingEngine] Grading ${missionType} for mission ${mission.id}`);

    const aiResponse = await claude.messages.create({
      model: CLAUDE_CONFIG.grading.model,
      max_tokens: CLAUDE_CONFIG.grading.maxTokens,
      temperature: CLAUDE_CONFIG.grading.temperature,
      system: systemPrompt,
      messages: [
        { role: 'user', content: prompt },
      ],
    });

    // Extract text content
    const textBlock = aiResponse.content.find(block => block.type === 'text');
    const content = textBlock && 'text' in textBlock ? textBlock.text : null;

    if (!content) {
      throw new Error('Empty response from grader');
    }

    // Parse JSON response
    const cleanedContent = content.replace(/```json\n?|\n?```/g, '').trim();
    const result = JSON.parse(cleanedContent);

    return {
      type: missionType,
      overallScore: Math.max(0, Math.min(100, result.overallScore || 0)),
      letterGrade: calculateLetterGrade(result.overallScore || 0),
      criteriaScores: result.criteriaScores || [],
      strengths: result.strengths || [],
      improvements: result.improvements || [],
      feedback: result.feedback || 'Thank you for your submission.',
    };
  } catch (error: any) {
    console.error('[GradingEngine] Non-technical grading error:', error);
    throw new Error(`Failed to grade submission: ${error.message}`);
  }
}

/**
 * Build grading prompt for case study submissions
 */
function buildCaseStudyGradingPrompt(
  document: any,
  questions: any[],
  answers: Record<string, string>,
  rubric: any
): string {
  let prompt = '## CASE STUDY GRADING TASK\n\n';

  // Add document context
  if (document) {
    prompt += `### Case Study Document\n${document.title}\n${document.content}\n\n`;
  }

  // Add questions and answers
  prompt += '### Questions and Candidate Answers\n\n';
  questions.forEach((q, idx) => {
    prompt += `**Question ${idx + 1}** (${q.points} points): ${q.questionText}\n`;
    prompt += `**Candidate Answer:** ${answers[q.id] || '[No answer provided]'}\n`;
    if (q.sampleAnswerPoints) {
      prompt += `**Key points to look for:** ${q.sampleAnswerPoints.join(', ')}\n`;
    }
    prompt += '\n';
  });

  // Add rubric
  if (rubric?.criteria) {
    prompt += '### Grading Rubric\n\n';
    rubric.criteria.forEach((c: any) => {
      prompt += `**${c.name}** (Weight: ${Math.round(c.weight * 100)}%): ${c.description}\n`;
      if (c.rubricLevels) {
        prompt += `- Excellent: ${c.rubricLevels.excellent}\n`;
        prompt += `- Good: ${c.rubricLevels.good}\n`;
        prompt += `- Satisfactory: ${c.rubricLevels.satisfactory}\n`;
        prompt += `- Needs Improvement: ${c.rubricLevels.needsImprovement}\n`;
      }
      prompt += '\n';
    });
  }

  prompt += '\nGrade this submission according to the rubric. Be fair but rigorous.';

  return prompt;
}

/**
 * Build grading prompt for written response submissions
 */
function buildWrittenResponseGradingPrompt(
  writtenPrompt: any,
  response: string,
  rubric: any
): string {
  let prompt = '## WRITTEN RESPONSE GRADING TASK\n\n';

  // Add the writing prompt
  if (writtenPrompt) {
    prompt += `### Writing Assignment\n${writtenPrompt.prompt}\n`;
    prompt += `Response Type: ${writtenPrompt.responseType}\n`;
    prompt += `Word Count Requirements: ${writtenPrompt.wordCountMin || 100}-${writtenPrompt.wordCountMax || 500} words\n\n`;
  }

  // Add the candidate's response
  prompt += `### Candidate's Response\n${response}\n\n`;

  // Add rubric
  if (rubric?.criteria) {
    prompt += '### Grading Rubric\n\n';
    rubric.criteria.forEach((c: any) => {
      prompt += `**${c.name}** (Weight: ${Math.round(c.weight * 100)}%): ${c.description}\n`;
      if (c.rubricLevels) {
        prompt += `- Excellent: ${c.rubricLevels.excellent}\n`;
        prompt += `- Good: ${c.rubricLevels.good}\n`;
        prompt += `- Satisfactory: ${c.rubricLevels.satisfactory}\n`;
        prompt += `- Needs Improvement: ${c.rubricLevels.needsImprovement}\n`;
      }
      prompt += '\n';
    });
  }

  prompt += '\nGrade this written response according to the rubric. Evaluate clarity, professionalism, and content quality.';

  return prompt;
}
