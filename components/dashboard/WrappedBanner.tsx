import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, TrendingUp } from 'lucide-react';

interface WrappedBannerProps {
  userId: string;
  onDismiss?: () => void;
}

const DISMISS_KEY = 'velric_wrapped_banner_dismissed';

export default function WrappedBanner({ userId, onDismiss }: WrappedBannerProps) {
  const router = useRouter();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Check if user has previously dismissed the banner
    const isDismissed = localStorage.getItem(DISMISS_KEY);
    if (isDismissed === 'true') {
      setDismissed(true);
    }
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem(DISMISS_KEY, 'true');
    onDismiss?.();
  };

  const handleViewWrapped = () => {
    router.push('/wrapped');
  };

  const handleViewDemo = () => {
    router.push('/wrapped?demo=true');
  };

  if (dismissed) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="mx-4 mt-4 mb-6 rounded-xl bg-gradient-to-r from-purple-500/20 via-blue-500/20 to-cyan-500/20 border border-purple-500/30 backdrop-blur-sm shadow-lg overflow-hidden relative"
      >
        {/* Animated background sparkle effect */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(120,119,198,0.2),rgba(255,255,255,0))]" />

        <div className="p-4 relative z-10">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3 flex-1">
              <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500/30 to-blue-500/30 border border-purple-400/40">
                <Sparkles className="w-5 h-5 text-purple-300" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-semibold text-white">
                    Velric Performance Report
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-purple-500/40 to-pink-500/40 text-purple-200 text-xs font-medium animate-pulse">
                    NEW
                  </span>
                </div>
                <p className="text-sm text-white/70 mb-3">
                  A verified breakdown of your skills, strengths, and mission results.
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleViewWrapped}
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white text-sm font-medium transition-all flex items-center gap-2 shadow-lg hover:shadow-xl transform hover:scale-[1.02]"
                  >
                    <Sparkles className="w-4 h-4" />
                    Open Report
                  </button>
                  {/* <button
                    onClick={handleViewDemo}
                    className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-all border border-white/20"
                  >
                    View Demo
                  </button> */}
                  <div className="flex items-center gap-1.5 text-xs text-white/60">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Share your verified score with recruiters</span>
                  </div>
                </div>
              </div>
            </div>
            <button
              onClick={handleDismiss}
              className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors ml-2"
              aria-label="Dismiss"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Bottom accent line */}
        <div className="h-1 bg-gradient-to-r from-purple-500 via-blue-500 to-cyan-500 opacity-50" />
      </motion.div>
    </AnimatePresence>
  );
}
