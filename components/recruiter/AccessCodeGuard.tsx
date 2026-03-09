import { useEffect, useState, ReactNode } from 'react';
import { useRouter } from 'next/router';

interface AccessCodeGuardProps {
    children: ReactNode;
}

/**
 * AccessCodeGuard Component
 * 
 * Protects recruiter routes by checking if the user has verified
 * their access code. If not verified, redirects to access-code page.
 * 
 * Usage:
 * <AccessCodeGuard>
 *   <RecruiterDashboardContent />
 * </AccessCodeGuard>
 */

export function AccessCodeGuard({ children }: AccessCodeGuardProps) {
    const router = useRouter();
    const [isChecking, setIsChecking] = useState(true);
    const [isVerified, setIsVerified] = useState(false);

    useEffect(() => {
        const checkVerification = async () => {
            try {
                // Get user data from localStorage
                const userDataStr = localStorage.getItem('velric_user');

                if (!userDataStr) {
                    // No user data, redirect to login
                    router.push('/login');
                    return;
                }

                const userData = JSON.parse(userDataStr);

                // Check if user is a recruiter
                const isRecruiter = Boolean(userData.isRecruiter || userData.is_recruiter);

                if (!isRecruiter) {
                    // Not a recruiter, redirect to appropriate page
                    if (userData.surveyCompleted) {
                        router.push('/user-dashboard');
                    } else {
                        router.push('/onboard/survey');
                    }
                    return;
                }

                // Check verification status from backend
                let response;
                let data;
                
                try {
                    response = await fetch(
                        `/api/recruiter/check-verification?userId=${userData.id}`,
                        {
                            // Add timeout to prevent hanging
                            signal: AbortSignal.timeout(5000), // 5 second timeout
                        }
                    );

                    if (!response.ok) {
                        console.error('Failed to check verification status:', response.status);
                        router.push('/recruiter/access-code');
                        return;
                    }

                    data = await response.json();
                } catch (fetchError: any) {
                    // Handle network errors (TypeError: fetch failed)
                    console.error('Network error checking verification:', fetchError);
                    
                    // If it's a timeout or network error, try to continue with cached data
                    // Otherwise, redirect to access code page
                    if (fetchError.name === 'AbortError' || fetchError.message?.includes('fetch failed')) {
                        console.warn('Fetch timeout/network error, redirecting to access code page');
                        router.push('/recruiter/access-code');
                        return;
                    }
                    
                    // For other errors, also redirect to be safe
                    router.push('/recruiter/access-code');
                    return;
                }

                if (!data.verified) {
                    // Not verified, redirect to access code page
                    router.push('/recruiter/access-code');
                    return;
                }

                // Access code verified! Now check if survey is completed
                const surveyResponse = await fetch(
                    `/api/recruiter/survey/status?userId=${userData.id}`
                );

                if (!surveyResponse.ok) {
                    console.error('Failed to check survey status');
                    // If we can't check survey status, allow access but log error
                    setIsVerified(true);
                    setIsChecking(false);
                    return;
                }

                const surveyData = await surveyResponse.json();

                if (!surveyData.completed) {
                    // Survey not completed, redirect to survey page
                    router.push('/recruiter/survey');
                    return;
                }

                // Both access code AND survey verified! Allow access
                setIsVerified(true);
                setIsChecking(false);

            } catch (error) {
                console.error('Error checking verification:', error);
                // On error, redirect to access code page to be safe
                router.push('/recruiter/access-code');
            }
        };

        checkVerification();
    }, [router]);

    // Show loading state while checking
    if (isChecking) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#0D0D0D] text-white">
                <div className="text-center">
                    <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-gray-300">Verifying access...</p>
                </div>
            </div>
        );
    }

    // Only render children if verified
    return isVerified ? <>{children}</> : null;
}
