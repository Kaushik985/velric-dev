import { motion } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import { ShareButton } from '../shared/ShareButton';
import { RefObject } from 'react';

interface IntroSlideProps {
  slideContainerRef?: RefObject<HTMLDivElement>;
}

export default function IntroSlide({ slideContainerRef }: IntroSlideProps) {
  const analysis = useWrappedStore((state) => state.analysis);

  if (!analysis) return null;
  const { user } = analysis;

  // Animation Constants
  const transition = { duration: 1.4, ease: [0.76, 0, 0.24, 1] };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-[#020202] overflow-hidden">

      {/* 1. ANIMATED BACKGROUND VORTEX */}
      <div className="absolute inset-0 z-0">
        {/* Deep Purple Core Glow */}
        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.6, 0.3]
          }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-purple-900/30 rounded-full blur-[120px]"
        />

        {/* Kinetic "Light Beams" */}
        <motion.div
          initial={{ rotate: -45, x: '-100%' }}
          animate={{ x: '100%' }}
          transition={{ duration: 3, repeat: Infinity, repeatDelay: 1, ease: "easeInOut" }}
          className="absolute inset-0 opacity-20 bg-gradient-to-r from-transparent via-purple-400 to-transparent w-full h-[200%] -top-[50%] skew-x-12"
        />
      </div>

      {/* 2. THE MAIN CONTENT STACK */}
      <div className="relative z-10 flex flex-col items-center">

        {/* FLOATING "WRAPPED" TITLE */}
        <motion.div
          initial={{ opacity: 0, letterSpacing: "-0.5em", filter: "blur(20px)" }}
          animate={{ opacity: 1, letterSpacing: "0.2em", filter: "blur(0px)" }}
          transition={{ duration: 1.5, delay: 0.8 }}
          className="relative px-6 py-2"
        >
          <h1 className="text-white font-black italic text-4xl md:text-8xl uppercase mix-blend-difference">
            VELRIC SCORE
          </h1>
          {/* Decorative Glitch Line */}
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 1.2, duration: 1 }}
            className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-purple-500 to-transparent"
          />
        </motion.div>

        {/* 3. THE "GLASS-CARD" STATS */}
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 1.4, duration: 0.8 }}
          className="mt-12 group relative"
        >
          {/* Card Glow Backdrop */}
          <div className="absolute inset-0 bg-purple-600/20 blur-xl group-hover:bg-purple-600/40 transition-all duration-500" />

          <div className="relative flex flex-col items-center gap-1 px-10 py-6 border border-white/10 bg-white/5 backdrop-blur-2xl rounded-2xl overflow-hidden">
            {/* Glossy Reflection */}
            <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/10 to-transparent" />

            <motion.span
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="text-purple-400 font-bold tracking-[0.4em] text-xs uppercase"
            >
              PERFORMANCE REPORT
            </motion.span>

            <h2 className="text-white text-2xl md:text-4xl font-black uppercase tracking-tight">
              {user.name}
            </h2>

            <div className="flex items-center gap-3 mt-2">
              <span className="h-[1px] w-8 bg-purple-500/50" />
              <span className="text-purple-200/60 font-medium text-sm italic">
                {user.monthsActive > 0
                  ? `${user.monthsActive} MONTHS OF LEGACY`
                  : `${user.daysActive} DAYS OF LEGACY`}
              </span>
              <span className="h-[1px] w-8 bg-purple-500/50" />
            </div>
          </div>
        </motion.div>

        {/* 4. THE CALL TO ACTION */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2 }}
          className="mt-8 flex flex-col items-center"
        >
          <div className="flex gap-1 mb-2">
            {[1, 2, 3].map((i) => (
              <motion.div
                key={i}
                animate={{ scaleY: [1, 2, 1], opacity: [0.3, 1, 0.3] }}
                transition={{ repeat: Infinity, duration: 1, delay: i * 0.2 }}
                className="w-1 h-4 bg-purple-500 rounded-full"
              />
            ))}
          </div>
          <p className="text-white/40 font-bold text-[10px] tracking-[0.5em] uppercase">
            Scrolling to begin
          </p>
        </motion.div>

        {/* Download Button */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2.2 }}
          className="mt-8 flex justify-center"
        >
          <ShareButton slideRef={slideContainerRef} slideTitle="intro" />
        </motion.div>
      </div>

      {/* Grainy Texture Overlay for that "Film" look */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] mix-blend-overlay bg-[url(https://grainy-gradients.vercel.app/noise.svg)]" />
    </div>
  );
}
