import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, X } from "lucide-react";
import { GradientButton } from "@/components/v2/ui/gradient-button";

interface WarningModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  reasons: string[];
  onConfirm?: () => void;
  confirmText?: string;
}

export default function WarningModal({
  isOpen,
  onClose,
  title,
  reasons,
  onConfirm,
  confirmText = "I Understand",
}: WarningModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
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
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-yellow-500/20">
                <AlertTriangle className="w-5 h-5 text-yellow-400" />
              </div>
              <h2 className="text-xl font-[400] text-white">{title}</h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors shrink-0 p-1 rounded hover:bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-6">
            <div className="space-y-4">
              <p className="text-white/90 text-base font-[400] leading-relaxed">
                The following requirements do not match the candidate's preferences:
              </p>
              <div className="space-y-3">
                {reasons.map((reason, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="flex items-start gap-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                  >
                    <div className="flex-shrink-0 w-6 h-6 rounded-full bg-yellow-500/20 flex items-center justify-center mt-0.5">
                      <span className="text-yellow-400 text-xs font-medium">!</span>
                    </div>
                    <p className="text-white/90 font-[400] leading-relaxed flex-1">{reason}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-6 border-t border-[#6A0DAD]/30 bg-[#1C1C1E]">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 rounded-lg font-[400] text-white/70 hover:text-white transition-colors"
            >
              Cancel
            </button>
            {onConfirm && (
              <GradientButton
                type="button"
                onClick={onConfirm}
              >
                {confirmText}
              </GradientButton>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

