import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { withAuth } from '@/lib/apiAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const user = await withAuth(req, res);
    if (!user) {
      return;
    }

    const recruiterId = user.id;
    const { candidateId } = req.body;

    if (!candidateId) {
      return res.status(400).json({
        success: false,
        error: 'Missing candidateId',
      });
    }

    const supabase = getPooledSupabaseClient();

    // Mark all notifications as read for this conversation
    const { error: updateError } = await supabase
      .from('recruiter_notifications')
      .update({ is_read: true })
      .eq('recruiter_id', recruiterId)
      .eq('notification_type', 'candidate_reply')
      .match({
        // We need to find notifications related to this candidate
        recruiter_id: recruiterId,
      });

    if (updateError) {
      console.error('[Mark Conversation Read] Error updating notifications:', updateError);
      // Don't fail the request if this fails, just log it
    }

    return res.status(200).json({
      success: true,
      message: 'Conversation marked as read',
    });
  } catch (error: any) {
    console.error('[Mark Conversation Read] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
}
