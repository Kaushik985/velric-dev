"use client";
import Head from "next/head";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { motion } from "framer-motion";
import { signIn } from "next-auth/react";
import { useSnackbar } from "@/hooks/useSnackbar";
import { api } from "@/utils/apiClient";
import { clearAllSurveyCacheData } from "@/utils/authUtils";
import { setVelricToken, setVelricIsRecruiter } from "@/lib/cookieUtils";
import { GradientButton } from '@/components/v2/ui/gradient-button';
import { Github } from 'lucide-react';
import Image from 'next/image';

export default function Login() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showEmailForm, setShowEmailForm] = useState(true);
  const [company, setCompany] = useState<string | null>(null);
  const { showSnackbar } = useSnackbar();

  // Check for error in query params and company affiliation
  console.log("updated version 2");
  useEffect(() => {
    if (router.query.error === 'notfound') {
      showSnackbar('Account not found. Please sign up first.', 'error');
    }
    // Capture company parameter from URL - handle both string and array
    if (router.query.company) {
      const companyValue = Array.isArray(router.query.company) 
        ? router.query.company[0] 
        : router.query.company;
      setCompany(companyValue);
      console.log('[Login] Company parameter captured:', companyValue);
    }
  }, [router.query, showSnackbar]);

  const handleGoogleLogin = async () => {
    try {
      setIsLoading(true);
      await signIn("google", {
        callbackUrl: `/auth/callback?mode=login${company ? `&company=${company}` : ""}`,
        redirect: true,
      });
    } catch (error: any) {
      console.error('Google login error:', error);
      setIsLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      showSnackbar("Please enter both email and password", "error");
      return;
    }

    try {
      setIsEmailLoading(true);
      const loginPayload: any = {
        email: email.trim(),
        password,
      };
      if (company) {
        loginPayload.company = company;
      }
      console.log('[Login] Sending payload with company:', { company, payload: loginPayload });
      const response = await api.post("/api/auth/login", loginPayload);

      if (response.success && response.data) {
        // 🔴 CRITICAL FIX: Clear ALL old tokens and survey cache BEFORE storing new ones
        localStorage.removeItem("velric_token");
        localStorage.removeItem("velric_refresh_token");
        localStorage.removeItem("velric_token_expires_at");
        localStorage.removeItem("velric_access_token"); // Legacy key
        // Also clear survey cache from previous user using centralized utility
        clearAllSurveyCacheData();
        
        // Store user data and tokens
        if (response.data.user) {
          localStorage.setItem("velric_user", JSON.stringify(response.data.user));
          // Store new user ID for survey tracking
          localStorage.setItem("velric_survey_last_user_id", response.data.user.id);
        }
        if (response.data.access_token) {
          localStorage.setItem("velric_token", response.data.access_token);
          // Set cookie for middleware to detect logged-in state
          setVelricToken(response.data.access_token);
        }
        if (response.data.refresh_token) {
          localStorage.setItem("velric_refresh_token", response.data.refresh_token);
        }
        if (response.data.expires_in) {
          const expirationTime = Date.now() + (response.data.expires_in * 1000);
          localStorage.setItem('velric_token_expires_at', expirationTime.toString());
        }
        
        // Set user type cookie for middleware routing
        const isRecruiter = !!response.data.user?.is_recruiter;
        setVelricIsRecruiter(isRecruiter);

        showSnackbar("Login successful!", "success");
        
        // Redirect based on user type
        if (isRecruiter && response.data.user?.company_approval_status === 'pending') {
          router.push("/pending-approval");
        } else if (isRecruiter) {
          router.push("/recruiter-dashboard");
        } else if (response.data.user?.survey_completed_at) {
          router.push("/user-dashboard");
        } else {
          router.push("/onboard/survey");
        }
      } else {
        showSnackbar(response.error || "Login failed", "error");
      }
    } catch (error: any) {
      console.error("Email login error:", error);
      showSnackbar(error.message || "Login failed. Please try again.", "error");
    } finally {
      setIsEmailLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>Login | Velric</title>
        <meta name="description" content="Login to your Velric account" />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <div className="min-h-screen flex flex-col md:flex-row bg-[#0D0D0D] font-sans selection:bg-[#6A0DAD] selection:text-white">
        
        {/* --- Left Hero Section with Background Image --- */}
        <div 
          className="relative flex-1 overflow-hidden"
          style={{
            backgroundImage: 'url(https://cdn.dribbble.com/userupload/9934940/file/original-46b54f9e5906c541d62676118748fbfd.jpg?resize=1504x1128&vertical=center)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat'
          }}
        >
          {/* Overlay for better text readability if needed */}
          <div className="absolute inset-0 bg-black/20"></div>
        </div>

        {/* --- Right Sidebar Login Section --- */}
        <div className="w-full md:w-[550px] bg-[#0D0D0D] p-8 md:p-14 flex flex-col justify-center relative overflow-hidden">
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-sm mx-auto w-full relative z-10"
          >
            {/* Header */}
            <div className="mb-10">
              <div className="mb-6">
                <Link href="/">
                  <Image src="/assets/logo.png" alt="Velric Logo" width={50} height={50} />
                </Link>
              </div>
              <h2 className="text-white text-3xl md:text-4xl font-[400] mb-4 leading-tight">
                Welcome back to Velric
              </h2>
              <p className="text-gray-300 text-base leading-relaxed font-[300]">
                Sign in to continue building your profile and showcasing your skills through proof of work.
              </p>
            </div>

            {/* Login Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
            >
            {!showEmailForm ? (
              <>
                {/* Google Sign In Button */}
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isLoading}
                  className="w-full flex items-center justify-center space-x-2 bg-white text-[#0D0D0D] py-3 rounded-lg font-semibold hover:bg-white/90 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed mb-6"
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center">
                      <div className="w-5 h-5 border-2 border-[#0D0D0D]/30 border-t-[#0D0D0D] rounded-full animate-spin mr-2"></div>
                      Signing In...
                    </div>
                  ) : (
                    <>
                      <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path
                          fill="currentColor"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="currentColor"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="currentColor"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="currentColor"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      <span>Sign in with Google</span>
                    </>
                  )}
                </button>

                {/* Social Divider */}
                <div className="mt-10 text-center">
                  <p className="text-gray-400 text-xs uppercase font-[500] tracking-wider mb-6">
                    Or continue with
                  </p>
                  
                  <div className="flex justify-center gap-4">
                    <button className="w-12 h-12 rounded-full border border-[#6A0DAD]/30 flex items-center justify-center text-white hover:bg-[#6A0DAD]/20 hover:border-[#9333EA]/50 transition-colors">
                      <span className="font-bold text-lg">G</span>
                    </button>
                    <button className="w-12 h-12 rounded-full border border-[#6A0DAD]/30 flex items-center justify-center text-white hover:bg-[#6A0DAD]/20 hover:border-[#9333EA]/50 transition-colors">
                      <Github size={20} />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <form onSubmit={handleEmailLogin} className="space-y-6">
                <div className="space-y-2">
                  <label htmlFor="email" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                    Email Address
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                    placeholder="Enter your email"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                      Password
                    </label>
                  </div>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                    placeholder="Enter your password"
                  />
                </div>
                <div className="flex items-center justify-end mb-2">
                  <Link
                    href="/forgotpassword"
                    className="text-sm text-purple-400 hover:text-purple-300 font-medium"
                  >
                    Forgot password?
                  </Link>
                </div>
                <GradientButton className="w-full" disabled={isEmailLoading}>
                  {isEmailLoading ? (
                    <div className="flex items-center justify-center">
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
                      Signing In...
                    </div>
                  ) : (
                    "Sign In"
                  )}
                </GradientButton>
              </form>
            )}

            {/* Sign Up Link */}
            <div className="mt-12 text-center">
              <p className="text-sm font-[300] text-gray-400">
                Don't have an account?{" "}
                <Link
                  href="/signup"
                  className="text-[#C084FC] hover:text-[#9333EA] hover:underline font-[400]"
                >
                  Sign up
                </Link>
              </p>
            </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </>
  );
}
