"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeNextStage = computeNextStage;
const pooledSupabaseClient_1 = require("@/lib/pooledSupabaseClient");
async function computeNextStage(candidateId, jobPostingId) {
    const supabase = (0, pooledSupabaseClient_1.getPooledSupabaseClient)();
    // Fetch job posting and its pipeline
    const { data: job, error: jobError } = await supabase
        .from('job_postings')
        .select('id, interview_stages')
        .eq('id', jobPostingId)
        .single();
    if (jobError || !job) {
        return { error: 'Job not found' };
    }
    const stages = job.interview_stages || [];
    // Fetch latest interview for this candidate+job
    const { data: lastInterviews, error: lastError } = await supabase
        .from('interview_requests')
        .select('id, current_stage, interview_feedback ( interview_decision )')
        .eq('candidate_id', candidateId)
        .eq('job_posting_id', jobPostingId)
        .order('created_at', { ascending: false })
        .limit(1);
    if (lastError) {
        console.error('[computeNextStage] error fetching last interview', lastError);
    }
    const last = (lastInterviews && lastInterviews[0]) || null;
    if (!last) {
        // start at stage 1
        return {
            nextStageIndex: 0,
            nextStageName: stages[0] || null,
            isFinal: stages.length === 1,
        };
    }
    // last may include interview_feedback array
    const feedback = last.interview_feedback ? last.interview_feedback[0] : null;
    const lastStageIndex = (last.current_stage || 1) - 1; // convert to 0-based
    if (feedback && feedback.interview_decision === 'pass') {
        const nextIndex = Math.min(lastStageIndex + 1, Math.max(0, stages.length - 1));
        const isFinal = nextIndex === stages.length - 1;
        return {
            nextStageIndex: nextIndex,
            nextStageName: stages[nextIndex] || null,
            isFinal,
        };
    }
    // If no feedback or failed/maybe, keep the same stage (or null)
    return {
        nextStageIndex: lastStageIndex,
        nextStageName: stages[lastStageIndex] || null,
        isFinal: lastStageIndex === stages.length - 1,
    };
}
