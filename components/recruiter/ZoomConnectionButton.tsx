import { useState, useEffect, useCallback, useRef } from "react";
import { AlertCircle, CheckCircle, LogOut, Video } from "lucide-react";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";
import { useSnackbar } from "@/hooks/useSnackbar";

interface ZoomConnectionStatus {
  connected: boolean;
  loading: boolean;
  error?: string;
}

export function ZoomConnectionButton() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { data: session, status: sessionStatus } = useSession();
  const [status, setStatus] = useState<ZoomConnectionStatus>({
    connected: false,
    loading: true,
  });
  const hasShownCallbackMessageRef = useRef(false);

  // Memoize the checkZoomStatus function to prevent recreating on every render
  const checkZoomStatus = useCallback(async (token?: string) => {
    try {
      const headers: HeadersInit = {
        "Content-Type": "application/json",
      };

      // If we have a token, add it to the Authorization header
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch("/api/recruiter/zoom/status", {
        method: "GET",
        credentials: "include", // Important: include cookies for NextAuth
        headers,
      });

      const data = await response.json();

      if (response.ok) {
        console.log("[Zoom] Status check:", data);
        setStatus({ connected: data.connected || false, loading: false });
      } else {
        console.warn("[Zoom] Status check failed:", response.status, data);
        // If unauthorized, default to not connected
        setStatus({ connected: false, loading: false });
      }
    } catch (error) {
      console.error("Error checking Zoom status:", error);
      setStatus({ connected: false, loading: false });
    }
  }, []);

  // Effect 1: Check zoom status when session is authenticated
  useEffect(() => {
    const performStatusCheck = async () => {
      let token = '';

      // Try to get Supabase token from localStorage
      const possibleKeys = [
        'sb-yzszgcnuxpkvxueivbyx-auth-token',
        'supabase.auth.token',
        'auth.token',
      ];
      
      for (const key of possibleKeys) {
        const stored = localStorage.getItem(key);
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            token = parsed.access_token || stored;
            break;
          } catch (e) {
            if (stored.startsWith('eyJ')) { // JWT token starts with eyJ
              token = stored;
              break;
            }
          }
        }
      }

      // If no token found, search all localStorage keys for JWT tokens
      if (!token) {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key) {
            const stored = localStorage.getItem(key);
            if (stored && stored.startsWith('eyJ')) {
              token = stored;
              break;
            }
          }
        }
      }

      // Perform the status check with or without token
      if (sessionStatus === "authenticated" || token) {
        checkZoomStatus(token);
      } else if (sessionStatus === "unauthenticated") {
        setStatus({ connected: false, loading: false });
      }
    };

    performStatusCheck();
  }, [sessionStatus, checkZoomStatus]);

  // Effect 2: Handle callback messages from Zoom redirect
  useEffect(() => {
    // Only process callback once
    if (hasShownCallbackMessageRef.current) {
      return;
    }

    // Check for success message from callback
    if (router.query.zoom_connected === "true") {
      hasShownCallbackMessageRef.current = true;
      showSnackbar("✅ Zoom account connected successfully!", "success");
      setStatus({ connected: true, loading: false });
      // Clean up URL
      router.replace(router.pathname, undefined, { shallow: true });
    }

    // Check for error message from callback
    if (router.query.error) {
      hasShownCallbackMessageRef.current = true;
      const message = router.query.message || "Failed to connect Zoom";
      showSnackbar(String(message), "error");
      setStatus({ connected: false, loading: false, error: String(message) });
      // Clean up URL
      router.replace(router.pathname, undefined, { shallow: true });
    }
  }, [router.query.zoom_connected, router.query.error, router, showSnackbar]);

  const handleConnectZoom = async () => {
    try {
      // Get Supabase session token from localStorage
      // Search for the auth token - it could be stored under different keys depending on Supabase config
      let token = '';
      
      // Try multiple possible storage keys
      const possibleKeys = [
        'sb-yzszgcnuxpkvxueivbyx-auth-token',
        'supabase.auth.token',
        'auth.token',
      ];
      
      for (const key of possibleKeys) {
        const stored = localStorage.getItem(key);
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            token = parsed.access_token || stored;
            console.log('[Zoom] Found token at key:', key);
            break;
          } catch (e) {
            // Maybe it's stored as plain string
            if (stored.startsWith('eyJ')) { // JWT token starts with eyJ
              token = stored;
              console.log('[Zoom] Found token as plain JWT at key:', key);
              break;
            }
          }
        }
      }

      if (!token) {
        // As last resort, check all localStorage keys for JWT tokens
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key) {
            const stored = localStorage.getItem(key);
            if (stored && stored.startsWith('eyJ')) {
              token = stored;
              console.log('[Zoom] Found JWT token in localStorage key:', key);
              break;
            }
          }
        }
      }

      if (!token) {
        console.error('[Zoom] No auth token found in localStorage');
        showSnackbar('Not authenticated. Please log in first.', 'error');
        return;
      }

      console.log('[Zoom] Using token for authorization');

      // Call initiate-auth endpoint with token in Authorization header
      const response = await fetch('/api/recruiter/zoom/initiate-auth', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to initiate Zoom connection');
      }

      const data = await response.json();
      
      // Redirect to Zoom authorization URL
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
      } else {
        throw new Error('No redirect URL received');
      }
    } catch (error) {
      console.error('[Zoom] Error starting connection:', error);
      const message = error instanceof Error ? error.message : 'Failed to start Zoom connection';
      showSnackbar(message, 'error');
    }
  };

  const handleDisconnectZoom = async () => {
    if (!confirm("Are you sure you want to disconnect your Zoom account?")) {
      return;
    }

    try {
      setStatus(prev => ({ ...prev, loading: true }));

      // Get Supabase token
      let token = '';
      const possibleKeys = [
        'sb-yzszgcnuxpkvxueivbyx-auth-token',
        'supabase.auth.token',
        'auth.token',
      ];
      
      for (const key of possibleKeys) {
        const stored = localStorage.getItem(key);
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            token = parsed.access_token || stored;
            console.log('[Zoom Disconnect] Found token at key:', key);
            break;
          } catch (e) {
            if (stored.startsWith('eyJ')) {
              token = stored;
              console.log('[Zoom Disconnect] Found token as JWT at key:', key);
              break;
            }
          }
        }
      }

      if (!token) {
        console.warn('[Zoom Disconnect] Token not found in common keys, searching all localStorage');
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key) {
            const stored = localStorage.getItem(key);
            if (stored && stored.startsWith('eyJ')) {
              token = stored;
              console.log('[Zoom Disconnect] Found JWT token in localStorage key:', key);
              break;
            }
          }
        }
      }

      console.log('[Zoom Disconnect] Token found:', !!token);
      if (token) {
        console.log('[Zoom Disconnect] Token preview:', token.substring(0, 30) + '...');
      }

      const headers: HeadersInit = {
        "Content-Type": "application/json",
      };

      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
        console.log('[Zoom Disconnect] Authorization header set');
      } else {
        console.warn('[Zoom Disconnect] No token found, will try with cookies only');
      }

      console.log('[Zoom Disconnect] Sending DELETE request with headers:', { 
        hasAuth: !!headers["Authorization"],
        hasContentType: !!headers["Content-Type"]
      });

      const response = await fetch("/api/recruiter/zoom/disconnect", {
        method: "DELETE",
        credentials: "include", // Important: include cookies for NextAuth
        headers,
      });

      console.log('[Zoom Disconnect] Response status:', response.status);

      const responseBody = await response.json();
      console.log('[Zoom Disconnect] Response body:', responseBody);

      if (!response.ok) {
        console.log('[Zoom Disconnect] Response not OK, throwing error');
        throw new Error(responseBody.error || "Failed to disconnect Zoom");
      }

      showSnackbar("✅ Zoom account disconnected", "success");
      setStatus({ connected: false, loading: false });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to disconnect Zoom";
      console.error('[Zoom Disconnect] Error:', errorMessage);
      showSnackbar(errorMessage, "error");
      setStatus(prev => ({ ...prev, loading: false }));
    }
  };

  if (status.loading) {
    return (
      <div className="bg-white/5 border border-white/10 rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white mb-1">Zoom Integration</h3>
            <p className="text-gray-400">Checking connection status...</p>
          </div>
          <div className="animate-spin">
            <div className="w-6 h-6 border-2 border-purple-500/30 border-t-purple-500 rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white/5 border border-white/10 rounded-lg p-6">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <Video className="w-5 h-5 text-blue-400" />
            <h3 className="text-lg font-semibold text-white">Zoom Integration</h3>
          </div>

          {status.connected ? (
            <div className="flex items-center gap-2 text-green-400 mb-4">
              <CheckCircle className="w-4 h-4" />
              <p className="text-sm">Your Zoom account is connected</p>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-yellow-400 mb-4">
              <AlertCircle className="w-4 h-4" />
              <p className="text-sm">Click below to connect your Zoom account</p>
            </div>
          )}

          <p className="text-gray-400 text-sm mb-4">
            {status.connected
              ? "Your Zoom account is connected. Interview meeting links will be created in your personal Zoom account."
              : "Connect your Zoom account to enable seamless meeting creation for interviews. You'll have full control over all meetings from your personal Zoom calendar."}
          </p>

          {status.error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded p-3 mb-4">
              <p className="text-red-400 text-sm">{status.error}</p>
            </div>
          )}
        </div>

        {status.connected ? (
          <button
            onClick={handleDisconnectZoom}
            className="ml-4 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-400 rounded-lg transition-colors flex items-center gap-2 text-sm font-medium whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Disconnect
          </button>
        ) : (
          <button
            onClick={handleConnectZoom}
            className="ml-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-2 text-sm font-medium whitespace-nowrap"
          >
            <Video className="w-4 h-4" />
            Connect Zoom
          </button>
        )}
      </div>
    </div>
  );
}
