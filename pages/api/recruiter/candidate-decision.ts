import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { withAuth } from '@/lib/apiAuth';
import { canSendOffer, canSendRejection, canRequestSecondRound } from '@/utils/interviewValidation';
import { generateDecisionInboxMessage } from '@/lib/status/statusMessages';
import { transitionCandidateStatus } from '@/lib/status/statusService';

/**
 * Records a recruiter decision artifact (offer terms / rejection / second
 * interview) and, for offer/reject, drives the candidate's pipeline status
 * through the status service (which owns mission + interview cancellation and
 * realtime fan-out). The decision row keeps the artifact data (salary, reason,
 * feedback); candidate_job_progress.overall_status is the pipeline truth.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  // Security: the recruiter identity comes from the auth token, never the body.
  const user = await withAuth(req, res);
  if (!user) return;
  if (!user.is_recruiter) {
    return res.status(403).json({ success: false, error: 'Recruiter access required.' });
  }

  try {
    const { candidateId, candidateName, type, data, interviewRequestId, jobPostingId } = req.body;
    const recruiterId = user.id;

    // Validate required fields
    if (!candidateId || !type) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: candidateId, type',
      });
    }

    // Validate decision type
    if (!['offer', 'reject', 'second-interview'].includes(type)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid decision type. Must be: offer, reject, or second-interview',
      });
    }

    console.log(`[Recruiter Decision] Type: ${type}, Recruiter: ${recruiterId}, Candidate: ${candidateId}`);

    const supabase = getPooledSupabaseClient();

    // CRITICAL: Validate action permissions based on interview completion status
    if (type === 'offer') {
      const offerCheck = await canSendOffer(recruiterId, candidateId);
      if (!offerCheck.canSend) {
        return res.status(403).json({
          success: false,
          error: offerCheck.reason || 'Cannot send offer at this time',
          requiresInterview: true,
        });
      }
    } else if (type === 'reject') {
      const rejectionCheck = await canSendRejection(recruiterId, candidateId);
      if (!rejectionCheck.canSend) {
        return res.status(403).json({
          success: false,
          error: rejectionCheck.reason || 'Cannot send rejection at this time',
          hasPendingInterviews: true,
        });
      }
    } else if (type === 'second-interview') {
      const secondRoundCheck = await canRequestSecondRound(recruiterId, candidateId);
      if (!secondRoundCheck.canRequest) {
        return res.status(403).json({
          success: false,
          error: secondRoundCheck.reason || 'Cannot request second interview at this time',
          requiresFirstRound: true,
        });
      }
    }

    const recruiterName = user.name || 'Recruiter';

    // Prepare decision record
    const decisionRecord: any = {
      recruiter_id: recruiterId,
      candidate_id: candidateId,
      decision_type: type,
      status: 'pending',
      interview_request_id: interviewRequestId || null,
      job_posting_id: jobPostingId || null,
    };

    // Add type-specific fields
    if (type === 'offer') {
      decisionRecord.job_title = data.jobTitle;
      decisionRecord.salary = data.salary;
      decisionRecord.start_date = data.startDate;
      decisionRecord.offer_details = data.offerDetails;
    } else if (type === 'reject') {
      decisionRecord.rejection_reason = data.rejectionReason;
      decisionRecord.feedback = data.feedback;
    } else if (type === 'second-interview') {
      decisionRecord.interview_date = data.interviewDate;
      decisionRecord.interview_time = data.interviewTime;
      decisionRecord.interview_type = data.interviewType;
      decisionRecord.interview_notes = data.interviewNotes;
    }

    // Insert decision into database
    const { data: insertedDecision, error: decisionError } = await supabase
      .from('recruiter_decisions')
      .insert(decisionRecord)
      .select()
      .single();

    if (decisionError) {
      console.error('[Recruiter Decision] Error inserting decision:', decisionError);
      return res.status(500).json({
        success: false,
        error: 'Failed to save decision',
        details: decisionError.message,
      });
    }

    console.log('[Recruiter Decision] Decision saved:', insertedDecision.id);

    // Drive the pipeline status. The decision flow writes its own (richer)
    // inbox message below, so the transition skips the generic one. Mission and
    // interview cancellation on rejection happen inside the transition RPC.
    let statusTransition: any = null;
    if (jobPostingId && (type === 'offer' || type === 'reject')) {
      const result = await transitionCandidateStatus({
        candidateId,
        jobPostingId,
        toStatus: type === 'offer' ? 'offer' : 'rejected',
        actorId: recruiterId,
        actorType: 'recruiter',
        reason: type === 'reject' ? data?.rejectionReason ?? null : null,
        recruiterId,
        recruiterName,
        candidateName,
        httpServer: (res as any).socket?.server,
        skipInbox: true,
      });
      if (!result.ok) {
        console.error('[Recruiter Decision] Status transition failed:', result.error);
      } else {
        statusTransition = {
          fromStatus: result.fromStatus,
          toStatus: result.toStatus,
          cancelledMissions: result.cancelledMissions,
          cancelledInterviews: result.cancelledInterviews,
        };
      }
    }

    // Create inbox message for candidate
    const inboxMessage = generateDecisionInboxMessage(type, data, recruiterName, candidateName);

    const inboxRecord = {
      candidate_id: candidateId,
      message_type: type === 'offer' ? 'offer' : type === 'reject' ? 'rejection' : 'interview_request',
      title: inboxMessage.title,
      message: inboxMessage.message,
      recruiter_id: recruiterId,
      recruiter_name: recruiterName,
      decision_id: insertedDecision.id,
      is_read: false,
    };

    const { data: insertedMessage, error: messageError } = await supabase
      .from('candidate_inbox_messages')
      .insert(inboxRecord)
      .select()
      .single();

    if (messageError) {
      console.error('[Recruiter Decision] Error creating inbox message:', messageError);
      // Don't fail the request if inbox message fails
    } else {
      console.log('[Recruiter Decision] Inbox message created:', insertedMessage.id);
    }

    return res.status(200).json({
      success: true,
      decision: insertedDecision,
      message: insertedMessage,
      statusTransition,
    });
  } catch (error: any) {
    console.error('[Recruiter Decision] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      details: error.message,
    });
  }
}
