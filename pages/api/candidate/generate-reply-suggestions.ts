import { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getOpenAIClient } from '@/lib/openaiClient';

interface ReplySuggestion {
  id: string;
  message: string;
  type: 'positive' | 'negative';
}

interface GenerateReplyResponse {
  success: boolean;
  suggestions?: ReplySuggestion[];
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<GenerateReplyResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      return;
    }

    const { messageContent, messageTitle, messageType } = req.body;

    if (!messageContent) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: messageContent',
      });
    }

    console.log('[Generate Reply Suggestions] Processing for message type:', messageType);

    const openai = getOpenAIClient();

    if (!openai) {
      console.warn('[Generate Reply Suggestions] OpenAI not configured, using fallback');
      // Return fallback suggestions if OpenAI is not available
      return res.status(200).json({
        success: true,
        suggestions: getFallbackSuggestions(messageType),
      });
    }

    const prompt = `You are helping a job candidate respond to a recruiter message. Based on the message below, generate exactly 4 short, professional reply options:
- 2 POSITIVE responses (accepting, showing interest, agreeing)
- 2 NEGATIVE responses (declining, not interested, unavailable)

Each reply should be:
- Brief (1-2 sentences max, under 50 words)
- Professional and polite
- Appropriate for the context
- NOT contain any personal information (no phone numbers, emails, addresses)

Message Title: ${messageTitle || 'Recruiter Message'}
Message Content: ${messageContent}
Message Type: ${messageType || 'general'}

Return ONLY a JSON array with exactly 4 objects in this format:
[
  {"id": "positive-1", "message": "your positive reply 1", "type": "positive"},
  {"id": "positive-2", "message": "your positive reply 2", "type": "positive"},
  {"id": "negative-1", "message": "your negative reply 1", "type": "negative"},
  {"id": "negative-2", "message": "your negative reply 2", "type": "negative"}
]

Do not include any other text, only the JSON array.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant that generates professional reply suggestions for job candidates. Always respond with valid JSON only.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 500,
    });

    const responseText = completion.choices[0]?.message?.content?.trim();

    if (!responseText) {
      console.error('[Generate Reply Suggestions] Empty response from OpenAI');
      return res.status(200).json({
        success: true,
        suggestions: getFallbackSuggestions(messageType),
      });
    }

    try {
      // Parse the JSON response
      const suggestions: ReplySuggestion[] = JSON.parse(responseText);
      
      // Validate the structure
      if (!Array.isArray(suggestions) || suggestions.length !== 4) {
        throw new Error('Invalid suggestions format');
      }

      console.log('[Generate Reply Suggestions] Successfully generated suggestions');
      
      return res.status(200).json({
        success: true,
        suggestions,
      });
    } catch (parseError) {
      console.error('[Generate Reply Suggestions] Failed to parse response:', parseError);
      console.error('[Generate Reply Suggestions] Raw response:', responseText);
      
      return res.status(200).json({
        success: true,
        suggestions: getFallbackSuggestions(messageType),
      });
    }
  } catch (error: any) {
    console.error('[Generate Reply Suggestions] Error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to generate reply suggestions',
    });
  }
}

function getFallbackSuggestions(messageType?: string): ReplySuggestion[] {
  // Default fallback suggestions based on message type
  if (messageType === 'interview_request') {
    return [
      { id: 'positive-1', message: "Yes, I'm interested! I'll update my availability shortly.", type: 'positive' },
      { id: 'positive-2', message: "Thank you for considering me. I'd love to schedule the interview.", type: 'positive' },
      { id: 'negative-1', message: "Thank you for the opportunity, but I'm not available for interviews at this time.", type: 'negative' },
      { id: 'negative-2', message: "I appreciate your interest, but I've decided to pursue other opportunities.", type: 'negative' },
    ];
  } else if (messageType === 'offer') {
    return [
      { id: 'positive-1', message: "Thank you! I'm excited about this opportunity and would like to proceed.", type: 'positive' },
      { id: 'positive-2', message: "I appreciate the offer and am very interested in moving forward.", type: 'positive' },
      { id: 'negative-1', message: "Thank you for the offer, but I've decided to decline at this time.", type: 'negative' },
      { id: 'negative-2', message: "I appreciate your consideration, but this opportunity isn't the right fit for me.", type: 'negative' },
    ];
  }
  
  return [
    { id: 'positive-1', message: "Thank you for reaching out! I'm interested in learning more.", type: 'positive' },
    { id: 'positive-2', message: "I appreciate the update and look forward to the next steps.", type: 'positive' },
    { id: 'negative-1', message: "Thank you for your message, but I'm not interested at this time.", type: 'negative' },
    { id: 'negative-2', message: "I appreciate you reaching out, but I'm pursuing other opportunities.", type: 'negative' },
  ];
}
