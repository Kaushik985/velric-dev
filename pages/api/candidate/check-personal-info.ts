import { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getOpenAIClient } from '@/lib/openaiClient';

interface CheckPersonalInfoResponse {
  success: boolean;
  containsPersonalInfo: boolean;
  reason?: string;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CheckPersonalInfoResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      success: false, 
      containsPersonalInfo: false,
      error: 'Method not allowed' 
    });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      return;
    }

    const { message } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({
        success: false,
        containsPersonalInfo: false,
        error: 'Missing required field: message',
      });
    }

    // Quick regex check for obvious patterns first (cheaper than AI)
    const hasObviousPersonalInfo = checkObviousPersonalInfo(message);
    
    if (hasObviousPersonalInfo.detected) {
      console.log('[Check Personal Info] Detected via regex:', hasObviousPersonalInfo.type);
      return res.status(200).json({
        success: true,
        containsPersonalInfo: true,
        reason: `Your message appears to contain ${hasObviousPersonalInfo.type}. Please remove personal information before sending.`,
      });
    }

    // Use AI for more nuanced detection
    const openai = getOpenAIClient();

    if (!openai) {
      console.warn('[Check Personal Info] OpenAI not configured, using regex only');
      // If OpenAI is not available, just rely on regex check
      return res.status(200).json({
        success: true,
        containsPersonalInfo: false,
      });
    }

    const prompt = `Analyze the following message and determine if it contains any personal information that should not be shared in a professional recruiter-candidate conversation.

Personal information includes:
- Phone numbers (any format)
- Email addresses
- Physical addresses or specific locations (street addresses, apartment numbers)
- Social security numbers or national ID numbers
- Bank account or credit card numbers
- Personal social media handles (Twitter, Instagram, TikTok usernames)
- WhatsApp numbers or messaging app IDs
- Personal websites with identifying information
- Dates of birth
- Passport or driver's license numbers

NOT considered personal info (OK to share):
- LinkedIn profile references (mentioning LinkedIn is OK)
- General availability (e.g., "I'm available next week")
- Professional experience or skills
- Job-related questions or responses
- General city/region mentions without specific addresses

Message to analyze:
"${message}"

Respond with ONLY a JSON object in this exact format:
{"containsPersonalInfo": true/false, "reason": "brief explanation if true, empty string if false"}`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a content moderator that detects personal information in messages. Always respond with valid JSON only.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.1, // Low temperature for consistent detection
      max_tokens: 150,
    });

    const responseText = completion.choices[0]?.message?.content?.trim();

    if (!responseText) {
      console.error('[Check Personal Info] Empty response from OpenAI');
      return res.status(200).json({
        success: true,
        containsPersonalInfo: false,
      });
    }

    try {
      const result = JSON.parse(responseText);
      
      console.log('[Check Personal Info] AI result:', result.containsPersonalInfo);
      
      return res.status(200).json({
        success: true,
        containsPersonalInfo: Boolean(result.containsPersonalInfo),
        reason: result.reason || undefined,
      });
    } catch (parseError) {
      console.error('[Check Personal Info] Failed to parse response:', parseError);
      console.error('[Check Personal Info] Raw response:', responseText);
      
      // Default to allowing the message if we can't parse the response
      return res.status(200).json({
        success: true,
        containsPersonalInfo: false,
      });
    }
  } catch (error: any) {
    console.error('[Check Personal Info] Error:', error);
    return res.status(500).json({
      success: false,
      containsPersonalInfo: false,
      error: error.message || 'Failed to check for personal information',
    });
  }
}

interface RegexCheckResult {
  detected: boolean;
  type?: string;
}

function checkObviousPersonalInfo(message: string): RegexCheckResult {
  // Phone number patterns (various formats)
  const phonePatterns = [
    /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/, // US format: 123-456-7890
    /\b\(\d{3}\)\s*\d{3}[-.\s]?\d{4}\b/, // US format: (123) 456-7890
    /\b\+\d{1,3}[-.\s]?\d{6,14}\b/, // International: +1 1234567890
    /\b\d{10,14}\b/, // Plain numbers: 1234567890
  ];

  // Email pattern
  const emailPattern = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/;

  // Street address patterns
  const addressPatterns = [
    /\b\d+\s+[A-Za-z]+\s+(Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Court|Ct)\b/i,
    /\b(Apt|Apartment|Suite|Unit|#)\s*\d+/i,
  ];

  // SSN pattern
  const ssnPattern = /\b\d{3}[-.\s]?\d{2}[-.\s]?\d{4}\b/;

  // Credit card patterns
  const creditCardPatterns = [
    /\b\d{4}[-.\s]?\d{4}[-.\s]?\d{4}[-.\s]?\d{4}\b/, // Standard CC format
    /\b\d{16}\b/, // Plain 16 digits
  ];

  // Check each pattern
  for (const pattern of phonePatterns) {
    if (pattern.test(message)) {
      return { detected: true, type: 'a phone number' };
    }
  }

  if (emailPattern.test(message)) {
    return { detected: true, type: 'an email address' };
  }

  for (const pattern of addressPatterns) {
    if (pattern.test(message)) {
      return { detected: true, type: 'a physical address' };
    }
  }

  if (ssnPattern.test(message)) {
    return { detected: true, type: 'a social security number' };
  }

  for (const pattern of creditCardPatterns) {
    if (pattern.test(message)) {
      return { detected: true, type: 'financial information' };
    }
  }

  return { detected: false };
}
