import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { canSendOffer, canSendRejection, canRequestSecondRound } from '@/utils/interviewValidation';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { recruiterId, candidateId, candidateName, type, data, interviewRequestId, jobPostingId } = req.body;

    // Validate required fields
    if (!recruiterId || !candidateId || !type) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: recruiterId, candidateId, type',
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

    // Get recruiter name for inbox message
    const { data: recruiterData } = await supabase
      .from('users')
      .select('name')
      .eq('id', recruiterId)
      .single();

    const recruiterName = recruiterData?.name || 'Recruiter';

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

    // Create inbox message for candidate
    const inboxMessage = generateInboxMessage(type, data, recruiterName, candidateName);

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

// Helper function to generate inbox message content
function generateInboxMessage(
  type: string,
  data: any,
  recruiterName: string,
  candidateName: string
): { title: string; message: string } {
  const name = candidateName || 'there';

  if (type === 'offer') {
    return {
      title: `🎉 Job Offer: ${data.jobTitle}`,
      message: `Hi ${name},\n\nGreat news! ${recruiterName} has extended a job offer for the position of ${data.jobTitle}.\n\n**Salary:** ${data.salary}\n**Start Date:** ${data.startDate}\n\n${data.offerDetails ? `**Details:**\n${data.offerDetails}\n\n` : ''}Please review the offer and respond at your earliest convenience.\n\nCongratulations!`,
    };
  } else if (type === 'reject') {
    const reasonText = data.rejectionReason
      ? `\n\n**Reason:** ${data.rejectionReason.replace(/-/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())}`
      : '';
    const feedbackText = data.feedback ? `\n\n**Feedback:**\n${data.feedback}` : '';

    return {
      title: `Application Update`,
      message: `Hi ${name},\n\nThank you for your interest in the position. After careful consideration, ${recruiterName} has decided to move forward with other candidates at this time.${reasonText}${feedbackText}\n\nWe appreciate the time you invested in the interview process and wish you the best in your job search.`,
    };
  } else if (type === 'second-interview') {
    return {
      title: `📅 Second Interview Request`,
      message: `Hi ${name},\n\n${recruiterName} would like to schedule a second interview with you!\n\n**Date:** ${data.interviewDate}\n**Time:** ${data.interviewTime}\n**Type:** ${data.interviewType}\n\n${data.interviewNotes ? `**Notes:**\n${data.interviewNotes}\n\n` : ''}Please confirm your availability.\n\nLooking forward to speaking with you!`,
    };
  }

  return { title: 'New Message', message: 'You have a new message from a recruiter.' };
}
