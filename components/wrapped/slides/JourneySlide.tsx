import { motion } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import AnimatedNumber from '../shared/AnimatedNumber';
import { ShareButton } from '../shared/ShareButton';
import { RefObject } from 'react';

interface JourneySlideProps {
  slideContainerRef?: RefObject<HTMLDivElement>;
}

export default function JourneySlide({ slideContainerRef }: JourneySlideProps) {
  const analysis = useWrappedStore((state) => state.analysis);
  if (!analysis) return null;
  const { journey } = analysis;

  const transition = { duration: 1.2, ease: [0.76, 0, 0.24, 1] };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#020202] overflow-hidden">

      {/* 1. KINETIC PATHWAY - Background Trajectory */}
      <div className="absolute inset-0 z-0">
        <svg className="absolute w-full h-full opacity-20" viewBox="0 0 100 100" preserveAspectRatio="none">
          <motion.path
            d="M -10 110 C 20 80, 40 100, 70 40 C 90 0, 110 -10, 120 -20"
            fill="none"
            stroke="url(#purpleGradient)"
            strokeWidth="0.5"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 3, ease: "easeInOut" }}
          />
          <defs>
            <linearGradient id="purpleGradient" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7e22ce" stopOpacity="0" />
              <stop offset="50%" stopColor="#a855f7" stopOpacity="1" />
              <stop offset="100%" stopColor="#fff" stopOpacity="1" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(168,85,247,0.15)_0%,transparent_50%)]" />
      </div>

      <div className="relative z-10 px-4 w-full max-w-6xl flex flex-col items-center">

        {/* Header - Vertical Title */}
        <div className="relative mb-16 overflow-hidden">
          <motion.h2
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            transition={transition}
            className="text-white font-black uppercase italic text-center leading-none"
            style={{
              fontSize: 'clamp(3rem, 12vw, 8rem)',
              letterSpacing: '-0.02em',
              textShadow: '0 0 40px rgba(168, 85, 247, 0.4)'
            }}
          >
            THE <span className="text-transparent" style={{ WebkitTextStroke: '2px #a855f7' }}>EVOLUTION</span>
          </motion.h2>
        </div>

        {/* 2. THE START/FINISH TERMINALS */}
        <div className="flex flex-col md:flex-row items-center justify-center gap-4 w-full mb-12">

          {/* Starting Point */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...transition, delay: 0.3 }}
            className="flex-1 bg-white/5 border border-white/10 p-10 rounded-3xl backdrop-blur-xl relative group w-full"
          >
            <p className="text-purple-400 font-bold uppercase text-[10px] tracking-[0.4em] mb-4 italic">Origin Sync</p>
            <div className="text-white/40 font-black italic text-5xl md:text-7xl group-hover:text-white/60 transition-colors">
              <AnimatedNumber value={journey.startingScore} decimals={1} duration={1500} />
            </div>
            <div className="absolute top-4 right-6 text-white/5 font-black text-4xl">01</div>
          </motion.div>

          {/* Connecter */}
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.8, duration: 1 }}
            className="hidden md:block w-12 h-[2px] bg-gradient-to-r from-purple-500 to-white"
          />

          {/* Current Point */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...transition, delay: 0.5 }}
            className="flex-1 bg-purple-900/20 border-2 border-purple-500/50 p-10 rounded-3xl backdrop-blur-xl relative shadow-[0_0_40px_rgba(168,85,247,0.2)] w-full"
          >
            <p className="text-purple-300 font-bold uppercase text-[10px] tracking-[0.4em] mb-4 italic">Peak Reached</p>
            <div className="text-white font-black italic text-6xl md:text-8xl flex items-baseline gap-2">
              <AnimatedNumber value={journey.currentScore} decimals={1} duration={2000} />
            </div>
            <div className="absolute top-4 right-6 text-purple-500/20 font-black text-4xl">02</div>
          </motion.div>
        </div>

        {/* 3. GROWTH STATS - Floating Glass Tiles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl">

          {/* Growth Percentage */}
          {journey.growthPercentage !== 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1 }}
              className="bg-black/60 border border-white/5 p-6 rounded-2xl flex items-center justify-between"
            >
              <div>
                <p className="text-purple-400 font-bold text-[9px] uppercase tracking-widest">Efficiency Increase</p>
                <p className="text-white font-black text-3xl italic">
                  {journey.growthPercentage > 0 ? '+' : ''}
                  <AnimatedNumber value={journey.growthPercentage} decimals={1} duration={1200} />%
                </p>
              </div>
              <div className="h-12 w-12 rounded-full border border-purple-500/30 flex items-center justify-center">
                <motion.span
                  animate={{ y: journey.growthPercentage > 0 ? [2, -2, 2] : [-2, 2, -2] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className="text-purple-400 text-xl"
                >
                  {journey.growthPercentage > 0 ? '↑' : '↓'}
                </motion.span>
              </div>
            </motion.div>
          )}

          {/* Biggest Jump */}
          {journey.biggestJump && journey.biggestJump.increase > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.2 }}
              className="bg-black/60 border border-white/5 p-6 rounded-2xl flex items-center justify-between"
            >
              <div>
                <p className="text-purple-400 font-bold text-[9px] uppercase tracking-widest">Velocity Spike ({journey.biggestJump.month})</p>
                <p className="text-white font-black text-3xl italic">+{journey.biggestJump.increase} PTS</p>
              </div>
              <div className="text-purple-500/20 font-black text-4xl italic">MAX</div>
            </motion.div>
          )}
        </div>

        {/* 4. FOOTER QUOTE */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.6 }}
          className="mt-16 text-center"
        >
          <p className="text-white/40 font-bold tracking-[0.5em] text-[10px] uppercase italic">
            {journey.growthPercentage > 50
              ? "Ascension Protocol Complete"
              : journey.growthPercentage > 0
              ? "Steady Growth Trajectory Confirmed"
              : journey.growthPercentage === 0
              ? "Maintaining Operational Baseline"
              : "Calibration Phase Active"}
          </p>
        </motion.div>

        {/* Download Button */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.8 }}
          className="mt-8 flex justify-center"
        >
          <ShareButton slideRef={slideContainerRef} slideTitle="journey" />
        </motion.div>
      </div>

      {/* Global Grainy overlay */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] mix-blend-overlay bg-[url(https://grainy-gradients.vercel.app/noise.svg)]" />
    </div>
  );
}
