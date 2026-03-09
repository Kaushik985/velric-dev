import { motion } from 'framer-motion';

interface ProgressBarProps {
  currentStep: number;
  totalSteps: number;
}

export function ProgressBar({ currentStep, totalSteps }: ProgressBarProps) {
  const progressPercentage = (currentStep / totalSteps) * 100;

  return (
    <div className="sticky top-0 z-40 bg-[#0D0D0D] border-b border-white/10">
      <div className="max-w-4xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold text-white">Recruiter Verification</h1>
            <p className="text-gray-400 text-sm mt-0.5">Verify your company and credentials</p>
          </div>
          <div className="text-right">
            <div className="text-sm font-medium text-white">
              Step {currentStep} of {totalSteps}
            </div>
            <div className="text-xs text-gray-400 mt-0.5">
              {Math.round(progressPercentage)}% complete
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="relative">
          <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-purple-600 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progressPercentage}%` }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
