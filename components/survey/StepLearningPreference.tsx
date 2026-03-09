import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Check, Rocket, Book, Scale } from "lucide-react";
import { StepShell } from "./StepShell";

interface StepLearningPreferenceProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

const LEARNING_PREFERENCES = [
  {
    id: 'trial-error',
    title: 'Trial & Error',
    tagline: 'Learn by doing',
    description: 'Hands-on projects and real-world experimentation.',
    icon: Rocket
  },
  {
    id: 'reading',
    title: 'Reading & Study',
    tagline: 'Theory-first',
    description: 'Structured documentation and in-depth research.',
    icon: Book
  },
  {
    id: 'both',
    title: 'Balanced',
    tagline: 'Mix of both',
    description: 'A comprehensive blend of theory and practice.',
    icon: Scale
  }
];

export function StepLearningPreference({ 
  formData, 
  updateFormData, 
  onNext, 
  onPrev, 
  canProceed, 
  isSubmitting 
}: StepLearningPreferenceProps) {
  const [selectedPreference, setSelectedPreference] = useState<string>(formData.learningPreference.value || '');
  
  useEffect(() => {
    updateFormData({
      learningPreference: {
        value: selectedPreference,
        error: !selectedPreference ? 'Please select a preference' : null,
        touched: true
      }
    });
  }, [selectedPreference, updateFormData]);

  return (
    <StepShell
      title="Learning Style"
      subtitle="How do you absorb information most effectively? We'll adapt your missions to match your preferred approach."
      onPrev={onPrev}
      onNext={onNext}
      canProceed={canProceed}
      isSubmitting={isSubmitting}
      maxWidth="lg"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {LEARNING_PREFERENCES.map((preference) => {
          const isSelected = selectedPreference === preference.id;
          const Icon = preference.icon;
          
          return (
            <motion.button
              key={preference.id}
              onClick={() => setSelectedPreference(preference.id)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className={`
                relative p-8 rounded-3xl border text-center transition-all duration-300
                flex flex-col items-center gap-6 group
                ${isSelected
                  ? "bg-purple-500/[0.08] border-purple-500/40 shadow-[0_0_30px_rgba(168,85,247,0.1)]"
                  : "bg-white/[0.03] border-white/[0.08] hover:border-white/[0.15] hover:bg-white/[0.05]"
                }
              `}
            >
              {/* Icon Container */}
              <div className={`
                w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-500
                ${isSelected
                  ? "bg-purple-500 text-white shadow-[0_0_20px_rgba(168,85,247,0.4)]"
                  : "bg-white/5 text-white/40 group-hover:text-white/60"
                }
              `}>
                <Icon className="w-8 h-8" />
              </div>

              {/* Text Content */}
              <div className="space-y-2">
                <h3 className={`text-xl font-bold transition-colors ${isSelected ? "text-white" : "text-white/90"}`}>
                  {preference.title}
                </h3>
                <p className={`text-xs font-bold uppercase tracking-wider transition-colors ${isSelected ? "text-purple-400" : "text-white/20"}`}>
                  {preference.tagline}
                </p>
                <p className={`text-sm leading-relaxed transition-colors ${isSelected ? "text-white/60" : "text-white/30"}`}>
                  {preference.description}
                </p>
              </div>

              {/* Check Indicator */}
              <div className={`
                w-10 h-10 rounded-full border flex items-center justify-center transition-all
                ${isSelected
                  ? "bg-purple-500 border-purple-500 text-white"
                  : "border-white/10 text-transparent"
                }
              `}>
                <Check className="w-5 h-5" strokeWidth={4} />
              </div>
            </motion.button>
          );
        })}
      </div>
    </StepShell>
  );
}
