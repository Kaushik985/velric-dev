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
      return;
    }

    const recruiterId = user.id;
    const { notificationId } = req.body;

    if (!notificationId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: notificationId',
      });
    }

    console.log('[Mark Reply Read] Processing for notification:', notificationId);

    const supabase = getPooledSupabaseClient();

    // Update notification to mark as read
    const { data: updatedNotification, error: updateError } = await supabase
      .from('recruiter_notifications')
      .update({ is_read: true, updated_at: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('recruiter_id', recruiterId)
      .select()
      .single();

    if (updateError) {
      console.error('[Mark Reply Read] Error updating notification:', updateError);
      return res.status(500).json({
        success: false,
        error: 'Failed to mark notification as read',
        details: updateError.message,
      });
    }

    if (!updatedNotification) {
      return res.status(404).json({
        success: false,
        error: 'Notification not found',
      });
    }

    console.log('[Mark Reply Read] Notification marked as read:', notificationId);

    return res.status(200).json({
      success: true,
      message: 'Notification marked as read',
      data: updatedNotification,
    });
  } catch (error: any) {
    console.error('[Mark Reply Read] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      details: error.message,
    });
  }
}
