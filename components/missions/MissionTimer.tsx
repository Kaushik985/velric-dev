import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Timer, EyeOff } from 'lucide-react';

interface MissionTimerProps {
  deadline: string | null;
  onTimeExpired?: () => void;
  tabSwitchCount?: number;
}

export default function MissionTimer({ deadline, onTimeExpired, tabSwitchCount = 0 }: MissionTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState<string>('');
  const [isExpired, setIsExpired] = useState(false);
  const [percentRemaining, setPercentRemaining] = useState(100);
  const hasCalledExpiredCallback = useRef(false);

  useEffect(() => {
    if (!deadline) return;

    const updateTimer = () => {
      const now = new Date().getTime();
      const deadlineTime = new Date(deadline).getTime();
      const diff = deadlineTime - now;

      if (diff <= 0) {
        setTimeRemaining('Time expired');
        setIsExpired(true);
        setPercentRemaining(0);
        // Only call onTimeExpired once
        if (onTimeExpired && !hasCalledExpiredCallback.current) {
          hasCalledExpiredCallback.current = true;
          console.log('[MissionTimer] Time expired - calling onTimeExpired callback');
          onTimeExpired();
        }
        return;
      }

      // Calculate time remaining
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      // Format time string
      if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
      } else if (minutes > 0) {
        setTimeRemaining(`${minutes}m ${seconds}s`);
      } else {
        setTimeRemaining(`${seconds}s`);
      }

      // Calculate percentage remaining (assuming 60 minute default)
      const totalTime = 60 * 60 * 1000; // 60 minutes in milliseconds
      const percent = Math.max(0, Math.min(100, (diff / totalTime) * 100));
      setPercentRemaining(percent);
    };

    // Update immediately
    updateTimer();

    // Update every second
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [deadline, onTimeExpired]);

  const timerColorClass = (() => {
    if (isExpired) return 'text-red-400';
    if (percentRemaining < 20) return 'text-red-400';
    if (percentRemaining < 50) return 'text-yellow-400';
    return 'text-emerald-300';
  })();

  // When no deadline, only show a small tab-switch badge (like V3) if there were switches
  if (!deadline) {
    if (!tabSwitchCount || tabSwitchCount <= 0) return null;
    return (
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="fixed top-6 right-6 z-50"
      >
        <span
          className={`text-xs sm:text-sm flex items-center gap-1 px-2.5 py-1 rounded-lg ${
            tabSwitchCount >= 3
              ? 'text-red-400 bg-red-500/20 border border-red-500/40'
              : 'text-yellow-300 bg-yellow-500/20 border border-yellow-500/40'
          }`}
        >
          <EyeOff className="w-4 h-4" />
          {tabSwitchCount} tab switch{tabSwitchCount !== 1 ? 'es' : ''}
        </span>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed top-6 right-6 z-50"
    >
      <div className="flex items-center gap-2">
        <span
          className={`text-xs sm:text-sm font-mono font-semibold flex items-center gap-1.5 px-3 py-1 rounded-lg border ${
            isExpired
              ? 'bg-red-500/20 border-red-500/40'
              : percentRemaining < 20
                ? 'bg-red-500/15 border-red-500/40'
                : percentRemaining < 50
                  ? 'bg-yellow-500/15 border-yellow-500/40'
                  : 'bg-emerald-500/15 border-emerald-500/40'
          } ${timerColorClass}`}
        >
          <Timer className="w-4 h-4" />
          {timeRemaining || '...'}
        </span>

        {tabSwitchCount !== undefined && tabSwitchCount > 0 && (
          <span
            className={`text-xs sm:text-sm flex items-center gap-1 px-2.5 py-1 rounded-lg ${
              tabSwitchCount >= 3
                ? 'text-red-400 bg-red-500/20 border border-red-500/40'
                : 'text-yellow-300 bg-yellow-500/20 border border-yellow-500/40'
            }`}
          >
            <EyeOff className="w-4 h-4" />
            {tabSwitchCount} tab switch{tabSwitchCount !== 1 ? 'es' : ''}
          </span>
        )}
      </div>
    </motion.div>
  );
}
