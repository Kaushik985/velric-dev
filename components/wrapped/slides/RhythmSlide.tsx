import { motion } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import { ShareButton } from '../shared/ShareButton';
import { RefObject } from 'react';

interface RhythmSlideProps {
  slideContainerRef?: RefObject<HTMLDivElement>;
}

export default function RhythmSlide({ slideContainerRef }: RhythmSlideProps) {
  const analysis = useWrappedStore((state) => state.analysis);
  if (!analysis) return null;
  const { rhythm } = analysis;

  const transition = { duration: 1, ease: [0.76, 0, 0.24, 1] };

  // Helper for the time bars height to ensure visual consistency
  const getTimeHeight = (percent: number) => `${Math.max(percent, 20)}%`;

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#020202] overflow-hidden">

      {/* 1. BACKGROUND AMBIANCE - Slow Pulsing Wave */}
      <div className="absolute inset-0 z-0">
        <motion.div
          animate={{
            opacity: [0.1, 0.2, 0.1],
            scale: [1, 1.05, 1],
          }}
          transition={{ duration: 10, repeat: Infinity }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.15)_0%,transparent_60%)]"
        />
        {/* Horizontal scan line */}
        <motion.div
          animate={{ top: ['-10%', '110%'] }}
          transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
          className="absolute left-0 w-full h-[2px] bg-purple-500/20 shadow-[0_0_15px_rgba(168,85,247,0.5)] z-0"
        />
      </div>

      <div className="relative z-10 px-4 w-full max-w-5xl flex flex-col items-center py-4">

        {/* Header - Cinematic Title */}
        <div className="text-center mb-4">
          <motion.h2
            initial={{ opacity: 0, letterSpacing: "-0.2em" }}
            animate={{ opacity: 1, letterSpacing: "0.15em" }}
            transition={transition}
            className="text-white font-black uppercase italic"
            style={{
              fontSize: 'clamp(2rem, 6vw, 4rem)',
              textShadow: '0 0 30px rgba(168, 85, 247, 0.3)',
              lineHeight: '1.1'
            }}
          >
            TEMPORAL <span className="text-purple-500">FLOW</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            transition={{ delay: 0.5 }}
            className="text-purple-300 font-bold uppercase text-[9px] tracking-[0.3em] mt-1"
          >
            Activity Density Map
          </motion.p>
        </div>

        {/* 2. PRIMARY RHYTHM CARDS (Month & Day) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 w-full">

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...transition, delay: 0.3 }}
            className="bg-purple-950/20 backdrop-blur-3xl border border-white/10 p-4 rounded-2xl flex flex-col items-center justify-center group overflow-hidden relative"
          >
            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-purple-500 to-transparent opacity-50" />
            <p className="text-purple-400 font-bold uppercase text-[9px] tracking-widest mb-2 italic text-center">Peak Month</p>
            <p className="text-white font-black italic text-3xl md:text-5xl uppercase mb-1 group-hover:scale-110 transition-transform duration-500 text-center leading-tight">
              {rhythm.mostActiveMonth.month}
            </p>
            <p className="text-white/40 font-bold text-xs tracking-tighter text-center">
              {rhythm.mostActiveMonth.count} MISSIONS LOGGED
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...transition, delay: 0.5 }}
            className="bg-white/5 backdrop-blur-3xl border border-white/10 p-4 rounded-2xl flex flex-col items-center justify-center"
          >
            <p className="text-purple-400 font-bold uppercase text-[9px] tracking-widest mb-2 italic text-center">Busiest Cycle</p>
            <p className="text-white font-black italic text-3xl md:text-5xl uppercase mb-1 text-center leading-tight">
              {rhythm.busiestDay}
            </p>
            <p className="text-purple-500/60 font-black text-xs tracking-widest text-center">CRITICAL PERFORMANCE</p>
          </motion.div>
        </div>

        {/* 3. TIME DISTRIBUTION - THE WAVEFORM */}
        <div className="w-full bg-black/40 border border-white/5 rounded-2xl p-4 flex flex-col items-center">
          <div className="flex items-end justify-around w-full h-32 gap-2 mb-4">
            {[
              { label: 'MOR', val: rhythm.timeDistribution.morning, color: 'from-purple-400/20 to-purple-400' },
              { label: 'AFT', val: rhythm.timeDistribution.afternoon, color: 'from-purple-600/20 to-purple-600' },
              { label: 'EVE', val: rhythm.timeDistribution.evening, color: 'from-purple-800/20 to-purple-700' },
              { label: 'NIT', val: rhythm.timeDistribution.night, color: 'from-purple-950/40 to-purple-500' }
            ].map((time, i) => (
              <div key={i} className="flex-1 flex flex-col items-center justify-end h-full group">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: getTimeHeight(time.val) }}
                  transition={{ delay: 0.8 + (i * 0.1), duration: 1.5, ease: "easeOut" }}
                  className={`w-full max-w-[40px] rounded-t-lg bg-gradient-to-t ${time.color} relative overflow-hidden`}
                >
                  <motion.div
                    animate={{ y: [0, -100] }}
                    transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                    className="absolute inset-0 bg-white/10 w-full h-4"
                  />
                </motion.div>
                <p className="text-white font-black italic text-xs mt-2 text-center">{time.val}%</p>
                <p className="text-white/30 font-bold text-[9px] uppercase tracking-tighter text-center">{time.label}</p>
              </div>
            ))}
          </div>

          <div className="h-[1px] w-full bg-white/10 mb-3" />

          {/* Peak Hour Tag */}
          {rhythm.peakHour !== 'N/A' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.3 }}
              className="px-4 py-1.5 rounded-full border border-purple-500/50 bg-purple-500/10"
            >
              <p className="text-white font-bold text-[10px] uppercase italic tracking-widest">
                System Overload @ <span className="text-purple-400">{rhythm.peakHour}</span>
              </p>
            </motion.div>
          )}
        </div>

        {/* 4. FOOTER QUOTE */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ delay: 1.6 }}
          className="mt-4 text-white font-bold tracking-[0.4em] text-[9px] uppercase italic text-center"
        >
          {rhythm.timeDistribution.night > 40 ? "Circadian Rhythm: Nocturnal" : rhythm.timeDistribution.morning > 40 ? "Circadian Rhythm: Diurnal" : "Temporal Balance: Optimized"}
        </motion.p>

        {/* Download Button */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.8 }}
          className="mt-4 flex justify-center"
        >
          <ShareButton slideRef={slideContainerRef} slideTitle="rhythm" />
        </motion.div>
      </div>

      {/* Global Grainy texture */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] mix-blend-overlay bg-[url(https://grainy-gradients.vercel.app/noise.svg)]" />
    </div>
  );
}
