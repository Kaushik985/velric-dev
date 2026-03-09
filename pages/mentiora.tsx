import { useEffect } from "react";
import { useRouter } from "next/router";

/**
 * Mentiora redirect page
 * Redirects users to signup/login with company=mentiora parameter
 * This allows Mentiora to track users who signup through their shared link
 */
export default function Mentiora() {
  const router = useRouter();

  useEffect(() => {
    // Check if user is already logged in
    const userData = localStorage.getItem("velric_user");
    
    if (userData) {
      // If already logged in, redirect to dashboard
      const user = JSON.parse(userData);
      const isRecruiter = !!user?.is_recruiter;
      router.push(isRecruiter ? "/recruiter-dashboard" : "/user-dashboard");
    } else {
      // Redirect to signup with company parameter
      router.push("/signup?company=mentiora");
    }
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-4">Redirecting...</h1>
        <p className="text-gray-600">Please wait while we redirect you to Velric.</p>
      </div>
    </div>
  );
}
