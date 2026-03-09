import { motion, AnimatePresence } from 'framer-motion';
import { Clock, AlertTriangle, X, Play } from 'lucide-react';
import { parseTimeEstimate } from '@/lib/timerUtils';
import { GradientButton } from '@/components/v2/ui/gradient-button';

interface MissionStartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  missionTitle: string;
  timeEstimate: string;
  isStarting?: boolean;
}

export default function MissionStartModal({
  isOpen,
  onClose,
  onConfirm,
  missionTitle,
  timeEstimate,
  isStarting = false,
}: MissionStartModalProps) {
  if (!isOpen) return null;

  const durationMs = parseTimeEstimate(timeEstimate);
  const hours = Math.floor(durationMs / (60 * 60 * 1000));
  const minutes = Math.floor((durationMs % (60 * 60 * 1000)) / (60 * 1000));

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-md overflow-hidden rounded-lg border border-[#9333EA]/30 bg-[#1C1C1E] backdrop-blur-sm"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-[#6A0DAD]/30">
              <div className="flex items-center space-x-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#9333EA]/20">
                  <Clock className="w-5 h-5 text-[#C084FC]" />
                </div>
                <h2 className="text-xl font-[400] text-white">Start Mission</h2>
              </div>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-white transition-colors shrink-0 p-1 rounded hover:bg-white/5"
                disabled={isStarting}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              <div className="space-y-2">
                <h3 className="text-xl font-[400] text-white leading-tight">{missionTitle}</h3>
                <p className="text-white/70 text-sm font-[400] leading-relaxed">
                  Are you ready to begin this mission?
                </p>
              </div>

              {/* Time Estimate */}
              <div className="bg-[#9333EA]/10 border border-[#9333EA]/30 rounded-lg p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-[#9333EA]/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-[#C084FC]" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-white/60 font-[400] uppercase tracking-wide">Time Limit</p>
                    <p className="text-lg font-[400] text-white mt-1">
                      {hours > 0 && `${hours} hour${hours !== 1 ? 's' : ''}`}
                      {hours > 0 && minutes > 0 && ' '}
                      {minutes > 0 && `${minutes} minute${minutes !== 1 ? 's' : ''}`}
                      {hours === 0 && minutes === 0 && timeEstimate}
                    </p>
                  </div>
                </div>
              </div>

              {/* Warning */}
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-yellow-500/20 flex items-center justify-center mt-0.5">
                    <AlertTriangle className="w-5 h-5 text-yellow-400" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-[500] text-yellow-200">Timer will start immediately</p>
                    <p className="text-sm text-yellow-200/80 font-[400] leading-relaxed">
                      Once you start, the timer will begin counting down. Make sure you're ready to begin working on this mission.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 p-6 border-t border-[#6A0DAD]/30 bg-[#1C1C1E]">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 rounded-lg font-[400] text-white/70 hover:text-white transition-colors"
                disabled={isStarting}
              >
                Cancel
              </button>
              <GradientButton
                type="button"
                onClick={onConfirm}
                disabled={isStarting}
                className="flex items-center gap-2"
              >
                {isStarting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Starting...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Start Mission
                  </>
                )}
              </GradientButton>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
