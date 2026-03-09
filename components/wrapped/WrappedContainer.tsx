import { useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/router';
import { motion, AnimatePresence } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import { X } from 'lucide-react';
import ProgressBar from './shared/ProgressBar';

// Import slide components (we'll create these next)
import IntroSlide from './slides/IntroSlide';
import NumbersSlide from './slides/NumbersSlide';
import MissionSlide from './slides/MissionSlide';
import InfluenceSlide from './slides/InfluenceSlide';
import RhythmSlide from './slides/RhythmSlide';
import JourneySlide from './slides/JourneySlide';
import ArchetypeSlide from './slides/ArchetypeSlide';
import FinaleSlide from './slides/FinaleSlide';

export default function WrappedContainer() {
  const router = useRouter();
  const { currentSlide, totalSlides, nextSlide, prevSlide, goToSlide } = useWrappedStore();
  const slideContainerRef = useRef<HTMLDivElement>(null);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevSlide();
      } else if (e.key === 'Escape') {
        router.push('/user-dashboard');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nextSlide, prevSlide, router]);

  // Mouse/touch navigation zones
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const width = rect.width;

      // Left third goes back, right two-thirds goes forward
      if (x < width / 3) {
        prevSlide();
      } else {
        nextSlide();
      }
    },
    [nextSlide, prevSlide]
  );

  // Swipe gestures for mobile
  useEffect(() => {
    let touchStartX = 0;
    let touchEndX = 0;

    const handleTouchStart = (e: TouchEvent) => {
      touchStartX = e.touches[0].clientX;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      touchEndX = e.changedTouches[0].clientX;
      handleSwipe();
    };

    const handleSwipe = () => {
      const swipeThreshold = 50;
      if (touchStartX - touchEndX > swipeThreshold) {
        nextSlide();
      } else if (touchEndX - touchStartX > swipeThreshold) {
        prevSlide();
      }
    };

    window.addEventListener('touchstart', handleTouchStart);
    window.addEventListener('touchend', handleTouchEnd);

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [nextSlide, prevSlide]);

  // Slide components array
  const slides = [
    IntroSlide,
    NumbersSlide,
    MissionSlide,
    InfluenceSlide,
    RhythmSlide,
    JourneySlide,
    ArchetypeSlide,
    FinaleSlide,
  ];

  const CurrentSlideComponent = slides[currentSlide];

  return (
    <div
      onClick={handleClick}
      className="fixed inset-0 overflow-hidden bg-black cursor-pointer"
    >
      {/* Close button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          router.push('/user-dashboard');
        }}
        className="absolute top-4 right-4 z-50 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors backdrop-blur-sm"
        aria-label="Close wrapped"
      >
        <X className="w-6 h-6" />
      </button>

      {/* Progress bar */}
      <div className="absolute top-0 left-0 right-0 z-40">
        <ProgressBar currentSlide={currentSlide} totalSlides={totalSlides} />
      </div>

      {/* Slides */}
      <AnimatePresence mode="wait">
        <motion.div
          ref={slideContainerRef}
          key={currentSlide}
          data-slide-container
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -50 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="w-full h-full flex items-center justify-center p-4 md:p-8"
        >
          <CurrentSlideComponent slideContainerRef={slideContainerRef} />
        </motion.div>
      </AnimatePresence>

      {/* Navigation hints */}
      <div className="absolute bottom-4 left-0 right-0 z-40 flex justify-center items-center gap-4">
        <div className="px-4 py-2 rounded-full bg-black/30 backdrop-blur-sm text-white/60 text-sm">
          {currentSlide > 0 && <span className="mr-2">← Back</span>}
          <span>
            {currentSlide + 1} / {totalSlides}
          </span>
          {currentSlide < totalSlides - 1 && <span className="ml-2">Next →</span>}
        </div>
      </div>
    </div>
  );
}
