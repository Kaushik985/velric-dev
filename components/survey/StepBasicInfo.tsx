import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { ChevronDown, Check, ArrowRight, User, GraduationCap, Briefcase, Globe, Clock, Plus, X } from "lucide-react";
import { FormInput } from "./FormInput";
import { validateFullName, validateEducationLevel, validateIndustry, sanitizeName } from "../../utils/surveyValidation";
import { EDUCATION_LEVELS, INDUSTRIES, DAYS_OF_WEEK, TIME_SLOTS } from "@/data/surveyConstants";
import { GradientButton } from "@/components/v2/ui/gradient-button";
import { useSnackbar } from "@/contexts/SnackbarContext";

interface StepBasicInfoProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
  resetSubsequentSteps?: () => void;
  editMode?: boolean;
}

export function StepBasicInfo({ 
  formData, 
  updateFormData, 
  onNext, 
  canProceed, 
  isSubmitting,
  resetSubsequentSteps,
  editMode = false
}: StepBasicInfoProps) {
  const { showSnackbar } = useSnackbar();
  const [industrySearch, setIndustrySearch] = useState('');
  const [showIndustryDropdown, setShowIndustryDropdown] = useState(false);
  const [filteredIndustries, setFilteredIndustries] = useState(INDUSTRIES);
  
  const [yearOfGraduation, setYearOfGraduation] = useState<string>(
    formData.yearOfGraduation?.value ? String(formData.yearOfGraduation.value) : ''
  );
  
  const [joiningAvailability, setJoiningAvailability] = useState<string>(
    formData.joiningAvailability?.value || ''
  );
  
  const [timeSlots, setTimeSlots] = useState<Array<{ day: string; startTime: string; endTime: string }>>(
    formData.interviewAvailability?.value || []
  );
  const [timezone, setTimezone] = useState<string>(
    formData.interviewAvailability?.timezone || (typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC")
  );
  
  const prevEducationLevel = useRef(formData.educationLevel?.value);
  const prevIndustry = useRef(formData.industry?.value);
  const shouldCallNextStep = useRef(false);
  const industryInputRef = useRef<HTMLDivElement>(null);
  const industryDropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });

  useLayoutEffect(() => {
    if (showIndustryDropdown && industryInputRef.current && typeof document !== "undefined") {
      const rect = industryInputRef.current.getBoundingClientRect();
      setDropdownPosition({
        top: rect.bottom + 8,
        left: rect.left,
        width: rect.width,
      });
    }
  }, [showIndustryDropdown, filteredIndustries]);

  useEffect(() => {
    if (industrySearch) {
      const filtered = INDUSTRIES.filter(industry =>
        industry.toLowerCase().includes(industrySearch.toLowerCase())
      );
      setFilteredIndustries(filtered);
    } else {
      setFilteredIndustries(INDUSTRIES);
    }
  }, [industrySearch]);

  useEffect(() => {
    if(formData.industry?.value) {
      setIndustrySearch(formData.industry?.value);
    }
  }, [formData]);

  useEffect(() => {
    if (formData.yearOfGraduation?.value) {
      setYearOfGraduation(String(formData.yearOfGraduation.value));
    }
    if (formData.joiningAvailability?.value) {
      setJoiningAvailability(formData.joiningAvailability.value);
    }
  }, [formData.yearOfGraduation?.value, formData.joiningAvailability?.value]);

  useEffect(() => {
    updateFormData({
      interviewAvailability: {
        value: timeSlots,
        timezone: timezone,
        error: null,
        touched: true,
      },
    });
  }, [timeSlots, timezone, updateFormData]);

  useEffect(() => {
    if (formData.interviewAvailability?.value && formData.interviewAvailability.value.length > 0) {
      setTimeSlots(formData.interviewAvailability.value);
    }
    if (formData.interviewAvailability?.timezone) {
      setTimezone(formData.interviewAvailability.timezone);
    } else if (typeof Intl !== "undefined") {
      const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      setTimezone(detectedTimezone);
    }
  }, [formData.interviewAvailability]);

  useEffect(() => {
    if (shouldCallNextStep.current) {
      shouldCallNextStep.current = false;
      onNext();
    }
  }, [formData.yearOfGraduation?.value, formData.joiningAvailability?.value, onNext]);

  useEffect(() => {
    if (formData.currentStep === 1 && resetSubsequentSteps) {
      const educationChanged = prevEducationLevel.current !== formData.educationLevel?.value;
      const industryChanged = prevIndustry.current !== formData.industry?.value;
      
      if ((educationChanged && prevEducationLevel.current) || (industryChanged && prevIndustry.current)) {
        resetSubsequentSteps();
      }
      
      prevEducationLevel.current = formData.educationLevel?.value;
      prevIndustry.current = formData.industry?.value;
    }
  }, [formData.educationLevel?.value, formData.industry?.value, formData.currentStep, resetSubsequentSteps]);

  useEffect(() => {
    if (!showIndustryDropdown) return;

    const handleScroll = (e: Event) => {
      // Don't close if scrolling inside the dropdown
      if (industryDropdownRef.current && industryDropdownRef.current.contains(e.target as Node)) {
        return;
      }
      setShowIndustryDropdown(false);
    };

    if (typeof window !== "undefined") {
      window.addEventListener("scroll", handleScroll, true);
    }

    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("scroll", handleScroll, true);
      }
    };
  }, [showIndustryDropdown]);

  const handleNameChange = (value: string) => {
    const sanitized = sanitizeName(value);
    const error = formData.fullName.touched ? validateFullName(sanitized.trim()) : null;
    
    updateFormData({
      fullName: { value: sanitized, error, touched: true }
    });
  };

  const handleNameBlur = () => {
    const trimmedValue = formData.fullName.value.trim();
    const error = validateFullName(trimmedValue);
    updateFormData({
      fullName: { value: trimmedValue, error, touched: true }
    });
  };

  const handleEducationChange = (value: string) => {
    const error = validateEducationLevel(value);
    updateFormData({
      educationLevel: { value, error, touched: true }
    });
  };

  const handleIndustrySelect = (industry: string) => {
    if (editMode) return;
    
    const error = validateIndustry(industry);
    updateFormData({
      industry: { value: industry, error, touched: true }
    });
    setIndustrySearch(industry);
    setShowIndustryDropdown(false);
  };

  const handleIndustryInputChange = (value: string) => {
    if (editMode) return;
    
    setIndustrySearch(value);
    setShowIndustryDropdown(true);
    
    const exactMatch = INDUSTRIES.find(industry => 
      industry.toLowerCase() === value.toLowerCase()
    );
    
    if (exactMatch) {
      const error = validateIndustry(exactMatch);
      updateFormData({
        industry: { value: exactMatch, error, touched: true }
      });
    } else {
      updateFormData({
        industry: {
          value: '',
          error: formData.industry.touched ? 'Please select a valid industry' : null,
          touched: true
        }
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && canProceed && !isSubmitting) {
      handleProceed();
    }
  };

  const hasDuplicateSlots = (slots: Array<{ day: string; startTime: string; endTime: string }>) => {
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        if (
          slots[i].day === slots[j].day &&
          slots[i].startTime === slots[j].startTime &&
          slots[i].endTime === slots[j].endTime
        ) {
          return true;
        }
      }
    }
    return false;
  };

  const graduationYearOptionalFor = ['Some College', 'Self-Taught'];
  const isGraduationYearRequired = !graduationYearOptionalFor.includes(formData.educationLevel?.value ?? '');

  const handleProceed = () => {
    if (isGraduationYearRequired && !yearOfGraduation) {
      showSnackbar("Please select your year of graduation", "error");
      return;
    }

    if (!joiningAvailability) {
      showSnackbar("Please select when you can start", "error");
      return;
    }

    if (hasDuplicateSlots(timeSlots)) {
      showSnackbar("You have duplicate time slots.", "error");
      return;
    }

    shouldCallNextStep.current = true;
    
    updateFormData((currentFormData: any) => {
      return {
        yearOfGraduation: {
          value: yearOfGraduation ? parseInt(yearOfGraduation, 10) : '',
          error: null,
          touched: true,
        },
        joiningAvailability: {
          value: joiningAvailability || '',
          error: null,
          touched: true,
        }
      };
    });
  };

  const generateYearOptions = () => {
    const currentYear = 2040;
    const years = [];
    for (let i = currentYear; i >= 1980; i--) {
      years.push(i);
    }
    return years;
  };

  const addTimeSlot = () => {
    let nextDay = "Monday";
    if (timeSlots.length > 0) {
      const lastDay = timeSlots[timeSlots.length - 1].day;
      const lastDayIndex = DAYS_OF_WEEK.indexOf(lastDay);
      const nextDayIndex = (lastDayIndex + 1) % DAYS_OF_WEEK.length;
      nextDay = DAYS_OF_WEEK[nextDayIndex];
    }
    setTimeSlots([...timeSlots, { day: nextDay, startTime: "09:00", endTime: "17:00" }]);
  };

  const removeTimeSlot = (index: number) => {
    setTimeSlots(timeSlots.filter((_, i) => i !== index));
  };

  const updateTimeSlot = (index: number, field: 'day' | 'startTime' | 'endTime', value: string) => {
    const updated = [...timeSlots];
    updated[index] = { ...updated[index], [field]: value };
    setTimeSlots(updated);
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-12 pb-20">
      {/* Header Section */}
      <div className="text-center space-y-4">
        <h2 className="text-4xl font-bold text-white tracking-tight">Personal Details</h2>
        <p className="text-white/40 text-lg max-w-xl mx-auto">
          Start by telling us about your professional background and availability.
        </p>
      </div>

      <div className="space-y-8">
        <section className="bg-white/[0.03] border border-white/[0.08] rounded-3xl overflow-hidden backdrop-blur-sm">
          <div className="p-8 md:p-12 space-y-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Full Name */}
              <div className="md:col-span-2">
                <FormInput
                  label="Full Name"
                  value={formData.fullName.value}
                  onChange={handleNameChange}
                  onBlur={handleNameBlur}
                  onKeyDown={handleKeyDown}
                  placeholder="Jane Smith"
                  error={formData.fullName.error}
                  required
                />
              </div>

              {/* Education Level */}
              <div className="space-y-2">
                <label className="text-sm font-semibold text-white/70">Education Level</label>
                <div className="relative group">
                  <select
                    value={formData.educationLevel.value}
                    onChange={(e) => handleEducationChange(e.target.value)}
                    className="w-full h-12 bg-white/[0.04] border border-white/[0.1] rounded-xl px-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 appearance-none cursor-pointer transition-all hover:bg-white/[0.06]"
                  >
                    {EDUCATION_LEVELS.map((level) => (
                      <option key={level} value={level} className="bg-[#0D0D0D]">{level}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none group-hover:text-white/60 transition-colors" />
                </div>
              </div>

              {/* Year of Graduation */}
              <div className="space-y-2">
                <label className="text-sm font-semibold text-white/70">
                  Graduation Year {isGraduationYearRequired && <span className="text-purple-500">*</span>}
                </label>
                <div className="relative group">
                  <select
                    value={yearOfGraduation}
                    onChange={(e) => setYearOfGraduation(e.target.value)}
                    className="w-full h-12 bg-white/[0.04] border border-white/[0.1] rounded-xl px-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 appearance-none cursor-pointer transition-all hover:bg-white/[0.06]"
                  >
                    <option value="">Select year</option>
                    {generateYearOptions().map((year) => (
                      <option key={year} value={year} className="bg-[#0D0D0D]">{year}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none group-hover:text-white/60 transition-colors" />
                </div>
              </div>

              {/* Industry Selection */}
              <div className="md:col-span-2 space-y-2 relative z-[60]">
                <label className="text-sm font-semibold text-white/70">Target Industry</label>
                {editMode ? (
                  <div className="w-full h-12 bg-white/[0.02] border border-white/[0.05] rounded-xl px-4 flex items-center text-white/40 italic">
                    {formData.industry.value || 'None selected'}
                  </div>
                ) : (
                  <div ref={industryInputRef} className="relative">
                    <input
                      type="text"
                      value={industrySearch}
                      onChange={(e) => handleIndustryInputChange(e.target.value)}
                      onFocus={() => setShowIndustryDropdown(true)}
                      placeholder="Search industries..."
                      className="w-full h-12 bg-white/[0.04] border border-white/[0.1] rounded-xl px-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all hover:bg-white/[0.06]"
                    />
                    {showIndustryDropdown && typeof document !== "undefined" && createPortal(
                      <>
                        <div className="fixed inset-0 z-[55]" onClick={() => setShowIndustryDropdown(false)} />
                        <div
                          ref={industryDropdownRef}
                          className="fixed bg-[#121212] border border-white/[0.1] rounded-2xl shadow-2xl max-h-60 overflow-y-auto z-[60] py-2"
                          style={{
                            top: dropdownPosition.top,
                            left: dropdownPosition.left,
                            width: dropdownPosition.width,
                          }}
                        >
                          {filteredIndustries.map((industry) => (
                            <button
                              key={industry}
                              onClick={() => handleIndustrySelect(industry)}
                              className="w-full px-6 py-3 text-left text-white/70 hover:bg-white/5 hover:text-white transition-colors text-sm"
                            >
                              {industry}
                            </button>
                          ))}
                        </div>
                      </>,
                      document.body
                    )}
                  </div>
                )}
              </div>

              {/* Start Date */}
              <div className="md:col-span-2 space-y-3">
                <label className="text-sm font-semibold text-white/70">When can you start?</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {['immediately', '2 weeks', '1 month', '2+ months'].map((option) => (
                    <button
                      key={option}
                      onClick={() => setJoiningAvailability(option)}
                      className={`h-12 rounded-xl text-xs font-bold uppercase border transition-all ${
                        joiningAvailability === option
                          ? 'bg-purple-500/20 border-purple-500 text-purple-100'
                          : 'bg-white/[0.02] border-white/[0.08] text-white/40 hover:bg-white/[0.04]'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interview Availability */}
        <section className="bg-white/[0.03] border border-white/[0.08] rounded-3xl overflow-hidden backdrop-blur-sm">
          <div className="p-8 md:p-12 space-y-10">
            <div className="flex items-center justify-between border-b border-white/[0.05] pb-8">
              <h2 className="text-xl font-bold text-white tracking-tight">Interview Availability</h2>
              <button
                onClick={addTimeSlot}
                className="h-10 px-4 rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10 transition-all text-xs font-bold uppercase tracking-widest flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Add Slot
              </button>
            </div>

            <div className="space-y-8">
              {/* Timezone */}
              <div className="max-w-xs space-y-2">
                <label className="text-sm font-semibold text-white/70 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-purple-400" />
                  Your Timezone
                </label>
                <div className="relative group">
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full h-11 bg-white/[0.04] border border-white/[0.1] rounded-xl px-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 appearance-none cursor-pointer transition-all hover:bg-white/[0.06]"
                  >
                    {typeof Intl !== "undefined" && Intl.supportedValuesOf("timeZone").map((tz) => (
                      <option key={tz} value={tz} className="bg-[#0D0D0D]">{tz.replace(/_/g, " ")}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none group-hover:text-white/60 transition-colors" />
                </div>
              </div>

              {/* Time Slots Grid */}
              <div className="grid grid-cols-1 gap-4">
                {timeSlots.length === 0 ? (
                  <div className="py-12 flex flex-col items-center justify-center bg-white/[0.02] border border-dashed border-white/[0.1] rounded-2xl text-center">
                    <Clock className="w-8 h-8 text-white/10 mb-4" />
                    <p className="text-white/40 text-sm">No availability slots added yet.</p>
                  </div>
                ) : (
                  timeSlots.map((slot, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex flex-wrap items-center gap-4 p-4 bg-white/[0.02] border border-white/[0.05] rounded-2xl group hover:border-white/[0.1] transition-all"
                    >
                      <select
                        value={slot.day}
                        onChange={(e) => updateTimeSlot(index, "day", e.target.value)}
                        className="bg-transparent text-white font-bold focus:outline-none cursor-pointer hover:text-purple-400 transition-colors"
                      >
                        {DAYS_OF_WEEK.map(day => <option key={day} value={day} className="bg-[#0D0D0D]">{day}</option>)}
                      </select>

                      <div className="flex items-center gap-4 ml-auto md:ml-0">
                        <select
                          value={slot.startTime}
                          onChange={(e) => updateTimeSlot(index, "startTime", e.target.value)}
                          className="bg-white/[0.05] border border-white/[0.1] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                        >
                          {TIME_SLOTS.map(t => <option key={t} value={t} className="bg-[#0D0D0D]">{t}</option>)}
                        </select>
                        <span className="text-white/20 text-xs font-bold tracking-widest">TO</span>
                        <select
                          value={slot.endTime}
                          onChange={(e) => updateTimeSlot(index, "endTime", e.target.value)}
                          className="bg-white/[0.05] border border-white/[0.1] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                        >
                          {TIME_SLOTS.map(t => <option key={t} value={t} className="bg-[#0D0D0D]">{t}</option>)}
                        </select>
                      </div>

                      <button
                        onClick={() => removeTimeSlot(index)}
                        className="ml-auto p-2 text-white/20 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-all"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      <footer className="flex items-center justify-between pt-12 border-t border-white/[0.06]">
        <button
          type="button"
          className="h-12 px-6 rounded-2xl text-sm font-semibold text-white/40 hover:text-white hover:bg-white/5 transition-all duration-200 invisible"
          aria-hidden
        >
          Previous Step
        </button>
        <GradientButton
          onClick={handleProceed}
          disabled={!canProceed || isSubmitting}
          className="h-14 px-10 rounded-2xl text-lg font-bold transition-all duration-200"
        >
          {isSubmitting ? 'Saving...' : (
            <>
              Continue <ArrowRight className="w-5 h-5 ml-2" />
            </>
          )}
        </GradientButton>
      </footer>
    </div>
  );
}
