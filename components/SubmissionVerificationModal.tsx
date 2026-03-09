import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, X, Code, FileText, AlertTriangle } from "lucide-react";

interface SubmissionVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  missionTitle: string;
  submissionType: "technical" | "non-technical";
  submissionText?: string;
  taskTwo?: string;
  taskThree?: string;
  taskFour?: string;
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
  taskTwo,
  taskThree,
  taskFour,
  code,
  language,
  isSubmitting = false,
}: SubmissionVerificationModalProps) {
  if (!isOpen) return null;

  // Helper to check if HTML content is empty
  const isContentEmpty = (html: string | undefined): boolean => {
    if (!html) return true;
    const text = html.replace(/<[^>]*>/g, "").trim();
    return text.length === 0;
  };

  // For non-technical, check if all 4 tasks have content
  const hasNonTechContent = !isContentEmpty(submissionText) || !isContentEmpty(taskTwo) || !isContentEmpty(taskThree) || !isContentEmpty(taskFour);
  
  const hasContent = submissionType === "technical" 
    ? (code && code.trim().length > 0)
    : hasNonTechContent;

  // Strip HTML tags for preview
  const stripHtml = (html: string | undefined): string => {
    if (!html) return "";
    return html.replace(/<[^>]*>/g, "").trim();
  };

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
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 md:py-0"
          >
            <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              {/* Header */}
              <div className="sticky top-0 flex items-center justify-between p-6 border-b border-white/10 bg-[#1C1C1E]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/20">
                    <CheckCircle className="w-5 h-5 text-purple-400" />
                  </div>
                  <h2 className="text-2xl font-semibold text-white">
                    Verify Submission
                  </h2>
                </div>
                <motion.button
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="text-gray-400 hover:text-white transition-colors shrink-0 p-1 rounded hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </div>

              {/* Content */}
              <div className="p-6 space-y-6">
                <div className="space-y-1">
                  <p className="text-white/90 text-base font-[400] leading-relaxed">
                    Please review your submission before confirming.
                  </p>
                  <p className="text-white/60 text-sm font-[400]">
                    Once submitted, you cannot edit your response.
                  </p>
                </div>

                {/* Mission Title */}
                <div className="bg-white/5 border border-white/10 rounded-lg p-4 space-y-1">
                  <p className="text-xs text-white/60 font-[400] uppercase tracking-wide">Mission</p>
                  <p className="text-white font-[400] text-base">{missionTitle}</p>
                </div>

                {/* Submission Type */}
                <div className="bg-white/5 border border-white/10 rounded-lg p-4 space-y-3">
                  <p className="text-xs text-white/60 font-[400] uppercase tracking-wide">Submission Type</p>
                  <div className="flex items-center gap-3">
                    {submissionType === "technical" ? (
                      <>
                        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                          <Code className="w-5 h-5 text-purple-400" />
                        </div>
                        <span className="text-white font-medium text-base flex-1">Technical (Code Submission)</span>
                        {language && (
                          <span className="px-3 py-1 bg-purple-500/20 text-purple-300 rounded-lg text-xs font-medium border border-purple-500/30">
                            {language}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                          <FileText className="w-5 h-5 text-purple-400" />
                        </div>
                        <span className="text-white font-medium text-base">Non-Technical (Text Response)</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Submission Preview */}
                <div className="bg-white/5 border border-white/10 rounded-lg p-4 space-y-3">
                  <p className="text-xs text-white/60 font-[400] uppercase tracking-wide">Preview</p>
                  {submissionType === "technical" ? (
                    <div className="space-y-2">
                      {code && code.trim() ? (
                        <>
                          <div className="bg-[#0D0D0D] rounded-lg p-4 border border-white/10 max-h-48 overflow-y-auto">
                            <pre className="text-sm text-white/80 font-mono whitespace-pre-wrap break-words leading-relaxed">
                              {code.length > 500 ? `${code.substring(0, 500)}...` : code}
                            </pre>
                          </div>
                          <p className="text-xs text-white/50 font-[400]">
                            {code.length} character{code.length !== 1 ? 's' : ''}
                            {code.length > 500 && ' (truncated)'}
                          </p>
                        </>
                      ) : (
                        <p className="text-yellow-400 text-sm font-[400]">No code provided</p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-64 overflow-y-auto">
                      {/* Task 1 */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 text-xs font-semibold">1</span>
                          <span className="text-sm text-white/80 font-medium">Task 1</span>
                          {!isContentEmpty(submissionText) && (
                            <span className="ml-auto text-xs text-green-400">✓ Completed</span>
                          )}
                        </div>
                        <div className="bg-[#0D0D0D] rounded-lg p-3 border border-white/10">
                          <p className="text-sm text-white/70 whitespace-pre-wrap break-words leading-relaxed font-[400]">
                            {isContentEmpty(submissionText) 
                              ? <span className="text-yellow-400 italic">No response</span>
                              : stripHtml(submissionText).substring(0, 150) + (stripHtml(submissionText).length > 150 ? '...' : '')}
                          </p>
                        </div>
                      </div>

                      {/* Task 2 */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 text-xs font-semibold">2</span>
                          <span className="text-sm text-white/80 font-medium">Task 2</span>
                          {!isContentEmpty(taskTwo) && (
                            <span className="ml-auto text-xs text-green-400">✓ Completed</span>
                          )}
                        </div>
                        <div className="bg-[#0D0D0D] rounded-lg p-3 border border-white/10">
                          <p className="text-sm text-white/70 whitespace-pre-wrap break-words leading-relaxed font-[400]">
                            {isContentEmpty(taskTwo) 
                              ? <span className="text-yellow-400 italic">No response</span>
                              : stripHtml(taskTwo).substring(0, 150) + (stripHtml(taskTwo).length > 150 ? '...' : '')}
                          </p>
                        </div>
                      </div>

                      {/* Task 3 */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 text-xs font-semibold">3</span>
                          <span className="text-sm text-white/80 font-medium">Task 3</span>
                          {!isContentEmpty(taskThree) && (
                            <span className="ml-auto text-xs text-green-400">✓ Completed</span>
                          )}
                        </div>
                        <div className="bg-[#0D0D0D] rounded-lg p-3 border border-white/10">
                          <p className="text-sm text-white/70 whitespace-pre-wrap break-words leading-relaxed font-[400]">
                            {isContentEmpty(taskThree) 
                              ? <span className="text-yellow-400 italic">No response</span>
                              : stripHtml(taskThree).substring(0, 150) + (stripHtml(taskThree).length > 150 ? '...' : '')}
                          </p>
                        </div>
                      </div>

                      {/* Task 4 */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 text-xs font-semibold">4</span>
                          <span className="text-sm text-white/80 font-medium">Task 4</span>
                          {!isContentEmpty(taskFour) && (
                            <span className="ml-auto text-xs text-green-400">✓ Completed</span>
                          )}
                        </div>
                        <div className="bg-[#0D0D0D] rounded-lg p-3 border border-white/10">
                          <p className="text-sm text-white/70 whitespace-pre-wrap break-words leading-relaxed font-[400]">
                            {isContentEmpty(taskFour) 
                              ? <span className="text-yellow-400 italic">No response</span>
                              : stripHtml(taskFour).substring(0, 150) + (stripHtml(taskFour).length > 150 ? '...' : '')}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {!hasContent && (
                  <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-yellow-500/20 flex items-center justify-center mt-0.5">
                        <AlertTriangle className="w-4 h-4 text-yellow-400" />
                      </div>
                      <p className="text-yellow-400 text-sm font-[400] leading-relaxed">
                        Your submission appears to be empty. Are you sure you want to continue?
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="sticky bottom-0 flex items-center justify-end gap-3 p-6 border-t border-white/10 bg-[#1C1C1E]">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="flex items-center justify-center px-6 py-3 rounded-lg font-medium text-gray-400 hover:text-white bg-white/5 border border-white/10 hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onConfirm}
                  disabled={isSubmitting}
                  className="flex items-center justify-center px-6 py-3 rounded-lg font-medium text-white bg-purple-600 hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? "Submitting..." : "Confirm Submission"}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
