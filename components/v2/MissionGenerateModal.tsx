/**
 * MissionGenerateModal Component
 * Modal shown when generating a new mission with loading state
 */

import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Zap, X, AlertCircle, CheckCircle } from 'lucide-react';

interface MissionGenerateModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: 'generating' | 'success' | 'error';
  blueprintName?: string;
  error?: string;
  onRetry?: () => void;
  onContinue?: () => void;
}

export default function MissionGenerateModal({
  isOpen,
  onClose,
  status,
  blueprintName,
  error,
  onRetry,
  onContinue,
}: MissionGenerateModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={status !== 'generating' ? onClose : undefined}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 flex items-center justify-center z-50 p-4"
          >
            <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
              {/* Close Button (only when not generating) */}
              {status !== 'generating' && (
                <button
                  onClick={onClose}
                  className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              )}

              {/* Content */}
              <div className="p-8">
                {status === 'generating' && (
                  <div className="text-center">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                      className="inline-block mb-6"
                    >
                      <div className="w-16 h-16 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 flex items-center justify-center">
                        <Zap className="w-8 h-8 text-white" />
                      </div>
                    </motion.div>

                    <h3 className="text-xl font-bold text-white mb-2">
                      Generating Your Mission
                    </h3>
                    {blueprintName && (
                      <p className="text-sm text-gray-400 mb-6">
                        Based on: <span className="text-purple-400">{blueprintName}</span>
                      </p>
                    )}

                    <div className="space-y-3 text-left">
                      <GenerationStep
                        step={1}
                        label="Personalizing story context"
                        status="complete"
                      />
                      <GenerationStep
                        step={2}
                        label="Introducing subtle bug"
                        status="active"
                      />
                      <GenerationStep
                        step={3}
                        label="Preparing test suite"
                        status="pending"
                      />
                    </div>

                    <p className="text-xs text-gray-500 mt-6">
                      This may take 10-20 seconds...
                    </p>
                  </div>
                )}

                {status === 'success' && (
                  <div className="text-center">
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring' }}
                      className="inline-block mb-6"
                    >
                      <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
                        <CheckCircle className="w-8 h-8 text-green-400" />
                      </div>
                    </motion.div>

                    <h3 className="text-xl font-bold text-white mb-2">
                      Mission Ready!
                    </h3>
                    <p className="text-sm text-gray-400 mb-6">
                      Your personalized mission has been generated.
                    </p>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={onContinue}
                      className="w-full py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-lg font-medium flex items-center justify-center gap-2 hover:from-green-600 hover:to-emerald-600 transition-all shadow-lg shadow-green-500/20"
                    >
                      <Zap className="w-5 h-5" />
                      Start Mission
                    </motion.button>
                  </div>
                )}

                {status === 'error' && (
                  <div className="text-center">
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring' }}
                      className="inline-block mb-6"
                    >
                      <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center">
                        <AlertCircle className="w-8 h-8 text-red-400" />
                      </div>
                    </motion.div>

                    <h3 className="text-xl font-bold text-white mb-2">
                      Generation Failed
                    </h3>
                    <p className="text-sm text-gray-400 mb-6">
                      {error || 'Something went wrong while generating your mission.'}
                    </p>

                    <div className="flex gap-3">
                      <button
                        onClick={onClose}
                        className="flex-1 py-3 bg-white/10 text-white rounded-lg font-medium hover:bg-white/20 transition-all"
                      >
                        Cancel
                      </button>
                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={onRetry}
                        className="flex-1 py-3 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg font-medium flex items-center justify-center gap-2 hover:from-purple-600 hover:to-blue-600 transition-all shadow-lg shadow-purple-500/20"
                      >
                        <Loader2 className="w-4 h-4" />
                        Try Again
                      </motion.button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

interface GenerationStepProps {
  step: number;
  label: string;
  status: 'pending' | 'active' | 'complete';
}

function GenerationStep({ step, label, status }: GenerationStepProps) {
  return (
    <div className="flex items-center gap-3">
      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
        status === 'complete'
          ? 'bg-green-500/20 text-green-400'
          : status === 'active'
          ? 'bg-purple-500/20 text-purple-400'
          : 'bg-white/10 text-gray-500'
      }`}>
        {status === 'complete' ? (
          <CheckCircle className="w-4 h-4" />
        ) : status === 'active' ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          step
        )}
      </div>
      <span className={`text-sm ${
        status === 'complete'
          ? 'text-green-400'
          : status === 'active'
          ? 'text-white'
          : 'text-gray-500'
      }`}>
        {label}
      </span>
    </div>
  );
}
