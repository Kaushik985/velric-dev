import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/router';

interface FieldState {
  value: string;
  error: string | null;
  touched: boolean;
}

interface RecruiterSurveyFormData {
  // Step 1: Email Verification
  workEmail: FieldState;
  verificationCode: FieldState;
  workEmailVerified: boolean;
  codeSent: boolean;
  codeExpiresAt: string | null;
  verificationAttempts: number;

  // Step 2: Basic Identity
  fullName: FieldState;
  phone: FieldState;

  // Step 3: Company Information
  companyName: FieldState;
  companyWebsite: FieldState;
  companySize: FieldState;
  industry: FieldState;
  companyCountry: FieldState;
  companyState: FieldState;
  companyCity: FieldState;
  companyLinkedinUrl: FieldState;

  // Step 4: Domain Verification (auto-calculated)
  domainVerified: boolean;
  domainVerificationStatus: 'pending' | 'verified' | 'failed' | 'override';
  domainMismatchReason: string | null;
  domainOverrideConfirmed: boolean;

  // Step 5: Credibility
  jobTitle: FieldState;
  linkedinProfileUrl: FieldState;
  yearsOfExperience: FieldState;
  authorizationDeclaration: boolean;

  // Meta
  currentStep: number;
  totalSteps: number;
  isSubmitting: boolean;
  submitError: string | null;
}

const LOCALSTORAGE_KEY = 'velric_recruiter_survey_draft';
const TOTAL_STEPS = 6;

const initialFormData: RecruiterSurveyFormData = {
  workEmail: { value: '', error: null, touched: false },
  verificationCode: { value: '', error: null, touched: false },
  workEmailVerified: false,
  codeSent: false,
  codeExpiresAt: null,
  verificationAttempts: 0,

  fullName: { value: '', error: null, touched: false },
  phone: { value: '', error: null, touched: false },

  companyName: { value: '', error: null, touched: false },
  companyWebsite: { value: '', error: null, touched: false },
  companySize: { value: '', error: null, touched: false },
  industry: { value: '', error: null, touched: false },
  companyCountry: { value: '', error: null, touched: false },
  companyState: { value: '', error: null, touched: false },
  companyCity: { value: '', error: null, touched: false },
  companyLinkedinUrl: { value: '', error: null, touched: false },

  domainVerified: false,
  domainVerificationStatus: 'pending',
  domainMismatchReason: null,
  domainOverrideConfirmed: false,

  jobTitle: { value: '', error: null, touched: false },
  linkedinProfileUrl: { value: '', error: null, touched: false },
  yearsOfExperience: { value: '', error: null, touched: false },
  authorizationDeclaration: false,

  currentStep: 1,
  totalSteps: TOTAL_STEPS,
  isSubmitting: false,
  submitError: null
};

export function useRecruiterSurveyForm() {
  const router = useRouter();
  const [formData, setFormData] = useState<RecruiterSurveyFormData>(initialFormData);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LOCALSTORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setFormData(prev => ({ ...prev, ...parsed, isSubmitting: false }));
      }
    } catch (error) {
      console.error('Failed to load survey draft:', error);
    }
  }, []);

  // Auto-save to localStorage (debounced)
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      try {
        localStorage.setItem(LOCALSTORAGE_KEY, JSON.stringify(formData));
      } catch (error) {
        console.error('Failed to save survey draft:', error);
      }
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [formData]);

  // Update form data
  const updateFormData = useCallback((updates: Partial<RecruiterSurveyFormData>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  }, []);

  // Update a specific field
  const updateField = useCallback((field: keyof RecruiterSurveyFormData, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: typeof prev[field] === 'object' && prev[field] !== null && 'value' in prev[field]
        ? { ...(prev[field] as FieldState), value, touched: true }
        : value
    }));
  }, []);

  // Send verification code
  const sendVerificationCode = useCallback(async () => {
    try {
      const userData = JSON.parse(localStorage.getItem('velric_user') || '{}');
      const userId = userData.id;

      if (!userId) {
        throw new Error('User not found');
      }

      const response = await fetch('/api/recruiter/survey/send-verification-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          workEmail: formData.workEmail.value
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to send verification code');
      }

      updateFormData({
        codeSent: true,
        codeExpiresAt: data.expiresAt,
        verificationAttempts: 0
      });

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send code'
      };
    }
  }, [formData.workEmail.value, updateFormData]);

  // Verify email code
  const verifyEmailCode = useCallback(async () => {
    try {
      const userData = JSON.parse(localStorage.getItem('velric_user') || '{}');
      const userId = userData.id;

      if (!userId) {
        throw new Error('User not found');
      }

      const response = await fetch('/api/recruiter/survey/verify-email-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          workEmail: formData.workEmail.value,
          code: formData.verificationCode.value
        })
      });

      const data = await response.json();

      if (!response.ok) {
        updateFormData({
          verificationAttempts: formData.verificationAttempts + 1
        });
        throw new Error(data.error || 'Invalid verification code');
      }

      if (data.verified) {
        updateFormData({
          workEmailVerified: true,
          verificationCode: { value: '', error: null, touched: false }
        });
        return { success: true, verified: true };
      }

      return { success: false, verified: false, error: 'Verification failed' };
    } catch (error) {
      return {
        success: false,
        verified: false,
        error: error instanceof Error ? error.message : 'Failed to verify code'
      };
    }
  }, [formData.workEmail.value, formData.verificationCode.value, formData.verificationAttempts, updateFormData]);

  // Navigate to next step
  const nextStep = useCallback(() => {
    if (formData.currentStep < TOTAL_STEPS) {
      updateFormData({ currentStep: formData.currentStep + 1 });
    }
  }, [formData.currentStep, updateFormData]);

  // Navigate to previous step
  const prevStep = useCallback(() => {
    if (formData.currentStep > 1) {
      updateFormData({ currentStep: formData.currentStep - 1 });
    }
  }, [formData.currentStep, updateFormData]);

  // Check if can proceed to next step
  const canProceed = useCallback((step?: number): boolean => {
    const checkStep = step || formData.currentStep;

    switch (checkStep) {
      case 1: // Email verification
        return formData.workEmailVerified;
      case 2: // Basic identity
        return Boolean(formData.fullName.value);
      case 3: // Company info
        return Boolean(
          formData.companyName.value &&
          formData.companyWebsite.value &&
          formData.companySize.value &&
          formData.industry.value &&
          formData.companyCountry.value &&
          formData.companyState.value &&
          formData.companyCity.value
        );
      case 4: // Domain verification
        return formData.domainVerificationStatus !== 'pending';
      case 5: // Credibility
        return Boolean(
          formData.jobTitle.value &&
          formData.linkedinProfileUrl.value &&
          formData.yearsOfExperience.value &&
          formData.authorizationDeclaration
        );
      case 6: // Review
        return true;
      default:
        return false;
    }
  }, [formData]);

  // Submit survey
  const submitSurvey = useCallback(async () => {
    try {
      updateFormData({ isSubmitting: true, submitError: null });

      const userData = JSON.parse(localStorage.getItem('velric_user') || '{}');
      const userId = userData.id;

      if (!userId) {
        throw new Error('User not found');
      }

      const response = await fetch('/api/recruiter/survey/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          workEmail: formData.workEmail.value,
          fullName: formData.fullName.value,
          phone: formData.phone.value || null,
          companyName: formData.companyName.value,
          companyWebsite: formData.companyWebsite.value,
          companySize: formData.companySize.value,
          industry: formData.industry.value,
          companyCountry: formData.companyCountry.value,
          companyState: formData.companyState.value,
          companyCity: formData.companyCity.value,
          companyLinkedinUrl: formData.companyLinkedinUrl.value || null,
          jobTitle: formData.jobTitle.value,
          linkedinProfileUrl: formData.linkedinProfileUrl.value,
          yearsOfExperience: formData.yearsOfExperience.value,
          authorizationDeclaration: formData.authorizationDeclaration,
          surveyCompleted: true
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to submit survey');
      }

      // Clear localStorage
      localStorage.removeItem(LOCALSTORAGE_KEY);

      // Update user data in localStorage
      const updatedUser = { ...userData, recruiter_survey_completed: true };
      localStorage.setItem('velric_user', JSON.stringify(updatedUser));

      // Redirect to dashboard
      router.push(data.redirectUrl || '/recruiter-dashboard');

      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to submit survey';
      updateFormData({
        isSubmitting: false,
        submitError: errorMessage
      });
      return { success: false, error: errorMessage };
    }
  }, [formData, router, updateFormData]);

  // Save progress (partial submission)
  const saveProgress = useCallback(async () => {
    try {
      const userData = JSON.parse(localStorage.getItem('velric_user') || '{}');
      const userId = userData.id;

      if (!userId) return;

      await fetch('/api/recruiter/survey/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          workEmail: formData.workEmail.value,
          fullName: formData.fullName.value,
          phone: formData.phone.value || null,
          companyName: formData.companyName.value,
          companyWebsite: formData.companyWebsite.value,
          companySize: formData.companySize.value,
          industry: formData.industry.value,
          companyCountry: formData.companyCountry.value,
          companyState: formData.companyState.value,
          companyCity: formData.companyCity.value,
          companyLinkedinUrl: formData.companyLinkedinUrl.value || null,
          jobTitle: formData.jobTitle.value,
          linkedinProfileUrl: formData.linkedinProfileUrl.value,
          yearsOfExperience: formData.yearsOfExperience.value,
          authorizationDeclaration: formData.authorizationDeclaration,
          surveyCompleted: false
        })
      });
    } catch (error) {
      console.error('Failed to save progress:', error);
    }
  }, [formData]);

  return {
    formData,
    updateFormData,
    updateField,
    sendVerificationCode,
    verifyEmailCode,
    nextStep,
    prevStep,
    canProceed,
    submitSurvey,
    saveProgress,
    currentStep: formData.currentStep,
    totalSteps: formData.totalSteps,
    isSubmitting: formData.isSubmitting,
    submitError: formData.submitError
  };
}
