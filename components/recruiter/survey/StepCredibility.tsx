import { motion } from 'framer-motion';
import { Briefcase, Linkedin, Award, AlertCircle, Shield } from 'lucide-react';
import { useState } from 'react';
import { YEARS_OF_EXPERIENCE } from '../../../data/recruiterSurveyConstants';
import { GradientButton } from '@/components/v2/ui/gradient-button';
import {
  validateJobTitle,
  validateLinkedInUrl
} from '../../../utils/recruiterSurveyValidation';

interface StepCredibilityProps {
  formData: any;
  updateField: (field: string, value: any) => void;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
}

export function StepCredibility({
  formData,
  updateField,
  updateFormData,
  onNext,
  onPrev
}: StepCredibilityProps) {
  const [errors, setErrors] = useState<{
    jobTitle?: string;
    linkedinProfileUrl?: string;
    yearsOfExperience?: string;
  }>({});

  const handleContinue = () => {
    // Validate all fields
    const validationErrors = {
      jobTitle: validateJobTitle(formData.jobTitle.value),
      linkedinProfileUrl: validateLinkedInUrl(formData.linkedinProfileUrl.value, true),
      yearsOfExperience: !formData.yearsOfExperience.value ? 'Please select years of experience' : null
    };

    const hasErrors = Object.values(validationErrors).some(error => error !== null);

    if (hasErrors) {
      setErrors({
        jobTitle: validationErrors.jobTitle || undefined,
        linkedinProfileUrl: validationErrors.linkedinProfileUrl || undefined,
        yearsOfExperience: validationErrors.yearsOfExperience || undefined
      });
      return;
    }

    if (!formData.authorizationDeclaration) {
      // Scroll to authorization checkbox
      return;
    }

    onNext();
  };

  const canProceed = Boolean(
    formData.jobTitle.value &&
    formData.linkedinProfileUrl.value &&
    formData.yearsOfExperience.value &&
    formData.authorizationDeclaration
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto"
    >
      <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-8">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#9333EA] flex items-center justify-center">
            <Briefcase className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Credibility & Authorization</h2>
            <p className="text-white/60 text-sm">
              Verify your professional background
            </p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Job Title */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Job Title *
            </label>
            <input
              type="text"
              value={formData.jobTitle.value}
              onChange={(e) => {
                updateField('jobTitle', e.target.value);
                setErrors(prev => ({ ...prev, jobTitle: undefined }));
              }}
              placeholder="Senior Technical Recruiter"
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
            {errors.jobTitle && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors.jobTitle}</span>
              </div>
            )}
            <p className="text-white/40 text-xs mt-2">
              Your current role or title at the company
            </p>
          </div>

          {/* LinkedIn Profile URL */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Your LinkedIn Profile URL *
            </label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40">
                <Linkedin className="w-5 h-5" />
              </div>
              <input
                type="url"
                value={formData.linkedinProfileUrl.value}
                onChange={(e) => {
                  updateField('linkedinProfileUrl', e.target.value);
                  setErrors(prev => ({ ...prev, linkedinProfileUrl: undefined }));
                }}
                placeholder="https://www.linkedin.com/in/yourprofile"
                className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
            {errors.linkedinProfileUrl && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors.linkedinProfileUrl}</span>
              </div>
            )}
            <p className="text-white/40 text-xs mt-2">
              Your personal LinkedIn profile helps verify your professional identity
            </p>
          </div>

          {/* Years of Experience */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Years of Recruiting/Hiring Experience *
            </label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40">
                <Award className="w-5 h-5" />
              </div>
              <select
                value={formData.yearsOfExperience.value}
                onChange={(e) => {
                  updateField('yearsOfExperience', e.target.value);
                  setErrors(prev => ({ ...prev, yearsOfExperience: undefined }));
                }}
                className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 appearance-none"
              >
                <option value="" className="bg-gray-800">Select experience range</option>
                {YEARS_OF_EXPERIENCE.map(exp => (
                  <option key={exp.value} value={exp.value} className="bg-gray-800">
                    {exp.label}
                  </option>
                ))}
              </select>
            </div>
            {errors.yearsOfExperience && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors.yearsOfExperience}</span>
              </div>
            )}
          </div>

          {/* Authorization Declaration */}
          <div className="pt-4 border-t border-white/10">
            <div className="p-6 bg-purple-500/10 border border-purple-500/20 rounded-lg">
              <h4 className="text-sm font-semibold text-white mb-3 flex items-center space-x-2">
                <Shield className="w-5 h-5 text-purple-400" />
                <span>Authorization Declaration</span>
              </h4>
              <label className="flex items-start space-x-3 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={formData.authorizationDeclaration}
                  onChange={(e) => updateFormData({ authorizationDeclaration: e.target.checked })}
                  className="mt-1 w-5 h-5 rounded border-white/20 bg-white/5 text-cyan-500 focus:ring-2 focus:ring-cyan-400 cursor-pointer flex-shrink-0"
                />
                <div>
                  <p className="text-white/90 text-sm leading-relaxed">
                    I hereby declare that I am an authorized representative of{' '}
                    <span className="font-semibold text-cyan-400">
                      {formData.companyName.value || 'the company'}
                    </span>{' '}
                    with the authority to recruit and hire candidates on behalf of this organization. I confirm that all information provided in this survey is accurate and truthful to the best of my knowledge.
                  </p>
                  {!formData.authorizationDeclaration && (
                    <p className="text-red-400 text-xs mt-2">
                      You must accept this declaration to proceed
                    </p>
                  )}
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Information Box */}
        <div className="mt-6 p-4 bg-white/5 border border-white/10 rounded-lg">
          <h4 className="text-sm font-semibold text-white mb-2">Why do we collect this information?</h4>
          <p className="text-white/60 text-sm">
            Your professional credentials and authorization help us maintain a high-quality platform for both recruiters and candidates. This information allows us to verify that you're a legitimate hiring professional and helps build trust with potential candidates.
          </p>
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
            disabled={!canProceed}
          >
            Continue to Review
          </GradientButton>
        </div>
      </div>
    </motion.div>
  );
}
