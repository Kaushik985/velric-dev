import React from 'react';
import { motion } from "framer-motion";
import { Check, Info, Sparkles, ArrowRight } from "lucide-react";
import { StepShell } from "./StepShell";

interface StepExperienceProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

export function StepExperience({ 
  formData, 
  updateFormData, 
  onNext, 
  onPrev, 
  canProceed, 
  isSubmitting 
}: StepExperienceProps) {
  const [characterCount, setCharacterCount] = React.useState(
    formData.experienceSummary?.value?.length || 0
  );
  const [isClicking, setIsClicking] = React.useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setCharacterCount(value.length);
    updateFormData({
      experienceSummary: { value, error: null, touched: true }
    });
  };

  const handleNext = async () => {
    if (isClicking || isSubmitting) return;
    if (!formData.experienceSummary?.value?.trim()) {
      updateFormData({
        experienceSummary: { ...formData.experienceSummary, error: 'Please share your summary', touched: true }
      });
      return;
    }
    
    setIsClicking(true);
    try {
      await onNext();
    } finally {
      setIsClicking(false);
    }
  };

  return (
    <StepShell
      title="Your Track Record"
      subtitle="Summarize your professional journey. Highlight your key accomplishments, projects, and the impact you've made."
      onPrev={onPrev}
      onNext={handleNext}
      canProceed={!!formData.experienceSummary?.value?.trim()}
      isSubmitting={isSubmitting || isClicking}
      nextLabel={isSubmitting || isClicking ? "Processing..." : "Continue"}
      showArrow={!(isSubmitting || isClicking)}
    >
      <div className="space-y-8">
        {/* Main Textarea Card */}
        <section className="bg-white/[0.03] border border-white/[0.08] rounded-3xl overflow-hidden backdrop-blur-sm p-1">
          <textarea
            value={formData.experienceSummary?.value || ''}
            onChange={handleChange}
            placeholder="Tell us your story... Mention your roles, specific projects, and technologies you've mastered."
            className="w-full h-80 bg-transparent p-8 text-white placeholder-white/20 focus:outline-none transition-all resize-none text-lg leading-relaxed"
          />
          <div className="px-8 pb-6 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400/60" />
              <span className="text-xs font-bold text-white/20 uppercase tracking-widest">AI will analyze this summary</span>
            </div>
            <div className={`text-xs font-mono font-bold tracking-widest transition-colors ${characterCount > 0 ? 'text-purple-400' : 'text-white/20'}`}>
              {characterCount.toLocaleString()} CHARS
            </div>
          </div>
        </section>

        {/* Pro Tips Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-6 rounded-2xl bg-purple-500/5 border border-purple-500/15 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center flex-shrink-0">
              <Info className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white mb-1">Be Specific</h4>
              <p className="text-xs text-white/40 leading-relaxed">Include concrete numbers, specific tools, and the end-to-end impact of your work.</p>
            </div>
          </div>
          <div className="p-6 rounded-2xl bg-purple-500/5 border border-purple-500/15 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center flex-shrink-0">
              <Check className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white mb-1">Full Coverage</h4>
              <p className="text-xs text-white/40 leading-relaxed">Cover your entire journey, from foundational training to your current high-level role.</p>
            </div>
          </div>
        </div>
      </div>
    </StepShell>
  );
}