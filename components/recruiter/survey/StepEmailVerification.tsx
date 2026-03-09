import { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Check, AlertCircle, Loader, Pencil } from 'lucide-react';
import { validateWorkEmail, validateVerificationCode } from '../../../utils/recruiterSurveyValidation';
import { GradientButton } from '@/components/v2/ui/gradient-button';

interface StepEmailVerificationProps {
  formData: any;
  updateField: (field: string, value: any) => void;
  sendVerificationCode: () => Promise<{ success: boolean; error?: string }>;
  verifyEmailCode: () => Promise<{ success: boolean; verified: boolean; error?: string }>;
  onNext: () => void;
}

export function StepEmailVerification({
  formData,
  updateField,
  sendVerificationCode,
  verifyEmailCode,
  onNext
}: StepEmailVerificationProps) {
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);

  const handleSendCode = async () => {
    // Validate email first
    const emailError = validateWorkEmail(formData.workEmail.value);
    if (emailError) {
      setSendError(emailError);
      return;
    }

    setIsSendingCode(true);
    setSendError(null);

    const result = await sendVerificationCode();

    setIsSendingCode(false);

    if (result.success) {
      // Start countdown (15 minutes = 900 seconds)
      setCountdown(900);
      const interval = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      setSendError(result.error || 'Failed to send code');
    }
  };

  const handleVerifyCode = async () => {
    // Validate code first
    const codeError = validateVerificationCode(formData.verificationCode.value);
    if (codeError) {
      setVerifyError(codeError);
      return;
    }

    setIsVerifying(true);
    setVerifyError(null);

    const result = await verifyEmailCode();

    setIsVerifying(false);

    if (result.success && result.verified) {
      // Email verified successfully
      setTimeout(() => onNext(), 1000); // Auto-advance after 1 second
    } else {
      setVerifyError(result.error || 'Invalid code');
    }
  };

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (formData.workEmailVerified) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center py-12"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', duration: 0.6 }}
          className="w-20 h-20 rounded-full bg-gradient-to-r from-green-500 to-emerald-400 flex items-center justify-center mb-6"
        >
          <Check className="w-10 h-10 text-white" />
        </motion.div>
        <h2 className="text-2xl font-bold text-white mb-2">Email Verified!</h2>
        <p className="text-white/60 text-center mb-6">
          Your work email has been successfully verified
        </p>
        <GradientButton onClick={onNext}>
          Continue
        </GradientButton>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto"
    >
      <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-8">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#9333EA] flex items-center justify-center">
            <Mail className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Verify Work Email</h2>
            <p className="text-white/60 text-sm">
              We'll send a verification code to your email
            </p>
          </div>
        </div>

        {/* Email Input */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-white/80 mb-2">
            Work Email Address *
          </label>
          <input
            type="email"
            value={formData.workEmail.value}
            onChange={(e) => {
              updateField('workEmail', e.target.value);
              setSendError(null);
            }}
            disabled={formData.codeSent}
            placeholder="you@company.com"
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed"
          />
          {sendError && (
            <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4" />
              <span>{sendError}</span>
            </div>
          )}
          <div className="mt-2 space-y-1">
            <p className="text-white/40 text-xs">
              Please use your company email, not a personal email (Gmail, Yahoo, etc.)
            </p>
            <p className="text-cyan-400/60 text-xs">
              Note: This is your work email for company verification. Your login email will remain unchanged.
            </p>
          </div>
        </div>

        {/* Send Code Button */}
        {!formData.codeSent && (
          <GradientButton
            onClick={handleSendCode}
            disabled={isSendingCode || !formData.workEmail.value}
            className="w-full"
          >
            {isSendingCode ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                <span>Sending Code...</span>
              </>
            ) : (
              <span>Send Verification Code</span>
            )}
          </GradientButton>
        )}

        {/* Verification Code Input */}
        {formData.codeSent && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="space-y-4"
          >
            <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-green-400 text-sm">
                    ✓ Verification code sent to {formData.workEmail.value}
                  </p>
                  {countdown > 0 && (
                    <p className="text-white/40 text-xs mt-1">
                      Code expires in {formatCountdown(countdown)}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => {
                    updateField('codeSent', false);
                    updateField('verificationCode', '');
                    setVerifyError(null);
                    setCountdown(0);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 text-purple-400 hover:text-purple-300 text-sm border border-purple-400/30 hover:border-purple-400/50 rounded-lg transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Email</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">
                Verification Code *
              </label>
              <input
                type="text"
                value={formData.verificationCode.value}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                  updateField('verificationCode', value);
                  setVerifyError(null);
                }}
                placeholder="000000"
                maxLength={6}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white text-center text-2xl font-mono tracking-widest placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
              {verifyError && (
                <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                  <AlertCircle className="w-4 h-4" />
                  <span>{verifyError}</span>
                </div>
              )}
              <p className="text-white/40 text-xs mt-2">
                Enter the 6-digit code sent to your email
              </p>
            </div>

            <GradientButton
              onClick={handleVerifyCode}
              disabled={
                isVerifying ||
                formData.verificationCode.value.length !== 6
              }
              className="w-full"
            >
              {isVerifying ? (
                <>
                  <Loader className="w-5 h-5 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <span>Verify Code</span>
              )}
            </GradientButton>

            <button
              onClick={handleSendCode}
              disabled={isSendingCode || countdown > 0}
              className="w-full px-4 py-2 text-purple-400 hover:text-purple-300 text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSendingCode ? 'Sending...' : countdown > 0 ? `Resend code in ${formatCountdown(countdown)}` : 'Resend Code'}
            </button>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
