import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { GradientButton } from "@/components/v2/ui/gradient-button";

export type WarningType = "intentional" | "accidental";

interface FullscreenExitWarningModalProps {
  isOpen: boolean;
  warningType: WarningType;
  exitCount: number;
  penaltyPercentage: number;
  onClose: () => void;
  onConfirmExit: () => void;
  onReEnterFullscreen: () => void;
}

export default function FullscreenExitWarningModal({
  isOpen,
  onConfirmExit,
  onReEnterFullscreen,
}: FullscreenExitWarningModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100]"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 z-[101] flex items-center justify-center px-4"
          >
            <div className="bg-[#1C1C1E] border border-red-500/30 rounded-lg max-w-md w-full overflow-hidden shadow-2xl">
              {/* Header */}
              <div className="p-6 border-b border-[#6A0DAD]/30 bg-[#1C1C1E]">
                <h2 className="text-xl font-semibold text-white">
                  Exit Fullscreen Mode?
                </h2>
              </div>

              {/* Content */}
              <div className="p-6 space-y-6">
                {/* Icon */}
                <div className="flex justify-center">
                  <AlertTriangle className="w-12 h-12 text-red-400" />
                </div>

                {/* Message */}
                <p className="text-gray-300 text-center leading-relaxed">
                  If you quit fullscreen mode, your mission will be automatically submitted and you will be graded 0.
                </p>
              </div>

              {/* Footer with Buttons */}
              <div className="flex gap-3 p-6 border-t border-[#6A0DAD]/30 bg-[#1C1C1E]">
                {/* Go Back button - re-enters fullscreen */}
                <GradientButton
                  onClick={onReEnterFullscreen}
                  className="flex-1"
                >
                  Go Back
                </GradientButton>
                
                {/* Confirm exit button */}
                <motion.button
                  onClick={onConfirmExit}
                  className="flex-1 px-4 py-3 rounded-lg font-medium text-white transition-colors bg-red-600 hover:bg-red-700"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Yes, Exit & Submit
                </motion.button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
