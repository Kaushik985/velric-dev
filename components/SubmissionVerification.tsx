import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, X, Code, FileText } from "lucide-react";

interface SubmissionVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  missionTitle: string;
  submissionType: "technical" | "non-technical";
  submissionText?: string;
  code?: string;
  language?: string;
  isSubmitting?: boolean;
}

export default function SubmissionVerificationModal({
  isOpen,
  onClose,
  onConfirm,
  missionTitle,
  submissionType,
  submissionText,
  code,
  language,
  isSubmitting = false,
}: SubmissionVerificationModalProps) {
  if (!isOpen) return null;

  const hasContent = submissionType === "technical" 
    ? (code && code.trim().length > 0)
    : (submissionText && submissionText.trim().length > 0);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 md:py-0"
          >
            <div className="bg-[#1C1C1E] border border-gray-800 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              {/* Header */}
              <div className="sticky top-0 flex items-center justify-between p-6 border-b border-gray-800 bg-[#1C1C1E]">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center">
                    <CheckCircle className="w-6 h-6 text-white" />
                  </div>
                  <h2 className="text-2xl font-bold text-white">
                    Verify Submission
                  </h2>
                </div>
                <motion.button
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="p-2 hover:bg-gray-800 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <X className="w-6 h-6 text-gray-400" />
                </motion.button>
              </div>

              {/* Content */}
              <div className="p-6 space-y-6">
                <div>
                  <p className="text-gray-400 mb-4">
                    Please review your submission before confirming. Once submitted, you cannot edit your response.
                  </p>
                </div>

                {/* Mission Title */}
                <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-700">
                  <p className="text-sm text-gray-400 mb-1">Mission</p>
                  <p className="text-white font-medium">{missionTitle}</p>
                </div>

                {/* Submission Type */}
                <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-700">
                  <p className="text-sm text-gray-400 mb-2">Submission Type</p>
                  <div className="flex items-center gap-2">
                    {submissionType === "technical" ? (
                      <>
                        <Code className="w-5 h-5 text-purple-400" />
                        <span className="text-white font-medium">Technical (Code Submission)</span>
                        {language && (
                          <span className="ml-auto px-2 py-1 bg-purple-500/20 text-purple-300 rounded text-xs font-medium">
                            {language}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <FileText className="w-5 h-5 text-cyan-400" />
                        <span className="text-white font-medium">Non-Technical (Text Response)</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Submission Preview */}
                <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-700">
                  <p className="text-sm text-gray-400 mb-2">Preview</p>
                  {submissionType === "technical" ? (
                    <div className="space-y-2">
                      {code && code.trim() ? (
                        <>
                          <div className="bg-[#0D0D0D] rounded p-3 border border-gray-700 max-h-48 overflow-y-auto">
                            <pre className="text-sm text-gray-300 font-mono whitespace-pre-wrap break-words">
                              {code.length > 500 ? `${code.substring(0, 500)}...` : code}
                            </pre>
                          </div>
                          <p className="text-xs text-gray-500">
                            {code.length} character{code.length !== 1 ? 's' : ''}
                            {code.length > 500 && ' (truncated)'}
                          </p>
                        </>
                      ) : (
                        <p className="text-yellow-400 text-sm">No code provided</p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {submissionText && submissionText.trim() ? (
                        <>
                          <div className="bg-[#0D0D0D] rounded p-3 border border-gray-700 max-h-48 overflow-y-auto">
                            <p className="text-sm text-gray-300 whitespace-pre-wrap break-words">
                              {submissionText.length > 500 ? `${submissionText.substring(0, 500)}...` : submissionText}
                            </p>
                          </div>
                          <p className="text-xs text-gray-500">
                            {submissionText.length} character{submissionText.length !== 1 ? 's' : ''}
                            {submissionText.length > 500 && ' (truncated)'}
                          </p>
                        </>
                      ) : (
                        <p className="text-yellow-400 text-sm">No response provided</p>
                      )}
                    </div>
                  )}
                </div>

                {!hasContent && (
                  <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
                    <p className="text-yellow-400 text-sm">
                      ⚠️ Your submission appears to be empty. Are you sure you want to continue?
                    </p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="sticky bottom-0 flex items-center justify-end gap-4 p-6 border-t border-gray-800 bg-[#1C1C1E]">
                <motion.button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-6 py-3 rounded-lg font-medium text-gray-300 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="button"
                  onClick={onConfirm}
                  disabled={isSubmitting}
                  className="px-6 py-3 rounded-lg font-medium text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-purple-600 to-purple-500 hover:shadow-lg"
                  whileHover={!isSubmitting ? { scale: 1.02 } : {}}
                  whileTap={!isSubmitting ? { scale: 0.98 } : {}}
                >
                  {isSubmitting ? "Submitting..." : "Confirm Submission"}
                </motion.button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
