import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { validateVerificationCode, validateWorkEmail } from '../../../../utils/recruiterSurveyValidation';

const supabase = getPooledSupabaseClient();

const MAX_VERIFICATION_ATTEMPTS = 5;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId, workEmail, code } = req.body;

    console.log('[verify-email-code] Request received');
    console.log('User ID:', userId);
    console.log('Work Email:', workEmail);
    console.log('Code:', code);

    // Validate required fields
    if (!userId || !workEmail || !code) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Validate email format
    const emailError = validateWorkEmail(workEmail);
    if (emailError) {
      return res.status(400).json({ error: emailError });
    }

    // Validate code format
    const codeError = validateVerificationCode(code);
    if (codeError) {
      return res.status(400).json({ error: codeError });
    }

    // Get survey response
    const { data: survey, error: surveyError } = await supabase
      .from('recruiter_survey_responses')
      .select('*')
      .eq('user_id', userId)
      .eq('work_email', workEmail)
      .single();

    if (surveyError || !survey) {
      console.error('Survey not found:', surveyError);
      return res.status(404).json({
        error: 'No verification code found. Please request a new code.'
      });
    }

    // Get IP address for audit log
    const ipAddress = (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      req.socket.remoteAddress || null;

    // Check if already verified
    if (survey.work_email_verified) {
      return res.status(200).json({
        success: true,
        verified: true,
        message: 'Email already verified'
      });
    }

    // Check attempts limit
    if (survey.email_verification_attempts >= MAX_VERIFICATION_ATTEMPTS) {
      return res.status(429).json({
        error: 'Too many failed attempts. Please request a new verification code.',
        attemptsRemaining: 0
      });
    }

    // Check if code exists
    if (!survey.email_verification_code) {
      return res.status(400).json({
        error: 'No verification code found. Please request a new code.'
      });
    }

    // Check if code has expired
    if (survey.email_verification_expires_at) {
      const expiresAt = new Date(survey.email_verification_expires_at);
      if (expiresAt < new Date()) {
        return res.status(400).json({
          error: 'Verification code has expired. Please request a new code.'
        });
      }
    }

    // Verify the code
    const isCodeValid = survey.email_verification_code === code;

    // Log the attempt
    const { error: logError } = await supabase
      .from('recruiter_email_verification_attempts')
      .insert({
        survey_response_id: survey.id,
        work_email: workEmail,
        verification_code: code,
        success: isCodeValid,
        ip_address: ipAddress
      });

    if (logError) {
      console.error('Error logging verification attempt:', logError);
      // Don't fail the request
    }

    if (isCodeValid) {
      // Code is correct - mark email as verified
      const { error: updateError } = await supabase
        .from('recruiter_survey_responses')
        .update({
          work_email_verified: true,
          email_verification_attempts: survey.email_verification_attempts + 1
        })
        .eq('id', survey.id);

      if (updateError) {
        console.error('Error updating verification status:', updateError);
        return res.status(500).json({ error: 'Failed to update verification status' });
      }

      // ALSO update users table with verified work email (dual email system)
      const { error: userUpdateError } = await supabase
        .from('users')
        .update({
          work_email: workEmail,
          work_email_verified: true,
          work_email_verified_at: new Date().toISOString()
        })
        .eq('id', userId);

      if (userUpdateError) {
        console.error('Error updating user work email:', userUpdateError);
        // Don't fail the request - survey response was already updated
      }

      console.log('[verify-email-code] Success - email verified');

      return res.status(200).json({
        success: true,
        verified: true,
        message: 'Email verified successfully'
      });
    } else {
      // Code is incorrect - increment attempts
      const newAttempts = survey.email_verification_attempts + 1;
      const attemptsRemaining = Math.max(0, MAX_VERIFICATION_ATTEMPTS - newAttempts);

      const { error: updateError } = await supabase
        .from('recruiter_survey_responses')
        .update({
          email_verification_attempts: newAttempts
        })
        .eq('id', survey.id);

      if (updateError) {
        console.error('Error updating attempts:', updateError);
      }

      console.log('[verify-email-code] Failed - invalid code');
      console.log('Attempts remaining:', attemptsRemaining);

      if (attemptsRemaining === 0) {
        return res.status(400).json({
          success: false,
          verified: false,
          error: 'Invalid code. Maximum attempts reached. Please request a new code.',
          attemptsRemaining: 0
        });
      }

      return res.status(400).json({
        success: false,
        verified: false,
        error: `Invalid verification code. ${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining.`,
        attemptsRemaining
      });
    }
  } catch (error) {
    console.error('[verify-email-code] Error:', error);
    return res.status(500).json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
