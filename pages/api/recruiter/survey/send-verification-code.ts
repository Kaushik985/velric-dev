import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { generateVerificationCode, sendVerificationCodeEmail } from '../../../../lib/emailService';
import { validateWorkEmail } from '../../../../utils/recruiterSurveyValidation';

const supabase = getPooledSupabaseClient();

const VERIFICATION_CODE_EXPIRY_MINUTES = 15;
const MAX_CODES_PER_HOUR = 3;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId, workEmail } = req.body;

    console.log('[send-verification-code] Request received');
    console.log('User ID:', userId);
    console.log('Work Email:', workEmail);

    // Validate required fields
    if (!userId || !workEmail) {
      return res.status(400).json({ error: 'Missing userId or workEmail' });
    }

    // Validate email format
    const emailError = validateWorkEmail(workEmail);
    if (emailError) {
      return res.status(400).json({ error: emailError });
    }

    // Check if user exists and is a recruiter
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, is_recruiter, email')
      .eq('id', userId)
      .single();

    if (userError || !user) {
      console.error('User not found:', userError);
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.is_recruiter) {
      return res.status(403).json({ error: 'User is not a recruiter' });
    }

    // Rate limiting: Check how many codes sent in the last hour
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    // First, get or create the survey response record
    let surveyResponseId: string | null = null;

    const { data: existingSurvey, error: surveyError } = await supabase
      .from('recruiter_survey_responses')
      .select('id, work_email, email_verification_sent_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (surveyError && surveyError.code !== 'PGRST116') {
      console.error('Error checking existing survey:', surveyError);
      return res.status(500).json({ error: 'Database error' });
    }

    if (existingSurvey) {
      surveyResponseId = existingSurvey.id;

      // Check rate limiting based on email_verification_sent_at
      if (existingSurvey.email_verification_sent_at) {
        const lastSentTime = new Date(existingSurvey.email_verification_sent_at);
        if (lastSentTime > new Date(oneHourAgo)) {
          // Count how many times sent in the last hour
          const { data: recentCodes, error: codesError } = await supabase
            .from('recruiter_email_verification_attempts')
            .select('attempted_at')
            .eq('survey_response_id', surveyResponseId)
            .eq('work_email', workEmail)
            .gte('attempted_at', oneHourAgo);

          if (codesError) {
            console.error('Error checking recent codes:', codesError);
          } else if (recentCodes && recentCodes.length >= MAX_CODES_PER_HOUR) {
            const remainingTime = Math.ceil((60 - (Date.now() - lastSentTime.getTime()) / 60000));
            return res.status(429).json({
              error: `Too many verification codes requested. Please try again in ${remainingTime} minutes.`,
              retryAfterMinutes: remainingTime
            });
          }
        }
      }
    } else {
      // Create new survey response record
      const { data: newSurvey, error: createError } = await supabase
        .from('recruiter_survey_responses')
        .insert({
          user_id: userId,
          work_email: workEmail,
          full_name: user.email || '', // Placeholder, will be updated later
          company_name: '', // Placeholder
          company_website: '', // Placeholder
          company_domain: '', // Placeholder
          company_size: '1-10', // Placeholder
          industry: '', // Placeholder
          company_location: '', // Placeholder
          job_title: '', // Placeholder
          linkedin_profile_url: '', // Placeholder
          years_of_experience: '0-2', // Placeholder
          authorization_declaration: false,
          survey_completed: false
        })
        .select('id')
        .single();

      if (createError || !newSurvey) {
        console.error('Error creating survey response:', createError);
        return res.status(500).json({ error: 'Failed to initialize survey' });
      }

      surveyResponseId = newSurvey.id;
    }

    // Generate verification code
    const verificationCode = generateVerificationCode();
    const expiresAt = new Date(Date.now() + VERIFICATION_CODE_EXPIRY_MINUTES * 60 * 1000);

    console.log('[send-verification-code] Generated code:', verificationCode);
    console.log('[send-verification-code] Expires at:', expiresAt);

    // Update survey response with verification code
    const { error: updateError } = await supabase
      .from('recruiter_survey_responses')
      .update({
        work_email: workEmail,
        email_verification_code: verificationCode,
        email_verification_sent_at: new Date().toISOString(),
        email_verification_expires_at: expiresAt.toISOString(),
        email_verification_attempts: 0, // Reset attempts when new code is sent
        work_email_verified: false // Reset verification status
      })
      .eq('id', surveyResponseId);

    if (updateError) {
      console.error('Error updating survey with verification code:', updateError);
      return res.status(500).json({ error: 'Failed to save verification code' });
    }

    // Send verification email
    const emailResult = await sendVerificationCodeEmail({
      recipientEmail: workEmail,
      verificationCode,
      expiresInMinutes: VERIFICATION_CODE_EXPIRY_MINUTES
    });

    if (!emailResult.success) {
      console.error('Email sending failed:', emailResult.error);
      // Don't fail the request - code is saved in database
      // In development, the code is logged to console
    }

    console.log('[send-verification-code] Success - code sent');

    return res.status(200).json({
      success: true,
      message: 'Verification code sent to your email',
      expiresAt: expiresAt.toISOString(),
      expiresInMinutes: VERIFICATION_CODE_EXPIRY_MINUTES
    });
  } catch (error) {
    console.error('[send-verification-code] Error:', error);
    return res.status(500).json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
