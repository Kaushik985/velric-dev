import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Check, TrendingUp, Zap, Crown, ArrowRight } from "lucide-react";
import { StepShell } from "./StepShell";

interface StepCandidateLevelProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

const levels = [
  {
    id: "Developing",
    label: "Developing",
    tagline: "Learning the ropes",
    description: "0-2 years of experience. Building foundations and eager to grow.",
    icon: TrendingUp
  },
  {
    id: "Proficient",
    label: "Proficient",
    tagline: "Getting things done",
    description: "2-5 years of experience. Delivering independently with solid skills.",
    icon: Zap
  },
  {
    id: "Expert",
    label: "Expert",
    tagline: "Leading the way",
    description: "5+ years of experience. Mentoring others and driving strategy.",
    icon: Crown
  }
];

export function StepCandidateLevel({
  formData,
  updateFormData,
  onNext,
  onPrev,
  canProceed,
  isSubmitting
}: StepCandidateLevelProps) {
  const [selectedLevel, setSelectedLevel] = useState<string>(
    formData.level?.value || ""
  );

  useEffect(() => {
    const savedLevel = formData.level?.value;
    if (savedLevel) {
      setSelectedLevel(savedLevel);
    }
  }, [formData.level?.value]);

  useEffect(() => {
    updateFormData({
      level: {
        value: selectedLevel,
        error: selectedLevel ? null : "Select your experience level",
        touched: true
      }
    });
  }, [selectedLevel, updateFormData]);

  return (
    <StepShell
      title="Your Journey"
      subtitle="Where do you currently stand in your career? This ensures we provide challenges that are challenging but achievable."
      onPrev={onPrev}
      onNext={onNext}
      canProceed={canProceed}
      isSubmitting={isSubmitting}
    >
      <div className="grid grid-cols-1 gap-5">
        {levels.map((level) => {
          const isSelected = selectedLevel === level.id;
          const Icon = level.icon;

          return (
            <motion.button
              key={level.id}
              onClick={() => setSelectedLevel(level.id)}
              whileHover={{ scale: 1.005 }}
              whileTap={{ scale: 0.995 }}
              className={`
                relative w-full p-6 md:p-8 rounded-3xl text-left border transition-all duration-300
                group flex items-center gap-6 md:gap-8
                ${isSelected
                  ? "bg-purple-500/[0.08] border-purple-500/40 shadow-[0_0_30px_rgba(168,85,247,0.1)]"
                  : "bg-white/[0.03] border-white/[0.08] hover:border-white/[0.15] hover:bg-white/[0.05]"
                }
              `}
            >
              {/* Icon Box */}
              <div className={`
                flex-shrink-0 w-14 h-14 md:w-16 md:h-16 rounded-2xl flex items-center justify-center transition-all duration-500
                ${isSelected
                  ? "bg-purple-500 text-white shadow-[0_0_20px_rgba(168,85,247,0.4)]"
                  : "bg-white/5 text-white/40 group-hover:text-white/60"
                }
              `}>
                <Icon className="w-7 h-7 md:w-8 md:h-8" />
              </div>

              {/* Content */}
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-3">
                  <h3 className={`text-lg md:text-xl font-bold transition-colors ${isSelected ? "text-white" : "text-white/90"}`}>
                    {level.label}
                  </h3>
                  {isSelected && (
                    <div className="bg-purple-500 rounded-full p-1">
                      <Check className="w-3 h-3 text-white" strokeWidth={3} />
                    </div>
                  )}
                </div>
                <p className={`text-sm font-medium transition-colors ${isSelected ? "text-purple-300/80" : "text-white/40"}`}>
                  {level.tagline}
                </p>
                <p className={`text-sm leading-relaxed max-w-md transition-colors ${isSelected ? "text-white/60" : "text-white/30"}`}>
                  {level.description}
                </p>
              </div>

              {/* Selection Indicator */}
              <div className={`
                hidden md:flex flex-shrink-0 w-10 h-10 rounded-full border items-center justify-center transition-all
                ${isSelected 
                  ? "border-purple-500 bg-purple-500 text-white" 
                  : "border-white/[0.1] text-white/20 group-hover:border-white/20"
                }
              `}>
                <ArrowRight className={`w-4 h-4 transition-transform duration-300 ${isSelected ? "rotate-0" : "-rotate-45"}`} />
              </div>
            </motion.button>
          );
        })}
      </div>
    </StepShell>
  );
}
