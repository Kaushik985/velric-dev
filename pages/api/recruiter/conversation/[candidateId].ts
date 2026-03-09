import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { withAuth } from '@/lib/apiAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const user = await withAuth(req, res);
    if (!user) {
      return;
    }

    const recruiterId = user.id;
    const { candidateId } = req.query;

    if (!candidateId || typeof candidateId !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid candidateId',
      });
    }

    const supabase = getPooledSupabaseClient();

    // Get all messages between recruiter and candidate (from candidate_inbox_messages)
    const { data: recruiterMessages, error: recruiterMessagesError } = await supabase
      .from('candidate_inbox_messages')
      .select('*')
      .eq('candidate_id', candidateId)
      .eq('recruiter_id', recruiterId)
      .order('created_at', { ascending: true });

    if (recruiterMessagesError) {
      console.error('[Conversation] Error fetching recruiter messages:', recruiterMessagesError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch recruiter messages',
      });
    }

    // Get all candidate replies (from candidate_message_replies)
    const { data: candidateReplies, error: candidateRepliesError } = await supabase
      .from('candidate_message_replies')
      .select('*')
      .eq('candidate_id', candidateId)
      .order('created_at', { ascending: true });

    if (candidateRepliesError) {
      console.error('[Conversation] Error fetching candidate replies:', candidateRepliesError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch candidate replies',
      });
    }

    // Merge and sort all messages
    const messages = [
      ...(recruiterMessages || []).map((msg) => ({
        ...msg,
        sender_type: 'recruiter' as const,
      })),
      ...(candidateReplies || []).map((reply) => ({
        id: reply.id,
        candidate_id: reply.candidate_id,
        recruiter_id: recruiterId,
        message: reply.reply_message,
        message_type: 'reply',
        title: 'Candidate Reply',
        recruiter_name: '',
        is_read: true,
        created_at: reply.created_at,
        updated_at: reply.created_at,
        sender_type: 'candidate' as const,
      })),
    ].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

    return res.status(200).json({
      success: true,
      data: {
        candidate_id: candidateId,
        messages,
        total: messages.length,
      },
    });
  } catch (error: any) {
    console.error('[Conversation] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
}
