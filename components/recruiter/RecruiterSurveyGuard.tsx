import { useEffect, useState, ReactNode } from 'react';
import { useRouter } from 'next/router';
import { Loader } from 'lucide-react';

interface RecruiterSurveyGuardProps {
  children: ReactNode;
}

/**
 * RecruiterSurveyGuard
 *
 * Protects the recruiter survey page by ensuring:
 * 1. User is logged in
 * 2. User is a recruiter
 * 3. User has not already completed the survey
 * 4. User has verified their access code
 */
export function RecruiterSurveyGuard({ children }: RecruiterSurveyGuardProps) {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuthorization = async () => {
      try {
        // Check if user is logged in
        const userData = JSON.parse(localStorage.getItem('velric_user') || '{}');

        if (!userData.id) {
          // Not logged in
          router.push('/login');
          return;
        }

        // Check if user is a recruiter
        if (!userData.is_recruiter) {
          // Not a recruiter, redirect to home
          router.push('/');
          return;
        }

        // Check if survey already completed
        if (userData.recruiter_survey_completed) {
          // Already completed, redirect to dashboard
          router.push('/recruiter-dashboard');
          return;
        }

        // Check if access code has been verified
        // This ensures the recruiter has gone through the access code verification step
        const hasAccessCode = userData.access_code_verified || userData.has_access_code;

        if (!hasAccessCode) {
          // Access code not verified yet, redirect to access code page
          router.push('/recruiter/access-code');
          return;
        }

        // All checks passed
        setIsAuthorized(true);
      } catch (error) {
        console.error('Authorization check failed:', error);
        router.push('/login');
      } finally {
        setIsLoading(false);
      }
    };

    checkAuthorization();
  }, [router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <div className="flex flex-col items-center space-y-4">
          <Loader className="w-12 h-12 text-cyan-400 animate-spin" />
          <p className="text-white/60">Verifying access...</p>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return <>{children}</>;
}
