import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { withAuth } from '@/lib/apiAuth';
import OpenAI from 'openai';

// Initialize OpenAI client
let openai: OpenAI | null = null;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

async function validateMessageContent(message: string): Promise<{ isValid: boolean; reason?: string }> {
  if (!openai) {
    console.warn('[Send Message] OpenAI not configured, skipping content validation');
    return { isValid: true };
  }

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: `You are a content moderation system for a recruitment platform. Your job is to detect if a recruiter is trying to share their personal contact details (phone numbers, email addresses, social media handles, personal websites) or asking the candidate to connect outside the platform. 
          
If the message contains any personal contact information or attempts to bypass the platform, respond with: {"isValid": false, "reason": "contains_contact_info"}
If the message is appropriate and within platform guidelines, respond with: {"isValid": true}

Only respond with valid JSON, no other text.`,
        },
        {
          role: 'user',
          content: `Check if this message contains personal contact details or attempts to connect outside the platform:\n\n"${message}"`,
        },
      ],
      temperature: 0.3,
      max_tokens: 100,
    });

    const responseText = completion.choices[0]?.message?.content?.trim() || '{"isValid": true}';
    
    try {
      const result = JSON.parse(responseText);
      return {
        isValid: result.isValid ?? true,
        reason: result.reason,
      };
    } catch {
      console.warn('[Send Message] Failed to parse OpenAI response:', responseText);
      return { isValid: true };
    }
  } catch (error) {
    console.error('[Send Message] Error validating message:', error);
    // If OpenAI fails, allow the message (fail open rather than fail closed)
    return { isValid: true };
  }
}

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

    const recruiterId = user.id;
    const { candidateId, message } = req.body;

    if (!candidateId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: candidateId',
      });
    }

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Message cannot be empty',
      });
    }

    const supabase = getPooledSupabaseClient();

    const { data: recruiterData, error: recruiterError } = await supabase
      .from('users')
      .select('name, email, company, company_role')
      .eq('id', recruiterId)
      .single();

    if (recruiterError || !recruiterData) {
      console.error('[Send Message] Error fetching recruiter:', recruiterError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch recruiter details',
      });
    }

    if (recruiterData.company_role === 'viewer') {
      return res.status(403).json({
        success: false,
        error: 'Viewers do not have permission to send messages to candidates.',
      });
    }

    console.log(`[Send Message] Recruiter: ${recruiterId} sending message to Candidate: ${candidateId}`);

    const validation = await validateMessageContent(message);
    if (!validation.isValid) {
      console.log(`[Send Message] Message rejected due to personal contact details`);
      return res.status(400).json({
        success: false,
        error: 'Sorry! You cannot send your personal details to the candidate. Instead, you can ask the user to update their interview availability on our platform.',
      });
    }

    // Insert message into candidate_inbox_messages table
    const { data: messageData, error: messageError } = await supabase
      .from('candidate_inbox_messages')
      .insert({
        candidate_id: candidateId,
        recruiter_id: recruiterId,
        recruiter_name: recruiterData.name,
        message_type: 'message',
        title: `Message from ${recruiterData.name}`,
        message: message.trim(),
        is_read: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (messageError) {
      console.error('[Send Message] Error inserting message:', messageError);
      return res.status(500).json({
        success: false,
        error: 'Failed to send message',
        details: messageError.message,
      });
    }

    console.log('[Send Message] Message sent successfully:', messageData.id);

    return res.status(200).json({
      success: true,
      message: messageData,
    });
  } catch (error: any) {
    console.error('[Send Message] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      details: error.message,
    });
  }
}
