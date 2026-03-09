import { useEffect } from "react";
import { useRouter } from "next/router";

/**
 * MSM Unify Product Management redirect page
 * Redirects users to signup/login with company=msm-productmanagement parameter
 * This allows MSM to track users who signup through the Product Management department LinkedIn shared link
 */
export default function MsmUnifyProductManagement() {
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
      // Redirect to signup with company parameter - candidate signup only
      router.push("/signup?company=msm-productmanagement&role=candidate");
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
