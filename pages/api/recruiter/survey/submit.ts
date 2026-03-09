import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledAnonClient } from '@/lib/pooledAnonClient';
import { cacheInvalidation } from '@/lib/cache';
import { verifyEmailDomain, extractUrlDomain } from '../../../../utils/domainVerification';
import { generateCompanyCode } from '../../../../utils/companyCodeUtils';
import {
  validateSurveyData,
  hasValidationErrors,
  type SurveyData
} from '../../../../utils/recruiterSurveyValidation';

const supabase = getPooledAnonClient();

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST' && req.method !== 'PUT') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      userId,
      workEmail,
      fullName,
      phone,
      companyName,
      companyWebsite,
      companySize,
      industry,
      companyCountry,
      companyState,
      companyCity,
      companyLinkedinUrl,
      jobTitle,
      linkedinProfileUrl,
      yearsOfExperience,
      authorizationDeclaration,
      surveyCompleted
    } = req.body;

    console.log('[recruiter-survey-submit] Request received');
    console.log('User ID:', userId);
    console.log('Survey Completed:', surveyCompleted);

    // Validate required field
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Check if user exists and is a recruiter
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, is_recruiter')
      .eq('id', userId)
      .single();

    if (userError || !user) {
      console.error('User not found:', userError);
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.is_recruiter) {
      return res.status(403).json({ error: 'User is not a recruiter' });
    }

    // Variable to store email verification status
    let emailVerified = false;

    // If this is a final submission (surveyCompleted = true), validate all fields
    if (surveyCompleted) {
      const surveyData: SurveyData = {
        workEmail,
        workEmailVerified: true, // Will be verified in database
        fullName,
        phone,
        companyName,
        companyWebsite,
        companySize,
        industry,
        companyLocation: `${companyCity}, ${companyState}, ${companyCountry}`,
        companyLinkedinUrl,
        jobTitle,
        linkedinProfileUrl,
        yearsOfExperience,
        authorizationDeclaration
      };

      const validationErrors = validateSurveyData(surveyData);

      if (hasValidationErrors(validationErrors)) {
        console.error('Validation errors:', validationErrors);
        return res.status(400).json({
          error: 'Validation failed',
          validationErrors
        });
      }

      // Check if email is verified
      const { data: survey, error: surveyError } = await supabase
        .from('recruiter_survey_responses')
        .select('work_email_verified')
        .eq('user_id', userId)
        .single();

      if (surveyError || !survey) {
        return res.status(400).json({
          error: 'Survey not found. Please start from the beginning.'
        });
      }

      if (!survey.work_email_verified) {
        return res.status(400).json({
          error: 'Work email must be verified before submitting survey'
        });
      }

      // Store verification status for later use
      emailVerified = survey.work_email_verified;
    }

    // Perform domain verification if company website is provided
    let domainVerificationResult = null;
    if (workEmail && companyWebsite) {
      domainVerificationResult = verifyEmailDomain(workEmail, companyWebsite);
      console.log('[recruiter-survey-submit] Domain verification:', domainVerificationResult);
    }

    // Extract company domain from website
    let companyDomain = '';
    if (companyWebsite) {
      try {
        companyDomain = extractUrlDomain(companyWebsite).replace(/^www\./, '');
      } catch (error) {
        console.error('Error extracting domain:', error);
      }
    }

    // Prepare update data
    const updateData: any = {
      updated_at: new Date().toISOString()
    };

    // Add fields if provided
    if (workEmail !== undefined) updateData.work_email = workEmail;
    if (fullName !== undefined) updateData.full_name = fullName;
    if (phone !== undefined) updateData.phone = phone || null;
    if (companyName !== undefined) updateData.company_name = companyName;
    if (companyWebsite !== undefined) updateData.company_website = companyWebsite;
    if (companyDomain) updateData.company_domain = companyDomain;
    if (companySize !== undefined) updateData.company_size = companySize;
    if (industry !== undefined) updateData.industry = industry;
    if (companyCountry !== undefined || companyState !== undefined || companyCity !== undefined) {
      // Build comma-separated location, filtering out empty values
      const locationParts = [companyCity, companyState, companyCountry].filter(Boolean);
      updateData.company_location = locationParts.join(', ');
    }
    if (companyLinkedinUrl !== undefined) updateData.company_linkedin_url = companyLinkedinUrl || null;
    if (jobTitle !== undefined) updateData.job_title = jobTitle;
    if (linkedinProfileUrl !== undefined) updateData.linkedin_profile_url = linkedinProfileUrl;
    if (yearsOfExperience !== undefined) updateData.years_of_experience = yearsOfExperience;
    if (authorizationDeclaration !== undefined) updateData.authorization_declaration = authorizationDeclaration;

    // Add domain verification results
    if (domainVerificationResult) {
      updateData.domain_verified = domainVerificationResult.verified;
      updateData.domain_verification_status = domainVerificationResult.status;
      updateData.domain_mismatch_reason = domainVerificationResult.reason || null;
    }

    // If completing survey, mark as completed
    if (surveyCompleted) {
      updateData.survey_completed = true;
      updateData.completed_at = new Date().toISOString();
    }

    // Update or insert survey response
    const { data: existingSurvey } = await supabase
      .from('recruiter_survey_responses')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    let surveyId: string;

    if (existingSurvey) {
      // Update existing survey
      const { data: updated, error: updateError } = await supabase
        .from('recruiter_survey_responses')
        .update(updateData)
        .eq('user_id', userId)
        .select('id')
        .single();

      if (updateError) {
        console.error('Error updating survey:', updateError);
        return res.status(500).json({ error: 'Failed to update survey' });
      }

      surveyId = updated.id;
    } else {
      // Create new survey
      const { data: created, error: createError } = await supabase
        .from('recruiter_survey_responses')
        .insert({
          user_id: userId,
          ...updateData
        })
        .select('id')
        .single();

      if (createError) {
        console.error('Error creating survey:', createError);
        return res.status(500).json({ error: 'Failed to create survey' });
      }

      surveyId = created.id;
    }

    // If survey is completed, update user record (and sync company/name so GET /api/user returns them)
    let generatedCompanyCode = '';
    if (surveyCompleted) {
      const userUpdate: Record<string, unknown> = {
        work_email: workEmail,
        work_email_verified: emailVerified,
        recruiter_survey_completed: true,
        recruiter_survey_completed_at: new Date().toISOString()
      };
      if (companyName?.trim()) userUpdate.company = companyName.trim();
      if (fullName?.trim()) userUpdate.name = fullName.trim();
      if (linkedinProfileUrl?.trim()) userUpdate.linkedin_url = linkedinProfileUrl.trim();
      
      // Generate a unique company code for this recruiter
      let companyCode = '';
      let isUnique = false;
      let attempts = 0;
      const maxAttempts = 10;
      
      while (!isUnique && attempts < maxAttempts) {
        companyCode = generateCompanyCode();
        
        // Check if this code already exists
        const { data: existingCode } = await supabase
          .from('users')
          .select('id')
          .eq('company_code', companyCode)
          .maybeSingle();
        
        if (!existingCode) {
          isUnique = true;
        }
        attempts++;
      }
      
      if (isUnique && companyCode) {
        userUpdate.company_code = companyCode;
        userUpdate.company_role = 'creator'; // Recruiter creating company is the creator
        generatedCompanyCode = companyCode;
        console.log('[recruiter-survey-submit] Generated company code:', companyCode);
      } else {
        console.warn('[recruiter-survey-submit] Failed to generate unique company code after', maxAttempts, 'attempts');
      }
      
      const { error: userUpdateError } = await supabase
        .from('users')
        .update(userUpdate)
        .eq('id', userId);

      if (userUpdateError) {
        console.error('Error updating user survey status:', userUpdateError);
        // Don't fail the request - survey is still saved
      }
    }

    console.log('[recruiter-survey-submit] Success');

    // Invalidate user cache so GET /api/user returns fresh data with merged survey fields
    cacheInvalidation.invalidateUser(userId).catch(() => {});

    return res.status(200).json({
      success: true,
      message: surveyCompleted ? 'Survey submitted successfully' : 'Survey progress saved',
      surveyId,
      domainVerification: domainVerificationResult,
      companyCode: generatedCompanyCode || undefined,
      redirectUrl: surveyCompleted ? '/recruiter-dashboard' : undefined
    });
  } catch (error) {
    console.error('[recruiter-survey-submit] Error:', error);
    return res.status(500).json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
