import { motion } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import AnimatedNumber from '../shared/AnimatedNumber';
import { ShareButton } from '../shared/ShareButton';
import { RefObject } from 'react';

interface NumbersSlideProps {
  slideContainerRef?: RefObject<HTMLDivElement>;
}

export default function NumbersSlide({ slideContainerRef }: NumbersSlideProps) {
  const analysis = useWrappedStore((state) => state.analysis);

  if (!analysis) return null;
  const { overview } = analysis;

  const transition = { duration: 1.2, ease: [0.76, 0, 0.24, 1] };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-[#020202] overflow-hidden">
      
      {/* 1. KINETIC BACKGROUND - Deep Purple Slices */}
      <div className="absolute inset-0 z-0">
        <motion.div
          initial={{ x: '100%', skewX: -20 }}
          animate={{ x: '40%' }}
          transition={transition}
          className="absolute inset-0 bg-gradient-to-l from-purple-900/40 via-purple-600/10 to-transparent"
        />
        <motion.div
          initial={{ x: '-100%', skewX: -20 }}
          animate={{ x: '-40%' }}
          transition={{ ...transition, delay: 0.1 }}
          className="absolute inset-0 bg-gradient-to-r from-purple-900/30 via-transparent to-transparent opacity-50"
        />
        {/* Central Pulse Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle,rgba(88,28,135,0.15)_0%,transparent_70%)]" />
      </div>

      {/* 2. CONTENT CONTAINER */}
      <div className="relative z-10 px-4 w-full max-w-7xl">
        
        {/* Title - Elegant & Aggressive */}
        <div className="overflow-hidden mb-12">
          <motion.h2
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ ...transition, delay: 0.2 }}
            className="text-white font-black uppercase italic text-center"
            style={{
              fontSize: 'clamp(2.5rem, 8vw, 6rem)',
              letterSpacing: '0.1em',
              textShadow: '0 0 20px rgba(168, 85, 247, 0.4)',
            }}
          >
            YOUR IMPACT
          </motion.h2>
        </div>

        {/* 3. BIG STATS - Obsidian Glass Panels */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 max-w-6xl mx-auto">
          
          {/* Total Missions */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...transition, delay: 0.4 }}
            className="relative group"
          >
            <div className="absolute inset-0 bg-purple-500/10 blur-2xl group-hover:bg-purple-500/20 transition-all" />
            <div className="relative bg-black/40 backdrop-blur-3xl border border-white/10 p-10 rounded-3xl overflow-hidden">
              {/* Scanline pattern inside card */}
              <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[linear-gradient(rgba(168,85,247,1)_1px,transparent_1px)] bg-[size:100%_4px]" />
              
              <p className="text-purple-400 font-bold uppercase text-xs tracking-[0.3em] mb-4">
                Missions Completed
              </p>
              <div className="text-white font-black italic flex items-baseline gap-2"
                style={{ fontSize: 'clamp(4rem, 12vw, 9rem)', lineHeight: '0.9' }}>
                <AnimatedNumber value={overview.totalMissions} duration={2000} />
              </div>
              <div className="mt-4 h-1 w-full bg-white/5 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ delay: 1, duration: 2 }}
                  className="h-full bg-gradient-to-r from-purple-600 to-purple-400" 
                />
              </div>
            </div>
          </motion.div>

          {/* Velric Score */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...transition, delay: 0.5 }}
            className="relative group"
          >
            <div className="absolute inset-0 bg-purple-500/10 blur-2xl group-hover:bg-purple-500/20 transition-all" />
            <div className="relative bg-black/40 backdrop-blur-3xl border border-white/10 p-10 rounded-3xl overflow-hidden">
              <p className="text-purple-400 font-bold uppercase text-xs tracking-[0.3em] mb-4">
                Velric Score
              </p>
              <div className="text-transparent bg-clip-text bg-gradient-to-b from-white to-purple-400 font-black italic"
                style={{ fontSize: 'clamp(4rem, 12vw, 9rem)', lineHeight: '0.9' }}>
                <AnimatedNumber value={overview.velricScore} decimals={1} duration={2000} />
              </div>
              <div className="absolute bottom-4 right-6 text-purple-500/30 font-black text-6xl italic select-none">
                TOP
              </div>
            </div>
          </motion.div>
        </div>

        {/* 4. SECONDARY STATS - Glass Chips */}
        <div className="flex items-center justify-center gap-6 mt-12 flex-wrap">
          {/* Rank Chip */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="px-8 py-4 bg-white/5 backdrop-blur-md border border-white/10 rounded-full flex items-center gap-4"
          >
            <span className="text-purple-400 text-[10px] font-bold uppercase tracking-widest">Global Rank</span>
            <span className="text-white font-black italic text-2xl">{overview.topPercentageGroup}</span>
          </motion.div>

          {/* Growth Chip */}
          {overview.scoreGrowth !== 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1 }}
              className="px-8 py-4 bg-purple-500/10 backdrop-blur-md border border-purple-500/20 rounded-full flex items-center gap-4"
            >
              <span className="text-purple-400 text-[10px] font-bold uppercase tracking-widest">Performance</span>
              <span className="text-green-400 font-black italic text-2xl">
                {overview.scoreGrowth > 0 ? '↑' : '↓'}
                <AnimatedNumber value={overview.scoreGrowth} decimals={1} duration={1200} suffix="%" />
              </span>
            </motion.div>
          )}
        </div>

        {/* 5. FOOTER MESSAGE */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ delay: 1.5 }}
          className="mt-16 text-center"
        >
          <p className="text-white font-bold tracking-[0.8em] text-[10px] uppercase">
            Data Transmission Complete
          </p>
        </motion.div>

        {/* Download Button */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.7 }}
          className="mt-8 flex justify-center"
        >
          <ShareButton slideRef={slideContainerRef} slideTitle="numbers" />
        </motion.div>
      </div>

      {/* Global Vignette */}
      <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_150px_rgba(0,0,0,0.8)]" />
    </div>
  );
}