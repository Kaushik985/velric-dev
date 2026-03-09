import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useSnackbar } from '@/hooks/useSnackbar';
import { setVelricToken, setVelricIsRecruiter } from '@/lib/cookieUtils';
import { api } from '@/utils/apiClient';
import { checkUserExists, getUser } from '@/lib/auth';

export default function AuthCallback() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [loading, setLoading] = useState(true);
  const { showSnackbar } = useSnackbar();
  const isProcessingRef = useRef(false);
  const processedSessionRef = useRef<string | null>(null); // Track which session email was processed

  useEffect(() => {
    const handleCallback = async () => {
      // Wait for session to load
      if (status === 'loading') {
        return;
      }

      // Handle unauthenticated state
      if (status === 'unauthenticated' || !session?.user?.email) {
        if (status === 'unauthenticated') {
          showSnackbar('Authentication failed. Please try again.', 'error');
          setLoading(false);
          setTimeout(() => router.push('/login'), 2000);
        }
        return;
      }

      // Get current session email and mode
      const currentEmail = session.user.email;
      const mode = (router.query.mode as string | undefined) || 'login';
      const sessionKey = `${currentEmail}-${mode}`;

      // Prevent duplicate calls - check if we've already processed this exact session
      if (isProcessingRef.current || processedSessionRef.current === sessionKey) {
        console.log('[Callback] Already processed this session, skipping:', sessionKey);
        return;
      }

      // Mark as processing and track this session
      isProcessingRef.current = true;
      processedSessionRef.current = sessionKey;

      try {
        if (mode === 'signup') {
          // For signup: check if user exists first
          const userExists = await checkUserExists(session.user.email!);
          
          if (userExists) {
            // User already exists, show error and redirect to login
            showSnackbar('This email is already registered. Please sign in instead.', 'error');
            setLoading(false);
            setTimeout(() => router.push('/login'), 2000);
            return;
          }
          
          // User doesn't exist, redirect to user type selection
          // The select-user-type page will get data from NextAuth session
          setLoading(false);
          router.push('/auth/select-user-type');
          return;
        } else {
          // For login: call the login API with Google OAuth tokens
          const sessionWithTokens = session as any;
          
          const loginResponse = await api.post('/api/auth/login', {
            email: session.user.email!,
            googleAccessToken: sessionWithTokens.accessToken,
            googleRefreshToken: sessionWithTokens.refreshToken,
            googleExpiresAt: sessionWithTokens.expiresAt,
          });

          // Handle login failure
          if (!loginResponse.success) {
            showSnackbar(loginResponse.error || 'Login failed. Please sign up first.', 'error');
            setLoading(false);
            setTimeout(() => router.push('/signup'), 2000);
            return;
          }

          const loginData = loginResponse.data || loginResponse;
          const user = loginData.user;

          // Store tokens
          if (loginData.access_token) {
            localStorage.setItem('velric_token', loginData.access_token);
            setVelricToken(loginData.access_token);
          }

          if (loginData.refresh_token) {
            localStorage.setItem('velric_refresh_token', loginData.refresh_token);
          }

          if (loginData.expires_in) {
            const expirationTime = Date.now() + (loginData.expires_in * 1000);
            localStorage.setItem('velric_token_expires_at', expirationTime.toString());
          }

          // Set user type cookie for middleware routing
          const isRecruiter = !!user.is_recruiter;
          setVelricIsRecruiter(isRecruiter);

          // Store user data
          const userData = {
            id: user.id,
            email: user.email,
            name: user.name,
            onboarded: user.onboarded,
            isRecruiter: isRecruiter,
            createdAt: user.created_at,
            surveyCompletedAt: user.survey_completed_at,
            surveyCompleted: user.survey_completed_at !== null,
            profileComplete: user.profile_complete,
            profile_image: user.profile_image || null,
            company_approval_status: user.company_approval_status || null,
          };
          localStorage.setItem('velric_user', JSON.stringify(userData));

          // Redirect based on login API response
          if (isRecruiter && user.company_approval_status === 'pending') {
            router.push('/pending-approval');
          } else if (isRecruiter) {
            router.push('/recruiter-dashboard');
          } else if (user.survey_completed_at !== null && user.survey_completed_at !== undefined) {
            // User has completed survey
            console.log('[Callback] User has completed survey, redirecting to dashboard. survey_completed_at:', user.survey_completed_at);
            router.push('/user-dashboard');
          } else {
            // User has NOT completed survey
            localStorage.removeItem('velric_survey_draft');
            localStorage.removeItem('velric_survey_state');
            
            const freshSurveyState = {
              currentStep: 1,
              currentStepIndex: 0,
              totalSteps: 9,
              completedSteps: [],
              surveyData: {},
              startedAt: new Date().toISOString()
            };
            localStorage.setItem('velric_survey_state', JSON.stringify(freshSurveyState));
            console.log('[Callback] User has NOT completed survey, redirecting to survey page');
            router.push('/onboard/survey');
          }
        }
      } catch (error: any) {
        console.error('[Callback] Auth error:', error);
        showSnackbar(error.message || 'Authentication failed. Please try again.', 'error');
        setLoading(false);
        setTimeout(() => router.push(mode === 'signup' ? '/signup' : '/login'), 2000);
        // Reset processing flag on error to allow retry
        isProcessingRef.current = false;
        processedSessionRef.current = null;
      } finally {
        setLoading(false);
        // Don't reset isProcessingRef on success - keep it true to prevent re-processing
        // Only reset on error (handled in catch block)
      }
    };

    handleCallback();
    // Only depend on status and mode - session is checked inside the effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, router.query.mode]);

  if (loading || status === 'loading') {
    return (
      <div className="min-h-screen bg-[#0D0D0D] flex items-center justify-center">
        <div className="text-center">
          <LoadingSpinner />
          <p className="text-white mt-4">Signing you in...</p>
        </div>
      </div>
    );
  }

  return null;
}
