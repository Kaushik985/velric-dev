import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Check, ShieldCheck } from "lucide-react";
import { STRENGTH_AREAS_BY_TYPE } from "@/data/surveyConstants";
import { StepShell } from "./StepShell";

interface StepStrengthAreasProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

export function StepStrengthAreas({
  formData,
  updateFormData,
  onNext,
  onPrev,
  canProceed,
  isSubmitting
}: StepStrengthAreasProps) {
  const [selectedStrengths, setSelectedStrengths] = useState<string[]>(formData.strengthAreas.value || []);

  const industry = formData.industry?.value || 'Technology';
  const type = formData.type?.value || 'technical';

  const strengthAreas = STRENGTH_AREAS_BY_TYPE[industry]?.[type as 'technical' | 'non-technical'] ||
                       STRENGTH_AREAS_BY_TYPE['Technology']?.['technical'];

  // Get valid strength names for current industry/type
  const validStrengthNames = strengthAreas?.map((s: { name: string }) => s.name) || [];

  // Clear invalid strengths when industry/type changes
  useEffect(() => {
    const invalidStrengths = selectedStrengths.filter(s => !validStrengthNames.includes(s));
    if (invalidStrengths.length > 0) {
      // Remove invalid strengths
      const validSelections = selectedStrengths.filter(s => validStrengthNames.includes(s));
      setSelectedStrengths(validSelections);
    }
  }, [industry, type, JSON.stringify(validStrengthNames)]);

  useEffect(() => {
    let error: string | null = null;
    if (selectedStrengths.length === 0) {
      error = 'Please select at least 3 strengths';
    } else if (selectedStrengths.length < 3) {
      error = `Please select at least ${3 - selectedStrengths.length} more`;
    }

    updateFormData({
      strengthAreas: {
        value: selectedStrengths,
        error,
        touched: true
      }
    });
  }, [selectedStrengths, updateFormData]);

  const handleStrengthToggle = (strengthName: string) => {
    setSelectedStrengths(prev => {
      if (prev.includes(strengthName)) {
        return prev.filter(item => item !== strengthName);
      } else if (prev.length < 9) {
        return [...prev, strengthName];
      }
      return prev;
    });
  };

  const badge = (
    <div className={`px-4 py-1.5 rounded-full border text-xs font-bold uppercase tracking-wider transition-all ${
      selectedStrengths.length >= 3 ? 'bg-purple-500/20 border-purple-500/60 text-purple-300' : 'bg-white/5 border-white/10 text-white/40'
    }`}>
      {selectedStrengths.length} / 9 Selected
    </div>
  );

  return (
    <StepShell
      title="Your Core Strengths"
      subtitle="Identify the areas where you truly excel. Select 3 to 9 strengths that define your professional edge."
      badge={badge}
      onPrev={onPrev}
      onNext={onNext}
      canProceed={canProceed}
      isSubmitting={isSubmitting}
      maxWidth="lg"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {strengthAreas.map((strength) => {
          const isSelected = selectedStrengths.includes(strength.name);
          const isDisabled = !isSelected && selectedStrengths.length >= 9;
          
          return (
            <motion.button
              key={strength.name}
              onClick={() => !isDisabled && handleStrengthToggle(strength.name)}
              disabled={isDisabled}
              whileHover={!isDisabled ? { scale: 1.01 } : {}}
              whileTap={!isDisabled ? { scale: 0.99 } : {}}
              className={`
                relative p-6 rounded-3xl border text-left transition-all duration-300
                flex flex-col gap-4 group
                ${isSelected
                  ? "bg-purple-500/[0.08] border-purple-500/40 shadow-[0_0_20px_rgba(168,85,247,0.05)]"
                  : isDisabled
                    ? "bg-white/[0.01] border-white/[0.03] opacity-20 cursor-not-allowed"
                    : "bg-white/[0.03] border-white/[0.08] hover:border-white/[0.15] hover:bg-white/[0.05]"
                }
              `}
            >
              <div className="flex items-center justify-between">
                <div 
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                    isSelected ? 'bg-purple-500 text-white' : 'bg-white/5 text-white/40 group-hover:text-white/60'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
                {isSelected && (
                  <div className="bg-purple-500 rounded-full p-1">
                    <Check className="w-3 h-3 text-white" strokeWidth={4} />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <h3 className={`font-bold transition-colors ${isSelected ? "text-white" : "text-white/80 group-hover:text-white"}`}>
                  {strength.name}
                </h3>
                <p className={`text-xs leading-relaxed transition-colors ${isSelected ? "text-white/60" : "text-white/30"}`}>
                  {strength.description}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </StepShell>
  );
}