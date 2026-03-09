import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { withAuth } from '@/lib/apiAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const candidateId = user.id;
    const { messageId } = req.body;

    if (!messageId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: messageId',
      });
    }

    console.log(`[Mark Read] Message: ${messageId}, Candidate: ${candidateId}`);

    const supabase = getPooledSupabaseClient();

    // Update message to mark as read
    // Note: For interview requests (prefixed with "interview_"), we skip the update
    // as they're not stored in candidate_inbox_messages table
    if (messageId.startsWith('interview_')) {
      // Interview requests are handled separately, just return success
      return res.status(200).json({
        success: true,
        message: 'Interview request read status noted',
      });
    }

    const { data, error } = await supabase
      .from('candidate_inbox_messages')
      .update({ is_read: true, updated_at: new Date().toISOString() })
      .eq('id', messageId)
      .eq('candidate_id', candidateId) // Security: ensure candidate owns the message
      .select()
      .single();

    if (error) {
      console.error('[Mark Read] Error updating message:', error);
      return res.status(500).json({
        success: false,
        error: 'Failed to mark message as read',
        details: error.message,
      });
    }

    if (!data) {
      return res.status(404).json({
        success: false,
        error: 'Message not found or access denied',
      });
    }

    console.log('[Mark Read] Message marked as read:', messageId);

    return res.status(200).json({
      success: true,
      message: data,
    });
  } catch (error: any) {
    console.error('[Mark Read] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      details: error.message,
    });
  }
}
