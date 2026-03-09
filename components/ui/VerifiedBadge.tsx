import { Shield, CheckCircle } from 'lucide-react';
import { motion } from 'framer-motion';

interface VerifiedBadgeProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

export function VerifiedBadge({ 
  size = 'md', 
  showText = true,
  className = '' 
}: VerifiedBadgeProps) {
  const sizeClasses = {
    sm: {
      icon: 'w-3 h-3',
      text: 'text-xs',
      padding: 'px-2 py-0.5',
      gap: 'gap-1'
    },
    md: {
      icon: 'w-4 h-4',
      text: 'text-sm',
      padding: 'px-2.5 py-1',
      gap: 'gap-1.5'
    },
    lg: {
      icon: 'w-5 h-5',
      text: 'text-base',
      padding: 'px-3 py-1.5',
      gap: 'gap-2'
    }
  };

  const sizeConfig = sizeClasses[size];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`inline-flex items-center ${sizeConfig.gap} ${sizeConfig.padding} rounded-full bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-500/30 ${className}`}
    >
      <Shield className={`${sizeConfig.icon} text-green-400`} />
      {showText && (
        <span className={`${sizeConfig.text} font-medium text-green-300`}>
          Verified
        </span>
      )}
    </motion.div>
  );
}
