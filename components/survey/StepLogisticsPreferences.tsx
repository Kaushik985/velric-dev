import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, MapPin, Briefcase, AlertCircle } from "lucide-react";
import { LocationSearchInput, type LocationValue } from "@/components/ui/LocationSearchInput";

const YES_NO_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const RELOCATION_OPTIONS = [
  { value: "within_country", label: "Yes, within my country" },
  { value: "internationally", label: "Yes, internationally" },
  { value: "no", label: "No" },
] as const;

const WORK_PREFERENCE_OPTIONS = [
  { value: "on_site", label: "On-site" },
  { value: "hybrid", label: "Hybrid" },
  { value: "remote", label: "Remote" },
  { value: "open_to_all", label: "Open to all" },
] as const;

interface StepLogisticsPreferencesProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

export function StepLogisticsPreferences({
  formData,
  updateFormData,
  onNext,
  onPrev,
  canProceed,
  isSubmitting,
}: StepLogisticsPreferencesProps) {
  const [currentCountry, setCurrentCountry] = useState<string>(
    formData.logisticsPreferences?.currentCountry?.value || ""
  );
  const [currentState, setCurrentState] = useState<string>(
    formData.logisticsPreferences?.currentState?.value || ""
  );
  const [currentCity, setCurrentCity] = useState<string>(
    formData.logisticsPreferences?.currentCity?.value || ""
  );
  const [legalAuthorizedWork, setLegalAuthorizedWork] = useState<string>(
    formData.logisticsPreferences?.legalAuthorizedWork?.value || ""
  );
  const [requiresSponsorship, setRequiresSponsorship] = useState<string>(
    formData.logisticsPreferences?.requiresSponsorship?.value || ""
  );
  const [relocationOpenness, setRelocationOpenness] = useState<string>(
    formData.logisticsPreferences?.relocationOpenness?.value || ""
  );
  const [workPreference, setWorkPreference] = useState<string>(
    formData.logisticsPreferences?.workPreference?.value || ""
  );

  const locationValue: LocationValue = {
    country: currentCountry,
    state: currentState,
    city: currentCity,
  };

  useEffect(() => {
    const country = formData.logisticsPreferences?.currentCountry?.value ?? "";
    const stateVal = formData.logisticsPreferences?.currentState?.value ?? "";
    const city = formData.logisticsPreferences?.currentCity?.value ?? "";
    if (country && country !== currentCountry) setCurrentCountry(country);
    if (stateVal && stateVal !== currentState) setCurrentState(stateVal);
    if (city && city !== currentCity) setCurrentCity(city);
  }, [
    formData.logisticsPreferences?.currentCountry?.value,
    formData.logisticsPreferences?.currentState?.value,
    formData.logisticsPreferences?.currentCity?.value,
  ]);

  const handleLocationChange = (v: LocationValue) => {
    setCurrentCountry(v.country);
    setCurrentState(v.state);
    setCurrentCity(v.city);
  };

  const locationParts = [currentCity, currentState, currentCountry].filter(Boolean);
  const currentRegionValue = locationParts.length > 0 ? locationParts.join(", ") : "";

  useEffect(() => {
    const locationValid = Boolean(currentCountry && currentState && currentCity);
    const workAuthValid = Boolean(legalAuthorizedWork);
    const sponsorshipValid = Boolean(requiresSponsorship);
    const relocationValid = Boolean(relocationOpenness);
    const workPrefValid = Boolean(workPreference);
    const allValid = locationValid && workAuthValid && sponsorshipValid && relocationValid && workPrefValid;
    const error = !allValid
      ? !locationValid
        ? "Please select country, state/province, and city"
        : !workAuthValid
          ? "Please answer work authorization"
          : !sponsorshipValid
            ? "Please answer sponsorship question"
            : !relocationValid
              ? "Please select relocation preference"
              : "Please select work type preference"
      : null;

    updateFormData({
      logisticsPreferences: {
        currentCountry: { value: currentCountry, error: null, touched: true },
        currentState: { value: currentState, error: null, touched: true },
        currentCity: { value: currentCity, error: null, touched: true },
        currentRegion: { value: currentRegionValue, error: null, touched: true },
        legalAuthorizedWork: { value: legalAuthorizedWork, error: null, touched: true },
        requiresSponsorship: { value: requiresSponsorship, error: null, touched: true },
        relocationOpenness: { value: relocationOpenness, error: null, touched: true },
        workPreference: { value: workPreference, error: null, touched: true },
        sponsorshipConsideration: { value: requiresSponsorship, error: null, touched: true },
        sponsorshipRegions: { value: [], error: null, touched: true },
        sponsorshipDependsText: { value: "", error: null, touched: true },
        relocationRegions: { value: "", error: null, touched: true },
        legalWorkRegions: { value: legalAuthorizedWork === "yes" && currentRegionValue ? [currentRegionValue] : [], error: null, touched: true },
        remoteWorkInternational: {
          value: workPreference === "remote" || workPreference === "open_to_all" ? "yes" : workPreference === "on_site" ? "no" : "",
          error: null,
          touched: true,
        },
        preferredLocations: { value: [], error: null, touched: true },
        preferredTimezone: { value: "", error: null, touched: true },
        error,
        touched: true,
      },
    });
  }, [
    currentCountry,
    currentState,
    currentCity,
    currentRegionValue,
    legalAuthorizedWork,
    requiresSponsorship,
    relocationOpenness,
    workPreference,
    updateFormData,
  ]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-4xl mx-auto"
    >
      <div className="text-center mb-8">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-4xl font-bold text-white mb-4"
        >
          Location & Work Eligibility
        </motion.h2>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="flex items-center justify-center space-x-2 text-yellow-400 mb-2"
        >
          <AlertCircle className="w-5 h-5" />
          <p className="text-sm font-medium">
            This does NOT affect your Velric Score
          </p>
        </motion.div>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-lg text-white/70"
        >
          Your current location and work preferences
        </motion.p>
      </div>

      <div
        className="p-8 rounded-2xl backdrop-blur-sm border border-white/10 bg-[#1C1C1E]/80 backdrop-blur-md"
      >
        <div className="space-y-8">
          {/* Current Location - single searchable input */}
          <div>
            <label className="block text-white font-semibold mb-3 flex items-center">
              <MapPin className="w-5 h-5 mr-2 text-purple-400" />
              Current Location
            </label>
            <p className="text-sm text-white/60 mb-3">
              Search by city, state, or country — then select the full location (you'll pick country, then state, then city).
            </p>
            <LocationSearchInput
              value={locationValue}
              onChange={handleLocationChange}
              placeholder="Search by city, state, or country (e.g. New York, Texas, USA)"
              label="City, State & Country *"
              required
            />
          </div>

          {/* Work Authorization */}
          <div>
            <label className="block text-white font-semibold mb-3">
              Work Authorization
            </label>
            <p className="text-sm text-white/60 mb-3">Are you legally authorized to work in your current country? *</p>
            <div className="space-y-2">
              {YES_NO_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 cursor-pointer transition-all"
                >
                  <input
                    type="radio"
                    name="legalAuthorizedWork"
                    value={option.value}
                    checked={legalAuthorizedWork === option.value}
                    onChange={() => setLegalAuthorizedWork(option.value)}
                    className="w-4 h-4 text-purple-400 focus:ring-purple-400"
                  />
                  <span className="text-white">{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm text-white/60 mb-3">Will you require employer sponsorship now or in the future to work in this country? *</p>
            <div className="space-y-2">
              {YES_NO_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 cursor-pointer transition-all"
                >
                  <input
                    type="radio"
                    name="requiresSponsorship"
                    value={option.value}
                    checked={requiresSponsorship === option.value}
                    onChange={() => setRequiresSponsorship(option.value)}
                    className="w-4 h-4 text-purple-400 focus:ring-purple-400"
                  />
                  <span className="text-white">{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Relocation */}
          <div>
            <label className="block text-white font-semibold mb-3">
              Relocation
            </label>
            <p className="text-sm text-white/60 mb-3">Are you open to relocation? *</p>
            <div className="space-y-2">
              {RELOCATION_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 cursor-pointer transition-all"
                >
                  <input
                    type="radio"
                    name="relocationOpenness"
                    value={option.value}
                    checked={relocationOpenness === option.value}
                    onChange={() => setRelocationOpenness(option.value)}
                    className="w-4 h-4 text-purple-400 focus:ring-purple-400"
                  />
                  <span className="text-white">{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Work Preference */}
          <div>
            <label className="block text-white font-semibold mb-3 flex items-center">
              <Briefcase className="w-5 h-5 mr-2 text-purple-400" />
              Work Preference
            </label>
            <p className="text-sm text-white/60 mb-3">What type of work are you open to? *</p>
            <div className="space-y-2">
              {WORK_PREFERENCE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 cursor-pointer transition-all"
                >
                  <input
                    type="radio"
                    name="workPreference"
                    value={option.value}
                    checked={workPreference === option.value}
                    onChange={() => setWorkPreference(option.value)}
                    className="w-4 h-4 text-purple-400 focus:ring-purple-400"
                  />
                  <span className="text-white">{option.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {formData.logisticsPreferences?.error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 text-center"
          >
            <p className="text-red-400 text-sm">{formData.logisticsPreferences.error}</p>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="flex justify-between items-center pt-8 mt-8 border-t border-white/10"
        >
          <button
            onClick={onPrev}
            className="flex items-center space-x-2 px-6 py-3 rounded-xl text-white/70 hover:text-white hover:bg-white/5 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>Back</span>
          </button>

          <button
            onClick={onNext}
            disabled={!canProceed || isSubmitting}
            className={`px-8 py-4 rounded-xl font-semibold text-white transition-colors ${
              canProceed && !isSubmitting
                ? "bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                : "bg-gray-600 cursor-not-allowed opacity-50"
            }`}
          >
            {isSubmitting ? "Processing..." : "Continue"}
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}
