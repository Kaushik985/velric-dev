import { motion } from 'framer-motion';
import { Building2, Globe, MapPin, Linkedin, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { COMPANY_SIZES, INDUSTRIES } from '../../../data/recruiterSurveyConstants';
import { GradientButton } from '@/components/v2/ui/gradient-button';
import {
  validateCompanyName,
  validateCompanyWebsite,
  validateLinkedInUrl
} from '../../../utils/recruiterSurveyValidation';
import { LocationSearchInput, type LocationValue } from '@/components/ui/LocationSearchInput';

interface StepCompanyInfoProps {
  formData: any;
  updateField: (field: string, value: any) => void;
  onNext: () => void;
  onPrev: () => void;
}

export function StepCompanyInfo({
  formData,
  updateField,
  onNext,
  onPrev
}: StepCompanyInfoProps) {
  const [errors, setErrors] = useState<{
    companyName?: string;
    companyWebsite?: string;
    companySize?: string;
    industry?: string;
    companyCountry?: string;
    companyState?: string;
    companyCity?: string;
    companyLinkedinUrl?: string;
  }>({});

  const companyLocationValue: LocationValue = {
    city: formData.companyCity?.value ?? '',
    state: formData.companyState?.value ?? '',
    country: formData.companyCountry?.value ?? ''
  };

  const handleLocationChange = (v: LocationValue) => {
    updateField('companyCity', v.city);
    updateField('companyState', v.state);
    updateField('companyCountry', v.country);
    setErrors(prev => ({
      ...prev,
      companyCountry: undefined,
      companyState: undefined,
      companyCity: undefined
    }));
  };

  const handleContinue = () => {
    // Validate all fields
    const validationErrors = {
      companyName: validateCompanyName(formData.companyName.value),
      companyWebsite: validateCompanyWebsite(formData.companyWebsite.value),
      companySize: !formData.companySize.value ? 'Please select company size' : null,
      industry: !formData.industry.value ? 'Please select an industry' : null,
      companyCountry: (!formData.companyCountry?.value || !formData.companyCity?.value) ? 'Please select company location' : null,
      companyState: null,
      companyCity: null,
      companyLinkedinUrl: formData.companyLinkedinUrl.value
        ? validateLinkedInUrl(formData.companyLinkedinUrl.value, false)
        : null
    };

    const hasErrors = Object.values(validationErrors).some(error => error !== null);

    if (hasErrors) {
      setErrors({
        companyName: validationErrors.companyName || undefined,
        companyWebsite: validationErrors.companyWebsite || undefined,
        companySize: validationErrors.companySize || undefined,
        industry: validationErrors.industry || undefined,
        companyCountry: validationErrors.companyCountry || undefined,
        companyState: validationErrors.companyState || undefined,
        companyCity: validationErrors.companyCity || undefined,
        companyLinkedinUrl: validationErrors.companyLinkedinUrl || undefined
      });
      return;
    }

    onNext();
  };

  const canProceed = Boolean(
    formData.companyName.value &&
    formData.companyWebsite.value &&
    formData.companySize.value &&
    formData.industry.value &&
    formData.companyCountry?.value &&
    formData.companyCity?.value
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
            <Building2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Company Information</h2>
            <p className="text-white/60 text-sm">
              Tell us about your organization
            </p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Company Name */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Company Name *
            </label>
            <input
              type="text"
              value={formData.companyName.value}
              onChange={(e) => {
                updateField('companyName', e.target.value);
                setErrors(prev => ({ ...prev, companyName: undefined }));
              }}
              placeholder="Acme Corporation"
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
            {errors.companyName && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors.companyName}</span>
              </div>
            )}
          </div>

          {/* Company Website */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Company Website *
            </label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40">
                <Globe className="w-5 h-5" />
              </div>
              <input
                type="url"
                value={formData.companyWebsite.value}
                onChange={(e) => {
                  updateField('companyWebsite', e.target.value);
                  setErrors(prev => ({ ...prev, companyWebsite: undefined }));
                }}
                placeholder="https://www.example.com"
                className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
            {errors.companyWebsite && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors.companyWebsite}</span>
              </div>
            )}
            <p className="text-white/40 text-xs mt-2">
              Must start with http:// or https://
            </p>
          </div>

          {/* Company Size */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Company Size *
            </label>
            <select
              value={formData.companySize.value}
              onChange={(e) => {
                updateField('companySize', e.target.value);
                setErrors(prev => ({ ...prev, companySize: undefined }));
              }}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              <option value="" className="bg-gray-800">Select company size</option>
              {COMPANY_SIZES.map(size => (
                <option key={size.value} value={size.value} className="bg-gray-800">
                  {size.label}
                </option>
              ))}
            </select>
            {errors.companySize && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors.companySize}</span>
              </div>
            )}
          </div>

          {/* Industry */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Industry *
            </label>
            <select
              value={formData.industry.value}
              onChange={(e) => {
                updateField('industry', e.target.value);
                setErrors(prev => ({ ...prev, industry: undefined }));
              }}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              <option value="" className="bg-gray-800">Select industry</option>
              {INDUSTRIES.map(ind => (
                <option key={ind.value} value={ind.value} className="bg-gray-800">
                  {ind.label}
                </option>
              ))}
            </select>
            {errors.industry && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors.industry}</span>
              </div>
            )}
          </div>

          {/* Company Location - single searchable input (country, state, city) */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              <MapPin className="w-4 h-4 inline-block mr-1.5 align-middle" />
              Company Location *
            </label>
            <p className="text-white/50 text-xs mb-2">
              Search by city, state, or country — select a location to set country, state, and city.
            </p>
            <LocationSearchInput
              value={companyLocationValue}
              onChange={handleLocationChange}
              placeholder="e.g. New York, Texas, USA"
              label=""
              required
              error={!!(errors.companyCountry || errors.companyState || errors.companyCity)}
              className=""
              inputClassName="bg-white/5 border-white/10 focus:ring-cyan-400"
            />
            {(errors.companyCountry || errors.companyState || errors.companyCity) && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>
                  {errors.companyCountry || errors.companyState || errors.companyCity}
                </span>
              </div>
            )}
          </div>

          {/* Company LinkedIn URL (Optional) */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Company LinkedIn URL <span className="text-white/40">(Optional)</span>
            </label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40">
                <Linkedin className="w-5 h-5" />
              </div>
              <input
                type="url"
                value={formData.companyLinkedinUrl.value}
                onChange={(e) => {
                  updateField('companyLinkedinUrl', e.target.value);
                  setErrors(prev => ({ ...prev, companyLinkedinUrl: undefined }));
                }}
                placeholder="https://www.linkedin.com/company/example"
                className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
            {errors.companyLinkedinUrl && (
              <div className="flex items-center space-x-2 mt-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors.companyLinkedinUrl}</span>
              </div>
            )}
            <p className="text-white/40 text-xs mt-2">
              Your company's official LinkedIn page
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
            disabled={!canProceed}
          >
            Continue
          </GradientButton>
        </div>
      </div>
    </motion.div>
  );
}
