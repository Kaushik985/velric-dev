import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/router';
import { X, CheckCircle, AlertCircle, Clock, ArrowRight, User, Calendar } from 'lucide-react';

interface PostFeedbackDecisionModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: {
    id: string;
    name: string;
    email?: string;
  };
  interviewData: {
    type: string;
    date: string;
    decision: 'pass' | 'fail' | 'maybe' | null;
    nextStepIntent: 'offer' | 'second-round' | 'reject' | 'consider-later' | null;
    recommendation: string;
    jobPostingId?: string;
    nextStageName?: string;
  };
}

export default function PostFeedbackDecisionModal({
  isOpen,
  onClose,
  candidate,
  interviewData,
}: PostFeedbackDecisionModalProps) {
  const router = useRouter();

  const handleActionClick = (action: string) => {
    onClose();
    
    // Route to appropriate action based on next step intent
    switch (action) {
      case 'offer':
        // Navigate to candidates page where they can send offer
        router.push(`/recruiter/candidates?candidateId=${candidate.id}&action=offer`);
        break;
      case 'second-round':
        // Navigate to candidates page where they can schedule next stage
        router.push(`/recruiter/candidates?candidateId=${candidate.id}&action=second-round`);
        break;
      case 'reject':
        // Navigate to candidates page where they can send rejection
        router.push(`/recruiter/candidates?candidateId=${candidate.id}&action=reject`);
        break;
      case 'view-pipeline':
        // Go to dashboard to view interview pipeline
        router.push('/recruiter-dashboard#interview-pipeline');
        break;
      default:
        // Go back to dashboard
        router.push('/recruiter-dashboard');
    }
  };

  const getDecisionConfig = () => {
    switch (interviewData.decision) {
      case 'pass':
        return {
          icon: CheckCircle,
          iconColor: 'text-green-400',
          bgColor: 'from-green-500/10 to-emerald-500/5',
          borderColor: 'border-green-500/30',
          title: `🎉 You marked ${candidate.name} as PASSED`,
          subtitle: 'Great choice! What would you like to do next?',
        };
      case 'maybe':
        return {
          icon: Clock,
          iconColor: 'text-yellow-400',
          bgColor: 'from-yellow-500/10 to-amber-500/5',
          borderColor: 'border-yellow-500/30',
          title: `🤔 You marked ${candidate.name} as MAYBE`,
          subtitle: 'Take your time to decide. Here are your options:',
        };
      case 'fail':
        return {
          icon: AlertCircle,
          iconColor: 'text-red-400',
          bgColor: 'from-red-500/10 to-rose-500/5',
          borderColor: 'border-red-500/30',
          title: `❌ You marked ${candidate.name} as NOT PASSED`,
          subtitle: 'No worries. What would you like to do next?',
        };
      default:
        return {
          icon: User,
          iconColor: 'text-purple-400',
          bgColor: 'from-purple-500/10 to-violet-500/5',
          borderColor: 'border-purple-500/30',
          title: 'Feedback Submitted Successfully',
          subtitle: 'What would you like to do next?',
        };
    }
  };

  const getActionButtons = () => {
    const baseButtons = [
      {
        label: 'View Interview Pipeline',
        action: 'view-pipeline',
        variant: 'secondary' as const,
        icon: Calendar,
      },
    ];

    if (interviewData.nextStepIntent) {
      switch (interviewData.nextStepIntent) {
        case 'offer':
          return [
            {
              label: 'Send Job Offer',
              action: 'offer',
              variant: 'primary' as const,
              icon: CheckCircle,
              description: 'Send a formal job offer to this candidate',
            },
            ...baseButtons,
          ];
        case 'second-round':
          return [
            {
              label: interviewData.nextStageName
                ? `Schedule ${interviewData.nextStageName}`
                : 'Schedule Next Interview Stage',
              action: 'second-round',
              variant: 'primary' as const,
              icon: Calendar,
              description: interviewData.nextStageName
                ? `Move candidate to ${interviewData.nextStageName} stage`
                : 'Schedule the next interview stage',
            },
            ...baseButtons,
          ];
        case 'reject':
          return [
            {
              label: 'Send Rejection Notice',
              action: 'reject',
              variant: 'primary' as const,
              icon: X,
              description: 'Send a polite rejection with feedback',
            },
            ...baseButtons,
          ];
        case 'consider-later':
          return [
            {
              label: 'View Talent Pool',
              action: 'view-pipeline',
              variant: 'primary' as const,
              icon: User,
              description: 'Candidate added to your talent pool',
            },
          ];
        default:
          return baseButtons;
      }
    }

    return baseButtons;
  };

  const config = getDecisionConfig();
  const actionButtons = getActionButtons();

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`relative w-full max-w-md bg-gradient-to-br ${config.bgColor} backdrop-blur-xl border ${config.borderColor} rounded-2xl shadow-2xl`}>
              {/* Close Button */}
              <button
                onClick={onClose}
                className="absolute top-4 right-4 p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>

              {/* Content */}
              <div className="p-8">
                {/* Header */}
                <div className="text-center mb-6">
                  <config.icon className={`w-12 h-12 ${config.iconColor} mx-auto mb-4`} />
                  <h2 className="text-xl font-bold text-white mb-2">
                    {config.title}
                  </h2>
                  <p className="text-gray-400 text-sm">
                    {config.subtitle}
                  </p>
                </div>

                {/* Candidate Info */}
                <div className="mb-6 p-4 rounded-lg bg-white/5 border border-white/10">
                  <div className="flex items-center space-x-3 mb-2">
                    <User className="w-4 h-4 text-gray-400" />
                    <span className="text-white font-medium">{candidate.name}</span>
                  </div>
                  <div className="text-sm text-gray-400">
                    {interviewData.type} Interview • {new Date(interviewData.date).toLocaleDateString()}
                  </div>
                  {interviewData.recommendation && (
                    <div className="mt-2 text-sm text-gray-300">
                      Recommendation: <span className="text-purple-400">{interviewData.recommendation}</span>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="space-y-3">
                  {actionButtons.map((button) => (
                    <button
                      key={button.action}
                      onClick={() => handleActionClick(button.action)}
                      className={`w-full p-4 rounded-lg border transition-all flex items-center justify-between ${
                        button.variant === 'primary'
                          ? 'bg-purple-600/20 hover:bg-purple-600/30 border-purple-500/50 text-purple-300'
                          : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <button.icon className="w-5 h-5" />
                        <div className="text-left">
                          <div className="font-medium">{button.label}</div>
                          {'description' in button && button.description && (
                            <div className="text-xs opacity-70">{button.description}</div>
                          )}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ))}
                </div>

                {/* Footer */}
                <div className="mt-6 pt-4 border-t border-white/10">
                  <p className="text-xs text-gray-500 text-center">
                    The candidate has been notified of your feedback decision
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}