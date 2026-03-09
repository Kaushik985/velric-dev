import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { supabase } from '@/lib/supabaseClient';
import { api } from '@/utils/apiClient';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAuth?: boolean;
  requireOnboarded?: boolean;
  requireNotOnboarded?: boolean;
}

export function ProtectedRoute({
  children,
  requireAuth = true,
  requireOnboarded = false,
  requireNotOnboarded = false
}: ProtectedRouteProps) {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    const checkTimer = setTimeout(() => {
      const checkAccess = async () => {
        try {
          const currentPath = router.pathname;

          // Get user data from storage
          const userDataStr = localStorage.getItem('velric_user');

          // If auth is required but no user data exists
          if (requireAuth && !userDataStr) {
            router.replace('/signup');
            return;
          }

          // If no auth required, allow access
          if (!requireAuth) {
            setIsAuthorized(true);
            setIsChecking(false);
            return;
          }

          // Parse user data
          const userData = JSON.parse(userDataStr!);

          // ✅ SURVEY ACCESS - Allow access to survey page for both new and existing surveys (for editing)
          if (currentPath === '/onboard/survey') {
            // Prevent recruiters from accessing survey page
            const isRecruiter = Boolean(userData.isRecruiter || userData.is_recruiter);
            if (isRecruiter) {
              router.replace('/recruiter-dashboard');
              return;
            }
            setIsAuthorized(true);
            setIsChecking(false);
            return;
          }

          // Check onboarding requirements for other routes
          if (requireOnboarded) {
            // Use API endpoint for consistency
            try {
              const response = await api.get(`/api/survey`);
              
              if (!response.success || !response.data?.surveyData) {
                router.replace('/onboard/survey');
                return;
              }
            } catch (error) {
              console.error('[ProtectedRoute] Error checking survey for requireOnboarded:', error);
              router.replace('/onboard/survey');
              return;
            }
          }

          if (requireNotOnboarded) {
            const { data: surveyResponse } = await supabase
              .from("survey_responses")
              .select("id")
              .eq("user_id", userData.id)
              .maybeSingle();

            if (surveyResponse) {
              router.replace('/user-dashboard');
              return;
            }
          }

          // All checks passed
          setIsAuthorized(true);
          setIsChecking(false);

        } catch (error) {
          console.error('Route protection error:', error);
          router.replace('/signup');
        }
      };

      checkAccess();
    }, 100);
    
    return () => clearTimeout(checkTimer);
  }, [router, requireAuth, requireOnboarded, requireNotOnboarded]);

  // Show loading while checking
  if (isChecking) {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-white"
        style={{
          background: 'linear-gradient(135deg, #1a0b2e 0%, #16213e 50%, #0f3460 100%)'
        }}
      >
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-white/80">Verifying access...</p>
        </div>
      </div>
    );
  }

  // Only render children if authorized
  return isAuthorized ? <>{children}</> : null;
}

// ✅ Survey Route Guard - Allow access for both new and existing surveys (for editing)
export function ProtectedSurveyRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);
  const [shouldRender, setShouldRender] = useState(false);
  
  useEffect(() => {
    const checkSurveyStatus = async () => {
      try {
        const userDataStr = localStorage.getItem('velric_user');
        if (!userDataStr) {
          router.replace('/signup');
          return;
        }

        const userData = JSON.parse(userDataStr);
        if (!userData.id) {
          router.replace('/signup');
          return;
        }

        // Prevent recruiters from accessing survey page
        const isRecruiter = Boolean(userData.isRecruiter || userData.is_recruiter);
        if (isRecruiter) {
          router.replace('/recruiter-dashboard');
          return;
        }

        // Allow access to survey page for both new and existing surveys
        // The survey page will handle loading existing data if available
        setShouldRender(true);
        setIsChecking(false);
        
      } catch (error) {
        console.error('Error in ProtectedSurveyRoute:', error);
        router.replace('/signup');
      }
    };

    const checkTimer = setTimeout(() => {
      checkSurveyStatus();
    }, 100);
    
    return () => clearTimeout(checkTimer);
  }, [router]);
  
  if (isChecking) {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-white"
        style={{
          background: 'linear-gradient(135deg, #1a0b2e 0%, #16213e 50%, #0f3460 100%)'
        }}
      >
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-white/80">Checking survey status...</p>
        </div>
      </div>
    );
  }
  
  return shouldRender ? <>{children}</> : null;
}

// ✅ Dashboard Route Guard - Simplified
export function ProtectedDashboardRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);
  const [shouldRender, setShouldRender] = useState(false);
  
  useEffect(() => {
    const checkDashboardAccess = async () => {
      try {
        const userDataStr = localStorage.getItem('velric_user');
        if (!userDataStr) {
          router.replace('/signup');
          return;
        }

        const userData = JSON.parse(userDataStr);
        const currentPath = router.pathname;
        const isRecruiter = Boolean(userData.isRecruiter || userData.is_recruiter);
        const isRecruiterRoute = currentPath.startsWith('/recruiter');
        
        // If recruiter has pending approval, redirect to pending-approval page
        if (isRecruiter && userData.company_approval_status === 'pending' && currentPath !== '/pending-approval') {
          router.replace('/pending-approval');
          return;
        }

        // If accessing recruiter routes, must be a recruiter
        if (isRecruiterRoute && !isRecruiter) {
          // Check survey_completed_at first (from localStorage, set during login)
          if (userData.surveyCompletedAt !== null && userData.surveyCompletedAt !== undefined) {
            router.replace('/user-dashboard');
            return;
          }
          
          // Fallback: Check survey_responses table
          const { data: surveyResponse } = await supabase
            .from("survey_responses")
            .select("id")
            .eq("user_id", userData.id)
            .maybeSingle();
          
          if (surveyResponse) {
            router.replace('/user-dashboard');
          } else {
            router.replace('/onboard/survey');
          }
          return;
        }
        
        // If user is a recruiter accessing recruiter routes, allow access
        if (isRecruiter && isRecruiterRoute) {
          setShouldRender(true);
          setIsChecking(false);
          return;
        }
        
        // For professionals, check if user has completed survey
        if (!isRecruiter) {
          // First check survey_completed_at from localStorage (set during login)
          // If survey_completed_at is available, user has completed survey - don't redirect to survey
          if (userData.surveyCompletedAt !== null && userData.surveyCompletedAt !== undefined) {
            console.log('[ProtectedDashboardRoute] User has completed survey (survey_completed_at exists), allowing dashboard access');
            setShouldRender(true);
            setIsChecking(false);
            return;
          }

          // ALSO CHECK: survey_completed_at from backend (in case surveyCompletedAt key doesn't match)
          if (userData.survey_completed_at !== null && userData.survey_completed_at !== undefined) {
            console.log('[ProtectedDashboardRoute] User has completed survey (survey_completed_at from backend exists), allowing dashboard access');
            // If backend says survey is completed, trust it and allow dashboard access
            // The survey endpoint will return null if no data exists, but that's a database edge case
            // that doesn't necessarily mean the user should be blocked
            setShouldRender(true);
            setIsChecking(false);
            return;
          }

          // Fallback: Use API endpoint to check survey data
          try {
            const response = await api.get(`/api/survey`);
            
            // Check if survey exists (API returns success: true with surveyData that can be null)
            if (!response.success || !response.data?.surveyData) {
              console.log('[ProtectedDashboardRoute] No survey found for user:', userData.id);
              router.replace('/onboard/survey');
              return;
            }

            console.log('[ProtectedDashboardRoute] Survey found, allowing dashboard access');
            setShouldRender(true);
            setIsChecking(false);
            return;
          } catch (error) {
            console.error('[ProtectedDashboardRoute] Error checking survey:', error);
            // On error, allow access but log it (graceful degradation)
            setShouldRender(true);
            setIsChecking(false);
            return;
          }
        }
        
        // If recruiter trying to access user-dashboard, redirect to recruiter dashboard
        if (isRecruiter && currentPath === '/user-dashboard') {
          router.replace('/recruiter-dashboard');
          return;
        }
        
        setShouldRender(true);
        setIsChecking(false);
        
      } catch (error) {
        console.error('Error in ProtectedDashboardRoute:', error);
        router.replace('/signup');
      }
    };

    const checkTimer = setTimeout(() => {
      checkDashboardAccess();
    }, 100);
    
    return () => clearTimeout(checkTimer);
  }, [router]);
  
  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0D0D0D] text-white">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-white/80">Verifying dashboard access...</p>
        </div>
      </div>
    );
  }
  
  return shouldRender ? <>{children}</> : null;
}