/**
 * Centralized authentication utilities
 * Handles logout and localStorage/cookie clearing
 */

import { deleteVelricToken } from "@/lib/cookieUtils";

/**
 * Clear all survey-related cache data from localStorage
 * This should be called when a NEW user signs up to prevent cross-user data leakage
 */
export function clearAllSurveyCacheData(): void {
  if (typeof window === 'undefined') {
    return;
  }

  // Clear all survey-related localStorage items
  localStorage.removeItem('velric_survey_draft');
  localStorage.removeItem('velric_survey_state');
  localStorage.removeItem('velric_survey_last_user_id');
  // Also clear any other mission/dashboard related cache for the previous user
  localStorage.removeItem('last_mission_submitted');
  localStorage.removeItem('velric_dashboard_cache_key');
  
  console.log('[Auth Utils] ✅ Cleared all survey cache data');
}

/**
 * Clear all localStorage data on logout (ensures no user/session data remains)
 */
function clearAllAuthData(): void {
  if (typeof window === 'undefined') {
    return;
  }
  localStorage.clear();
}

/**
 * Common logout function
 * Calls server-side logout API to clear cookies reliably, clears localStorage, and redirects
 *
 * Used for:
 * - Manual logout (when user clicks logout)
 * - Automatic logout only when the refresh API fails to issue a new token (not on 401 from other APIs)
 *
 * @param redirectToLogin - Whether to redirect to login page (default: true)
 */
export async function performLogout(redirectToLogin: boolean = true): Promise<void> {
  console.log('[Auth Utils] Performing logout...');
  
  // Clear all authentication data from localStorage
  clearAllAuthData();
  console.log('[Auth Utils] Cleared localStorage');

  // Call server-side logout API to clear cookies (most reliable method)
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
    console.log('[Auth Utils] Server-side logout completed');
  } catch (error) {
    console.error('[Auth Utils] Server logout failed, falling back to client-side:', error);
    // Fallback: try client-side cookie deletion
    deleteVelricToken();
  }

  // Redirect to login page if requested AND not already there
  if (redirectToLogin && typeof window !== 'undefined') {
    const currentPath = window.location.pathname;
    if (currentPath !== '/login') {
      console.log('[Auth Utils] Redirecting to login page...');
      // Use window.location.href for a full page reload to ensure clean state
      window.location.href = '/login';
    } else {
      console.log('[Auth Utils] Already on login page, skipping redirect');
    }
  }
}
