import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, AlertCircle, Edit2 } from 'lucide-react';
import { api } from '@/utils/apiClient';

interface SendMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateId: string;
  candidateName: string;
  onMessageSent: () => void;
  showSnackbar: (message: string, type: 'success' | 'error') => void;
}

// Predefined messages for interview scheduling
const PREDEFINED_MESSAGES = [
  {
    id: 'interview-1',
    title: 'Interview Slot Request 1',
    message: `Hi {candidateName}, I saw your profile and we wanted to connect but it seems that you haven't chosen any interview slot. Kindly do the same so that we can work on it. Looking forward to hearing from you!`
  },
  {
    id: 'interview-2',
    title: 'Interview Slot Request 2',
    message: `Hello {candidateName}, We're excited about your profile! We noticed you haven't selected an interview time slot yet. Could you please choose a slot that works best for you? We're flexible and ready to accommodate your schedule.`
  },
  {
    id: 'interview-3',
    title: 'Interview Slot Request 3',
    message: `Hey {candidateName}, Thanks for your interest! We'd love to chat with you, but we need you to select an interview slot first. Please pick a time that suits you best, and let's get this scheduled!`
  },
  {
    id: 'interview-4',
    title: 'Interview Slot Request 4',
    message: `Hi {candidateName}, We're impressed with your background! To move forward, please select your preferred interview time slot. We have flexible options available and look forward to speaking with you soon.`
  }
];

export default function SendMessageModal({
  isOpen,
  onClose,
  candidateId,
  candidateName,
  onMessageSent,
  showSnackbar,
}: SendMessageModalProps) {
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);
  const [confirmTitle, setConfirmTitle] = useState<string | null>(null);

  const handleSelectTemplate = (templateMessage: string) => {
    const finalMessage = templateMessage.replace(/{candidateName}/g, candidateName);
    setMessage(finalMessage);
  };

  const handleQuickSend = async (templateMessage: string) => {
    const finalMessage = templateMessage.replace(/{candidateName}/g, candidateName);
    setError('');
    setIsSubmitting(true);

    try {
      const response = await api.post('/api/recruiter/send-message', {
        candidateId,
        message: finalMessage.trim(),
      });

      if (!response.success) {
        throw new Error(response.error || 'Failed to send message');
      }

      showSnackbar('Message sent successfully', 'success');
      setMessage('');
      onMessageSent();
      onClose();
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to send message';
      setError(errorMessage);
      showSnackbar(errorMessage, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmSend = async () => {
    if (!confirmMessage) return;
    await handleQuickSend(confirmMessage);
    setConfirmMessage(null);
    setConfirmTitle(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!message.trim()) {
      setError('Please enter a message');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await api.post('/api/recruiter/send-message', {
        candidateId,
        message: message.trim(),
      });

      if (!response.success) {
        throw new Error(response.error || 'Failed to send message');
      }

      showSnackbar('Message sent successfully', 'success');
      setMessage('');
      onMessageSent();
      onClose();
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to send message';
      setError(errorMessage);
      showSnackbar(errorMessage, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const isEditing = message.length > 0;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-gray-900 rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-700 sticky top-0 bg-gray-900">
            <h2 className="text-lg font-semibold text-white">
              Send Message to {candidateName}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6">
            {error && (
              <div className="mb-4 p-3 bg-red-900/20 border border-red-500/50 rounded-lg flex gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-300">{error}</p>
              </div>
            )}

            {!isEditing && (
              <>
                {/* Custom Message Input */}
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <p className="text-gray-400 text-sm mb-3">Write a custom message:</p>
                    <textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Type your custom message here..."
                      className="w-full h-32 p-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 resize-none"
                    />
                    <p className="text-xs text-gray-400 mt-2">
                      {message.length} characters
                    </p>
                  </div>

                  {/* Buttons */}
                  <div className="flex gap-3 pt-4">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={isSubmitting}
                      className="flex-1 px-4 py-2 rounded-lg border border-gray-600 text-gray-300 hover:text-white hover:border-gray-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || !message.trim()}
                      className="flex-1 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4" />
                      {isSubmitting ? 'Sending...' : 'Send'}
                    </button>
                  </div>
                </form>

                {/* Divider */}
                <div className="flex items-center gap-3 my-6">
                  <div className="flex-1 h-px bg-gray-700"></div>
                  <p className="text-xs text-gray-400 uppercase">Or</p>
                  <div className="flex-1 h-px bg-gray-700"></div>
                </div>

                {/* Predefined Messages Section */}
                <div>
                  <p className="text-gray-400 text-sm mb-4">Or use a predefined message:</p>
                  <div className="grid grid-cols-2 gap-3">
                    {PREDEFINED_MESSAGES.map((template) => (
                      <button
                        key={template.id}
                        onClick={() => {
                          setConfirmMessage(template.message);
                          setConfirmTitle(template.title);
                        }}
                        disabled={isSubmitting}
                        className="text-left p-3 bg-gray-800 border border-gray-700 rounded-lg hover:border-purple-500/50 hover:bg-gray-800/80 transition-all disabled:opacity-50 disabled:cursor-not-allowed group cursor-pointer"
                      >
                        <p className="text-sm font-medium text-white mb-1">
                          {template.title}
                        </p>
                        <p className="text-xs text-gray-400 line-clamp-2">
                          {template.message.substring(0, 80)}...
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {isEditing && (
              <>
                {/* Editing/Preview View */}
                <div className="mb-4">
                  <button
                    onClick={() => setMessage('')}
                    className="text-sm text-purple-400 hover:text-purple-300 mb-4 flex items-center gap-1"
                  >
                    ← Back to message list
                  </button>
                  <p className="text-gray-400 text-sm mb-3">Review and edit your message:</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type your message here..."
                    className="w-full h-48 p-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 resize-none"
                  />

                  <p className="text-xs text-gray-400">
                    {message.length} characters
                  </p>

                  {/* Buttons */}
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setMessage('')}
                      disabled={isSubmitting}
                      className="flex-1 px-4 py-2 rounded-lg border border-gray-600 text-gray-300 hover:text-white hover:border-gray-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={isSubmitting}
                      className="flex-1 px-4 py-2 rounded-lg border border-gray-600 text-gray-300 hover:text-white hover:border-gray-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || !message.trim()}
                      className="flex-1 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4" />
                      {isSubmitting ? 'Sending...' : 'Send'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>

          {/* Confirmation Dialog */}
          {confirmMessage && (
            <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[60]">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-gray-900 rounded-lg shadow-xl max-w-md w-full mx-4 border border-gray-700"
              >
                {/* Header */}
                <div className="p-6 border-b border-gray-700">
                  <h3 className="text-lg font-semibold text-white">Confirm Message</h3>
                </div>

                {/* Content */}
                <div className="p-6">
                  <div className="mb-4">
                    <p className="text-xs text-gray-400 uppercase tracking-wide mb-2">Message Preview:</p>
                    <div className="p-3 bg-gray-800 rounded-lg border border-gray-700">
                      <p className="text-sm text-white whitespace-pre-wrap break-words">
                        {confirmMessage.replace(/{candidateName}/g, candidateName)}
                      </p>
                    </div>
                  </div>

                  {/* Buttons */}
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setConfirmMessage(null);
                        setConfirmTitle(null);
                      }}
                      disabled={isSubmitting}
                      className="flex-1 px-4 py-2 rounded-lg border border-gray-600 text-gray-300 hover:text-white hover:border-gray-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleConfirmSend}
                      disabled={isSubmitting}
                      className="flex-1 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4" />
                      {isSubmitting ? 'Sending...' : 'Send'}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
