import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { withAuth } from '@/lib/apiAuth';

interface CandidateReplyCount {
  unread_reply_count: number;
  total_reply_count: number;
  recent_replies: any[];
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      return;
    }

    const recruiterId = user.id;
    const { limit = 10, unreadOnly = false } = req.query;

    console.log('[Recruiter Replies] Fetching replies for recruiter:', recruiterId);

    const supabase = getPooledSupabaseClient();

    // Build query for recruiter notifications (candidate replies)
    let query = supabase
      .from('recruiter_notifications')
      .select(
        `
        id,
        notification_type,
        title,
        message,
        reply_id,
        is_read,
        created_at,
        candidate_message_replies(
          id,
          candidate_id,
          message_id,
          reply_message,
          created_at
        )
      `
      )
      .eq('recruiter_id', recruiterId)
      .eq('notification_type', 'candidate_reply');

    if (unreadOnly === 'true') {
      query = query.eq('is_read', false);
    }

    query = query
      .order('created_at', { ascending: false })
      .limit(Number(limit) || 10);

    const { data: notifications, error: notificationsError } = await query;

    if (notificationsError) {
      console.error('[Recruiter Replies] Error fetching notifications:', notificationsError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch replies',
        details: notificationsError.message,
      });
    }

    // Count unread replies
    const { data: unreadCountData, error: countError } = await supabase
      .from('recruiter_notifications')
      .select('id', { count: 'exact' })
      .eq('recruiter_id', recruiterId)
      .eq('notification_type', 'candidate_reply')
      .eq('is_read', false);

    if (countError) {
      console.error('[Recruiter Replies] Error counting unread:', countError);
    }

    const unreadReplyCount = unreadCountData?.length || 0;

    console.log(
      '[Recruiter Replies] Found',
      notifications?.length || 0,
      'total,',
      unreadReplyCount,
      'unread'
    );

    const response: CandidateReplyCount = {
      unread_reply_count: unreadReplyCount,
      total_reply_count: notifications?.length || 0,
      recent_replies: notifications || [],
    };

    return res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error: any) {
    console.error('[Recruiter Replies] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      details: error.message,
    });
  }
}
