import { motion } from 'framer-motion';

interface ProgressBarProps {
  currentSlide: number;
  totalSlides: number;
}

export default function ProgressBar({ currentSlide, totalSlides }: ProgressBarProps) {
  return (
    <div className="flex gap-1 p-4">
      {Array.from({ length: totalSlides }).map((_, index) => (
        <div key={index} className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-purple-500 to-blue-500"
            initial={{ width: '0%' }}
            animate={{
              width: index < currentSlide ? '100%' : index === currentSlide ? '100%' : '0%',
            }}
            transition={{
              duration: index === currentSlide ? 0.5 : 0.3,
              ease: 'easeOut',
            }}
          />
        </div>
      ))}
    </div>
  );
}
