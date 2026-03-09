/**
 * Mutated Mission Client
 * Database operations for the V2 mutated missions
 */

import { SupabaseClient } from '@supabase/supabase-js';
import { getPooledServiceClient } from '@/lib/pooledServiceClient';
import { getPooledAnonClient } from '@/lib/pooledAnonClient';
import {
  MutatedMission,
  MutatedMissionRow,
  MutatedMissionStatus,
  mutatedMissionFromRow,
} from '@/types/blueprint';

// Supabase configuration
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Get Supabase client for server-side operations (admin)
 */
function getSupabaseAdmin(): SupabaseClient | null {
  try {
    return getPooledServiceClient();
  } catch (error) {
    console.error('[MutatedMissionClient] Failed to get service client:', error);
    return null;
  }
}

/**
 * Get Supabase client for authenticated user operations
 */
function getSupabaseClient(): SupabaseClient | null {
  try {
    return getPooledAnonClient();
  } catch (error) {
    console.error('[MutatedMissionClient] Failed to get anon client:', error);
    return null;
  }
}

// ============================================
// CONVERSION HELPERS
// ============================================

/**
 * Convert MutatedMission to database row format
 */
function missionToRow(mission: MutatedMission): Omit<MutatedMissionRow, 'id' | 'created_at' | 'updated_at'> {
  return {
    blueprint_id: mission.blueprintId,
    user_id: mission.userId,
    category: mission.category,
    language: mission.language,
    title: mission.title,
    description: mission.description,
    context: mission.context,
    story_variables: mission.storyVariables,
    sabotaged_code: mission.sabotagedCode,
    sabotaged_filename: mission.sabotagedFilename,
    sabotage_description: mission.sabotageDescription,
    sabotage_type: mission.sabotageType,
    sabotage_difficulty: mission.sabotageDifficulty,
    sabotage_lines: mission.sabotageLines || null,
    hints: mission.hints || null,
    solution_code: mission.solutionCode,
    test_code: mission.testCode,
    test_filename: mission.testFilename,
    test_dependencies: mission.testDependencies || null,
    status: mission.status,
    time_limit_minutes: mission.timeLimitMinutes,
    attempt_count: mission.attemptCount,
    started_at: mission.startedAt || null,
    submitted_at: mission.submittedAt || null,
    completed_at: mission.completedAt || null,
  };
}

// ============================================
// CREATE OPERATIONS
// ============================================

/**
 * Create a new mutated mission
 */
export async function createMutatedMission(
  mission: MutatedMission
): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    const row = missionToRow(mission);

    const { data, error } = await supabase
      .from('mutated_missions')
      .insert(row)
      .select('id')
      .single();

    if (error) throw error;

    return { success: true, id: data?.id };
  } catch (error: any) {
    console.error('[MutatedMissionClient] Error creating mission:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}

// ============================================
// READ OPERATIONS
// ============================================

/**
 * Get mutated mission by ID
 */
export async function getMutatedMissionById(id: string): Promise<MutatedMission | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('mutated_missions')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data ? mutatedMissionFromRow(data as MutatedMissionRow) : null;
  } catch (error) {
    console.error('[MutatedMissionClient] Error fetching mission by id:', error);
    return null;
  }
}

/**
 * Get all mutated missions for a user
 */
export async function getMutatedMissionsByUser(
  userId: string,
  status?: MutatedMissionStatus
): Promise<MutatedMission[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  try {
    let query = supabase
      .from('mutated_missions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) throw error;
    return (data || []).map((row: MutatedMissionRow) => mutatedMissionFromRow(row));
  } catch (error) {
    console.error('[MutatedMissionClient] Error fetching user missions:', error);
    return [];
  }
}

/**
 * Get active (non-completed) missions for a user
 * Returns missions with any status except final statuses ('passed', 'failed')
 * Includes: pending, started, submitted, grading_in_progress, graded, completed
 */
export async function getActiveMissionsForUser(userId: string): Promise<MutatedMission[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('mutated_missions')
      .select('*')
      .eq('user_id', userId)
      .in('status', ['pending', 'started', 'submitted', 'grading_in_progress', 'graded', 'completed'])
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []).map((row: MutatedMissionRow) => mutatedMissionFromRow(row));
  } catch (error) {
    console.error('[MutatedMissionClient] Error fetching active missions:', error);
    return [];
  }
}

/**
 * Get mission count for a user
 */
export async function getMissionCountForUser(userId: string): Promise<{
  total: number;
  pending: number;
  started: number;
  passed: number;
  failed: number;
}> {
  const supabase = getSupabaseClient();
  const defaultCounts = { total: 0, pending: 0, started: 0, passed: 0, failed: 0 };
  if (!supabase) return defaultCounts;

  try {
    const { data, error } = await supabase
      .from('mutated_missions')
      .select('status')
      .eq('user_id', userId);

    if (error) throw error;

    const counts = { ...defaultCounts };
    counts.total = data?.length || 0;

    for (const row of data || []) {
      if (row.status === 'pending') counts.pending++;
      else if (row.status === 'started') counts.started++;
      else if (row.status === 'passed') counts.passed++;
      else if (row.status === 'failed') counts.failed++;
    }

    return counts;
  } catch (error) {
    console.error('[MutatedMissionClient] Error fetching mission counts:', error);
    return defaultCounts;
  }
}

// ============================================
// UPDATE OPERATIONS
// ============================================

/**
 * Update mission status
 */
export async function updateMissionStatus(
  missionId: string,
  status: MutatedMissionStatus
): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    const updates: Record<string, any> = { status };

    // Set timestamps based on status
    if (status === 'started') {
      updates.started_at = new Date().toISOString();
    } else if (status === 'submitted') {
      updates.submitted_at = new Date().toISOString();
    } else if (status === 'passed' || status === 'failed') {
      updates.completed_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from('mutated_missions')
      .update(updates)
      .eq('id', missionId);

    if (error) throw error;

    return { success: true };
  } catch (error: any) {
    console.error('[MutatedMissionClient] Error updating mission status:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}

/**
 * Start a mission (set started_at timestamp)
 */
export async function startMission(
  missionId: string,
  userId?: string
): Promise<{ success: boolean; submissionId?: string; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    // Update mission status to started
    const statusResult = await updateMissionStatus(missionId, 'started');
    if (!statusResult.success) {
      return statusResult;
    }

    // If userId is provided, create an initial submission entry with status 'in_progress'
    if (userId) {
      const submissionRow = {
        mutated_mission_id: missionId,
        user_id: userId,
        attempt_number: 1,
        submitted_code: '',
        tests_passed: null,
        tests_run: null,
        tests_succeeded: null,
        tests_failed: null,
        test_output: null,
        test_details: null,
        execution_time_ms: null,
        execution_error: null,
        primary_error: null,
        target_error_matched: null,
        tab_switch_count: 0,
        status: 'in_progress',
      };

      const { data, error } = await supabase
        .from('mission_submissions')
        .insert(submissionRow)
        .select('id')
        .single();

      if (error) {
        console.error('[MutatedMissionClient] Error creating initial submission:', error);
        // Don't fail the mission start if submission creation fails, but log it
        return { success: true };
      }

      return { success: true, submissionId: data?.id };
    }

    return { success: true };
  } catch (error: any) {
    console.error('[MutatedMissionClient] Error starting mission:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}

/**
 * Increment attempt count
 */
export async function incrementAttemptCount(
  missionId: string
): Promise<{ success: boolean; newCount?: number; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    // First get current count
    const { data: current, error: fetchError } = await supabase
      .from('mutated_missions')
      .select('attempt_count')
      .eq('id', missionId)
      .single();

    if (fetchError) throw fetchError;

    const newCount = (current?.attempt_count || 0) + 1;

    const { error: updateError } = await supabase
      .from('mutated_missions')
      .update({ attempt_count: newCount })
      .eq('id', missionId);

    if (updateError) throw updateError;

    return { success: true, newCount };
  } catch (error: any) {
    console.error('[MutatedMissionClient] Error incrementing attempt count:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}

// ============================================
// DELETE OPERATIONS
// ============================================

/**
 * Delete a mutated mission
 * Cascades to delete associated submissions
 */
export async function deleteMutatedMission(
  missionId: string,
  userId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    // Verify user owns the mission before deleting
    const { data: mission, error: fetchError } = await supabase
      .from('mutated_missions')
      .select('user_id')
      .eq('id', missionId)
      .single();

    if (fetchError) {
      if (fetchError.code === 'PGRST116') {
        return { success: false, error: 'Mission not found' };
      }
      throw fetchError;
    }

    if (mission.user_id !== userId) {
      return { success: false, error: 'Unauthorized: Mission belongs to another user' };
    }

    // Delete the mission (cascade will delete submissions)
    const { error: deleteError } = await supabase
      .from('mutated_missions')
      .delete()
      .eq('id', missionId);

    if (deleteError) throw deleteError;

    return { success: true };
  } catch (error: any) {
    console.error('[MutatedMissionClient] Error deleting mission:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}

/**
 * Delete all missions for a user (admin use / testing)
 */
export async function deleteAllMissionsForUser(
  userId: string
): Promise<{ success: boolean; deletedCount?: number; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    // Get count first
    const { data: missions, error: fetchError } = await supabase
      .from('mutated_missions')
      .select('id')
      .eq('user_id', userId);

    if (fetchError) throw fetchError;

    const count = missions?.length || 0;

    if (count === 0) {
      return { success: true, deletedCount: 0 };
    }

    // Delete all missions for user
    const { error: deleteError } = await supabase
      .from('mutated_missions')
      .delete()
      .eq('user_id', userId);

    if (deleteError) throw deleteError;

    return { success: true, deletedCount: count };
  } catch (error: any) {
    console.error('[MutatedMissionClient] Error deleting user missions:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}

// ============================================
// CHECK OPERATIONS
// ============================================

/**
 * Check if user has a pending/active mission for a blueprint
 */
export async function hasActiveMissionForBlueprint(
  userId: string,
  blueprintId: string
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  try {
    const { data, error } = await supabase
      .from('mutated_missions')
      .select('id')
      .eq('user_id', userId)
      .eq('blueprint_id', blueprintId)
      .in('status', ['pending', 'started'])
      .limit(1);

    if (error) throw error;
    return (data?.length || 0) > 0;
  } catch (error) {
    console.error('[MutatedMissionClient] Error checking active mission:', error);
    return false;
  }
}

/**
 * Check if user has completed a blueprint
 */
export async function hasCompletedBlueprint(
  userId: string,
  blueprintId: string
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  try {
    const { data, error } = await supabase
      .from('mutated_missions')
      .select('id')
      .eq('user_id', userId)
      .eq('blueprint_id', blueprintId)
      .eq('status', 'passed')
      .limit(1);

    if (error) throw error;
    return (data?.length || 0) > 0;
  } catch (error) {
    console.error('[MutatedMissionClient] Error checking completed blueprint:', error);
    return false;
  }
}

// ============================================
// SUBMISSION OPERATIONS
// ============================================

/**
 * Submission row type matching mission_submissions table
 */
interface MissionSubmissionRow {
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
  test_details: object | null;
  execution_time_ms: number | null;
  execution_error: string | null;
  ai_grade: number | null;
  ai_feedback: string | null;
  ai_analysis: object | null;
  final_score: number | null;
  letter_grade: string | null;
  velric_score_delta: number | null;
  tab_switch_count: number;
  submitted_at: string;
  graded_at: string | null;
}

/**
 * Create a new submission record
 */
export async function createSubmission(params: {
  missionId: string;
  userId: string;
  attemptNumber: number;
  submittedCode: string;
  testsPassed: boolean;
  testsRun: number;
  testsSucceeded: number;
  testsFailed: number;
  testOutput?: string;
  testDetails?: object;
  executionTimeMs?: number;
  executionError?: string;
  tabSwitchCount?: number;
  company?: string;
  // NEW: Error tracking fields
  primaryError?: string;
  targetErrorMatched?: boolean;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    const row: any = {
      mutated_mission_id: params.missionId,
      user_id: params.userId,
      attempt_number: params.attemptNumber,
      submitted_code: params.submittedCode,
      tests_passed: params.testsPassed,
      tests_run: params.testsRun,
      tests_succeeded: params.testsSucceeded,
      tests_failed: params.testsFailed,
      test_output: params.testOutput || null,
      test_details: params.testDetails || null,
      execution_time_ms: params.executionTimeMs || null,
      execution_error: params.executionError || null,
      tab_switch_count: params.tabSwitchCount || 0,
      // NEW: Error tracking fields
      primary_error: params.primaryError || null,
      target_error_matched: params.targetErrorMatched ?? null,
      status: 'in_progress',
    };

    console.log('[MutatedMissionClient] Creating submission with tab_switch_count:', row.tab_switch_count, 'from input:', params.tabSwitchCount);

    // Add company if provided
    if (params.company) {
      row.company = params.company;
    }

    console.log('[MutatedMissionClient] Creating submission with row:', { 
      userId: row.user_id, 
      missionId: row.mutated_mission_id, 
      company: row.company,
      hasCompany: !!row.company 
    });

    const { data, error } = await supabase
      .from('mission_submissions')
      .insert(row)
      .select('id')
      .single();

    if (error) throw error;

    return { success: true, id: data?.id };
  } catch (error: any) {
    console.error('[MutatedMissionClient] Error creating submission:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}

/**
 * Update submission with test results (before grading)
 */
export async function updateSubmissionWithTestResults(
  submissionId: string,
  testData: {
    submittedCode: string;
    testsPassed: boolean;
    testsRun: number;
    testsSucceeded: number;
    testsFailed: number;
    testOutput?: string;
    testDetails?: object;
    executionTimeMs?: number;
    executionError?: string;
    primaryError?: string;
    targetErrorMatched?: boolean;
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    const { error } = await supabase
      .from('mission_submissions')
      .update({
        submitted_code: testData.submittedCode,
        tests_passed: testData.testsPassed,
        tests_run: testData.testsRun,
        tests_succeeded: testData.testsSucceeded,
        tests_failed: testData.testsFailed,
        test_output: testData.testOutput || null,
        test_details: testData.testDetails || null,
        execution_time_ms: testData.executionTimeMs || null,
        execution_error: testData.executionError || null,
        primary_error: testData.primaryError || null,
        target_error_matched: testData.targetErrorMatched ?? null,
      })
      .eq('id', submissionId);

    if (error) throw error;

    return { success: true };
  } catch (error: any) {
    console.error('[MutatedMissionClient] Error updating submission test results:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}

/**
 * Update submission with grade
 */
export async function updateSubmissionGrade(
  submissionId: string,
  grade: {
    aiGrade: number;
    aiFeedback: string;
    aiAnalysis: object;
    finalScore: number;
    letterGrade: string;
    velricScoreDelta: number;
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    const { error } = await supabase
      .from('mission_submissions')
      .update({
        ai_grade: grade.aiGrade,
        ai_feedback: grade.aiFeedback,
        ai_analysis: grade.aiAnalysis,
        final_score: grade.finalScore,
        letter_grade: grade.letterGrade,
        velric_score_delta: grade.velricScoreDelta,
        graded_at: new Date().toISOString(),
        status: 'graded',
      })
      .eq('id', submissionId);

    if (error) throw error;

    return { success: true };
  } catch (error: any) {
    console.error('[MutatedMissionClient] Error updating submission grade:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}

/**
 * Get submission by ID
 */
export async function getSubmissionById(submissionId: string): Promise<MissionSubmissionRow | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('mission_submissions')
      .select('*')
      .eq('id', submissionId)
      .single();

    if (error) throw error;
    return data as MissionSubmissionRow;
  } catch (error) {
    console.error('[MutatedMissionClient] Error fetching submission:', error);
    return null;
  }
}

/**
 * Get all submissions for a mission
 */
export async function getSubmissionsForMission(missionId: string): Promise<MissionSubmissionRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('mission_submissions')
      .select('*')
      .eq('mutated_mission_id', missionId)
      .order('attempt_number', { ascending: true });

    if (error) throw error;
    return (data || []) as MissionSubmissionRow[];
  } catch (error) {
    console.error('[MutatedMissionClient] Error fetching submissions:', error);
    return [];
  }
}

/**
 * Get latest submission for a mission
 */
export async function getLatestSubmission(missionId: string): Promise<MissionSubmissionRow | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('mission_submissions')
      .select('*')
      .eq('mutated_mission_id', missionId)
      .order('attempt_number', { ascending: false })
      .limit(1)
      .single();

    if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows
    return data as MissionSubmissionRow | null;
  } catch (error) {
    console.error('[MutatedMissionClient] Error fetching latest submission:', error);
    return null;
  }
}

// ============================================
// USER MISSIONS LIST
// ============================================

/**
 * Get user missions with filtering options
 * Wrapper for API use
 */
export async function getUserMissions(
  userId: string,
  options?: {
    status?: string;
    limit?: number;
  }
): Promise<MutatedMission[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  try {
    let query = supabase
      .from('mutated_missions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (options?.status) {
      query = query.eq('status', options.status);
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) throw error;
    return (data || []).map((row: MutatedMissionRow) => mutatedMissionFromRow(row));
  } catch (error) {
    console.error('[MutatedMissionClient] Error fetching user missions:', error);
    return [];
  }
}

// ============================================
// STATISTICS
// ============================================

/**
 * Get mission statistics for analytics
 */
export async function getMissionStats(): Promise<{
  totalMissions: number;
  pendingMissions: number;
  passedMissions: number;
  failedMissions: number;
  avgAttempts: number;
}> {
  const supabase = getSupabaseAdmin();
  const defaultStats = {
    totalMissions: 0,
    pendingMissions: 0,
    passedMissions: 0,
    failedMissions: 0,
    avgAttempts: 0,
  };

  if (!supabase) return defaultStats;

  try {
    const { data, error } = await supabase
      .from('mutated_missions')
      .select('status, attempt_count');

    if (error) throw error;

    const stats = { ...defaultStats };
    stats.totalMissions = data?.length || 0;

    let totalAttempts = 0;
    let completedCount = 0;

    for (const row of data || []) {
      if (row.status === 'pending' || row.status === 'started') {
        stats.pendingMissions++;
      } else if (row.status === 'passed') {
        stats.passedMissions++;
        totalAttempts += row.attempt_count || 0;
        completedCount++;
      } else if (row.status === 'failed') {
        stats.failedMissions++;
        totalAttempts += row.attempt_count || 0;
        completedCount++;
      }
    }

    if (completedCount > 0) {
      stats.avgAttempts = Math.round((totalAttempts / completedCount) * 10) / 10;
    }

    return stats;
  } catch (error) {
    console.error('[MutatedMissionClient] Error fetching mission stats:', error);
    return defaultStats;
  }
}
