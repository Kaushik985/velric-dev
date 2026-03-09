import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, MessageCircle, CheckCircle, XCircle, Loader2, Sparkles, AlertTriangle } from 'lucide-react';
import { useSnackbar } from '@/hooks/useSnackbar';
import { api } from '@/utils/apiClient';

interface ReplySuggestion {
  id: string;
  message: string;
  type: 'positive' | 'negative';
}

interface CandidateReplyModalProps {
  isOpen: boolean;
  onClose: () => void;
  messageId: string;
  messageTitle: string;
  messageContent: string;
  messageType: string;
  recruiterName: string | null;
  recruiterId: string | null;
  onReplySubmitted?: () => void;
}

export function CandidateReplyModal({
  isOpen,
  onClose,
  messageId,
  messageTitle,
  messageContent,
  messageType,
  recruiterName,
  recruiterId,
  onReplySubmitted,
}: CandidateReplyModalProps) {
  const { showSnackbar } = useSnackbar();
  const [suggestions, setSuggestions] = useState<ReplySuggestion[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [selectedSuggestion, setSelectedSuggestion] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [isCheckingPersonalInfo, setIsCheckingPersonalInfo] = useState(false);
  const [isCustomMode, setIsCustomMode] = useState(false);

  // Fetch AI suggestions when modal opens
  const fetchSuggestions = useCallback(async () => {
    if (!messageContent) return;
    
    setIsLoadingSuggestions(true);
    try {
      const response = await api.post('/api/candidate/generate-reply-suggestions', {
        messageContent,
        messageTitle,
        messageType,
      });

      if (response.success && response.suggestions) {
        setSuggestions(response.suggestions);
      }
    } catch (error) {
      console.error('Failed to fetch suggestions:', error);
      // Fallback suggestions will be handled by the API
    } finally {
      setIsLoadingSuggestions(false);
    }
  }, [messageContent, messageTitle, messageType]);

  useEffect(() => {
    if (isOpen && messageContent) {
      fetchSuggestions();
    }
    // Reset state when modal closes
    if (!isOpen) {
      setSuggestions([]);
      setSelectedSuggestion(null);
      setShowConfirm(false);
      setConfirmMessage('');
      setCustomMessage('');
      setIsCustomMode(false);
    }
  }, [isOpen, fetchSuggestions, messageContent]);

  const handleSelectSuggestion = (suggestion: ReplySuggestion) => {
    setSelectedSuggestion(suggestion.id);
    setConfirmMessage(suggestion.message);
    setIsCustomMode(false);
    setShowConfirm(true);
  };

  const handleCustomMessageSubmit = async () => {
    if (!customMessage.trim()) {
      showSnackbar('Please enter a message', 'error');
      return;
    }

    // Check for personal information
    setIsCheckingPersonalInfo(true);
    try {
      const response = await api.post('/api/candidate/check-personal-info', {
        message: customMessage,
      });

      if (response.success && response.containsPersonalInfo) {
        showSnackbar(
          response.reason || 'Sending personal information is not allowed. Please remove any personal details.',
          'error'
        );
        setIsCheckingPersonalInfo(false);
        return;
      }

      // If no personal info detected, proceed to confirmation
      setConfirmMessage(customMessage);
      setIsCustomMode(true);
      setShowConfirm(true);
    } catch (error: any) {
      console.error('Error checking personal info:', error);
      showSnackbar('Failed to validate message. Please try again.', 'error');
    } finally {
      setIsCheckingPersonalInfo(false);
    }
  };

  const handleConfirmReply = async () => {
    if (!confirmMessage.trim()) {
      showSnackbar('Please select a reply option', 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await api.post('/api/candidate/send-reply', {
        messageId,
        replyMessage: confirmMessage,
        recruiterId,
      });

      if (response.success) {
        showSnackbar('Reply sent successfully!', 'success');
        setSelectedSuggestion(null);
        setShowConfirm(false);
        setCustomMessage('');
        onClose();

        if (onReplySubmitted) {
          onReplySubmitted();
        }
      } else {
        showSnackbar(response.error || 'Failed to send reply', 'error');
      }
    } catch (error: any) {
      console.error('Error sending reply:', error);
      showSnackbar(error.message || 'Failed to send reply', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get suggestion type for styling
  const getSelectedSuggestionType = () => {
    if (isCustomMode) return 'custom';
    const suggestion = suggestions.find(s => s.id === selectedSuggestion);
    return suggestion?.type || 'positive';
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-gradient-to-b from-gray-900 to-gray-950 border border-white/10 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            {/* Header */}
            <div className="sticky top-0 bg-gradient-to-b from-gray-900 to-gray-900/95 border-b border-white/10 px-6 py-4 flex items-center justify-between z-10">
              <div className="flex items-center gap-3">
                <MessageCircle className="w-5 h-5 text-blue-400" />
                <div>
                  <h2 className="text-lg font-bold text-white">Reply to Message</h2>
                  <p className="text-sm text-gray-400">{messageTitle}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-white/10 rounded-lg transition-colors text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6">
              {!showConfirm ? (
                <>
                  {/* AI-Powered Suggestions Header */}
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    <span className="text-sm text-purple-400 font-medium">AI-Suggested Replies</span>
                  </div>

                  {/* Loading State */}
                  {isLoadingSuggestions ? (
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      {[1, 2, 3, 4].map((i) => (
                        <div
                          key={i}
                          className="p-4 rounded-lg border border-white/10 bg-white/5 animate-pulse"
                        >
                          <div className="flex justify-center mb-2">
                            <div className="w-5 h-5 bg-white/10 rounded-full" />
                          </div>
                          <div className="h-4 bg-white/10 rounded w-3/4 mx-auto" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    /* Reply Options - 2x2 Grid */
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      {suggestions.map((suggestion) => (
                        <button
                          key={suggestion.id}
                          onClick={() => handleSelectSuggestion(suggestion)}
                          className={`p-4 rounded-lg border transition-all text-center ${
                            suggestion.type === 'positive'
                              ? 'border-green-500/30 bg-green-500/10 hover:bg-green-500/20'
                              : 'border-red-500/30 bg-red-500/10 hover:bg-red-500/20'
                          }`}
                        >
                          <div className="flex justify-center mb-2">
                            {suggestion.type === 'positive' ? (
                              <CheckCircle className="w-5 h-5 text-green-400" />
                            ) : (
                              <XCircle className="w-5 h-5 text-red-400" />
                            )}
                          </div>
                          <p className="text-sm font-medium text-white">{suggestion.message}</p>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Custom Message Section */}
                  <div className="mb-6">
                    <div className="flex items-center gap-2 mb-3">
                      <MessageCircle className="w-4 h-4 text-gray-400" />
                      <span className="text-sm text-gray-400">Or write your own reply</span>
                    </div>
                    <div className="relative">
                      <textarea
                        value={customMessage}
                        onChange={(e) => setCustomMessage(e.target.value)}
                        placeholder="Type your custom message here..."
                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 resize-none"
                        rows={3}
                        maxLength={500}
                      />
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Personal info (phone, email, address) not allowed</span>
                        </div>
                        <span className="text-xs text-gray-500">{customMessage.length}/500</span>
                      </div>
                    </div>
                    <button
                      onClick={handleCustomMessageSubmit}
                      disabled={!customMessage.trim() || isCheckingPersonalInfo}
                      className="mt-3 w-full px-4 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isCheckingPersonalInfo ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Checking message...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          Send Custom Reply
                        </>
                      )}
                    </button>
                  </div>

                  {/* Close Button */}
                  <button
                    onClick={onClose}
                    className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors text-gray-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                /* Confirmation View */
                <div className="space-y-6">
                  <div>
                    <p className="text-sm text-gray-400 mb-3">You're about to reply with:</p>
                    <div className="bg-white/5 border border-white/10 rounded-lg p-4 text-white">
                      {confirmMessage}
                    </div>
                  </div>

                  <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                    <p className="text-sm text-blue-200">
                      This will be sent to{' '}
                      <span className="font-semibold">
                        {recruiterName || 'the recruiter'}
                      </span>
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => setShowConfirm(false)}
                      disabled={isSubmitting}
                      className="flex-1 px-4 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors text-gray-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleConfirmReply}
                      disabled={isSubmitting}
                      className={`flex-1 px-4 py-2 rounded-lg transition-colors text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
                        getSelectedSuggestionType() === 'negative'
                          ? 'bg-red-500 hover:bg-red-600'
                          : 'bg-green-600 hover:bg-green-700'
                      }`}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          Send Reply
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default CandidateReplyModal;
