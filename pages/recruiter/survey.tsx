import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { RecruiterSurveyLayout } from '../../components/recruiter/survey/RecruiterSurveyLayout';
import { ProgressBar } from '../../components/recruiter/survey/ProgressBar';
import { StepEmailVerification } from '../../components/recruiter/survey/StepEmailVerification';
import { StepBasicIdentity } from '../../components/recruiter/survey/StepBasicIdentity';
import { StepCompanyInfo } from '../../components/recruiter/survey/StepCompanyInfo';
import { StepDomainVerification } from '../../components/recruiter/survey/StepDomainVerification';
import { StepCredibility } from '../../components/recruiter/survey/StepCredibility';
import { StepReviewSubmit } from '../../components/recruiter/survey/StepReviewSubmit';
import { useRecruiterSurveyForm } from '../../hooks/useRecruiterSurveyForm';

export default function RecruiterSurvey() {
  const router = useRouter();
  const {
    formData,
    updateFormData,
    updateField,
    sendVerificationCode,
    verifyEmailCode,
    nextStep,
    prevStep,
    submitSurvey,
    currentStep,
    totalSteps,
    isSubmitting,
    submitError
  } = useRecruiterSurveyForm();

  // Check if user is logged in and is a recruiter
  useEffect(() => {
    const checkAuth = () => {
      try {
        const userData = JSON.parse(localStorage.getItem('velric_user') || '{}');

        if (!userData.id) {
          // Not logged in, redirect to login
          router.push('/login');
          return;
        }

        if (!userData.is_recruiter) {
          // Not a recruiter, redirect to home
          router.push('/');
          return;
        }

        if (userData.recruiter_survey_completed) {
          // Survey already completed, redirect to dashboard
          router.push('/recruiter-dashboard');
          return;
        }
      } catch (error) {
        console.error('Auth check error:', error);
        router.push('/login');
      }
    };

    checkAuth();
  }, [router]);

  // Handle step navigation with validation
  const handleNext = () => {
    nextStep();
  };

  const handlePrev = () => {
    prevStep();
  };

  const handleEditStep = (step: number) => {
    updateFormData({ currentStep: step });
  };

  const handleSubmit = async () => {
    await submitSurvey();
  };

  // Render current step
  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <StepEmailVerification
            formData={formData}
            updateField={updateField}
            sendVerificationCode={sendVerificationCode}
            verifyEmailCode={verifyEmailCode}
            onNext={handleNext}
          />
        );

      case 2:
        return (
          <StepBasicIdentity
            formData={formData}
            updateField={updateField}
            onNext={handleNext}
            onPrev={handlePrev}
          />
        );

      case 3:
        return (
          <StepCompanyInfo
            formData={formData}
            updateField={updateField}
            onNext={handleNext}
            onPrev={handlePrev}
          />
        );

      case 4:
        return (
          <StepDomainVerification
            formData={formData}
            updateFormData={updateFormData}
            onNext={handleNext}
            onPrev={handlePrev}
          />
        );

      case 5:
        return (
          <StepCredibility
            formData={formData}
            updateField={updateField}
            updateFormData={updateFormData}
            onNext={handleNext}
            onPrev={handlePrev}
          />
        );

      case 6:
        return (
          <StepReviewSubmit
            formData={formData}
            isSubmitting={isSubmitting}
            submitError={submitError}
            onSubmit={handleSubmit}
            onPrev={handlePrev}
            onEditStep={handleEditStep}
          />
        );

      default:
        return null;
    }
  };

  return (
    <RecruiterSurveyLayout>
      <ProgressBar currentStep={currentStep} totalSteps={totalSteps} />

      <div className="flex-1 py-12 px-6">
        {renderStep()}
      </div>
    </RecruiterSurveyLayout>
  );
}
