import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, Check, AlertTriangle, Loader } from 'lucide-react';
import { verifyEmailDomain } from '../../../utils/domainVerification';
import { GradientButton } from '@/components/v2/ui/gradient-button';

interface StepDomainVerificationProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
}

export function StepDomainVerification({
  formData,
  updateFormData,
  onNext,
  onPrev
}: StepDomainVerificationProps) {
  const [isVerifying, setIsVerifying] = useState(true);

  useEffect(() => {
    // Auto-verify domain on mount
    const performVerification = () => {
      try {
        const result = verifyEmailDomain(
          formData.workEmail.value,
          formData.companyWebsite.value
        );

        updateFormData({
          domainVerified: result.verified,
          domainVerificationStatus: result.status,
          domainMismatchReason: result.reason || null
        });
      } catch (error) {
        console.error('Domain verification error:', error);
        updateFormData({
          domainVerified: false,
          domainVerificationStatus: 'failed',
          domainMismatchReason: 'Failed to verify domain'
        });
      } finally {
        setIsVerifying(false);
      }
    };

    // Simulate processing time for better UX
    setTimeout(performVerification, 1500);
  }, [formData.workEmail.value, formData.companyWebsite.value, updateFormData]);

  const handleContinue = () => {
    if (formData.domainVerified) {
      onNext();
    } else if (formData.domainOverrideConfirmed) {
      updateFormData({ domainVerificationStatus: 'override' });
      onNext();
    }
  };

  const canProceed = formData.domainVerified || formData.domainOverrideConfirmed;

  if (isVerifying) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl mx-auto"
      >
        <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-8">
          <div className="flex flex-col items-center justify-center py-12">
            <Loader className="w-16 h-16 text-cyan-400 animate-spin mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">
              Verifying Domain...
            </h3>
            <p className="text-white/60 text-center">
              Checking if your work email matches your company website
            </p>
          </div>
        </div>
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
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Domain Verification</h2>
            <p className="text-white/60 text-sm">
              Automatic verification of your work email
            </p>
          </div>
        </div>

        {/* Verification Result */}
        {formData.domainVerified ? (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="mb-6"
          >
            <div className="p-6 bg-green-500/10 border border-green-500/20 rounded-lg">
              <div className="flex items-start space-x-4">
                <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                  <Check className="w-6 h-6 text-green-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-green-400 mb-2">
                    Domain Verified Successfully
                  </h3>
                  <p className="text-white/80 text-sm mb-4">
                    Your work email domain matches your company website. This helps us confirm you're authorized to represent your company.
                  </p>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-white/40 mb-1">Work Email</p>
                      <p className="text-white font-mono">{formData.workEmail.value}</p>
                    </div>
                    <div>
                      <p className="text-white/40 mb-1">Company Website</p>
                      <p className="text-white font-mono break-all">{formData.companyWebsite.value}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="mb-6"
          >
            <div className="p-6 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
              <div className="flex items-start space-x-4">
                <div className="w-12 h-12 rounded-full bg-yellow-500/20 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-6 h-6 text-yellow-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-yellow-400 mb-2">
                    Domain Mismatch Detected
                  </h3>
                  <p className="text-white/80 text-sm mb-4">
                    {formData.domainMismatchReason || 'Your work email domain does not match your company website domain.'}
                  </p>
                  <div className="grid grid-cols-2 gap-4 text-sm mb-6">
                    <div>
                      <p className="text-white/40 mb-1">Work Email</p>
                      <p className="text-white font-mono">{formData.workEmail.value}</p>
                    </div>
                    <div>
                      <p className="text-white/40 mb-1">Company Website</p>
                      <p className="text-white font-mono break-all">{formData.companyWebsite.value}</p>
                    </div>
                  </div>

                  {/* Override Confirmation */}
                  <div className="p-4 bg-white/5 border border-white/10 rounded-lg">
                    <p className="text-white/60 text-sm mb-3">
                      If you're certain the information is correct (e.g., you work for a subsidiary, use a different email system, or have a valid reason for the mismatch), you may proceed by confirming below:
                    </p>
                    <label className="flex items-start space-x-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.domainOverrideConfirmed}
                        onChange={(e) => updateFormData({ domainOverrideConfirmed: e.target.checked })}
                        className="mt-1 w-5 h-5 rounded border-white/20 bg-white/5 text-cyan-500 focus:ring-2 focus:ring-cyan-400 cursor-pointer"
                      />
                      <span className="text-white/80 text-sm">
                        I confirm that the information I provided is accurate and I am authorized to represent this company, even though the domains don't match.
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Information Box */}
        <div className="p-4 bg-white/5 border border-white/10 rounded-lg mb-6">
          <h4 className="text-sm font-semibold text-white mb-2">Why do we verify domains?</h4>
          <p className="text-white/60 text-sm">
            Domain verification helps us ensure that recruiters are legitimately representing their companies. When your work email domain matches your company website, it provides additional confidence in your identity and authorization.
          </p>
        </div>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-6 border-t border-white/10">
          <button
            onClick={onPrev}
            className="px-6 py-3 text-white/60 hover:text-white transition-colors"
          >
            Back
          </button>
          <GradientButton
            onClick={handleContinue}
            disabled={!canProceed}
          >
            Continue
          </GradientButton>
        </div>
      </div>
    </motion.div>
  );
}
