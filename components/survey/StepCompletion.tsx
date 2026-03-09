import { useState } from "react";
import { motion } from "framer-motion";
import { Check, ArrowRight, Edit3, Trophy, Rocket, Sparkles } from "lucide-react";
import { GradientButton } from "@/components/v2/ui/gradient-button";

interface StepCompletionProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

export function StepCompletion({ 
  formData, 
  updateFormData, 
  onNext, 
  onPrev, 
  canProceed, 
  isSubmitting 
}: StepCompletionProps) {
  const [isProcessing, setIsProcessing] = useState(false);

  const handleGoToDashboard = async () => {
    setIsProcessing(true);
    try {
      const userDataStr = localStorage.getItem('velric_user');
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        userData.onboarded = true;
        localStorage.setItem('velric_user', JSON.stringify(userData));
      }
    } catch (err) {
      console.error(err);
    }
    await onNext();
  };

  const handleEditProfile = () => {
    updateFormData({ currentStep: 1 });
  };

  const strengthsCount =
    formData.strengthAreas?.value && Array.isArray(formData.strengthAreas.value)
      ? formData.strengthAreas.value.length
      : 0;

  const languagesCount =
    formData.programmingLanguages?.value && Array.isArray(formData.programmingLanguages.value)
      ? formData.programmingLanguages.value.length
      : 0;

  const portfolioStatus =
    formData.portfolio?.file || formData.portfolio?.url ? "Ready" : "Pending";

  const stats = [
    ...(strengthsCount > 0
      ? [{ label: "Strengths", value: strengthsCount, icon: Trophy }]
      : []),
    ...(languagesCount > 0
      ? [{ label: "Languages", value: languagesCount, icon: Sparkles }]
      : []),
    { label: "Portfolio", value: portfolioStatus, icon: Rocket },
  ];

  return (
    <div className="w-full max-w-3xl mx-auto space-y-12 pb-20 text-center">
      {/* Visual Success Indicator */}
      <div className="relative inline-flex items-center justify-center">
        <motion.div 
          className="absolute inset-0 bg-purple-500/20 rounded-full blur-3xl"
          animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.8, 0.5] }}
          transition={{ duration: 4, repeat: Infinity }}
        />
        <div className="relative w-24 h-24 bg-purple-500 rounded-3xl flex items-center justify-center shadow-[0_0_50px_rgba(168,85,247,0.3)] rotate-12">
          <Check className="w-12 h-12 text-white -rotate-12" strokeWidth={4} />
        </div>
      </div>

      {/* Hero Text */}
      <div className="space-y-4">
        <h2 className="text-4xl md:text-5xl font-bold text-white tracking-tight">You're all set!</h2>
        <p className="text-white/40 text-lg max-w-xl mx-auto">
          Your professional profile is now calibrated. Our AI agents are preparing your first set of custom missions.
        </p>
      </div>

      {/* Profile Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats.map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.05 }}
            className="p-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] space-y-3 hover:border-purple-500/20 transition-colors"
          >
            <div className="w-12 h-12 bg-purple-500/10 rounded-xl flex items-center justify-center mx-auto border border-purple-500/20">
              <stat.icon className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{stat.value}</div>
              <div className="text-xs font-bold uppercase tracking-widest text-white/40">{stat.label}</div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main Actions */}
      <div className="pt-8 space-y-6">
        <div className="flex flex-col md:flex-row items-center justify-center gap-4">
          <GradientButton
            onClick={handleGoToDashboard}
            disabled={isSubmitting || isProcessing}
            className="h-16 px-12 rounded-2xl text-xl font-bold w-full md:w-auto min-w-[240px]"
          >
            {isProcessing || isSubmitting ? "Finalizing..." : "Enter Dashboard"}
            <ArrowRight className="ml-2 w-6 h-6" />
          </GradientButton>
        </div>

        <button
          onClick={handleEditProfile}
          className="text-white/30 hover:text-white transition-colors text-sm font-semibold flex items-center gap-2 mx-auto"
        >
          <Edit3 className="w-4 h-4" />
          Review or Edit Profile
        </button>
      </div>

      {/* Footer Info */}
      <div className="max-w-md mx-auto p-6 rounded-2xl border border-white/[0.05] bg-white/[0.01]">
        <p className="text-xs leading-relaxed text-white/20">
          By entering the dashboard, you agree to our platform terms. Your data is encrypted and used only to personalize your career growth experience.
        </p>
      </div>
    </div>
  );
}