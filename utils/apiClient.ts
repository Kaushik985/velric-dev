/**
 * API Client Utility
 * Common API handler for all HTTP methods (GET, POST, PUT, PATCH, DELETE)
 * Automatically adds Authorization header with JWT token from localStorage
 * Handles automatic token refresh on 401 errors (5-min access token, 7-day refresh)
 * Concurrent requests during refresh share one refresh and retry with new token
 * Automatically logs out user if refresh fails (unauthorized)
 * Provides proper error handling and response parsing
 */

import { performLogout } from "./authUtils";
import { logTokenRefresh } from "@/lib/tokenMonitor";

// Single in-flight refresh: concurrent 401s await this promise and then each retries with the new token
let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

/**
 * API Response type
 */
export type ApiResponse<T = any> = {
  success: boolean;
  data?: T;
  error?: string;
  statusCode?: number;
};

/**
 * Get the authentication token from localStorage
 * Always reads fresh from localStorage on each call - never cached
 */
export function getAuthToken(): string | null {
  try {
    const token = localStorage.getItem('velric_token');
    // Also check legacy key as fallback
    const legacyToken = localStorage.getItem('velric_access_token');
    
    if (token) {
      return token;
    }
    
    // If using legacy key, log a warning (for debugging legacy issues)
    if (legacyToken) {
      console.warn('[API Client] WARNING: Using legacy velric_access_token key. Should be velric_token');
      return legacyToken;
    }
    
    return null;
  } catch (error) {
    console.error('Error getting auth token:', error);
    return null;
  }
}

/**
 * Get refresh token from localStorage
 */
function getRefreshToken(): string | null {
  try {
    if (typeof window === 'undefined') {
      return null;
    }
    return localStorage.getItem('velric_refresh_token');
  } catch (error) {
    return null;
  }
}

/**
 * Check if token is expired or about to expire (within 1 minute)
 * Returns true if token should be refreshed proactively
 * Note: Since tokens expire in 5 minutes, we refresh 1 minute before expiration
 * Exported for optional Axios instance (lib/axiosInstance.ts).
 */
export function shouldRefreshToken(): boolean {
  try {
    // Get token expiration from localStorage if stored
    const expiresAt = localStorage.getItem('velric_token_expires_at');
    if (expiresAt) {
      const expirationTime = parseInt(expiresAt, 10);
      const now = Date.now();
      const oneMinute = 60 * 1000; // 1 minute in milliseconds
      // Refresh if expired or expiring within 1 minute (for 5-minute tokens)
      return expirationTime <= (now + oneMinute);
    }
    return false;
  } catch (error) {
    return false;
  }
}

/**
 * Refresh the authentication token
 * Prevents concurrent refresh attempts which can cause "token already used" errors with Supabase
 * Exported for use by optional Axios instance (lib/axiosInstance.ts).
 */
export async function refreshToken(): Promise<string | null> {
  // If already refreshing, return the existing promise (waits for the in-flight refresh)
  if (isRefreshing && refreshPromise) {
    console.log('[API Client] Refresh already in progress, waiting for result...');
    return refreshPromise;
  }

  isRefreshing = true;
  logTokenRefresh("REFRESH_STARTED");
  refreshPromise = (async () => {
    try {
      const refreshTokenValue = getRefreshToken();

      if (!refreshTokenValue) {
        logTokenRefresh("REFRESH_FAILED", { reason: "no_refresh_token" });
        console.error('[API Client] No refresh token available');
        localStorage.removeItem('velric_token');
        localStorage.removeItem('velric_refresh_token');
        return null;
      }

      console.log('[API Client] Calling refresh API with refresh token...');
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          refresh_token: refreshTokenValue,
        }),
      });

      console.log('[API Client] Refresh API response status:', response.status);

      if (!response.ok) {
        logTokenRefresh("REFRESH_FAILED", { status: response.status });
        const errorText = await response.text().catch(() => 'Unknown error');
        console.error('[API Client] Refresh API returned non-OK status:', response.status, errorText);
        localStorage.removeItem('velric_token');
        localStorage.removeItem('velric_refresh_token');
        localStorage.removeItem('velric_token_expires_at');
        return null;
      }

      const result = await response.json();
      console.log('[API Client] Refresh API response:', { success: result.success, hasAccessToken: !!result.access_token });

      if (!result.success || !result.access_token) {
        logTokenRefresh("REFRESH_FAILED", { error: result.error });
        console.error('[API Client] Token refresh failed:', result.error);
        localStorage.removeItem('velric_token');
        localStorage.removeItem('velric_refresh_token');
        localStorage.removeItem('velric_token_expires_at');
        return null;
      }

      // Update tokens in localStorage
      localStorage.setItem('velric_token', result.access_token);
      if (result.refresh_token) {
        localStorage.setItem('velric_refresh_token', result.refresh_token);
      }

      // Store token expiration time for proactive refresh
      if (result.expires_in) {
        const expirationTime = Date.now() + (result.expires_in * 1000);
        localStorage.setItem('velric_token_expires_at', expirationTime.toString());
      }

      logTokenRefresh("REFRESH_SUCCESS", {
        newTokenExpiry: result.expires_in ? Date.now() + result.expires_in * 1000 : undefined,
      });
      console.log('[API Client] Token refreshed and stored successfully');
      return result.access_token;
    } catch (error: any) {
      logTokenRefresh("REFRESH_FAILED", { error: error?.message });
      console.error('[API Client] Exception during token refresh:', error);
      localStorage.removeItem('velric_token');
      localStorage.removeItem('velric_refresh_token');
      localStorage.removeItem('velric_token_expires_at');
      return null;
    } finally {
      // Always reset the lock when refresh completes
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Make an authenticated API request with automatic token refresh
 * Automatically adds Authorization header with Bearer token
 * Handles 401 errors by refreshing token and retrying the request
 * 
 * @param endpoint - API endpoint URL
 * @param options - Fetch options (method, body, headers, etc.)
 * @returns Parsed API response with success/error handling
 */
export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  try {
    // Check if this is a login/signup endpoint - skip token handling for these
    const isAuthEndpoint = endpoint.includes('/api/auth/login') || endpoint.includes('/api/auth/signup');
    
    // Check if already on login page
    const isLoginPage = typeof window !== 'undefined' && window.location.pathname === '/login';
    
    let token = getAuthToken();
    
    // Proactively refresh token if it's about to expire (within 1 minute for 5-min JWT)
    // Skip for login/signup endpoints
    if (!isAuthEndpoint && token && shouldRefreshToken()) {
      logTokenRefresh("PROACTIVE_REFRESH");
      console.log('[API Client] Token expiring soon, refreshing proactively...');
      const newToken = await refreshToken();
      if (newToken) {
        token = newToken;
      } else {
        // Proactive refresh failed — proceed with existing token anyway.
        // If the request gets a 401, the reactive handler below will retry refresh properly.
        console.warn('[API Client] Proactive refresh failed, proceeding with existing token...');
      }
    }
    
    // Build headers
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string> || {}),
    };
    
    // Only set Content-Type if not FormData (FormData sets its own Content-Type with boundary)
    const isFormData = options.body instanceof FormData;
    if (!isFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    
    // Add Authorization header if token exists (skip for auth endpoints)
    if (!isAuthEndpoint && token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    // Make the request
    let response = await fetch(endpoint, {
      ...options,
      headers: headers as HeadersInit,
      credentials: 'omit',
    });
    
    // For login/signup endpoints, just parse and return the response (no token refresh)
    if (isAuthEndpoint) {
      // Parse response
      let data: any;
      const contentType = response.headers.get('content-type');
      
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        const text = await response.text();
        try {
          data = JSON.parse(text);
        } catch {
          data = { message: text };
        }
      }

      // Return the response as-is (success or error from backend)
      if (!response.ok) {
        return {
          success: false,
          error: data.error || data.message || `Request failed with status ${response.status}`,
          statusCode: response.status,
          data: data,
        };
      }

      // Return success response
      // Preserve all fields from the API response
      return {
        success: true,
        ...data, // Spread all fields from the API response
        data: data.data !== undefined ? data.data : data,
        statusCode: response.status,
      };
    }
    
    // 401: try refresh as fallback. Logout only when refresh API fails to issue a new token.
    if (response.status === 401) {
      console.log('[API Client] Received 401, attempting token refresh...');

      const refreshTokenValue = getRefreshToken();
      if (!refreshTokenValue) {
        // Cannot call refresh API — treat as refresh failed, logout only in this case
        console.error('[API Client] No refresh token — refresh not possible, logging out...');
        if (!isLoginPage) performLogout(true);
        return { success: false, error: 'Session expired. Please log in again.', statusCode: 401 };
      }

      const newToken = await refreshToken();
      if (!newToken) {
        // Refresh API failed to generate new token — only case we logout
        console.error('[API Client] Refresh API failed — logging out...');
        if (!isLoginPage) performLogout(true);
        return { success: false, error: 'Session expired. Please log in again.', statusCode: 401 };
      }

      // Retry with new token; do not logout if retry still returns 401
      console.log('[API Client] Token refreshed, retrying request...');
      headers['Authorization'] = `Bearer ${newToken}`;
      response = await fetch(endpoint, {
        ...options,
        headers: headers as HeadersInit,
        credentials: 'omit',
      });
      if (response.status === 401) {
        console.warn('[API Client] Still 401 after refresh — returning error (no logout).');
        const text = await response.text().catch(() => '');
        let data: any = { message: 'Unauthorized' };
        try {
          data = text ? JSON.parse(text) : data;
        } catch {
          data = { message: text || 'Unauthorized' };
        }
        return {
          success: false,
          error: data.error || data.message || 'Unauthorized.',
          statusCode: 401,
          data: data,
        };
      }
    }

    // Parse response
    let data: any;
    const contentType = response.headers.get('content-type');
    
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
    }

    // Handle error responses (for non-auth endpoints). Never logout on 401 — only on refresh API failure.
    if (!response.ok) {
      if (response.status === 401) {
        return {
          success: false,
          error: data.error || data.message || 'Unauthorized.',
          statusCode: 401,
          data: data,
        };
      }
      return {
        success: false,
        error: data.error || data.message || `Request failed with status ${response.status}`,
        statusCode: response.status,
        data: data,
      };
    }

    // Return success response
    // Preserve all fields from the API response
    return {
      success: true,
      ...data, // Spread all fields from the API response
      data: data.data !== undefined ? data.data : data,
      statusCode: response.status,
    };
  } catch (error: any) {
    // Handle network errors
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return {
        success: false,
        error: 'Network error. Please check your connection and try again.',
        statusCode: 0,
      };
    }

    // Handle other errors
    return {
      success: false,
      error: error.message || 'An unexpected error occurred',
      statusCode: 0,
    };
  }
}

/**
 * GET request helper
 */
export async function apiGet<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  return apiRequest<T>(endpoint, {
    ...options,
    method: 'GET',
  });
}

/**
 * POST request helper
 */
export async function apiPost<T = any>(
  endpoint: string,
  data?: any,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  // Check if data is FormData - don't stringify it
  const isFormData = data instanceof FormData;
  
  return apiRequest<T>(endpoint, {
    ...options,
    method: 'POST',
    body: data ? (isFormData ? data : JSON.stringify(data)) : undefined,
  });
}

/**
 * PUT request helper
 */
export async function apiPut<T = any>(
  endpoint: string,
  data?: any,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  return apiRequest<T>(endpoint, {
    ...options,
    method: 'PUT',
    body: data ? JSON.stringify(data) : undefined,
  });
}

/**
 * PATCH request helper
 */
export async function apiPatch<T = any>(
  endpoint: string,
  data?: any,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  return apiRequest<T>(endpoint, {
    ...options,
    method: 'PATCH',
    body: data ? JSON.stringify(data) : undefined,
  });
}

/**
 * DELETE request helper
 */
export async function apiDelete<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  return apiRequest<T>(endpoint, {
    ...options,
    method: 'DELETE',
  });
}

/**
 * GET request that returns the raw Response (for blob/download endpoints).
 * Uses the same auth and token-refresh logic as apiRequest.
 * Caller should check response.ok and then response.blob() or response.json() as needed.
 */
export async function apiGetRaw(endpoint: string, options: RequestInit = {}): Promise<Response> {
  const isAuthEndpoint = endpoint.includes('/api/auth/login') || endpoint.includes('/api/auth/signup');
  const isLoginPage = typeof window !== 'undefined' && window.location.pathname === '/login';

  let token = getAuthToken();
  if (!isAuthEndpoint && token && shouldRefreshToken()) {
    const newToken = await refreshToken();
    if (newToken) token = newToken;
    else console.warn('[API Client] Proactive refresh failed in getRaw, proceeding with existing token...');
  }

  const headers: Record<string, string> = { ...(options.headers as Record<string, string> || {}) };
  if (!isAuthEndpoint && token) headers['Authorization'] = `Bearer ${token}`;

  let response = await fetch(endpoint, {
    ...options,
    method: 'GET',
    headers: headers as HeadersInit,
    credentials: 'omit',
  });

  if (response.status === 401 && !isAuthEndpoint && getRefreshToken()) {
    const newToken = await refreshToken();
    if (newToken) {
      headers['Authorization'] = `Bearer ${newToken}`;
      response = await fetch(endpoint, {
        ...options,
        method: 'GET',
        headers: headers as HeadersInit,
        credentials: 'omit',
      });
    }
  }

  return response;
}

/**
 * API client object with convenience methods
 */
export const api = {
  get: apiGet,
  post: apiPost,
  put: apiPut,
  patch: apiPatch,
  delete: apiDelete,
  request: apiRequest,
  getRaw: apiGetRaw,
};
