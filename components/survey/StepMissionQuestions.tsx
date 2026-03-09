import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, Plus } from "lucide-react";
import { getIndustryOptions } from "../../utils/surveyValidation";
import { StepShell } from "./StepShell";

interface StepMissionQuestionsProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

export function StepMissionQuestions({
  formData,
  updateFormData,
  onNext,
  onPrev,
  canProceed,
  isSubmitting
}: StepMissionQuestionsProps) {
  const [selectedOptions, setSelectedOptions] = useState<string[]>(formData.missionFocus.value || []);

  const industry = formData.industry.value;
  const type = formData.type?.value;
  const options = getIndustryOptions(industry, type);

  useEffect(() => {
    updateFormData({
      missionFocus: {
        value: selectedOptions,
        error: selectedOptions.length === 0 ? 'Pick at least one area' : null,
        touched: true,
        options
      }
    });
  }, [selectedOptions, industry, updateFormData]);

  const handleOptionToggle = (option: string) => {
    setSelectedOptions(prev => {
      if (prev.includes(option)) return prev.filter(item => item !== option);
      if (prev.length < 2) return [...prev, option];
      return prev;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && canProceed && !isSubmitting) onNext();
  };

  return (
    <StepShell
      title="What do you want to focus on?"
      subtitle="Pick up to 2 areas you're most interested in to personalize your experience."
      onPrev={onPrev}
      onNext={onNext}
      canProceed={canProceed}
      isSubmitting={isSubmitting}
      maxWidth="lg"
    >
      <div className="space-y-8">
        {/* Selected pills */}
        <div className="min-h-[44px]">
          <AnimatePresence mode="popLayout">
            {selectedOptions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="flex flex-wrap gap-2 justify-center"
              >
                {selectedOptions.map((opt) => (
                  <motion.button
                    key={opt}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    onClick={() => handleOptionToggle(opt)}
                    className="px-4 py-2 bg-purple-500/15 border border-purple-500/40 rounded-full text-purple-200 text-sm font-semibold flex items-center gap-2 hover:bg-purple-500/25 transition-all"
                  >
                    {opt}
                    <X className="w-3 h-3 opacity-70" />
                  </motion.button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Options Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {options.map((option, index) => {
            const isSelected = selectedOptions.includes(option);
            const isDisabled = !isSelected && selectedOptions.length >= 2;

            return (
              <motion.button
                key={option}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
                onClick={() => !isDisabled && handleOptionToggle(option)}
                onKeyDown={handleKeyDown}
                disabled={isDisabled}
                className={`
                  relative p-6 rounded-2xl border transition-all duration-300 text-left flex flex-col justify-between gap-4
                  ${isSelected
                    ? "border-purple-500/50 bg-purple-500/[0.08] shadow-[0_0_24px_rgba(168,85,247,0.12)]"
                    : isDisabled
                      ? "border-white/[0.04] bg-white/[0.02] opacity-25 cursor-not-allowed"
                      : "border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/[0.12]"
                  }
                `}
                whileHover={!isDisabled ? { scale: 1.01 } : {}}
                whileTap={!isDisabled ? { scale: 0.99 } : {}}
              >
                <span className={`text-base font-bold transition-colors ${isSelected ? "text-white" : "text-white/70"}`}>
                  {option}
                </span>
                <div className={`
                  w-8 h-8 rounded-full border flex items-center justify-center self-end transition-all
                  ${isSelected ? "border-purple-400 bg-purple-500" : "border-white/10"}
                `}>
                  {isSelected ? <Check className="w-4 h-4 text-white" strokeWidth={3} /> : <Plus className="w-4 h-4 text-white/25" />}
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </StepShell>
  );
}
