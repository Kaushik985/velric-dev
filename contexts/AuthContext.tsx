import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, AuthContextType, LoginData, SignupData, SignupResponse } from '../types/auth';
import { supabase } from '@/lib/supabaseClient';
import { setVelricToken, deleteVelricToken } from '@/lib/cookieUtils';
import { performLogout, clearAllSurveyCacheData } from '@/utils/authUtils';
import { api } from '@/utils/apiClient';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
  const [isSnackbarVisible, setIsSnackbarVisible] = useState(false);

  // Check for existing user on mount and sync with authenticated user from API
  useEffect(() => {
    const checkAuth = async () => {
      setIsLoading(true);
      try {
        // Skip API call if on auth pages, dashboard pages, or no token
        const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
        const isAuthPage = currentPath === '/login' || 
                          currentPath === '/signup' || 
                          currentPath.startsWith('/auth/') ||
                          currentPath === '/onboard/survey';
        
        const isDashboardPage = currentPath === '/user-dashboard' || 
                               currentPath === '/recruiter-dashboard' ||
                               currentPath.startsWith('/recruiter/');
        
        const hasToken = typeof window !== 'undefined' && localStorage.getItem('velric_token');
        
        // 1) Read any existing user from localStorage (for fast initial render)
        const userData = typeof window !== 'undefined'
          ? localStorage.getItem('velric_user')
          : null;

        console.log('[AuthContext] Initial check - hasToken:', hasToken, 'userData exists:', !!userData, 'isAuthPage:', isAuthPage, 'isDashboardPage:', isDashboardPage);

        let localUser: User | null = null;
        if (userData) {
          try {
            localUser = JSON.parse(userData);
            console.log('[AuthContext] Loaded user from localStorage:', localUser.id);
            setUser(localUser);
          } catch (parseError) {
            console.error('Error parsing velric_user from localStorage:', parseError);
            localStorage.removeItem('velric_user');
          }
        }

        // Skip API call if on auth pages, dashboard pages, or no token exists
        // Dashboard pages will make their own API calls to get tour_completed and other data
        if (isAuthPage || isDashboardPage || !hasToken) {
          // Just use localStorage if available, skip API call
          console.log('[AuthContext] Skipping /api/user call:', { isAuthPage, isDashboardPage, hasToken });
          setIsLoading(false);
          return;
        }

        // 2) Fetch authenticated user from API (source of truth, uses token)
        console.log('[AuthContext] Making /api/user call to verify/refresh user data');
        try {
          const response = await api.get('/api/user');
          if (response.success && response.data?.user) {
            const apiUser = response.data.user;

            const authenticatedUser: User = {
              id: apiUser.id,
              email: apiUser.email,
              name: apiUser.name,
              onboarded: apiUser.onboarded,
              isRecruiter: Boolean(apiUser.is_recruiter),
              createdAt: apiUser.created_at,
              surveyCompletedAt: apiUser.survey_completed_at,
              surveyCompleted: apiUser.survey_completed_at !== null,
              profileComplete: apiUser.profile_complete,
              company_approval_status: apiUser.company_approval_status ?? null,
            };

            // 3) If localStorage user has different ID, sync it
            if (!localUser || localUser.id !== authenticatedUser.id) {
              try {
                localStorage.setItem('velric_user', JSON.stringify(authenticatedUser));
              } catch (storageError) {
                console.error('Error syncing velric_user to localStorage:', storageError);
              }
            }

            // 4) Use authenticated user from API as the final source of truth
            setUser(authenticatedUser);
          }
        } catch (apiError) {
          // If /api/user fails (e.g. not logged in), we just keep localStorage user (if any)
          // and let protected routes handle redirects.
          // Avoid spamming errors here; log at debug level.
          console.warn('[AuthContext] Failed to fetch /api/user, using localStorage only');
        }
      } catch (error) {
        console.error('Error checking auth:', error);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('velric_user');
        }
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  const login = async (data: LoginData): Promise<User | null> => {
    setIsLoading(true);
    setIsSnackbarVisible(false);
    setSnackbarMessage(null);
    
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
        }),
      });

      // Handle network errors or non-OK responses
      if (!response.ok) {
        let errorMessage = 'Network error occurred';
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || `Login failed (${response.status})`;
        } catch (parseError) {
          // If JSON parsing fails, use status-based message
          if (response.status === 401) {
            errorMessage = 'Invalid email or password';
          } else if (response.status === 500) {
            errorMessage = 'Server error. Please try again later';
          } else {
            errorMessage = `Login failed (${response.status})`;
          }
        }
        setSnackbarMessage(errorMessage);
        setIsSnackbarVisible(true);
        return null; // Return null instead of throwing
      }

      const result = await response.json();

      // Handle API-level errors
      if (!result.success) {
        const errorMessage = result.error || 'Login failed. Please try again.';
        setSnackbarMessage(errorMessage);
        setIsSnackbarVisible(true);
        return null; // Return null instead of throwing
      }

      // Map backend response (is_recruiter) to frontend (isRecruiter)
      const authenticatedUser: User = {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        onboarded: result.user.onboarded,
        isRecruiter: Boolean(result.user.is_recruiter), // Use is_recruiter from backend
        createdAt: result.user.created_at,
        surveyCompletedAt: result.user.survey_completed_at,
        surveyCompleted: result.user.survey_completed_at !== null, // Set based on timestamp
        profileComplete: result.user.profile_complete,
      };

      // 🔴 CRITICAL FIX: Clear OLD TOKENS IMMEDIATELY before storing new ones
      // This prevents using stale tokens from a previously logged-in user
      localStorage.removeItem('velric_token');
      localStorage.removeItem('velric_refresh_token');
      localStorage.removeItem('velric_token_expires_at');
      localStorage.removeItem('velric_access_token'); // Legacy key
      
      // 🔴 CRITICAL FIX: Clear stale data when logging in with different user
      const previousUserId = typeof window !== 'undefined' 
        ? JSON.parse(localStorage.getItem('velric_user') || '{}')?.id 
        : null;

      if (previousUserId && previousUserId !== authenticatedUser.id) {
        console.warn('[AuthContext] User switched in LOGIN, clearing ALL stale user data', {
          previousUserId,
          newUserId: authenticatedUser.id
        });
        // Use centralized survey cache clearing utility
        clearAllSurveyCacheData();
      }

      // Store user and tokens
      localStorage.setItem('velric_user', JSON.stringify(authenticatedUser));
      localStorage.setItem('velric_survey_last_user_id', authenticatedUser.id);
      
      // Store access_token in localStorage and set as cookie (using correct key)
      if (result.access_token) {
        localStorage.setItem('velric_token', result.access_token);
        setVelricToken(result.access_token); // Set cookie
        console.log('[AuthContext] ✅ Stored new velric_token for user:', authenticatedUser.id);
      }
      
      if (result.refresh_token) {
        localStorage.setItem('velric_refresh_token', result.refresh_token);
      }

      // Store token expiration time for proactive refresh
      if (result.expires_in) {
        const expirationTime = Date.now() + (result.expires_in * 1000);
        localStorage.setItem('velric_token_expires_at', expirationTime.toString());
      }
      
      setUser(authenticatedUser);
      return authenticatedUser;
    } catch (error: any) {
      // Handle unexpected errors (network failures, etc.)
      console.error('Login error:', error);
      const errorMessage = error.message || 'An unexpected error occurred. Please try again.';
      setSnackbarMessage(errorMessage);
      setIsSnackbarVisible(true);
      return null; // Return null instead of throwing
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (data: SignupData): Promise<SignupResponse> => {
    setIsLoading(true);
    try {
      // Call the signup API endpoint
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          password: data.password,
          isRecruiter: data.isRecruiter,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        // Throw error with the API error message
        const errorMessage = result.error || 'Signup failed';
        throw errorMessage;
      }

      // Map API response to User type (same structure as login)
      // Use is_recruiter from backend response
      const user: User = {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        onboarded: result.user.onboarded,
        isRecruiter: Boolean(result.user.is_recruiter), // Use is_recruiter from backend
        createdAt: result.user.created_at,
        surveyCompletedAt: result.user.survey_completed_at,
        surveyCompleted: result.user.survey_completed_at !== null, // Set based on timestamp
        profileComplete: result.user.profile_complete,
      };

      // 🔴 CRITICAL FIX: Clear OLD TOKENS IMMEDIATELY before storing new ones
      // This prevents using stale tokens from a previously logged-in user
      localStorage.removeItem('velric_token');
      localStorage.removeItem('velric_refresh_token');
      localStorage.removeItem('velric_token_expires_at');
      localStorage.removeItem('velric_access_token'); // Legacy key
      
      // 🔴 CRITICAL FIX: Clear ALL stale data when signing up with different user
      const previousUserId = typeof window !== 'undefined' 
        ? JSON.parse(localStorage.getItem('velric_user') || '{}')?.id 
        : null;

      if (previousUserId && previousUserId !== user.id) {
        console.warn('[AuthContext] Different user in SIGNUP, clearing ALL stale user data', {
          previousUserId,
          newUserId: user.id
        });
        // Use centralized survey cache clearing utility
        clearAllSurveyCacheData();
      } else {
        // Even for first-time signup, always clear survey cache to be safe
        clearAllSurveyCacheData();
      }

      // Store user and tokens
      localStorage.setItem('velric_user', JSON.stringify(user));
      localStorage.setItem('velric_survey_last_user_id', user.id);
      
      // Store access_token in localStorage and set as cookie (using correct key)
      if (result.access_token) {
        localStorage.setItem('velric_token', result.access_token);
        setVelricToken(result.access_token); // Set cookie
        console.log('[AuthContext] ✅ Stored new velric_token for user:', user.id);
      }
      
      if (result.refresh_token) {
        localStorage.setItem('velric_refresh_token', result.refresh_token);
      }

      // Store token expiration time for proactive refresh
      if (result.expires_in) {
        const expirationTime = Date.now() + (result.expires_in * 1000);
        localStorage.setItem('velric_token_expires_at', expirationTime.toString());
      }
      
      setUser(user);

      return {
        user,
        message: result.message,
      };
    } catch (error: any) {
      console.error('Signup error:', error);
      // Preserve the original error message if it exists
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = (): void => {
    // Use common logout function to clear localStorage and cookies
    performLogout(true);
    setUser(null);
    setIsSnackbarVisible(false);
    setSnackbarMessage(null);
  };

  const googleSignIn = async (): Promise<void> => {
    // Removed - using NextAuth directly from pages
  };

  const googleSignUp = async (): Promise<void> => {
    // Removed - using NextAuth directly from pages
  };

  const hideSnackbar = (): void => {
    setIsSnackbarVisible(false);
    setSnackbarMessage(null);
  };

  // Auto-hide snackbar after 5 seconds
  useEffect(() => {
    if (!isSnackbarVisible) return;
    const timer = setTimeout(() => {
      hideSnackbar();
    }, 5000);
    return () => clearTimeout(timer);
  }, [isSnackbarVisible]);

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    signup,
    logout,
    googleSignIn,
    googleSignUp,
    snackbarMessage,
    isSnackbarVisible,
    hideSnackbar,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {isSnackbarVisible && snackbarMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="fixed top-24 right-6 z-[60] max-w-sm rounded-2xl border border-red-500/30 bg-gradient-to-r from-[#1a0b2e]/95 via-[#16213e]/95 to-[#0f3460]/95 p-4 shadow-2xl shadow-red-900/40"
          >
            <div className="flex items-center space-x-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/20 text-red-300">
                !
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-white">{snackbarMessage}</p>
              </div>
              <button
                onClick={hideSnackbar}
                className="text-white/50 transition hover:text-white"
                aria-label="Dismiss error"
              >
                &times;
              </button>
            </div>
            <motion.div
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 5, ease: "linear" }}
              className="mt-3 h-1 rounded-full bg-gradient-to-r from-red-400 via-purple-400 to-cyan-400"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};