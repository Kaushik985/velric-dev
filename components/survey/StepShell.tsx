import { ReactNode } from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { GradientButton } from "@/components/v2/ui/gradient-button";

interface StepShellProps {
  /** Step title */
  title: string;
  /** Optional subtitle / description */
  subtitle?: string;
  /** Optional badge (e.g. "2 of 9 selected") */
  badge?: ReactNode;
  /** Main content area */
  children: ReactNode;
  /** Footer actions */
  onPrev: () => void;
  onNext: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
  /** Primary button label */
  nextLabel?: string;
  /** Show arrow on next button */
  showArrow?: boolean;
  /** Max width of content: "sm" | "md" | "lg" */
  maxWidth?: "sm" | "md" | "lg";
}

const maxWidthMap = {
  sm: "max-w-2xl",
  md: "max-w-3xl",
  lg: "max-w-4xl",
};

export function StepShell({
  title,
  subtitle,
  badge,
  children,
  onPrev,
  onNext,
  canProceed,
  isSubmitting,
  nextLabel = "Continue",
  showArrow = true,
  maxWidth = "md",
}: StepShellProps) {
  return (
    <div className={`w-full ${maxWidthMap[maxWidth]} mx-auto space-y-12 pb-20`}>
      {/* Header */}
      <header className="text-center space-y-4">
        <motion.h2
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl sm:text-4xl font-bold text-white tracking-tight"
        >
          {title}
        </motion.h2>
        {subtitle && (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="text-white/40 text-base sm:text-lg max-w-xl mx-auto leading-relaxed"
          >
            {subtitle}
          </motion.p>
        )}
        {badge && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="flex justify-center"
          >
            {badge}
          </motion.div>
        )}
      </header>

      {/* Content */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.3 }}
      >
        {children}
      </motion.div>

      {/* Footer */}
      <footer className="flex items-center justify-between pt-12 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={onPrev}
          className="h-12 px-6 rounded-2xl text-sm font-semibold text-white/40 hover:text-white hover:bg-white/5 transition-all duration-200"
        >
          Previous Step
        </button>
        <GradientButton
          onClick={onNext}
          disabled={!canProceed || isSubmitting}
          className="h-14 px-10 rounded-2xl text-lg font-bold transition-all duration-200"
        >
          {isSubmitting ? (
            "Processing..."
          ) : (
            <>
              {nextLabel}
              {showArrow && <ArrowRight className="w-5 h-5 ml-2" />}
            </>
          )}
        </GradientButton>
      </footer>
    </div>
  );
}
