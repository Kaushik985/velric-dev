import { motion } from 'framer-motion';
import { User, Phone, AlertCircle } from 'lucide-react';
import { validateFullName, validatePhone } from '../../../utils/recruiterSurveyValidation';
import { GradientButton } from '@/components/v2/ui/gradient-button';
import { useState } from 'react';

interface StepBasicIdentityProps {
  formData: any;
  updateField: (field: string, value: any) => void;
  onNext: () => void;
  onPrev: () => void;
}

export function StepBasicIdentity({
  formData,
  updateField,
  onNext,
  onPrev
}: StepBasicIdentityProps) {
  const [errors, setErrors] = useState<{ fullName?: string; phone?: string }>({});

  const handleContinue = () => {
    // Validate fields
    const nameError = validateFullName(formData.fullName.value);
    const phoneError = formData.phone.value ? validatePhone(formData.phone.value) : null;

    if (nameError || phoneError) {
      setErrors({
        fullName: nameError || undefined,
        phone: phoneError || undefined
      });
      return;
    }

    onNext();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto"
    >
      <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-8">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#9333EA] flex items-center justify-center">
            <User className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Basic Identity</h2>
            <p className="text-white/60 text-sm">
              Tell us a bit about yourself
            </p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Full Name */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Full Name *
            </label>
            <input
              type="text"
              value={formData.fullName.value}
              onChange={(e) => {
                updateField('fullName', e.target.value);
                setErrors(prev => ({ ...prev, fullName: undefined }));
              }}
              placeholder="John Doe"
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
            {errors.fullName && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors.fullName}</span>
              </div>
            )}
            <p className="text-white/40 text-xs mt-2">
              Your legal name as it appears on official documents
            </p>
          </div>

          {/* Phone Number */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Phone Number <span className="text-white/40">(Optional)</span>
            </label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40">
                <Phone className="w-5 h-5" />
              </div>
              <input
                type="tel"
                value={formData.phone.value}
                onChange={(e) => {
                  updateField('phone', e.target.value);
                  setErrors(prev => ({ ...prev, phone: undefined }));
                }}
                placeholder="+1 (555) 123-4567"
                className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
            {errors.phone && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors.phone}</span>
              </div>
            )}
            <p className="text-white/40 text-xs mt-2">
              International format preferred (e.g., +1 555-123-4567)
            </p>
          </div>
        </div>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-white/10">
          <button
            onClick={onPrev}
            className="px-6 py-3 text-white/60 hover:text-white transition-colors"
          >
            Back
          </button>
          <GradientButton
            onClick={handleContinue}
            disabled={!formData.fullName.value}
          >
            Continue
          </GradientButton>
        </div>
      </div>
    </motion.div>
  );
}
