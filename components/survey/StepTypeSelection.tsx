import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Check, ArrowRight, Terminal, Palette } from "lucide-react";
import { StepShell } from "./StepShell";

interface StepTypeSelectionProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

const typeOptions = [
  {
    id: "technical",
    label: "Technical",
    tagline: "I build things with code",
    description: "Software development, engineering, data science, DevOps, and other hands-on technical roles",
    icon: Terminal,
  },
  {
    id: "non-technical",
    label: "Non-Technical",
    tagline: "I drive impact without code",
    description: "Product, design, marketing, operations, strategy, and other business-focused roles",
    icon: Palette,
  },
];

export function StepTypeSelection({
  formData,
  updateFormData,
  onNext,
  onPrev,
  canProceed,
  isSubmitting
}: StepTypeSelectionProps) {
  const [selectedType, setSelectedType] = useState<string>(formData.type?.value || "");

  useEffect(() => {
    if (formData.type?.value) setSelectedType(formData.type.value);
  }, [formData.type?.value]);

  useEffect(() => {
    updateFormData({
      type: { value: selectedType, error: selectedType ? null : "Please select a type", touched: true }
    });
  }, [selectedType, updateFormData]);

  return (
    <StepShell
      title="Your Core Focus"
      subtitle="Choose the path that best describes your professional identity. This helps us tailor your challenges and opportunities."
      onPrev={onPrev}
      onNext={onNext}
      canProceed={canProceed}
      isSubmitting={isSubmitting}
    >
      <div className="grid grid-cols-1 gap-5">
        {typeOptions.map((option) => {
          const isSelected = selectedType === option.id;
          const Icon = option.icon;

          return (
            <motion.button
              key={option.id}
              onClick={() => setSelectedType(option.id)}
              whileHover={{ scale: 1.005 }}
              whileTap={{ scale: 0.995 }}
              className={`
                relative w-full p-7 md:p-8 rounded-3xl text-left border transition-all duration-300
                flex items-center gap-6 md:gap-8
                ${isSelected
                  ? "bg-purple-500/[0.08] border-purple-500/40 shadow-[0_0_30px_rgba(168,85,247,0.12)]"
                  : "bg-white/[0.03] border-white/[0.08] hover:border-white/[0.12] hover:bg-white/[0.05]"
                }
              `}
            >
              <div className={`
                flex-shrink-0 w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center transition-all
                ${isSelected ? "bg-purple-500 text-white shadow-[0_0_24px_rgba(168,85,247,0.35)]" : "bg-white/5 text-white/40"}
              `}>
                <Icon className="w-8 h-8 md:w-10 md:h-10" />
              </div>

              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className={`text-lg md:text-xl font-bold ${isSelected ? "text-white" : "text-white/90"}`}>
                    {option.label}
                  </h3>
                  {isSelected && (
                    <span className="flex-shrink-0 w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <p className={`text-sm font-medium ${isSelected ? "text-purple-300/90" : "text-white/40"}`}>
                  {option.tagline}
                </p>
                <p className={`text-sm leading-relaxed ${isSelected ? "text-white/60" : "text-white/30"}`}>
                  {option.description}
                </p>
              </div>

              <div className={`
                flex-shrink-0 w-10 h-10 md:w-12 md:h-12 rounded-full border flex items-center justify-center transition-all
                ${isSelected ? "border-purple-500 bg-purple-500 text-white" : "border-white/[0.1] text-white/25"}
              `}>
                <ArrowRight className={`w-5 h-5 transition-transform ${isSelected ? "rotate-0" : "-rotate-45"}`} />
              </div>
            </motion.button>
          );
        })}
      </div>
    </StepShell>
  );
}
