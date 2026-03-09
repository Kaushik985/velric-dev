/**
 * Mutation Engine
 * Transforms gold blueprints into personalized, sabotaged missions
 *
 * Uses OpenAI GPT for AI-powered code sabotage and personalization
 */

// import { getClaudeClient, CLAUDE_CONFIG } from './claudeClient';
// import Anthropic from '@anthropic-ai/sdk';
import { getOpenAIClient } from './openaiClient';
import OpenAI from 'openai';
import {
  Blueprint,
  MutatedMission,
  SabotageType,
  Difficulty,
  SabotageLine,
} from '@/types/blueprint';
import {
  buildSaboteurPrompt,
  buildPersonalizerPrompt,
  buildBuggyCodeGeneratorPrompt,
  buildCodeBreakerPrompt,
  buildSyllabusPrompt,
  buildErrorMappingPrompt,
} from './v2Prompts';
import { validateSabotage as executeSabotageValidation, executeTests, extractPrimaryError } from './executionEngine';
import { validateTargetError, ErrorValidationResult } from './errorValidator';

// ============================================
// TYPES
// ============================================

export interface UserContext {
  userId: string;
  skills: string[];
  industries: string[];
  targetRole: string;
  experienceLevel: 'beginner' | 'intermediate' | 'advanced';
}

export interface MutationOptions {
  validateSabotage?: boolean;  // Default: false (for performance)
  maxRetries?: number;          // Max sabotage retries if validation fails
}

export interface MutationResult {
  success: boolean;
  mission?: MutatedMission;
  error?: string;
}

interface PersonalizedStory {
  title: string;
  description: string;
  context: string;
  variables: Record<string, string>;
}

interface SabotageResult {
  sabotagedCode: string;
  functionName: string;
  lineModified: number;
  description: string;
  type: SabotageType;
  difficulty: Difficulty;
  hints: string[];
}

interface CodeBreakingResult {
  brokenCode: string;
  modificationDescription: string;
  lineModified: number;
  hints: string[];
  errorEncountered: string | null;
  validationResult: ErrorValidationResult;
  attemptCount: number;
  generatedConceptName?: string; // If concept was generated in Stage 1
  generatedTargetError?: string;  // If error was generated in Stage 2
}

interface SyllabusResult {
  concepts: Array<{
    name: string;
    description: string;
    relevance: string;
  }>;
}

interface ErrorMappingResult {
  errorTypes: Array<{
    name: string;
    pattern: string;
    description: string;
    breakingStrategy: string;
  }>;
}

// ============================================
// MAIN MUTATION FUNCTION
// ============================================

/**
 * Main mutation function: Takes a blueprint and creates a personalized, sabotaged mission
 */
export async function mutateBlueprint(
  blueprint: Blueprint,
  userContext: UserContext,
  options: MutationOptions = {}
): Promise<MutationResult> {
  const { validateSabotage = false, maxRetries = 3 } = options;

  // const claude = getClaudeClient();
  // if (!claude) {
  //   return { success: false, error: 'Claude client not configured. Set ANTHROPIC_API_KEY.' };
  // }
  
  const openai = getOpenAIClient();
  if (!openai) {
    return { success: false, error: 'OpenAI client not configured. Set OPENAI_API_KEY.' };
  }

  try {
    console.log(`[MutationEngine] Starting mutation for blueprint: ${blueprint.slug}`);
    const mutationStartTime = Date.now();

    // OPTIMIZATION: Parallelize story and code generation
    // These are independent operations, so we can run them in parallel
    // Was: Story (3s) → Code (5s) = 8s total
    // Now: Story (3s) && Code (5s) = max 5s
    console.log(`[MutationEngine] Starting parallel story and code generation...`);
    const storyAndCodeStartTime = Date.now();
    
    const [personalizedStory, sabotageResult] = await Promise.all([
      personalizeStory(openai, blueprint, userContext),
      generateBuggyCode(
        openai,
        blueprint,
        userContext.experienceLevel,
        1,
        null,
        null
      ),
    ]);

    const storyAndCodeTime = Date.now() - storyAndCodeStartTime;
    console.log(`[MutationEngine] Story and code generation completed in ${storyAndCodeTime}ms (parallelized)`);
    console.log(`[MutationEngine] Story personalized: ${personalizedStory.title}`);
    console.log(`[MutationEngine] Code generated: ${sabotageResult.type}`);

    // Step 3: Validate sabotage (if enabled)
    let validationPassed = !validateSabotage;
    let validationResult: any = null;
    let failingTestNames: string[] = [];

    if (validateSabotage) {
      console.log(`[MutationEngine] Validating sabotage (non-blocking)...`);

      // OPTIMIZATION: Check language support first to avoid unnecessary work
      const supportedLanguages = ['javascript', 'typescript', 'python', 'sql'];
      if (!supportedLanguages.includes(blueprint.language)) {
        console.warn(`[MutationEngine] Skipping validation for unsupported language: ${blueprint.language}. Supported: ${supportedLanguages.join(', ')}`);
        validationPassed = true;
        validationResult = {
          valid: true,
          sabotagedTestsFail: false,
          goldTestsPass: false,
          totalTests: 0,
          passedTests: 0,
          failedTests: 0,
          testResults: [],
        };
      } else {
        const validationStartTime = Date.now();
        validationResult = await executeSabotageValidation({
          sabotagedCode: sabotageResult.sabotagedCode,
          goldCode: blueprint.code,
          testCode: blueprint.testCode,
          codeFilename: blueprint.codeFilename,
          testFilename: blueprint.testFilename,
          language: blueprint.language as 'javascript' | 'typescript' | 'python' | 'sql',
          testDependencies: blueprint.testDependencies || {},
        });
        const validationTime = Date.now() - validationStartTime;
        console.log(`[MutationEngine] Validation completed in ${validationTime}ms`);

        // Extract failing test names from validation result
        if (validationResult && validationResult.testResults && validationResult.testResults.length > 0) {
          failingTestNames = validationResult.testResults
            .filter((result: any) => result.status === 'failed')
            .map((result: any) => result.name);
          
          if (failingTestNames.length > 0) {
            console.log(`[MutationEngine] Found ${failingTestNames.length} failing tests: ${failingTestNames.slice(0, 3).join(', ')}${failingTestNames.length > 3 ? '...' : ''}`);
          } else {
            console.warn(`[MutationEngine] ⚠️ Validation ran but no failing tests found. Code may not be properly sabotaged.`);
          }
        }

        // Log validation result but don't block
        validationPassed = validationResult.valid; // For logging only
        if (validationResult.valid) {
          console.log(`[MutationEngine] ✓ Sabotage validated successfully`);
        } else {
          const failureRate = validationResult.totalTests > 0
            ? ((validationResult.failedTests || 0) / validationResult.totalTests * 100).toFixed(1)
            : '0.0';
          console.warn(`[MutationEngine] ⚠️ Validation: ${validationResult.failedTests}/${validationResult.totalTests} tests failed (${failureRate}% failure). Saving anyway.`);
        }
      }
    }

    // Step 4: Create the mutated mission object
    // Adjust time and hints based on user's experience vs blueprint difficulty
    const adjustedTimeLimit = getAdjustedTimeLimit(blueprint.difficulty, userContext.experienceLevel);
    const adjustedHints = adjustHintsForUser(sabotageResult.hints, blueprint.difficulty, userContext.experienceLevel);

    console.log(`[MutationEngine] Adjusted for user level (${userContext.experienceLevel}) vs blueprint (${blueprint.difficulty}): time=${adjustedTimeLimit}min, hints=${adjustedHints.length}`);

    // Use full test code - filtering will be done in UI based on baseline results
    const finalTestCode = blueprint.testCode;
    console.log(`[MutationEngine] Using full test code: ${finalTestCode.length} chars (all tests included, UI will filter based on baseline)`);

    const mission: MutatedMission = {
      id: generateMissionId(),
      blueprintId: blueprint.id,
      userId: userContext.userId,

      // Classification (from blueprint)
      category: blueprint.category,
      language: blueprint.language,

      // Personalized content
      title: personalizedStory.title,
      description: personalizedStory.description,
      context: personalizedStory.context,
      storyVariables: personalizedStory.variables,

      // Code
      sabotagedCode: sabotageResult.sabotagedCode,
      sabotagedFilename: blueprint.codeFilename,
      solutionCode: blueprint.code,

      // Sabotage info
      sabotageDescription: sabotageResult.description,
      sabotageType: sabotageResult.type,
      sabotageDifficulty: sabotageResult.difficulty,
      sabotageLines: [{
        lineNumber: sabotageResult.lineModified,
        originalCode: '', // Could be filled during validation
        sabotagedCode: '', // Could be filled during validation
      }],
      hints: adjustedHints,

      // Tests - use filtered test code (only failing tests)
      testCode: finalTestCode,
      testFilename: blueprint.testFilename,
      testDependencies: blueprint.testDependencies,

      // Status
      status: 'pending',
      timeLimitMinutes: adjustedTimeLimit,
      attemptCount: 0,

      // Timestamps
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    console.log(`[MutationEngine] Mission created: ${mission.id} (validated: ${validationPassed})`);
    return { success: true, mission };

  } catch (error: any) {
    console.error('[MutationEngine] Mutation failed:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}

// ============================================
// PERSONALIZATION
// ============================================

/**
 * Personalize the story based on user's background
 */
async function personalizeStory(
  openai: OpenAI,
  blueprint: Blueprint,
  userContext: UserContext
): Promise<PersonalizedStory> {
  const prompt = buildPersonalizerPrompt(
    blueprint.storyTemplate,
    userContext.skills,
    userContext.industries,
    userContext.targetRole,
    userContext.experienceLevel
  );

  // const response = await claude.messages.create({
  //   model: CLAUDE_CONFIG.personalization.model,
  //   max_tokens: CLAUDE_CONFIG.personalization.maxTokens,
  //   temperature: CLAUDE_CONFIG.personalization.temperature,
  //   messages: [
  //     {
  //       role: 'user',
  //       content: `You are a story personalizer. Respond ONLY with valid JSON, no markdown or explanation.\n\n${prompt}`
  //     }
  //   ],
  // });

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 1024,
    temperature: 0.7,
    messages: [
      {
        role: 'system',
        content: 'You are a story personalizer. Respond ONLY with valid JSON, no markdown or explanation.'
      },
      {
        role: 'user',
        content: prompt
      }
    ],
  });

  const content = completion.choices[0].message.content;

  if (!content) {
    throw new Error('Empty response from personalizer');
  }

  try {
    // Clean potential markdown formatting
    const cleanedContent = content.replace(/```json\n?|\n?```/g, '').trim();
    return JSON.parse(cleanedContent);
  } catch (e) {
    console.error('[MutationEngine] Failed to parse personalizer response:', content);
    throw new Error('Failed to parse personalized story');
  }
}

// ============================================
// BUGGY CODE GENERATION (Hybrid Approach)
// ============================================

/**
 * Generate buggy code from scratch based on task description
 * This approach is more reliable than sabotaging existing code
 */
async function generateBuggyCode(
  openai: OpenAI,
  blueprint: Blueprint,
  experienceLevel: string,
  attemptNumber: number,
  previousValidationResult?: any,
  previousFunctionName?: string | null
): Promise<SabotageResult> {
  // Identify core function - the first function is almost always called by ALL tests
  const coreFunction = blueprint.targetFunctions?.[0];
  const coreFunctionName = coreFunction?.name || 'the first/core function';

  // Use the unified approach - generate buggy code based on test code
  let prompt = buildBuggyCodeGeneratorPrompt(
    blueprint.code,
    blueprint.testCode,
    blueprint.language
  );

  // Calculate dynamic temperature: increase on retries for more aggressive changes
  const temperature = attemptNumber === 1 
    ? 0.7  // 0.7
    : attemptNumber === 2 
    ? 0.9  // More creative
    : 1.0; // Maximum creativity/aggression

  // Add aggressive override and validation feedback if this is a retry
  if (previousValidationResult && previousValidationResult.totalTests) {
    const passedCount = previousValidationResult.passedTests || 0;
    const totalCount = previousValidationResult.totalTests || 0;
    const failedCount = totalCount - passedCount;  // FIX: Calculate failedCount
    const firstTargetFunction = blueprint.targetFunctions?.[0]?.name || 'the first/core function';
    
    // AGGRESSIVE OVERRIDE: Remove subtlety on retries
    prompt = `## 🚨 CRITICAL: YOU FAILED - BE MORE AGGRESSIVE 🚨\n\n` +
             `**STOP BEING SUBTLE. YOU MUST BREAK THE CODE NOW.**\n\n` +
             `Your previous attempt was TOO SUBTLE. ${passedCount} out of ${totalCount} tests still passed, ${failedCount} tests failed.\n` +
             `${previousFunctionName ? `You modified "${previousFunctionName}" but it wasn't enough. ` : ''}` +
             `**THIS IS ATTEMPT ${attemptNumber} - BREAK THE CORE FUNCTION COMPLETELY.**\n\n` +
             prompt;
    
    const failureRate = totalCount > 0 ? ((totalCount - passedCount) / totalCount * 100).toFixed(1) : '0.0';
    
    prompt += `\n\n## ⚠️ PREVIOUS ATTEMPT FAILED VALIDATION ⚠️\n`;
    prompt += `Your previous code had ${passedCount} out of ${totalCount} tests still passing (only ${failureRate}% failure). This is INVALID and will be REJECTED.\n\n`;
    prompt += `**YOU MUST BREAK THE CODE - ALL TESTS MUST FAIL (${totalCount} tests must fail, 100% failure required).**\n\n`;
    prompt += `**YOU ARE TARGETING THE WRONG FUNCTION OR NOT BREAKING IT ENOUGH.**\n\n`;
    prompt += `**MANDATORY ACTION:**\n`;
    prompt += `1. Target ${firstTargetFunction} - it's the FIRST/CORE function ALL tests call\n`;
    prompt += `2. Break its RETURN VALUE completely - make it ALWAYS return wrong value/format\n`;
    prompt += `3. DO NOT modify helper functions, edge cases, or secondary functions\n`;
    prompt += `4. The bug must break ALL tests (${totalCount} tests must fail, 100% failure required), NOT just a few\n\n`;
    prompt += `**CONCRETE BREAKING STRATEGIES:**\n`;
    prompt += `\n**Return Value Functions:**\n`;
    prompt += `- If should return { allowed: true } → ALWAYS return { allowed: false }\n`;
    prompt += `- If should return count → ALWAYS return 0 or wrong number\n`;
    prompt += `- If should return object → ALWAYS return null/undefined or wrong structure\n`;
    prompt += `\n**Output/Processing Functions:**\n`;
    prompt += `- If builds query/string → ALWAYS output wrong format/structure\n`;
    prompt += `- If processes data → ALWAYS return empty array/wrong format\n`;
    prompt += `- If transforms values → ALWAYS corrupt the transformation\n`;
    prompt += `\n**Validation Functions:**\n`;
    prompt += `- If validates input → ALWAYS return false (reject all) or true (accept invalid)\n`;
    prompt += `- If checks condition → ALWAYS return opposite of what it should\n`;
    prompt += `\n**Async Functions:**\n`;
    prompt += `- If fetches data → ALWAYS throw error or return null\n`;
    prompt += `- If processes async → ALWAYS return wrong data format\n`;
    prompt += `\n**KEY: Break the MAIN return/output that most tests check, not edge cases. DO NOT be subtle.**\n`;
  }

  // Simplified system prompt
  const systemPrompt = attemptNumber === 1
    ? 'Modify the code to introduce bugs that break ALL tests (100% failure). Follow the format rules. Respond with JSON only.'
    : (() => {
        const passedCount = previousValidationResult?.passedTests || 0;
        const totalCount = previousValidationResult?.totalTests || 0;
        const failureRate = totalCount > 0 ? (((totalCount - passedCount) / totalCount) * 100).toFixed(1) : '0.0';
        return `Previous attempt failed: only ${failureRate}% of tests failed (${passedCount}/${totalCount} still passed). Break the code so ALL tests fail (${totalCount} tests must fail, 100% failure required). Break the constructor and the function most tests call. Respond with JSON only.`;
      })();

  // const response = await claude.messages.create({
  //   model: CLAUDE_CONFIG.sabotage.model,
  //   max_tokens: CLAUDE_CONFIG.sabotage.maxTokens,
  //   temperature,
  //   system: systemPrompt,
  //   messages: [
  //     { role: 'user', content: prompt }
  //   ],
  // });

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 4096,
    temperature,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt }
    ],
  });

  const content = completion.choices[0].message.content;

  if (!content) {
    throw new Error('Empty response from code generator');
  }

  try {
    // Clean potential markdown formatting
    const cleanedContent = content.replace(/```json\n?|\n?```/g, '').trim();
    const result = JSON.parse(cleanedContent);

    // Validate required fields
    if (!result.buggyCode || !result.hints) {
      throw new Error('Missing required fields in generated code');
    }

    return {
      sabotagedCode: result.buggyCode,
      functionName: 'generated',
      lineModified: 0,
      description: result.bugLocation || 'A bug has been introduced in the code.',
      type: validateSabotageType(result.bugType || 'logic_error'),
      difficulty: validateDifficulty(experienceLevel),
      hints: Array.isArray(result.hints) ? result.hints : [result.hints],
    };
  } catch (e: any) {
    console.error('[MutationEngine] Failed to parse generated code:', content);
    throw new Error(e.message || 'Failed to parse generated code');
  }
}

// ============================================
// ERROR-DRIVEN CODE BREAKING (New Approach)
// Multi-stage system based on Nate's feedback
// ============================================

/**
 * STAGE 1: Generate syllabus/concepts from codebase
 */
async function generateSyllabus(
  openai: OpenAI,
  code: string,
  language: string
): Promise<SyllabusResult> {
  console.log('[MutationEngine] Stage 1: Generating syllabus/concepts from codebase...');

  const prompt = buildSyllabusPrompt(code, language);

  // const response = await claude.messages.create({
  //   model: CLAUDE_CONFIG.personalization.model,
  //   max_tokens: 2000,
  //   temperature: 0.7,
  //   system: 'You are an educational curriculum designer. Analyze code and identify teachable concepts. Respond ONLY with valid JSON, no markdown or explanation.',
  //   messages: [{ role: 'user', content: prompt }]
  // });

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 2000,
    temperature: 0.7,
    messages: [
      { role: 'system', content: 'You are an educational curriculum designer. Analyze code and identify teachable concepts. Respond ONLY with valid JSON, no markdown or explanation.' },
      { role: 'user', content: prompt }
    ]
  });

  const content = completion.choices[0].message.content;

  if (!content) {
    throw new Error('Empty response from syllabus generator');
  }

  const cleanedContent = content.replace(/```json\n?|\n?```/g, '').trim();
  const result: SyllabusResult = JSON.parse(cleanedContent);

  if (!result.concepts || result.concepts.length === 0) {
    throw new Error('No concepts found in syllabus response');
  }

  console.log(`[MutationEngine] Stage 1 complete: Found ${result.concepts.length} concepts`);
  return result;
}

/**
 * STAGE 2: Map concept to error types based on difficulty
 */
async function mapConceptToErrorTypes(
  openai: OpenAI,
  conceptName: string,
  conceptDescription: string,
  difficulty: string
): Promise<ErrorMappingResult> {
  console.log(`[MutationEngine] Stage 2: Mapping concept "${conceptName}" to error types for ${difficulty} level...`);

  const prompt = buildErrorMappingPrompt(conceptName, conceptDescription, difficulty);

  // const response = await claude.messages.create({
  //   model: CLAUDE_CONFIG.personalization.model,
  //   max_tokens: 2000,
  //   temperature: 0.7,
  //   system: 'You are an educational content designer. Map concepts to appropriate error types. Respond ONLY with valid JSON, no markdown or explanation.',
  //   messages: [{ role: 'user', content: prompt }]
  // });

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 2000,
    temperature: 0.7,
    messages: [
      { role: 'system', content: 'You are an educational content designer. Map concepts to appropriate error types. Respond ONLY with valid JSON, no markdown or explanation.' },
      { role: 'user', content: prompt }
    ]
  });

  const content = completion.choices[0].message.content;

  if (!content) {
    throw new Error('Empty response from error type mapper');
  }

  const cleanedContent = content.replace(/```json\n?|\n?```/g, '').trim();
  const result: ErrorMappingResult = JSON.parse(cleanedContent);

  if (!result.errorTypes || result.errorTypes.length === 0) {
    throw new Error('No error types found in mapping response');
  }

  console.log(`[MutationEngine] Stage 2 complete: Found ${result.errorTypes.length} error types`);
  return result;
}

/**
 * Break code to produce a specific target error (Error-Driven Approach)
 * Multi-stage system based on Nate's feedback:
 * - Stage 1: Generate concepts (if blueprint lacks conceptName)
 * - Stage 2: Map concept to error types (if blueprint lacks targetError)
 * - Stage 3: Break code to produce target error
 * - Stage 4: Validate error from terminal output (already implemented)
 */
async function breakCodeForError(
  openai: OpenAI,
  blueprint: Blueprint,
  userContext: UserContext,
  maxAttempts: number = 3
): Promise<CodeBreakingResult> {
  const { code, language } = blueprint;
  const { experienceLevel } = userContext;
  
  // Track generated values in case blueprint lacks them
  let generatedConceptName: string | undefined;
  let generatedTargetError: string | undefined;

  // STAGE 1: Generate concept if blueprint doesn't have it
  let conceptName = blueprint.conceptName;
  let conceptDescription = blueprint.conceptDescription;

  if (!conceptName) {
    console.log('[MutationEngine] Blueprint lacks conceptName, running Stage 1: Concept generation...');
    const syllabus = await generateSyllabus(openai, code, language);
    conceptName = syllabus.concepts[0].name;
    conceptDescription = syllabus.concepts[0].description;
    generatedConceptName = conceptName;
    console.log(`[MutationEngine] Stage 1 complete: Generated concept: ${conceptName}`);
  } else {
    console.log(`[MutationEngine] Stage 1 skipped: Using blueprint concept: ${conceptName}`);
  }

  // STAGE 2: Map concept to error type if blueprint doesn't have it
  let targetError = blueprint.targetError;
  let errorPattern = blueprint.errorPattern;
  let errorDescription = blueprint.errorDescription;
  let breakingStrategy = blueprint.breakingStrategy;

  if (!targetError) {
    console.log('[MutationEngine] Blueprint lacks targetError, running Stage 2: Error type mapping...');
    const errorMapping = await mapConceptToErrorTypes(
      openai,
      conceptName,
      conceptDescription || conceptName,
      experienceLevel
    );
    const selectedError = errorMapping.errorTypes[0]; // Use first error type
    targetError = selectedError.name;
    errorPattern = selectedError.pattern;
    errorDescription = selectedError.description;
    breakingStrategy = selectedError.breakingStrategy;
    generatedTargetError = targetError;
    console.log(`[MutationEngine] Stage 2 complete: Generated error type: ${targetError} (pattern: ${errorPattern})`);
  } else {
    console.log(`[MutationEngine] Stage 2 skipped: Using blueprint error: ${targetError}`);
  }

  // Validate we have all required fields now
  if (!targetError || !errorPattern) {
    throw new Error('Missing required error fields after generation stages');
  }

  // STAGE 3: Break code to produce target error
  let attemptCount = 0;
  let lastError: string | null = null;

  console.log(`[MutationEngine] Stage 3: Breaking code to produce error "${targetError}"...`);

  while (attemptCount < maxAttempts) {
    attemptCount++;

    // Build simplified prompt (Stage 3)
    const prompt = buildCodeBreakerPrompt(
      code,
      language,
      targetError,
      errorPattern,
      breakingStrategy || 'Use your best judgment to introduce this error'
    );

    // Add retry feedback if not first attempt
    const fullPrompt = attemptCount > 1
      ? `${prompt}\n\n## RETRY FEEDBACK\nAttempt ${attemptCount}/${maxAttempts}.\nPrevious attempt did not produce the target error: "${targetError}"\n${lastError ? `Last error seen: ${lastError}` : 'No error was produced.'}\nYou MUST modify the code more aggressively to produce: "${targetError}"`
      : prompt;

    // Calculate temperature - increase on retries
    const temperature = 0.7 + ((attemptCount - 1) * 0.15); // 0.7, 0.85, 1.0

    console.log(`[MutationEngine] Stage 3 attempt ${attemptCount}/${maxAttempts} (temp: ${temperature})`);

    try {
      // Call OpenAI to break the code
      // const response = await claude.messages.create({
      //   model: 'claude-opus-4-5-20251101', // Most powerful for code logic
      //   max_tokens: 4000,
      //   temperature,
      //   system: attemptCount === 1
      //     ? 'You are a code modifier for an educational platform. Modify the code to produce the EXACT target error. Respond ONLY with valid JSON, no markdown or explanation.'
      //     : `🚨 RETRY ${attemptCount}: Your previous attempt did NOT produce the target error "${targetError}". You MUST modify the code to produce this EXACT error. Be more aggressive. Respond ONLY with valid JSON.`,
      //   messages: [{ role: 'user', content: fullPrompt }]
      // });

      const systemPrompt = attemptCount === 1
        ? 'You are a code modifier for an educational platform. Modify the code to produce the EXACT target error. Respond ONLY with valid JSON, no markdown or explanation.'
        : `🚨 RETRY ${attemptCount}: Your previous attempt did NOT produce the target error "${targetError}". You MUST modify the code to produce this EXACT error. Be more aggressive. Respond ONLY with valid JSON.`;

      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        max_tokens: 4000,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: fullPrompt }
        ]
      });

      const content = completion.choices[0].message.content;

      if (!content) {
        throw new Error('Empty response from code breaker');
      }

      // Parse JSON response
      const cleanedContent = content.replace(/```json\n?|\n?```/g, '').trim();
      const result = JSON.parse(cleanedContent);

      if (!result.brokenCode || !result.hints) {
        throw new Error('Missing required fields in code breaker result');
      }

      console.log(`[MutationEngine] Code modified: ${result.modificationDescription}`);

      // Execute the broken code to get error output
      const executionResult = await executeTests({
        code: result.brokenCode,
        codeFilename: blueprint.codeFilename,
        testCode: blueprint.testCode,
        testFilename: blueprint.testFilename,
        language: (language === 'javascript' || language === 'typescript') ? language : 'javascript',
        testDependencies: blueprint.testDependencies || {}
      });

      const output = (executionResult.stderr || '') + '\n' + (executionResult.stdout || '');
      
      // Debug logging: Check test status and log output preview
      const testStatus = executionResult.passed ? 'PASSED' : 'FAILED';
      const outputPreview = output.length > 500 
        ? output.substring(0, 500) + '... (truncated)'
        : output;
      
      console.log(`[MutationEngine] Test execution completed: ${testStatus}`);
      console.log(`[MutationEngine] Tests: ${executionResult.passedTests || 0}/${executionResult.totalTests || 0} passed`);
      
      // Check if tests actually failed - if they passed, code wasn't broken enough
      if (executionResult.passed) {
        const feedback = `Tests passed (${executionResult.passedTests}/${executionResult.totalTests}) - code wasn't broken enough to produce error "${targetError}"`;
        console.warn(`[MutationEngine] ⚠️ ${feedback}`);
        lastError = feedback;
        
        // Continue to retry (don't throw yet, let retry logic handle it)
        if (attemptCount < maxAttempts) {
          continue;
        }
      }

      // Log output preview and pattern for debugging
      console.log(`[MutationEngine] Output preview (first 500 chars):\n${outputPreview}`);
      console.log(`[MutationEngine] Looking for error: "${targetError}"`);
      console.log(`[MutationEngine] Using pattern: ${errorPattern || '(default from ERROR_PATTERNS)'}`);

      // Use AI validation on attempt 2+ (not just final attempt) for better results
      const useAI = attemptCount >= 2;
      if (useAI) {
        console.log(`[MutationEngine] Using AI validation (attempt ${attemptCount})`);
      }

      // Validate that target error appears
      const validationResult = await validateTargetError(
        output,
        targetError,
        errorPattern,
        useAI
      );

      if (validationResult.patternMatched) {
        // Success! Target error found (Stage 4 complete)
        console.log(`[MutationEngine] ✓ Stage 4 complete: Target error "${targetError}" found in output`);
        console.log(`[MutationEngine]   Method: ${validationResult.method}, Confidence: ${validationResult.confidence}`);
        if (validationResult.matchedLine) {
          console.log(`[MutationEngine]   Matched line: ${validationResult.matchedLine.substring(0, 200)}`);
        }

        return {
          brokenCode: result.brokenCode,
          modificationDescription: result.modificationDescription,
          lineModified: result.lineModified || 0,
          hints: Array.isArray(result.hints) ? result.hints : [result.hints],
          errorEncountered: validationResult.errorFound,
          validationResult,
          attemptCount,
          generatedConceptName,
          generatedTargetError
        };
      }

      // Retry: extract what error we got instead
      const actualError = validationResult.errorFound || extractPrimaryError(output) || 'No clear error found in output';
      lastError = actualError;
      console.warn(`[MutationEngine] ✗ Stage 4 failed: Target error "${targetError}" not found`);
      if (actualError && actualError.length > 0) {
        console.warn(`[MutationEngine]   Actual error in output: ${actualError.substring(0, 200)}`);
      }
      console.warn(`[MutationEngine]   Validation method: ${validationResult.method}, Confidence: ${validationResult.confidence}`);

    } catch (error: any) {
      console.error(`[MutationEngine] Attempt ${attemptCount} failed:`, error.message);
      lastError = error.message;

      // If this is the last attempt, throw the error
      if (attemptCount >= maxAttempts) {
        throw error;
      }
    }
  }

  // All attempts failed
  throw new Error(
    `Failed to produce target error "${targetError}" after ${maxAttempts} attempts. ` +
    `Last error: ${lastError}`
  );
}

/**
 * Legacy sabotage function - kept for fallback if blueprint lacks taskDescription
 */
async function sabotageCode(
  openai: OpenAI,
  blueprint: Blueprint,
  experienceLevel: string,
  attemptNumber: number,
  previousValidationResult?: any,
  previousFunctionName?: string | null
): Promise<SabotageResult> {
  // Identify core function - the first function is almost always called by ALL tests
  const coreFunction = blueprint.targetFunctions?.[0];
  const coreFunctionName = coreFunction?.name || 'the first function';

  let prompt = buildSaboteurPrompt(
    blueprint.code,
    blueprint.language,
    blueprint.targetFunctions,
    experienceLevel
  );

  // Add explicit function targeting instruction
  prompt += `\n\n## CRITICAL: Target Function\n`;
  prompt += `The function "${coreFunctionName}" is called by ALL tests. `;
  prompt += `You MUST break THIS function's return value or core logic. `;
  prompt += `Breaking any other function will only break 1-2 tests.\n`;

  // Calculate dynamic temperature: increase on retries for more aggressive changes
  const temperature = attemptNumber === 1 
    ? 0.7  // 0.7
    : attemptNumber === 2 
    ? 0.9  // More creative
    : 1.0; // Maximum creativity/aggression

  // Add aggressive override and validation feedback if this is a retry
  if (previousValidationResult && previousValidationResult.totalTests) {
    const passedCount = previousValidationResult.passedTests || 0;
    const totalCount = previousValidationResult.totalTests || 0;
    const firstTargetFunction = blueprint.targetFunctions?.[0]?.name || 'the first function';
    
    // AGGRESSIVE OVERRIDE: Remove subtlety on retries
    prompt = `## 🚨 CRITICAL: YOU FAILED - BE MORE AGGRESSIVE 🚨\n\n` +
             `**STOP BEING SUBTLE. YOU MUST BREAK ALL TESTS NOW.**\n\n` +
             `Your previous attempt was TOO SUBTLE. ${passedCount} out of ${totalCount} tests still passed.\n` +
             `${previousFunctionName ? `You modified "${previousFunctionName}" but it wasn't enough. ` : ''}` +
             `**THIS IS ATTEMPT ${attemptNumber} - BREAK THE CORE FUNCTION COMPLETELY.**\n\n` +
             prompt;
    
    const failureRate = totalCount > 0 ? ((totalCount - passedCount) / totalCount * 100).toFixed(1) : '0.0';
    
    prompt += `\n\n## ⚠️ PREVIOUS ATTEMPT FAILED VALIDATION ⚠️\n`;
    prompt += `Your previous sabotage had ${passedCount} out of ${totalCount} tests still passing (only ${failureRate}% failure). This is INVALID and will be REJECTED.\n\n`;
    prompt += `**YOU MUST BREAK ALL ${totalCount} TESTS (100% failure required, all tests must fail).**\n\n`;
    prompt += `**YOU ARE TARGETING THE WRONG FUNCTION OR NOT BREAKING IT ENOUGH.**\n\n`;
    prompt += `**MANDATORY ACTION:**\n`;
    prompt += `1. Target ${firstTargetFunction} - it's the FIRST function in the targetFunctions list (the core function ALL tests call)\n`;
    prompt += `2. Break its RETURN VALUE completely - make it ALWAYS return wrong value/format\n`;
    prompt += `3. DO NOT modify helper functions, edge cases, or secondary functions\n`;
    prompt += `4. The bug must break ALL tests (${totalCount} tests must fail, 100% failure required), NOT just a few\n\n`;
    prompt += `**CONCRETE BREAKING STRATEGIES:**\n`;
    prompt += `\n**Return Value Functions:**\n`;
    prompt += `- If should return { allowed: true } → ALWAYS return { allowed: false }\n`;
    prompt += `- If should return count → ALWAYS return 0 or wrong number\n`;
    prompt += `- If should return object → ALWAYS return null/undefined or wrong structure\n`;
    prompt += `\n**Output/Processing Functions:**\n`;
    prompt += `- If builds query/string → ALWAYS output wrong format/structure\n`;
    prompt += `- If processes data → ALWAYS return empty array/wrong format\n`;
    prompt += `- If transforms values → ALWAYS corrupt the transformation\n`;
    prompt += `\n**Validation Functions:**\n`;
    prompt += `- If validates input → ALWAYS return false (reject all) or true (accept invalid)\n`;
    prompt += `- If checks condition → ALWAYS return opposite of what it should\n`;
    prompt += `\n**Async Functions:**\n`;
    prompt += `- If fetches data → ALWAYS throw error or return null\n`;
    prompt += `- If processes async → ALWAYS return wrong data format\n`;
    prompt += `\n**KEY: Break the MAIN return/output that most tests check, not edge cases. DO NOT be subtle.**\n`;
  }

  // More aggressive system prompt from attempt 1
  const systemPrompt = attemptNumber === 1
    ? 'You are a code saboteur. You MUST MODIFY the EXISTING code to introduce bugs that cause ALL tests to fail (100% failure). DO NOT be subtle. Break the constructor and the CORE function\'s return value completely. If any tests pass, your sabotage will be rejected. The output code MUST be different from the input. Respond ONLY with valid JSON, no markdown or explanation.'
    : (() => {
        const passedCount = previousValidationResult?.passedTests || 0;
        const totalCount = previousValidationResult?.totalTests || 0;
        const failedCount = totalCount - passedCount;
        const failureRate = totalCount > 0 ? ((failedCount / totalCount) * 100).toFixed(1) : '0.0';
        return `🚨 RETRY MODE: Your previous attempt FAILED because only ${failureRate}% of tests failed (${passedCount}/${totalCount} tests still passed). 🚨\n\n` +
               `You MUST break the code so ALL tests fail (${totalCount} tests must fail, 100% failure required). DO NOT be subtle. Break the constructor AND the CORE function's return value completely. ` +
               `Make it return WRONG values that break the code. Respond ONLY with valid JSON.`;
      })();

  // const response = await claude.messages.create({
  //   model: CLAUDE_CONFIG.sabotage.model,
  //   max_tokens: CLAUDE_CONFIG.sabotage.maxTokens,
  //   temperature,
  //   system: systemPrompt,
  //   messages: [
  //     { role: 'user', content: prompt }
  //   ],
  // });

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 4096,
    temperature,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt }
    ],
  });

  const content = completion.choices[0].message.content;

  if (!content) {
    throw new Error('Empty response from saboteur');
  }

  try {
    const cleanedContent = content.replace(/```json\n?|\n?```/g, '').trim();
    const result = JSON.parse(cleanedContent);

    if (!result.sabotagedCode || !result.type || !result.hints) {
      throw new Error('Missing required fields in sabotage result');
    }

    const normalizedOriginal = normalizeCode(blueprint.code);
    const normalizedSabotaged = normalizeCode(result.sabotagedCode);

    if (normalizedOriginal === normalizedSabotaged) {
      throw new Error('Sabotaged code is identical to original - no bug was introduced');
    }

    return {
      sabotagedCode: result.sabotagedCode,
      functionName: result.functionName || 'unknown',
      lineModified: result.lineModified || 0,
      description: result.description || 'A bug has been introduced in the code.',
      type: validateSabotageType(result.type),
      difficulty: validateDifficulty(result.difficulty || experienceLevel),
      hints: Array.isArray(result.hints) ? result.hints : [result.hints],
    };
  } catch (e: any) {
    console.error('[MutationEngine] Failed to parse saboteur response:', content);
    throw new Error(e.message || 'Failed to parse sabotaged code');
  }
}

/**
 * Normalize code for comparison (removes whitespace differences)
 */
function normalizeCode(code: string): string {
  return code
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .join('\n');
}

// ============================================
// VALIDATION HELPERS
// ============================================

/**
 * Validate sabotage type
 */
function validateSabotageType(type: string): SabotageType {
  const validTypes: SabotageType[] = [
    'logic_error',
    'missing_check',
    'wrong_return',
    'off_by_one',
    'null_reference',
    'async_bug',
    'security_flaw',
    'type_error',
  ];

  if (validTypes.includes(type as SabotageType)) {
    return type as SabotageType;
  }

  return 'logic_error'; // Default fallback
}

/**
 * Validate difficulty
 */
function validateDifficulty(difficulty: string): Difficulty {
  const validDifficulties: Difficulty[] = ['beginner', 'intermediate', 'advanced'];

  if (validDifficulties.includes(difficulty as Difficulty)) {
    return difficulty as Difficulty;
  }

  return 'beginner'; // Default fallback
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Generate a unique mission ID
 */
function generateMissionId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 9);
  return `mm_${timestamp}_${random}`;
}

/**
 * Get time limit based on difficulty
 */
function getTimeLimit(difficulty: Difficulty): number {
  switch (difficulty) {
    case 'beginner':
      return 30;
    case 'intermediate':
      return 45;
    case 'advanced':
      return 60;
    default:
      return 45;
  }
}

/**
 * Adjust time limit based on user's experience vs blueprint difficulty
 * Gives more time if user is below blueprint level, less time if above
 */
function getAdjustedTimeLimit(blueprintDifficulty: Difficulty, userLevel: Difficulty): number {
  const baseTime = getTimeLimit(blueprintDifficulty);
  const levels: Difficulty[] = ['beginner', 'intermediate', 'advanced'];
  const blueprintIdx = levels.indexOf(blueprintDifficulty);
  const userIdx = levels.indexOf(userLevel);
  const levelGap = userIdx - blueprintIdx;

  if (levelGap < 0) {
    // User is below blueprint level - give 25% more time per level gap
    return Math.round(baseTime * (1 + Math.abs(levelGap) * 0.25));
  } else if (levelGap > 0) {
    // User is above blueprint level - reduce time by 15% per level (min 20 min)
    return Math.max(20, Math.round(baseTime * (1 - levelGap * 0.15)));
  }

  return baseTime;
}

/**
 * Adjust hints based on user's experience vs blueprint difficulty
 * More hints for struggling users, fewer for advanced users on easy tasks
 */
function adjustHintsForUser(hints: string[], blueprintDifficulty: Difficulty, userLevel: Difficulty): string[] {
  const levels: Difficulty[] = ['beginner', 'intermediate', 'advanced'];
  const blueprintIdx = levels.indexOf(blueprintDifficulty);
  const userIdx = levels.indexOf(userLevel);
  const levelGap = userIdx - blueprintIdx;

  if (levelGap < 0) {
    // User below blueprint level - add an encouraging starter hint
    const starterHint = "Take your time and start by understanding what the function should do.";
    return [starterHint, ...hints];
  } else if (levelGap > 0 && hints.length > 2) {
    // User above blueprint level - provide fewer hints (keep only first 2)
    return hints.slice(0, 2);
  }

  return hints;
}

// ============================================
// QUICK MUTATION (for testing)
// ============================================

/**
 * Quick mutation with minimal user context
 * Useful for testing or when user context is limited
 */
export async function quickMutateBlueprint(
  blueprint: Blueprint,
  userId: string,
  experienceLevel: 'beginner' | 'intermediate' | 'advanced' = 'beginner',
  options: MutationOptions = {}
): Promise<MutationResult> {
  const defaultContext: UserContext = {
    userId,
    skills: blueprint.skills,
    industries: blueprint.industries,
    targetRole: 'Software Engineer',
    experienceLevel,
  };

  return mutateBlueprint(blueprint, defaultContext, options);
}
