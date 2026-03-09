import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method !== 'GET') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const { userId, limit = '100' } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const pageLimit = Math.min(parseInt(limit as string) || 100, 200);

    // Get user's company code
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('company_code')
      .eq('id', userId)
      .single();

    if (userError || !userData?.company_code) {
      return res.status(400).json({
        success: false,
        error: 'User not found or not assigned to a company',
      });
    }

    // Fetch group messages for this company
    const { data: messages, error: messagesError } = await supabase
      .from('company_group_messages')
      .select('id, sender_id, sender_name, sender_email, message, created_at')
      .eq('company_code', userData.company_code)
      .order('created_at', { ascending: false })
      .limit(pageLimit);

    if (messagesError) {
      console.error('Error fetching messages:', messagesError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch messages',
      });
    }

    res.status(200).json({
      success: true,
      messages: messages?.reverse() || [], // Reverse to show chronological order
      companyCode: userData.company_code,
    });
  } catch (error: any) {
    console.error('[GROUP_MESSAGES] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error',
    });
  }
}
