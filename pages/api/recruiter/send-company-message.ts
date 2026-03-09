import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const { senderId, message } = req.body;

    // Validate inputs
    if (!senderId || !message) {
      return res.status(400).json({
        success: false,
        error: 'Sender ID and message are required',
      });
    }

    if (typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Message cannot be empty',
      });
    }

    // Get sender's company code, name, and email
    const { data: senderData, error: senderError } = await supabase
      .from('users')
      .select('company_code, name, email')
      .eq('id', senderId)
      .single();

    if (senderError || !senderData?.company_code) {
      return res.status(400).json({
        success: false,
        error: 'Sender not found or not assigned to a company',
      });
    }

    // Create group message
    const { data: newMessage, error: insertError } = await supabase
      .from('company_group_messages')
      .insert([
        {
          sender_id: senderId,
          sender_name: senderData.name || 'Unknown',
          sender_email: senderData.email,
          message: message.trim(),
          company_code: senderData.company_code,
        },
      ])
      .select()
      .single();

    if (insertError) {
      console.error('Error creating message:', insertError);
      return res.status(500).json({
        success: false,
        error: 'Failed to send message',
      });
    }

    res.status(201).json({
      success: true,
      message: newMessage,
    });
  } catch (error: any) {
    console.error('[SEND_GROUP_MESSAGE] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error',
    });
  }
}
