import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { withAuth } from '@/lib/apiAuth';

interface ReplyRecord {
  candidate_id: string;
  message_id: string;
  recruiter_id: string | null;
  reply_message: string;
  created_at: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      return;
    }

    const candidateId = user.id;
    const { messageId, recruiterId, replyMessage } = req.body;

    if (!messageId || !replyMessage) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: messageId, replyMessage',
      });
    }

    console.log('[Candidate Reply] Processing reply from candidate:', candidateId);

    const supabase = getPooledSupabaseClient();

    // Create reply record in candidate_message_replies table
    const replyRecord: ReplyRecord = {
      candidate_id: candidateId,
      message_id: messageId,
      recruiter_id: recruiterId || null,
      reply_message: replyMessage.trim(),
      created_at: new Date().toISOString(),
    };

    const { data: insertedReply, error: replyError } = await supabase
      .from('candidate_message_replies')
      .insert(replyRecord)
      .select()
      .single();

    if (replyError) {
      console.error('[Candidate Reply] Error inserting reply:', replyError);
      return res.status(500).json({
        success: false,
        error: 'Failed to save reply',
        details: replyError.message,
      });
    }

    console.log('[Candidate Reply] Reply saved:', insertedReply.id);

    // Create notification in recruiter inbox if we have recruiter_id
    if (recruiterId) {
      // Fetch candidate name for notification title
      const { data: candidateData } = await supabase
        .from('users')
        .select('name')
        .eq('id', candidateId)
        .single();

      const candidateName = candidateData?.name || 'Candidate';

      const notificationRecord = {
        recruiter_id: recruiterId,
        candidate_id: candidateId,
        notification_type: 'candidate_reply',
        title: `New reply from ${candidateName}`,
        message: replyMessage.substring(0, 100) + (replyMessage.length > 100 ? '...' : ''),
        related_message_id: messageId,
        reply_id: insertedReply.id,
        is_read: false,
        created_at: new Date().toISOString(),
      };

      const { error: notificationError } = await supabase
        .from('recruiter_notifications')
        .insert(notificationRecord);

      if (notificationError) {
        console.error('[Candidate Reply] Error creating notification:', notificationError);
        // Don't fail the whole request if notification fails, just log it
      } else {
        console.log('[Candidate Reply] Recruiter notification created');
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Reply sent successfully',
      data: insertedReply,
    });
  } catch (error: any) {
    console.error('[Candidate Reply] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      details: error.message,
    });
  }
}
