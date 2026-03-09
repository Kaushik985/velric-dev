// types/blueprint.ts
// V2 Blueprint System Types for Velric

// ============================================
// ENUMS AND UNION TYPES
// ============================================

// Technical categories
export type TechnicalCategory = 'backend' | 'frontend' | 'devops' | 'mobile' | 'data';

// Non-technical categories (industry-specific)
export type NonTechnicalCategory = 'healthcare' | 'finance' | 'marketing' | 'general_professional';

// All blueprint categories
export type BlueprintCategory = TechnicalCategory | NonTechnicalCategory;

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

// Mission type discriminator
export type MissionType = 'technical' | 'case_study' | 'document_analysis' | 'written_response' | 'quiz';

export type TestFramework = 'jest' | 'pytest' | 'mocha' | 'vitest' | 'go-test' | 'unittest';

export type SabotageType =
  | 'logic_error'
  | 'missing_check'
  | 'wrong_return'
  | 'off_by_one'
  | 'null_reference'
  | 'async_bug'
  | 'security_flaw'
  | 'type_error';

export type MutatedMissionStatus = 'pending' | 'started' | 'submitted' | 'passed' | 'failed' | 'graded';

export type LetterGrade = 'A+' | 'A' | 'A-' | 'B+' | 'B' | 'B-' | 'C+' | 'C' | 'D' | 'F';

// ============================================
// BLUEPRINT TYPES
// ============================================

/**
 * Target function definition for sabotage
 * Describes a function in the blueprint that can be broken
 */
export interface TargetFunction {
  name: string;
  startLine: number;
  endLine: number;
  sabotageIdeas: string[];
}

/**
 * Story variable definition for personalization
 */
export interface StoryVariable {
  name: string;
  type: 'company' | 'domain' | 'industry' | 'metric' | 'custom';
  industryBased?: boolean;
  options?: string[];
  defaultValue?: string;
}

/**
 * Story template for mission personalization
 */
export interface StoryTemplate {
  titleTemplate: string;
  descriptionTemplate: string;
  contextTemplate: string;
  variables: StoryVariable[];
}

// ============================================
// NON-TECHNICAL MISSION TYPES
// ============================================

/**
 * Quiz question option
 */
export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

/**
 * Quiz question definition
 */
export interface QuizQuestion {
  id: string;
  questionText: string;
  questionType: 'multiple_choice' | 'multiple_select' | 'true_false';
  options: QuizOption[];
  explanation?: string;
  difficulty: Difficulty;
  tags?: string[];
}

/**
 * Structured question for case studies and document analysis
 */
export interface StructuredQuestion {
  id: string;
  questionText: string;
  questionType: 'short_answer' | 'long_answer' | 'multiple_choice';
  points: number;
  options?: QuizOption[];
  sampleAnswerPoints?: string[];
}

/**
 * Grading rubric levels
 */
export interface RubricLevels {
  excellent: string;
  good: string;
  satisfactory: string;
  needsImprovement: string;
}

/**
 * Grading criterion for AI evaluation
 */
export interface GradingCriterion {
  name: string;
  weight: number;
  description: string;
  rubricLevels: RubricLevels;
}

/**
 * Non-technical content for case studies, quizzes, etc.
 */
export interface NonTechnicalContent {
  // For case_study and document_analysis
  document?: {
    title: string;
    content: string;
    documentType: 'case_study' | 'report' | 'data_table' | 'policy' | 'memo';
    attachments?: string[];
  };

  // For written_response
  writtenPrompt?: {
    prompt: string;
    wordCountMin?: number;
    wordCountMax?: number;
    responseType: 'essay' | 'report' | 'proposal' | 'analysis' | 'memo';
  };

  // For quiz
  quiz?: {
    questions: QuizQuestion[];
    passingScore: number;
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
  };

  // Structured questions (for case_study and document_analysis)
  questions?: StructuredQuestion[];

  // Grading rubric for AI evaluation
  gradingRubric?: {
    criteria: GradingCriterion[];
    sampleAnswerPoints?: string[];
  };
}

/**
 * User's responses to non-technical missions
 */
export interface NonTechnicalResponses {
  questionAnswers?: Record<string, string>;
  quizAnswers?: Record<string, string[]>;
  writtenResponse?: string;
}

/**
 * Blueprint - Gold standard code template
 * Represents a verified coding challenge with passing tests
 */
export interface Blueprint {
  id: string;
  name: string;
  slug: string;
  description: string;

  // Classification
  category: BlueprintCategory;
  subcategory?: string;
  language: string; // Supported: 'javascript', 'typescript', 'python', 'english' (for non-technical)
  framework?: string;
  difficulty: Difficulty;

  // Mission type (technical vs non-technical)
  missionType?: MissionType; // Defaults to 'technical' if not specified

  // Non-technical content (only for non-technical mission types)
  nonTechnicalContent?: NonTechnicalContent;

  // The Gold Code
  code: string;
  codeFilename: string;

  // Test Suite
  testCode: string;
  testFilename: string;
  testFramework: TestFramework;
  expectedTestCount: number;
  testDependencies?: Record<string, string>; // npm packages needed to run tests

  // Task Description (for hybrid buggy code generation)
  taskDescription: string; // What the code should do (without revealing solution)
  testDescriptions: string[]; // Human-readable descriptions of what tests check

  // NEW: Error-Driven Generation (V2 Multi-Stage System)
  conceptName?: string; // e.g., "Async/Await", "Array Mutation", "Closures"
  conceptDescription?: string; // e.g., "Understanding asynchronous programming patterns"
  targetError?: string; // e.g., "UnhandledPromiseRejection", "TypeError", "ReferenceError"
  errorPattern?: string; // Regex pattern to match in output (e.g., "UnhandledPromiseRejection|Unhandled promise rejection")
  errorDescription?: string; // e.g., "This error occurs when a promise is rejected without a .catch()"
  breakingStrategy?: string; // e.g., "Remove .catch() handler from promise chain"

  // Mutation Configuration
  targetFunctions: TargetFunction[];
  storyTemplate: StoryTemplate;

  // Metadata
  skills: string[];
  industries: string[];
  author?: string;
  version: number;
  isActive: boolean;

  // Timestamps
  createdAt: string;
  updatedAt: string;
}

/**
 * Database row type for blueprints (snake_case)
 */
export interface BlueprintRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: BlueprintCategory;
  subcategory: string | null;
  language: string;
  framework: string | null;
  difficulty: Difficulty;
  // Mission type for discriminating technical vs non-technical
  mission_type: MissionType | null;
  // Code fields (for technical missions)
  code: string;
  code_filename: string;
  test_code: string;
  test_filename: string;
  test_framework: TestFramework;
  expected_test_count: number;
  test_dependencies: Record<string, string> | null;
  task_description: string | null;
  test_descriptions: string[] | null;
  // NEW: Error-Driven Generation fields
  concept_name: string | null;
  concept_description: string | null;
  target_error: string | null;
  error_pattern: string | null;
  error_description: string | null;
  breaking_strategy: string | null;
  target_functions: TargetFunction[];
  story_template: StoryTemplate;
  // Non-technical content
  non_technical_content: NonTechnicalContent | null;
  skills: string[];
  industries: string[];
  author: string | null;
  version: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================
// MUTATED MISSION TYPES
// ============================================

/**
 * Sabotage line details
 */
export interface SabotageLine {
  lineNumber: number;
  originalCode: string;
  sabotagedCode: string;
}

/**
 * MutatedMission - Personalized mission generated from a blueprint
 */
export interface MutatedMission {
  id: string;
  blueprintId: string;
  userId: string;

  // Classification (from blueprint)
  category: BlueprintCategory; // frontend, backend, devops, etc.
  language: string;            // JavaScript, Python, etc.

  // Mission type
  missionType?: MissionType; // Defaults to 'technical'

  // Personalized Content
  title: string;
  description: string;
  context: string;
  storyVariables: Record<string, string>;

  // NEW: Concept and error tracking (for error-driven system)
  conceptName?: string;
  targetError?: string;
  errorEncountered?: string; // Actual error that appeared during generation (for debugging)

  // Technical mission fields (code-based)
  sabotagedCode: string;
  sabotagedFilename: string;
  solutionCode: string;

  // Sabotage Info (for technical missions)
  sabotageDescription: string;
  sabotageType: SabotageType;
  sabotageDifficulty: Difficulty;
  sabotageLines?: SabotageLine[];
  hints?: string[];

  // Tests (for technical missions)
  testCode: string;
  testFilename: string;
  testDependencies?: Record<string, string>;

  // Non-technical mission content
  nonTechnicalContent?: NonTechnicalContent;
  userResponses?: NonTechnicalResponses;

  // Status
  status: MutatedMissionStatus;
  timeLimitMinutes: number;
  attemptCount: number;

  // Timestamps
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  submittedAt?: string;
  completedAt?: string;
}

/**
 * Database row type for mutated_missions (snake_case)
 */
export interface MutatedMissionRow {
  id: string;
  blueprint_id: string;
  user_id: string;
  category: BlueprintCategory;
  language: string;
  title: string;
  description: string;
  context: string;
  story_variables: Record<string, string>;
  // NEW: Concept and error tracking
  concept_name: string | null;
  target_error: string | null;
  error_encountered: string | null;
  sabotaged_code: string;
  sabotaged_filename: string;
  sabotage_description: string;
  sabotage_type: SabotageType;
  sabotage_difficulty: Difficulty;
  sabotage_lines: SabotageLine[] | null;
  hints: string[] | null;
  solution_code: string;
  test_code: string;
  test_filename: string;
  test_dependencies: Record<string, string> | null;
  status: MutatedMissionStatus;
  time_limit_minutes: number;
  attempt_count: number;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  submitted_at: string | null;
  completed_at: string | null;
}

// ============================================
// SUBMISSION TYPES
// ============================================

/**
 * Test execution result details
 */
export interface TestResult {
  passed: string[];
  failed: string[];
  errors: string[];
}

/**
 * AI analysis of code quality
 */
export interface AIAnalysis {
  codeQuality: number;
  efficiency: number;
  security: number;
  bestPractices: number;
  strengths: string[];
  improvements: string[];
}

/**
 * MissionSubmission - User's submission attempt
 */
export interface MissionSubmission {
  id: string;
  mutatedMissionId: string;
  userId: string;
  attemptNumber: number;

  // Submitted Code
  submittedCode: string;

  // Test Results
  testsPassed: boolean | null;
  testsRun: number | null;
  testsSucceeded: number | null;
  testsFailed: number | null;
  testOutput: string | null;
  testDetails: TestResult;
  executionTimeMs: number | null;
  executionError?: string;

  // NEW: Error tracking (for error-driven validation)
  primaryError?: string; // The main error extracted from output
  targetErrorMatched?: boolean; // Did the user's fix eliminate the target error?

  // AI Grading
  aiGrade?: number;
  aiFeedback?: string;
  aiAnalysis?: AIAnalysis;

  // Final Scores
  finalScore?: number;
  letterGrade?: LetterGrade;
  velricScoreDelta: number;

  // Anti-cheat
  tabSwitchCount: number;

  // Status
  status: 'in_progress' | 'graded';

  // Timestamps
  submittedAt: string;
  gradedAt?: string;
}

/**
 * Database row type for mission_submissions (snake_case)
 */
export interface MissionSubmissionRow {
  id: string;
  mutated_mission_id: string;
  user_id: string;
  attempt_number: number;
  submitted_code: string;
  tests_passed: boolean | null;
  tests_run: number | null;
  tests_succeeded: number | null;
  tests_failed: number | null;
  test_output: string | null;
  test_details: TestResult;
  execution_time_ms: number | null;
  execution_error: string | null;
  // NEW: Error tracking
  primary_error: string | null;
  target_error_matched: boolean | null;
  ai_grade: number | null;
  ai_feedback: string | null;
  ai_analysis: AIAnalysis | null;
  final_score: number | null;
  letter_grade: LetterGrade | null;
  velric_score_delta: number;
  tab_switch_count: number;
  submitted_at: string;
  graded_at: string | null;
  status: 'in_progress' | 'graded';
}

// ============================================
// USAGE STATS TYPES
// ============================================

/**
 * BlueprintUsageStats - Analytics for blueprint performance
 */
export interface BlueprintUsageStats {
  id: string;
  blueprintId: string;

  // Counts
  timesServed: number;
  timesStarted: number;
  timesCompleted: number;
  timesPassed: number;

  // Metrics
  avgCompletionTimeMinutes?: number;
  avgAttemptsToPass?: number;
  avgScore?: number;

  // Rates
  passRate?: number;
  abandonmentRate?: number;

  // Period
  periodStart: string;
  periodEnd: string;

  // Timestamps
  createdAt: string;
  updatedAt: string;
}

/**
 * Database row type for blueprint_usage_stats (snake_case)
 */
export interface BlueprintUsageStatsRow {
  id: string;
  blueprint_id: string;
  times_served: number;
  times_started: number;
  times_completed: number;
  times_passed: number;
  avg_completion_time_minutes: number | null;
  avg_attempts_to_pass: number | null;
  avg_score: number | null;
  pass_rate: number | null;
  abandonment_rate: number | null;
  period_start: string;
  period_end: string;
  created_at: string;
  updated_at: string;
}

// ============================================
// API REQUEST/RESPONSE TYPES
// ============================================

/**
 * Request to generate a new mutated mission
 */
export interface GenerateMutatedMissionRequest {
  userId: string;
  category?: BlueprintCategory;
  difficulty?: Difficulty;
  language?: string;
  blueprintId?: string;
  resumeData?: {
    skills: string[];
    industries: string[];
    targetRole: string;
    experienceLevel: string;
  };
}

/**
 * Response from generating a mutated mission
 */
export interface GenerateMutatedMissionResponse {
  success: boolean;
  mission?: MutatedMission;
  error?: string;
}

/**
 * Request to run tests on submitted code
 */
export interface RunTestsRequest {
  missionId: string;
  code: string;
  language?: string;
}

/**
 * Response from running tests
 */
export interface RunTestsResponse {
  success: boolean;
  testsPassed: boolean;
  testsRun: number;
  testsSucceeded: number;
  testsFailed: number;
  output: string;
  details: TestResult;
  executionTimeMs: number;
  error?: string;
}

/**
 * Request to submit code for grading
 */
export interface SubmitCodeRequest {
  missionId: string;
  code: string;
  tabSwitchCount?: number;
}

/**
 * Response from code submission
 */
export interface SubmitCodeResponse {
  success: boolean;
  submission?: MissionSubmission;
  error?: string;
}

/**
 * Request to grade a submission with AI
 */
export interface GradeSubmissionRequest {
  submissionId: string;
}

/**
 * Response from AI grading
 */
export interface GradeSubmissionResponse {
  success: boolean;
  submission?: MissionSubmission;
  error?: string;
}

// ============================================
// CONVERSION FUNCTIONS
// ============================================

/**
 * Convert database row to Blueprint domain type
 */
export function blueprintFromRow(row: BlueprintRow): Blueprint {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    category: row.category,
    subcategory: row.subcategory ?? undefined,
    language: row.language,
    framework: row.framework ?? undefined,
    difficulty: row.difficulty,
    missionType: row.mission_type ?? 'technical',
    code: row.code,
    codeFilename: row.code_filename,
    testCode: row.test_code,
    testFilename: row.test_filename,
    testFramework: row.test_framework,
    expectedTestCount: row.expected_test_count,
    testDependencies: row.test_dependencies ?? undefined,
    taskDescription: row.task_description ?? '',
    testDescriptions: row.test_descriptions ?? [],
    // Error-driven generation fields
    conceptName: row.concept_name ?? undefined,
    conceptDescription: row.concept_description ?? undefined,
    targetError: row.target_error ?? undefined,
    errorPattern: row.error_pattern ?? undefined,
    errorDescription: row.error_description ?? undefined,
    breakingStrategy: row.breaking_strategy ?? undefined,
    targetFunctions: row.target_functions,
    storyTemplate: row.story_template,
    nonTechnicalContent: row.non_technical_content ?? undefined,
    skills: row.skills,
    industries: row.industries,
    author: row.author ?? undefined,
    version: row.version,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Convert database row to MutatedMission domain type
 */
export function mutatedMissionFromRow(row: MutatedMissionRow): MutatedMission {
  return {
    id: row.id,
    blueprintId: row.blueprint_id,
    userId: row.user_id,
    category: row.category,
    language: row.language,
    title: row.title,
    description: row.description,
    context: row.context,
    storyVariables: row.story_variables,
    // Error-driven tracking
    conceptName: row.concept_name ?? undefined,
    targetError: row.target_error ?? undefined,
    errorEncountered: row.error_encountered ?? undefined,
    sabotagedCode: row.sabotaged_code,
    sabotagedFilename: row.sabotaged_filename,
    solutionCode: row.solution_code,
    sabotageDescription: row.sabotage_description,
    sabotageType: row.sabotage_type,
    sabotageDifficulty: row.sabotage_difficulty,
    sabotageLines: row.sabotage_lines ?? undefined,
    hints: row.hints ?? undefined,
    testCode: row.test_code,
    testFilename: row.test_filename,
    testDependencies: row.test_dependencies ?? undefined,
    status: row.status,
    timeLimitMinutes: row.time_limit_minutes,
    attemptCount: row.attempt_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    startedAt: row.started_at ?? undefined,
    submittedAt: row.submitted_at ?? undefined,
    completedAt: row.completed_at ?? undefined,
  };
}

/**
 * Convert database row to MissionSubmission domain type
 */
export function missionSubmissionFromRow(row: MissionSubmissionRow): MissionSubmission {
  return {
    id: row.id,
    mutatedMissionId: row.mutated_mission_id,
    userId: row.user_id,
    attemptNumber: row.attempt_number,
    submittedCode: row.submitted_code,
    testsPassed: row.tests_passed,
    testsRun: row.tests_run,
    testsSucceeded: row.tests_succeeded,
    testsFailed: row.tests_failed,
    testOutput: row.test_output,
    testDetails: row.test_details,
    executionTimeMs: row.execution_time_ms,
    executionError: row.execution_error ?? undefined,
    // Error tracking
    primaryError: row.primary_error ?? undefined,
    targetErrorMatched: row.target_error_matched ?? undefined,
    aiGrade: row.ai_grade ?? undefined,
    aiFeedback: row.ai_feedback ?? undefined,
    aiAnalysis: row.ai_analysis ?? undefined,
    finalScore: row.final_score ?? undefined,
    letterGrade: row.letter_grade ?? undefined,
    velricScoreDelta: row.velric_score_delta,
    tabSwitchCount: row.tab_switch_count,
    submittedAt: row.submitted_at,
    gradedAt: row.graded_at ?? undefined,
  };
}

/**
 * Convert database row to BlueprintUsageStats domain type
 */
export function blueprintUsageStatsFromRow(row: BlueprintUsageStatsRow): BlueprintUsageStats {
  return {
    id: row.id,
    blueprintId: row.blueprint_id,
    timesServed: row.times_served,
    timesStarted: row.times_started,
    timesCompleted: row.times_completed,
    timesPassed: row.times_passed,
    avgCompletionTimeMinutes: row.avg_completion_time_minutes ?? undefined,
    avgAttemptsToPass: row.avg_attempts_to_pass ?? undefined,
    avgScore: row.avg_score ?? undefined,
    passRate: row.pass_rate ?? undefined,
    abandonmentRate: row.abandonment_rate ?? undefined,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ============================================
// HELPER FUNCTIONS FOR MISSION TYPES
// ============================================

/**
 * Check if a blueprint/mission is technical (code-based)
 */
export function isTechnicalMission(missionType?: MissionType): boolean {
  return !missionType || missionType === 'technical';
}

/**
 * Check if a blueprint/mission is non-technical
 */
export function isNonTechnicalMission(missionType?: MissionType): boolean {
  return missionType !== undefined && missionType !== 'technical';
}

/**
 * Check if a category is technical
 */
export function isTechnicalCategory(category: BlueprintCategory): boolean {
  const technicalCategories: TechnicalCategory[] = ['backend', 'frontend', 'devops', 'mobile', 'data'];
  return technicalCategories.includes(category as TechnicalCategory);
}

/**
 * Check if a category is non-technical (industry-specific)
 */
export function isNonTechnicalCategory(category: BlueprintCategory): boolean {
  return !isTechnicalCategory(category);
}

/**
 * Map user's survey industry to appropriate blueprint category
 */
export function mapIndustryToCategory(industry: string): BlueprintCategory | null {
  const industryMap: Record<string, BlueprintCategory> = {
    'Technology & Software': 'backend', // Default to backend for tech users
    'Healthcare & Medical': 'healthcare',
    'Finance & Banking': 'finance',
    'Marketing & Advertising': 'marketing',
    'Product Management': 'general_professional',
    'Education & Learning': 'general_professional',
    'Design & Creative': 'general_professional',
    'E-commerce & Retail': 'general_professional',
    'Data Science & Analytics': 'data',
    'Startup Founder': 'general_professional',
  };
  return industryMap[industry] || null;
}
