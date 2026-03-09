import { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface SlideLayoutProps {
  children: ReactNode;
  className?: string;
}

export default function SlideLayout({ children, className = '' }: SlideLayoutProps) {
  return (
    <div className={`relative w-full max-w-4xl mx-auto ${className}`}>
      {/* Kinetic background shapes */}
      <div className="absolute inset-0 -z-10 overflow-hidden opacity-20">
        <motion.div
          className="absolute top-10 right-10 w-64 h-64 bg-purple-500 rounded-full blur-3xl"
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.5, 0.3],
          }}
          transition={{
            duration: 4,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
        <motion.div
          className="absolute bottom-10 left-10 w-64 h-64 bg-blue-500 rounded-full blur-3xl"
          animate={{
            scale: [1, 1.3, 1],
            opacity: [0.3, 0.5, 0.3],
          }}
          transition={{
            duration: 5,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: 0.5,
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
