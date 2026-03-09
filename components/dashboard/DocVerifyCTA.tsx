import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/router';
import { Shield, X, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { api } from '@/utils/apiClient';

interface DocVerifyCTAProps {
  onSkip?: () => void;
  onStart?: () => void;
}

export function DocVerifyCTA({ onSkip, onStart }: DocVerifyCTAProps) {
  const router = useRouter();
  const [showCTA, setShowCTA] = useState(false);
  const [docVerifyStatus, setDocVerifyStatus] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkDocVerifyStatus = async () => {
      try {
        // Check if user just completed signup/onboarding
        const userData = localStorage.getItem('velric_user');
        if (!userData) return;

        // Fetch DocVerify status from API
        try {
          const response = await api.get('/api/docverify/status');
          if (response.success && response.data) {
            const status = response.data.status;
            setDocVerifyStatus(status);
            
            // Show CTA only if status is 'not_started' or 'skipped'
            if (status === 'not_started' || status === 'skipped') {
              setShowCTA(true);
            }
          } else {
            // If no status exists (defaults to 'not_started'), show CTA
            setShowCTA(true);
          }
        } catch (error) {
          console.error('Error fetching DocVerify status:', error);
          // On error, don't show CTA (let API control visibility)
        }
      } catch (error) {
        console.error('Error checking DocVerify status:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkDocVerifyStatus();
  }, []);

  const handleStart = async () => {
    setShowCTA(false);
    
    if (onStart) {
      onStart();
    } else {
      router.push('/docverify');
    }
  };

  const handleSkip = async () => {
    try {
      // Mark as skipped in backend
      await api.post('/api/docverify/skip');
      
      // Hide CTA - API will update status, so it won't show on next load
      setShowCTA(false);
      
      if (onSkip) {
        onSkip();
      }
    } catch (error) {
      console.error('Error skipping DocVerify:', error);
      // Hide CTA even if API call fails
      setShowCTA(false);
    }
  };

  if (isLoading || !showCTA) {
    return null;
  }

  return (
    <AnimatePresence>
      {showCTA && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="mb-8 relative"
        >
          {/* Background gradient glow effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-purple-600/10 via-cyan-600/10 to-purple-600/10 rounded-2xl blur-xl" />

          {/* Main Card */}
          <div className="relative p-6 rounded-2xl bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 hover:border-white/20 transition-all">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-4 flex-1">
                {/* Icon with animated glow */}
                <motion.div
                  className="relative w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600/20 to-cyan-600/20 flex items-center justify-center flex-shrink-0 border border-purple-500/20"
                  whileHover={{ scale: 1.05 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="absolute inset-0 bg-purple-500/20 rounded-xl blur-md" />
                  <Shield className="w-6 h-6 text-purple-400 relative z-10" />
                </motion.div>

                <div className="flex-1">
                  <h3 className="text-xl font-semibold text-white mb-2">
                    Verify Your Documents
                  </h3>
                  <p className="text-white/70 text-sm mb-4 leading-relaxed">
                    Complete document verification to speed up your application processing,
                    reduce rejections, and build trust with universities and recruiters.
                  </p>

                  {/* Benefits Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                    <motion.div
                      className="flex items-center gap-2 p-2 rounded-lg bg-white/5 border border-white/5"
                      whileHover={{ scale: 1.02, backgroundColor: 'rgba(255,255,255,0.08)' }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                        <CheckCircle className="w-3 h-3 text-green-400" />
                      </div>
                      <span className="text-xs text-white/70 font-medium">Faster processing</span>
                    </motion.div>
                    <motion.div
                      className="flex items-center gap-2 p-2 rounded-lg bg-white/5 border border-white/5"
                      whileHover={{ scale: 1.02, backgroundColor: 'rgba(255,255,255,0.08)' }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="w-5 h-5 rounded-full bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                        <CheckCircle className="w-3 h-3 text-purple-400" />
                      </div>
                      <span className="text-xs text-white/70 font-medium">Higher trust score</span>
                    </motion.div>
                    <motion.div
                      className="flex items-center gap-2 p-2 rounded-lg bg-white/5 border border-white/5"
                      whileHover={{ scale: 1.02, backgroundColor: 'rgba(255,255,255,0.08)' }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="w-5 h-5 rounded-full bg-cyan-500/20 flex items-center justify-center flex-shrink-0">
                        <CheckCircle className="w-3 h-3 text-cyan-400" />
                      </div>
                      <span className="text-xs text-white/70 font-medium">Reduced manual checks</span>
                    </motion.div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <motion.button
                      onClick={handleStart}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.2 }}
                      className="px-6 py-3 bg-gradient-to-r from-purple-600 to-cyan-600 text-white font-medium rounded-lg hover:from-purple-700 hover:to-cyan-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-500/20"
                    >
                      <Shield className="w-4 h-4" />
                      Start Document Verification
                    </motion.button>

                    <motion.button
                      onClick={handleSkip}
                      whileHover={{ scale: 1.02, backgroundColor: 'rgba(255,255,255,0.05)' }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.2 }}
                      className="px-6 py-3 text-white/70 hover:text-white rounded-lg transition-colors border border-white/10"
                    >
                      Skip for Now
                    </motion.button>
                  </div>
                </div>
              </div>

              {/* Close Button */}
              <motion.button
                onClick={handleSkip}
                whileHover={{ scale: 1.1, backgroundColor: 'rgba(255,255,255,0.1)' }}
                whileTap={{ scale: 0.9 }}
                transition={{ duration: 0.2 }}
                className="ml-4 p-2 rounded-lg hover:bg-white/5 transition-colors flex-shrink-0"
                aria-label="Close verification prompt"
              >
                <X className="w-5 h-5 text-white/60" />
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

