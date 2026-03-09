import { motion } from 'framer-motion';
import { CheckCircle, Edit2, Mail, User, Building2, Shield, Briefcase, Loader, AlertCircle } from 'lucide-react';
import { GradientButton } from '@/components/v2/ui/gradient-button';

interface StepReviewSubmitProps {
  formData: any;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmit: () => void;
  onPrev: () => void;
  onEditStep: (step: number) => void;
}

export function StepReviewSubmit({
  formData,
  isSubmitting,
  submitError,
  onSubmit,
  onPrev,
  onEditStep
}: StepReviewSubmitProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-3xl mx-auto"
    >
      <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-8">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#9333EA] flex items-center justify-center">
            <CheckCircle className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Review & Submit</h2>
            <p className="text-white/60 text-sm">
              Please review your information before submitting
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Email Verification Summary */}
          <div className="bg-white/5 border border-white/10 rounded-lg p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center space-x-3">
                <Mail className="w-5 h-5 text-cyan-400" />
                <h3 className="font-semibold text-white">Email Verification</h3>
              </div>
              <button
                onClick={() => onEditStep(1)}
                className="flex items-center space-x-1 text-cyan-400 hover:text-cyan-300 text-sm transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit</span>
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-white/60">Work Email:</span>
                <span className="text-white font-mono">{formData.workEmail.value}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Status:</span>
                <span className="text-green-400 flex items-center space-x-1">
                  <CheckCircle className="w-4 h-4" />
                  <span>Verified</span>
                </span>
              </div>
            </div>
          </div>

          {/* Basic Identity Summary */}
          <div className="bg-white/5 border border-white/10 rounded-lg p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center space-x-3">
                <User className="w-5 h-5 text-cyan-400" />
                <h3 className="font-semibold text-white">Basic Identity</h3>
              </div>
              <button
                onClick={() => onEditStep(2)}
                className="flex items-center space-x-1 text-cyan-400 hover:text-cyan-300 text-sm transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit</span>
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-white/60">Full Name:</span>
                <span className="text-white">{formData.fullName.value}</span>
              </div>
              {formData.phone.value && (
                <div className="flex justify-between">
                  <span className="text-white/60">Phone:</span>
                  <span className="text-white">{formData.phone.value}</span>
                </div>
              )}
            </div>
          </div>

          {/* Company Information Summary */}
          <div className="bg-white/5 border border-white/10 rounded-lg p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center space-x-3">
                <Building2 className="w-5 h-5 text-cyan-400" />
                <h3 className="font-semibold text-white">Company Information</h3>
              </div>
              <button
                onClick={() => onEditStep(3)}
                className="flex items-center space-x-1 text-cyan-400 hover:text-cyan-300 text-sm transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <div>
                <span className="text-white/60 block mb-1">Company Name:</span>
                <span className="text-white">{formData.companyName.value}</span>
              </div>
              <div>
                <span className="text-white/60 block mb-1">Company Size:</span>
                <span className="text-white">{formData.companySize.value} employees</span>
              </div>
              <div className="col-span-2">
                <span className="text-white/60 block mb-1">Website:</span>
                <span className="text-white break-all">{formData.companyWebsite.value}</span>
              </div>
              <div>
                <span className="text-white/60 block mb-1">Industry:</span>
                <span className="text-white">{formData.industry.value}</span>
              </div>
              <div className="col-span-2">
                <span className="text-white/60 block mb-1">Location:</span>
                <span className="text-white">{formData.companyCity.value}, {formData.companyState.value}, {formData.companyCountry.value}</span>
              </div>
              {formData.companyLinkedinUrl.value && (
                <div className="col-span-2">
                  <span className="text-white/60 block mb-1">LinkedIn:</span>
                  <span className="text-white break-all text-xs">{formData.companyLinkedinUrl.value}</span>
                </div>
              )}
            </div>
          </div>

          {/* Domain Verification Summary */}
          <div className="bg-white/5 border border-white/10 rounded-lg p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center space-x-3">
                <Shield className="w-5 h-5 text-cyan-400" />
                <h3 className="font-semibold text-white">Domain Verification</h3>
              </div>
              <button
                onClick={() => onEditStep(4)}
                className="flex items-center space-x-1 text-cyan-400 hover:text-cyan-300 text-sm transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit</span>
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-white/60">Verification Status:</span>
                {formData.domainVerified ? (
                  <span className="text-green-400 flex items-center space-x-1">
                    <CheckCircle className="w-4 h-4" />
                    <span>Verified</span>
                  </span>
                ) : formData.domainVerificationStatus === 'override' ? (
                  <span className="text-yellow-400 flex items-center space-x-1">
                    <AlertCircle className="w-4 h-4" />
                    <span>Manual Override</span>
                  </span>
                ) : (
                  <span className="text-yellow-400">Pending</span>
                )}
              </div>
              {!formData.domainVerified && formData.domainOverrideConfirmed && (
                <p className="text-white/60 text-xs">
                  You confirmed that your information is accurate despite domain mismatch
                </p>
              )}
            </div>
          </div>

          {/* Credibility Summary */}
          <div className="bg-white/5 border border-white/10 rounded-lg p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center space-x-3">
                <Briefcase className="w-5 h-5 text-cyan-400" />
                <h3 className="font-semibold text-white">Professional Credibility</h3>
              </div>
              <button
                onClick={() => onEditStep(5)}
                className="flex items-center space-x-1 text-cyan-400 hover:text-cyan-300 text-sm transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit</span>
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-white/60">Job Title:</span>
                <span className="text-white">{formData.jobTitle.value}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Experience:</span>
                <span className="text-white">{formData.yearsOfExperience.value} years</span>
              </div>
              <div className="col-span-2">
                <span className="text-white/60 block mb-1">LinkedIn Profile:</span>
                <span className="text-white break-all text-xs">{formData.linkedinProfileUrl.value}</span>
              </div>
              <div className="flex items-center space-x-2 pt-2">
                <CheckCircle className="w-4 h-4 text-green-400" />
                <span className="text-white/80 text-xs">Authorization declaration confirmed</span>
              </div>
            </div>
          </div>
        </div>

        {/* Submit Error */}
        {submitError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg"
          >
            <div className="flex items-center space-x-2 text-red-400">
              <AlertCircle className="w-5 h-5" />
              <span className="text-sm">{submitError}</span>
            </div>
          </motion.div>
        )}

        {/* Final Information */}
        <div className="mt-6 p-4 bg-purple-500/10 border border-purple-500/20 rounded-lg">
          <p className="text-white/80 text-sm text-center">
            By submitting this survey, you confirm that all information provided is accurate and you are authorized to represent your company on Velric.
          </p>
        </div>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-white/10">
          <button
            onClick={onPrev}
            disabled={isSubmitting}
            className="px-6 py-3 text-white/60 hover:text-white transition-colors disabled:opacity-50"
          >
            Back
          </button>
          <GradientButton
            onClick={onSubmit}
            disabled={isSubmitting}
            className="px-8"
          >
            {isSubmitting ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                <span>Submitting...</span>
              </>
            ) : (
              <span>Submit Survey</span>
            )}
          </GradientButton>
        </div>
      </div>
    </motion.div>
  );
}
