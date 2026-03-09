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

    const supabase = getPooledSupabaseClient();

    // Get all unique candidates that have messages with this recruiter
    const { data: messagesData, error: messagesError } = await supabase
      .from('candidate_inbox_messages')
      .select('candidate_id, message, created_at, recruiter_id')
      .eq('recruiter_id', recruiterId)
      .order('created_at', { ascending: false });

    if (messagesError) {
      console.error('[Conversations] Error fetching messages:', messagesError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch conversations',
      });
    }

    // Get unique candidate IDs
    const uniqueCandidateIds = [...new Set((messagesData || []).map((m) => m.candidate_id))];

    // Get candidate details
    const { data: candidatesData, error: candidatesError } = await supabase
      .from('users')
      .select('id, name, email')
      .in('id', uniqueCandidateIds);

    if (candidatesError) {
      console.error('[Conversations] Error fetching candidates:', candidatesError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch candidate details',
      });
    }

    // Build conversations grouped by candidate
    const conversationsMap = new Map();

    (messagesData || []).forEach((msg) => {
      if (!conversationsMap.has(msg.candidate_id)) {
        const candidate = (candidatesData || []).find((c) => c.id === msg.candidate_id);
        conversationsMap.set(msg.candidate_id, {
          candidate_id: msg.candidate_id,
          candidate_name: candidate?.name || 'Unknown Candidate',
          candidate_email: candidate?.email || '',
          latest_message: msg.message,
          latest_timestamp: msg.created_at,
          unread_count: 0, // Will be updated below
          messages: [],
        });
      }
    });

    // Get unread counts for each candidate
    const { data: repliesData, error: repliesError } = await supabase
      .from('candidate_message_replies')
      .select('candidate_id')
      .in('candidate_id', uniqueCandidateIds);

    if (!repliesError && repliesData) {
      repliesData.forEach((reply) => {
        const conv = conversationsMap.get(reply.candidate_id);
        if (conv) {
          conv.unread_count += 1;
        }
      });
    }

    const conversations = Array.from(conversationsMap.values()).sort(
      (a, b) => new Date(b.latest_timestamp).getTime() - new Date(a.latest_timestamp).getTime()
    );

    return res.status(200).json({
      success: true,
      data: {
        conversations,
        total: conversations.length,
      },
    });
  } catch (error: any) {
    console.error('[Conversations] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
}
