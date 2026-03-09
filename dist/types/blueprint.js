"use strict";
// types/blueprint.ts
// V2 Blueprint System Types for Velric
Object.defineProperty(exports, "__esModule", { value: true });
exports.blueprintFromRow = blueprintFromRow;
exports.mutatedMissionFromRow = mutatedMissionFromRow;
exports.missionSubmissionFromRow = missionSubmissionFromRow;
exports.blueprintUsageStatsFromRow = blueprintUsageStatsFromRow;
exports.isTechnicalMission = isTechnicalMission;
exports.isNonTechnicalMission = isNonTechnicalMission;
exports.isTechnicalCategory = isTechnicalCategory;
exports.isNonTechnicalCategory = isNonTechnicalCategory;
exports.mapIndustryToCategory = mapIndustryToCategory;
// ============================================
// CONVERSION FUNCTIONS
// ============================================
/**
 * Convert database row to Blueprint domain type
 */
function blueprintFromRow(row) {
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
function mutatedMissionFromRow(row) {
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
function missionSubmissionFromRow(row) {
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
function blueprintUsageStatsFromRow(row) {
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
function isTechnicalMission(missionType) {
    return !missionType || missionType === 'technical';
}
/**
 * Check if a blueprint/mission is non-technical
 */
function isNonTechnicalMission(missionType) {
    return missionType !== undefined && missionType !== 'technical';
}
/**
 * Check if a category is technical
 */
function isTechnicalCategory(category) {
    const technicalCategories = ['backend', 'frontend', 'devops', 'mobile', 'data'];
    return technicalCategories.includes(category);
}
/**
 * Check if a category is non-technical (industry-specific)
 */
function isNonTechnicalCategory(category) {
    return !isTechnicalCategory(category);
}
/**
 * Map user's survey industry to appropriate blueprint category
 */
function mapIndustryToCategory(industry) {
    const industryMap = {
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
