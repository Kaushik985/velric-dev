import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, CheckCircle, XCircle, Clock } from 'lucide-react';
import AccessCodeInput from '@/components/recruiter/AccessCodeInput';
import Image from 'next/image';

export default function AccessCodePage() {
    const router = useRouter();
    const [code, setCode] = useState('');
    const [status, setStatus] = useState<'idle' | 'validating' | 'success' | 'error' | 'locked'>('idle');
    const [errorMessage, setErrorMessage] = useState('');
    const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
    const [lockedUntil, setLockedUntil] = useState<string | null>(null);
    const [userId, setUserId] = useState<string | null>(null);

    // Get user ID from localStorage
    useEffect(() => {
        const userDataStr = localStorage.getItem('velric_user');
        if (!userDataStr) {
            router.push('/login');
            return;
        }

        try {
            const userData = JSON.parse(userDataStr);
            if (!userData.isRecruiter && !userData.is_recruiter) {
                router.push('/user-dashboard');
                return;
            }
            setUserId(userData.id);
        } catch (error) {
            console.error('Error parsing user data:', error);
            router.push('/login');
        }
    }, [router]);

    // Handle code completion
    const handleCodeComplete = async (enteredCode: string) => {
        if (!userId) return;

        setCode(enteredCode);
        setStatus('validating');
        setErrorMessage('');

        try {
            const response = await fetch('/api/recruiter/verify-access-code', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    code: enteredCode,
                    userId: userId,
                }),
            });

            const data = await response.json();
            console.log('API Response:', data);

            if (data.success) {
                setStatus('success');
                console.log('✅ Verification successful! Redirecting in 1.5s...');

                // Redirect to recruiter dashboard after success animation
                setTimeout(() => {
                    console.log('Redirecting to /recruiter-dashboard');
                    router.push('/recruiter-dashboard');
                }, 1500);
            } else {
                // Handle different error types
                if (response.status === 429) {
                    setStatus('locked');
                    setLockedUntil(data.lockedUntil);
                    setErrorMessage(data.error);
                } else {
                    setStatus('error');
                    setErrorMessage(data.error || 'Invalid access code');
                    setRemainingAttempts(data.remainingAttempts ?? null);
                }

                // Reset after showing error
                setTimeout(() => {
                    setStatus('idle');
                    setCode('');
                }, 2000);
            }
        } catch (error) {
            console.error('Verification error:', error);
            setStatus('error');
            setErrorMessage('An error occurred. Please try again.');

            setTimeout(() => {
                setStatus('idle');
                setCode('');
            }, 2000);
        }
    };

    return (
        <>
            <Head>
                <title>Recruiter Access Verification | Velric</title>
                <meta name="description" content="Verify your recruiter access code" />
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

                {/* --- Right Sidebar Access Code Section --- */}
                <div className="w-full md:w-[550px] bg-[#0D0D0D] p-8 md:p-14 flex flex-col justify-center relative overflow-hidden">
                    
                    {/* Subtle top-right purple glow */}
                    <div className="absolute top-0 right-0 w-32 h-32 bg-[#6A0DAD]/20 blur-[60px] rounded-full"></div>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                        className="max-w-sm mx-auto w-full relative z-10"
                    >
                        {/* Header */}
                        <div className="mb-10">
                            <div className="mb-6">
                                <Image src="/assets/logo.png" alt="Velric Logo" width={50} height={50} />
                            </div>
                            <h2 className="text-white text-3xl md:text-4xl font-[400] mb-4 leading-tight">
                                Recruiter Access Verification
                            </h2>
                            <p className="text-gray-300 text-base leading-relaxed font-[300]">
                                Enter your 6-digit access code to access the recruiter portal
                            </p>
                        </div>

                        {/* Access Code Input */}
                        <div className="mb-6">
                            <AccessCodeInput
                                onComplete={handleCodeComplete}
                                error={status === 'error'}
                                disabled={status === 'validating' || status === 'success' || status === 'locked'}
                            />
                        </div>

                        {/* Status Messages */}
                        <AnimatePresence mode="wait">
                            {status === 'validating' && (
                                <motion.div
                                    key="validating"
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: 10 }}
                                    className="text-center text-[#C084FC] flex items-center justify-center gap-2 font-[300]"
                                >
                                    <div className="w-4 h-4 border-2 border-[#C084FC] border-t-transparent rounded-full animate-spin" />
                                    Verifying code...
                                </motion.div>
                            )}

                            {status === 'success' && (
                                <motion.div
                                    key="success"
                                    initial={{ opacity: 0, scale: 0.8 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.8 }}
                                    className="text-center"
                                >
                                    <div className="flex items-center justify-center gap-2 text-[#9333EA] mb-2">
                                        <CheckCircle className="w-5 h-5" />
                                        <span className="font-[500]">Access Verified!</span>
                                    </div>
                                    <p className="text-gray-300 text-sm font-[300]">Redirecting to dashboard...</p>
                                </motion.div>
                            )}

                            {status === 'error' && (
                                <motion.div
                                    key="error"
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{
                                        opacity: 1,
                                        x: [0, -10, 10, -10, 10, 0],
                                    }}
                                    exit={{ opacity: 0, x: 10 }}
                                    transition={{
                                        x: { duration: 0.5 },
                                        opacity: { duration: 0.3 }
                                    }}
                                    className="text-center"
                                >
                                    <div className="flex items-center justify-center gap-2 text-red-400 mb-2">
                                        <XCircle className="w-5 h-5" />
                                        <span className="font-[500]">{errorMessage}</span>
                                    </div>
                                    {remainingAttempts !== null && remainingAttempts > 0 && (
                                        <p className="text-gray-300 text-sm font-[300]">
                                            {remainingAttempts} {remainingAttempts === 1 ? 'attempt' : 'attempts'} remaining
                                        </p>
                                    )}
                                </motion.div>
                            )}

                            {status === 'locked' && (
                                <motion.div
                                    key="locked"
                                    initial={{ opacity: 0, scale: 0.8 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.8 }}
                                    className="text-center"
                                >
                                    <div className="flex items-center justify-center gap-2 text-yellow-400 mb-2">
                                        <Clock className="w-5 h-5" />
                                        <span className="font-[500]">Too Many Attempts</span>
                                    </div>
                                    <p className="text-gray-300 text-sm font-[300]">{errorMessage}</p>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* Help Text */}
                        <div className="mt-12 pt-6 border-t border-[#6A0DAD]/30">
                            <p className="text-gray-400 text-sm text-center font-[300]">
                                Don't have an access code?{' '}
                                <a href="mailto:contact@velric.ai" className="text-[#C084FC] hover:text-[#9333EA] transition-colors font-[400]">
                                    Contact support
                                </a>
                            </p>
                        </div>
                    </motion.div>
                </div>
            </div>
        </>
    );
}
