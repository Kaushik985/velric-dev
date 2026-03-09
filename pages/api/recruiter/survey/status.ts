import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

const supabase = getPooledSupabaseClient();

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId } = req.query;

    console.log('[recruiter-survey-status] Request received');
    console.log('User ID:', userId);

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Check if user exists
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, is_recruiter, recruiter_survey_completed')
      .eq('id', userId)
      .single();

    if (userError || !user) {
      console.error('User not found:', userError);
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.is_recruiter) {
      return res.status(403).json({ error: 'User is not a recruiter' });
    }

    // Get survey response if it exists
    const { data: survey, error: surveyError } = await supabase
      .from('recruiter_survey_responses')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (surveyError && surveyError.code !== 'PGRST116') {
      console.error('Error fetching survey:', surveyError);
      return res.status(500).json({ error: 'Database error' });
    }

    // If no survey exists, return default status
    if (!survey) {
      console.log('[recruiter-survey-status] No survey found for user');
      return res.status(200).json({
        completed: false,
        surveyExists: false,
        currentStep: 1, // Start at step 1 (email verification)
        data: null
      });
    }

    // Calculate current step based on completed data
    let currentStep = 1;

    if (survey.work_email_verified) {
      currentStep = 2; // Email verified, move to basic identity
    }

    if (survey.full_name && survey.work_email_verified) {
      currentStep = 3; // Basic identity done, move to company info
    }

    if (survey.company_name && survey.company_website && survey.company_size &&
        survey.industry && survey.company_location) {
      currentStep = 4; // Company info done, move to domain verification
    }

    if (survey.domain_verification_status !== 'pending') {
      currentStep = 5; // Domain verification processed, move to credibility
    }

    if (survey.job_title && survey.linkedin_profile_url && survey.years_of_experience) {
      currentStep = 6; // Credibility info done, move to review
    }

    if (survey.survey_completed) {
      currentStep = 7; // Survey completed
    }

    console.log('[recruiter-survey-status] Survey found, completed:', survey.survey_completed);
    console.log('[recruiter-survey-status] Current step:', currentStep);

    return res.status(200).json({
      completed: survey.survey_completed || false,
      surveyExists: true,
      currentStep,
      workEmailVerified: survey.work_email_verified || false,
      domainVerified: survey.domain_verified || false,
      domainVerificationStatus: survey.domain_verification_status || 'pending',
      data: {
        workEmail: survey.work_email,
        fullName: survey.full_name,
        phone: survey.phone,
        companyName: survey.company_name,
        companyWebsite: survey.company_website,
        companyDomain: survey.company_domain,
        companySize: survey.company_size,
        industry: survey.industry,
        companyLocation: survey.company_location,
        companyLinkedinUrl: survey.company_linkedin_url,
        jobTitle: survey.job_title,
        linkedinProfileUrl: survey.linkedin_profile_url,
        yearsOfExperience: survey.years_of_experience,
        authorizationDeclaration: survey.authorization_declaration,
        completedAt: survey.completed_at
      }
    });
  } catch (error) {
    console.error('[recruiter-survey-status] Error:', error);
    return res.status(500).json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
