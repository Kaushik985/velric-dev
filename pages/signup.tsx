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
import { Github, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import Image from 'next/image';
import RecruiterSignupChoice from "@/components/recruiter/RecruiterSignupChoice";

export default function Signup() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [isRecruiter, setIsRecruiter] = useState(false);
  const [roleFromUrl, setRoleFromUrl] = useState(false); // Track if role was set via URL
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [company, setCompany] = useState<string | null>(null);
  const [accessCode, setAccessCode] = useState("");
  const [accessCodeError, setAccessCodeError] = useState("");
  const [recruiterMode, setRecruiterMode] = useState<'create' | 'join' | null>(null);
  const [joinCompanyCode, setJoinCompanyCode] = useState("");
  const [joinCompanyCodeError, setJoinCompanyCodeError] = useState("");
  const [validatedCompany, setValidatedCompany] = useState<any>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { showSnackbar } = useSnackbar();

  // Check for error in query params and company affiliation
  useEffect(() => {
    if (router.query.error === 'exists') {
      showSnackbar('Account already exists. Please sign in instead.', 'error');
    }
    // Capture company parameter from URL - handle both string and array
    if (router.query.company) {
      const companyValue = Array.isArray(router.query.company) 
        ? router.query.company[0] 
        : router.query.company;
      setCompany(companyValue);
      console.log('[Signup] Company parameter captured:', companyValue);
    }
    // Capture role parameter from URL (recruiter or candidate)
    if (router.query.role) {
      const roleValue = Array.isArray(router.query.role)
        ? router.query.role[0]
        : router.query.role;
      if (roleValue === 'recruiter') {
        setIsRecruiter(true);
        setRoleFromUrl(true);
      } else if (roleValue === 'candidate') {
        setIsRecruiter(false);
        setRoleFromUrl(true);
      }
    }
    // Pre-fill company code from invite link (?code=XXX or &join=1&code=XXX)
    if (router.query.code) {
      const code = Array.isArray(router.query.code) ? router.query.code[0] : router.query.code;
      if (code && typeof code === 'string' && code.trim().length === 6) {
        setJoinCompanyCode(code.trim());
        setJoinCompanyCodeError('');
      }
    }
    // If join=1 (and usually role=recruiter), open join flow so user lands on Join a Company form
    const joinParam = Array.isArray(router.query.join) ? router.query.join[0] : router.query.join;
    const roleParam = Array.isArray(router.query.role) ? router.query.role[0] : router.query.role;
    if (joinParam === '1') {
      if (roleParam === 'recruiter') {
        setIsRecruiter(true);
        setRoleFromUrl(true);
      }
      setShowEmailForm(true);
      setRecruiterMode('join');
    }
  }, [router.query, showSnackbar]);

  // Handle recruiter mode selection
  const handleRecruiterModeSelect = (mode: 'create' | 'join') => {
    setRecruiterMode(mode);
    setShowEmailForm(true); // Now show the email form with appropriate fields
  };

  // Handle company code validation for joining
  const handleValidateCompanyCode = async () => {
    if (!joinCompanyCode || joinCompanyCode.length !== 6) {
      setJoinCompanyCodeError("Please enter a valid 6-digit company code");
      return;
    }

    try {
      const response = await fetch('/api/recruiter/validate-company-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyCode: joinCompanyCode.trim() }),
      });
      const data = await response.json();

      if (!data.success) {
        setJoinCompanyCodeError(data.error || "Invalid company code");
        return;
      }

      setJoinCompanyCodeError("");
      setValidatedCompany(data.company);
      showSnackbar(`Company "${data.company.name}" found! Complete your profile to join.`, 'success');
    } catch (error) {
      console.error('[Signup] Error validating company code:', error);
      setJoinCompanyCodeError("Failed to validate company code");
    }
  };

  // Go back to mode selection
  const handleBackToModeSelection = () => {
    setRecruiterMode(null);
    setShowEmailForm(false);
    setJoinCompanyCode("");
    setJoinCompanyCodeError("");
    setValidatedCompany(null);
    setAccessCode("");
    setAccessCodeError("");
  };

  const handleGoogleSignUp = async () => {
    try {
      setIsLoading(true);
      await signIn("google", {
        callbackUrl: `/auth/callback?mode=signup${company ? `&company=${company}` : ""}`,
        redirect: true,
      });
    } catch (error: any) {
      console.error('Google signup error:', error);
      setIsLoading(false);
    }
  };

  // Check if email is organizational
  const isOrganizationalEmail = (emailAddress: string) => {
    const personalDomains = [
      'gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'aol.com',
      'mail.com', 'protonmail.com', 'icloud.com', 'live.com', 'msn.com',
      'yandex.com', 'mail.ru', 'inbox.com', 'gmx.com', '163.com',
      'qq.com', 'sina.com', 'sohu.com', 'rediffmail.com', 'zoho.com',
      'tutanota.com', 'fastmail.com', 'runbox.com', 'privateemail.com'
    ];
    
    const domain = emailAddress.split('@')[1]?.toLowerCase() || '';
    return !personalDomains.includes(domain);
  };

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !name) {
      showSnackbar("Please fill in all required fields", "error");
      return;
    }

    if (password.length < 6) {
      showSnackbar("Password must be at least 6 characters", "error");
      return;
    }

    if (password !== confirmPassword) {
      showSnackbar("Passwords do not match", "error");
      return;
    }

    // Validate organizational email for recruiters
    if (isRecruiter && !isOrganizationalEmail(email)) {
      showSnackbar("Please use your organization's email address to sign up as a recruiter", "error");
      return;
    }

    // Validate access code for recruiters creating a company
    if (isRecruiter && recruiterMode === 'create') {
      if (!accessCode || accessCode.length !== 6) {
        setAccessCodeError("Please enter a valid 6-digit access code");
        showSnackbar("Please enter a valid 6-digit access code", "error");
        return;
      }

      // Verify access code is valid
      try {
        const codeResponse = await fetch('/api/recruiter/validate-access-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: accessCode }),
        });
        const codeData = await codeResponse.json();
        
        if (!codeData.valid) {
          setAccessCodeError(codeData.error || "Invalid access code");
          showSnackbar(codeData.error || "Invalid access code", "error");
          return;
        }
        setAccessCodeError("");
      } catch (codeErr) {
        setAccessCodeError("Failed to verify access code");
        showSnackbar("Failed to verify access code", "error");
        return;
      }
    }

    // For join mode, company code must be validated
    if (isRecruiter && recruiterMode === 'join' && !validatedCompany) {
      showSnackbar("Please validate the company code first", "error");
      return;
    }

    try {
      setIsEmailLoading(true);
      const signupPayload: any = {
        email: email.trim(),
        password,
        name: name.trim(),
        isRecruiter,
      };
      if (company) {
        signupPayload.company = company;
      }
      if (isRecruiter && accessCode && recruiterMode === 'create') {
        signupPayload.accessCode = accessCode.trim();
      }
      // If joining a company, we don't need access code
      if (isRecruiter && recruiterMode === 'join' && validatedCompany) {
        signupPayload.joinCompanyCode = joinCompanyCode.trim();
      }
      console.log('[Signup] Sending payload with company:', { company, recruiterMode, payload: signupPayload });
      const response = await api.post("/api/auth/signup", signupPayload);

      if (response.success && response.data) {
        // 🔴 CRITICAL: Clear ALL stale survey data from previous user before storing new user
        // This prevents cross-user data leakage when switching accounts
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
        
        // Set user type cookie for middleware routing
        const userIsRecruiter = !!response.data.user?.is_recruiter;
        setVelricIsRecruiter(userIsRecruiter);

        showSnackbar("Account created successfully!", "success");
        
        // Redirect based on user type and mode
        if (userIsRecruiter) {
          // If joining a company, go to pending approval page (needs creator approval)
          if (recruiterMode === 'join') {
            router.push("/pending-approval");
          } else {
            // If creating company, go to survey to set it up
            router.push("/recruiter/survey");
          }
        } else {
          // For professionals, redirect to survey
          router.push("/onboard/survey");
        }
      } else {
        showSnackbar(response.error || "Signup failed", "error");
      }
    } catch (error: any) {
      console.error("Email signup error:", error);
      showSnackbar(error.message || "Signup failed. Please try again.", "error");
    } finally {
      setIsEmailLoading(false);
    }
  };
  return (
    <>
      <Head>
        <title>Sign Up | Velric</title>
        <meta name="description" content="Create your Velric account" />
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

        {/* --- Right Sidebar Signup Section --- */}
        <div className="w-full md:w-[550px] bg-[#0D0D0D] p-8 md:p-14 flex flex-col justify-center relative overflow-hidden">
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-sm mx-auto w-full relative z-10"
          >
            {/* Header */}
            <div className="mb-10">
              <div className="mb-6 flex items-center gap-3">
                {recruiterMode && (
                  <button
                    onClick={handleBackToModeSelection}
                    className="p-2 hover:bg-[#6A0DAD]/20 rounded-lg transition-colors"
                    title="Back to mode selection"
                  >
                    <ArrowLeft size={20} className="text-gray-300" />
                  </button>
                )}
                <Link href="/">
                  <Image src="/assets/logo.png" alt="Velric Logo" width={50} height={50} />
                </Link>
              </div>
              <h2 className="text-white text-3xl md:text-4xl font-[400] mb-4 leading-tight">
                Join Velric
              </h2>
              <p className="text-gray-300 text-base leading-relaxed font-[300]">
                Create your account and start showcasing your skills through proof of work.
              </p>
            </div>

            {/* Signup Card */}
            <div>
            {/* Show recruiter choice buttons when recruiter selected and not showing email form */}
            {isRecruiter && !showEmailForm && !recruiterMode ? (
              // Show recruiter choice
              <RecruiterSignupChoice 
                isRecruiter={isRecruiter}
                onSelectOption={handleRecruiterModeSelect}
              />
            ) : showEmailForm && !recruiterMode ? (
              <>
                {/* Google Sign Up Button - only for candidates */}
                <button
                  type="button"
                  onClick={handleGoogleSignUp}
                  disabled={isLoading}
                  className="w-full flex items-center justify-center space-x-2 bg-white text-[#0D0D0D] py-3 rounded-lg font-semibold hover:bg-white/90 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed mb-6"
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center">
                      <div className="w-5 h-5 border-2 border-[#0D0D0D]/30 border-t-[#0D0D0D] rounded-full animate-spin mr-2"></div>
                      Signing Up...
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
                      <span>Sign up with Google</span>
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
              <form onSubmit={handleEmailSignup} className="space-y-6">
                

                {/* Role Selection Buttons - Hide when role is set via URL or when recruiter has selected a mode */}
                {!roleFromUrl && !recruiterMode && (
                <div className="flex gap-2 p-1 bg-[#1C1C1E]/50 rounded-xl border border-[#6A0DAD]/20">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRecruiter(false);
                      setShowEmailForm(true); // Show the email form for candidates
                      setRecruiterMode(null);
                    }}
                    className={`flex-1 py-3 px-4 rounded-lg font-[500] text-sm uppercase tracking-wider transition-all duration-300 transform ${
                      !isRecruiter
                        ? "bg-[#6A0DAD] border-2 border-[#9333EA] text-white shadow-lg shadow-[#6A0DAD]/30 scale-100"
                        : "border-2 border-transparent text-gray-400 hover:text-gray-200 hover:border-[#6A0DAD]/30 scale-95"
                    }`}
                  >
                    Candidate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRecruiter(true);
                      setShowEmailForm(false); // Show the choice buttons
                    }}
                    className={`flex-1 py-3 px-4 rounded-lg font-[500] text-sm uppercase tracking-wider transition-all duration-300 transform ${
                      isRecruiter
                        ? "bg-[#6A0DAD] border-2 border-[#9333EA] text-white shadow-lg shadow-[#6A0DAD]/30 scale-100"
                        : "border-2 border-transparent text-gray-400 hover:text-gray-200 hover:border-[#6A0DAD]/30 scale-95"
                    }`}
                  >
                    Recruiter
                  </button>
                </div>
                )}


                {/* Candidate Section */}
                {!isRecruiter && (
                  <>
                    <div className="space-y-2">
                      <label htmlFor="name" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                        Full Name
                      </label>
                      <input
                        id="name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                        placeholder="Enter your full name"
                      />
                    </div>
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
                      <label htmlFor="password" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="password"
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          minLength={6}
                          className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 pr-11 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                          placeholder="Create a password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors p-1 rounded"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="confirmPassword" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                          minLength={6}
                          className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 pr-11 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                          placeholder="Confirm your password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((p) => !p)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors p-1 rounded"
                          aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                        >
                          {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {/* Recruiter Section */}
                {isRecruiter && (
                  <>
                    {/* MODE: CREATE COMPANY */}
                    {recruiterMode === 'create' && (
                      <>
                        <h3 className="text-white text-lg font-semibold mb-4">Add a Company</h3>
                        
                        <div className="space-y-2">
                          <label htmlFor="name" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                            Full Name
                          </label>
                          <input
                            id="name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                            placeholder="Enter your full name"
                          />
                        </div>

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
                            className={`w-full bg-[#1C1C1E] border rounded-lg px-4 py-3 text-white text-base focus:ring-1 outline-none transition-colors placeholder:text-gray-500 font-[300] ${
                              email && !isOrganizationalEmail(email)
                                ? "border-[#9333EA]/60 focus:border-[#C084FC] focus:ring-[#6A0DAD]/30"
                                : "border-[#6A0DAD]/30 focus:border-[#9333EA] focus:ring-[#9333EA]"
                            }`}
                            placeholder="Enter your organization email"
                          />
                          <div className="flex items-start gap-2">
                            <div className="text-xs text-gray-400 leading-snug mt-1">
                              <p className="font-[500]">⚠️ Use your organization's email domain</p>
                              <p className="text-gray-500 mt-1">Personal email accounts (Gmail, Yahoo, Outlook, etc.) are not accepted</p>
                            </div>
                          </div>
                          {email && !isOrganizationalEmail(email) && (
                            <div className="flex items-center gap-2 p-3 bg-[#6A0DAD]/15 border border-[#9333EA]/40 rounded-lg">
                              <span className="text-[#C084FC] text-xs">ℹ</span>
                              <span className="text-[#C084FC] text-xs font-[500]">Please use a work email address</span>
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <label htmlFor="password" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                            Password
                          </label>
                          <div className="relative">
                            <input
                              id="password"
                              type={showPassword ? "text" : "password"}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              required
                              minLength={6}
                              className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 pr-11 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                              placeholder="Create a password"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((p) => !p)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors p-1 rounded"
                              aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label htmlFor="confirmPassword" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                            Confirm Password
                          </label>
                          <div className="relative">
                            <input
                              id="confirmPassword"
                              type={showConfirmPassword ? "text" : "password"}
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              required
                              minLength={6}
                              className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 pr-11 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                              placeholder="Confirm your password"
                            />
                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword((p) => !p)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors p-1 rounded"
                              aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                            >
                              {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                            </button>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="accessCode" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                            Access Code
                          </label>
                          <input
                            id="accessCode"
                            type="text"
                            value={accessCode}
                            onChange={(e) => {
                              const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                              setAccessCode(value);
                              setAccessCodeError("");
                            }}
                            required
                            maxLength={6}
                            className={`w-full bg-[#1C1C1E] border rounded-lg px-4 py-3 text-white text-base focus:ring-1 outline-none transition-colors placeholder:text-gray-500 font-[300] tracking-[0.5em] text-center ${
                              accessCodeError
                                ? "border-red-500/60 focus:border-red-500 focus:ring-red-500/30"
                                : "border-[#6A0DAD]/30 focus:border-[#9333EA] focus:ring-[#9333EA]"
                            }`}
                            placeholder="000000"
                          />
                          <div className="flex items-start gap-2">
                            <div className="text-xs text-gray-400 leading-snug mt-1">
                              <p className="font-[500]">🔑 Enter your 6-digit recruiter access code</p>
                              <p className="text-gray-500 mt-1">Contact Velric support if you don't have one</p>
                            </div>
                          </div>
                          {accessCodeError && (
                            <div className="flex items-center gap-2 p-3 bg-red-500/15 border border-red-500/40 rounded-lg">
                              <span className="text-red-400 text-xs">⚠</span>
                              <span className="text-red-400 text-xs font-[500]">{accessCodeError}</span>
                            </div>
                          )}
                        </div>
                      </>
                    )}

                    {/* MODE: JOIN COMPANY */}
                    {recruiterMode === 'join' && (
                      <>
                        <h3 className="text-white text-lg font-semibold mb-4">Join a Company</h3>
                        
                        <div className="space-y-2">
                          <label htmlFor="name" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                            Full Name
                          </label>
                          <input
                            id="name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                            placeholder="Enter your full name"
                          />
                        </div>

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
                            className={`w-full bg-[#1C1C1E] border rounded-lg px-4 py-3 text-white text-base focus:ring-1 outline-none transition-colors placeholder:text-gray-500 font-[300] ${
                              email && !isOrganizationalEmail(email)
                                ? "border-[#9333EA]/60 focus:border-[#C084FC] focus:ring-[#6A0DAD]/30"
                                : "border-[#6A0DAD]/30 focus:border-[#9333EA] focus:ring-[#9333EA]"
                            }`}
                            placeholder="Enter your organization email"
                          />
                          <div className="flex items-start gap-2">
                            <div className="text-xs text-gray-400 leading-snug mt-1">
                              <p className="font-[500]">⚠️ Use your organization's email domain</p>
                              <p className="text-gray-500 mt-1">Personal email accounts (Gmail, Yahoo, Outlook, etc.) are not accepted</p>
                            </div>
                          </div>
                          {email && !isOrganizationalEmail(email) && (
                            <div className="flex items-center gap-2 p-3 bg-[#6A0DAD]/15 border border-[#9333EA]/40 rounded-lg">
                              <span className="text-[#C084FC] text-xs">ℹ</span>
                              <span className="text-[#C084FC] text-xs font-[500]">Please use a work email address</span>
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <label htmlFor="password" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                            Password
                          </label>
                          <div className="relative">
                            <input
                              id="password"
                              type={showPassword ? "text" : "password"}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              required
                              minLength={6}
                              className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 pr-11 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                              placeholder="Create a password"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((p) => !p)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors p-1 rounded"
                              aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label htmlFor="confirmPassword" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                            Confirm Password
                          </label>
                          <div className="relative">
                            <input
                              id="confirmPassword"
                              type={showConfirmPassword ? "text" : "password"}
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              required
                              minLength={6}
                              className="w-full bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-lg px-4 py-3 pr-11 text-white text-base focus:border-[#9333EA] focus:ring-1 focus:ring-[#9333EA] outline-none transition-colors placeholder:text-gray-500 font-[300]"
                              placeholder="Confirm your password"
                            />
                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword((p) => !p)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors p-1 rounded"
                              aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                            >
                              {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label htmlFor="joinCompanyCode" className="text-gray-300 text-sm font-[500] uppercase tracking-wider">
                            Company Code *
                          </label>
                          <div className="flex gap-2">
                            <input
                              id="joinCompanyCode"
                              type="text"
                              value={joinCompanyCode}
                              onChange={(e) => {
                                const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                                setJoinCompanyCode(value);
                                setJoinCompanyCodeError('');
                                if (validatedCompany) setValidatedCompany(null);
                              }}
                              maxLength={6}
                              placeholder="000000"
                              className={`w-full bg-[#1C1C1E] border rounded-lg px-4 py-3 text-white text-base focus:ring-1 outline-none transition-colors placeholder:text-gray-500 font-[300] tracking-[0.4em] text-center ${
                                joinCompanyCodeError
                                  ? "border-red-500/60 focus:border-red-500 focus:ring-red-500/30"
                                  : "border-[#6A0DAD]/30 focus:border-[#9333EA] focus:ring-[#9333EA]"
                              }`}
                            />
                            <button
                              type="button"
                              onClick={handleValidateCompanyCode}
                              disabled={!joinCompanyCode || joinCompanyCode.length !== 6}
                              className="px-4 py-3 rounded-lg bg-[#6A0DAD] hover:bg-[#7C3AED] disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors whitespace-nowrap"
                            >
                              Validate
                            </button>
                          </div>
                          {joinCompanyCodeError && (
                            <div className="flex items-center gap-2 p-3 bg-red-500/15 border border-red-500/40 rounded-lg">
                              <span className="text-red-400 text-xs font-[500]">{joinCompanyCodeError}</span>
                            </div>
                          )}
                          {validatedCompany && (
                            <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                              <span className="text-green-400 text-xs font-[500]">✓ {validatedCompany.name}</span>
                            </div>
                          )}
                          <p className="text-gray-500 text-xs">Enter the 6-digit code from your invitation email</p>
                        </div>
                      </>
                    )}
                  </>
                )}

                <GradientButton className="w-full" disabled={isEmailLoading || (recruiterMode === 'join' && !validatedCompany)}>
                  {isEmailLoading ? (
                    <div className="flex items-center justify-center">
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
                      Creating Account...
                    </div>
                  ) : (
                    "Create Account"
                  )}
                </GradientButton>
              </form>
            )}

            {/* Login Link */}
            <div className="mt-12 text-center">
              <p className="text-sm font-[300] text-gray-400">
                Already have an account?{" "}
                <Link href="/login" className="text-[#C084FC] hover:text-[#9333EA] hover:underline font-[400]">
                  Sign in
                </Link>
              </p>
            </div>
            </div>
          </motion.div>
        </div>
      </div>
    </>
  );
}
