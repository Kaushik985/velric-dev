import { motion } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import AnimatedNumber from '../shared/AnimatedNumber';
import { formatDuration } from '@/lib/wrapped/utils';

export default function ChallengeSlide() {
  const analysis = useWrappedStore((state) => state.analysis);
  if (!analysis) return null;
  const { challenges } = analysis;

  const transition = { duration: 1, ease: [0.76, 0, 0.24, 1] };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#020202] overflow-hidden">

      {/* 1. BACKGROUND DYNAMICS - Deep Purple Flow */}
      <div className="absolute inset-0 z-0">
        <motion.div
          animate={{
            opacity: [0.2, 0.4, 0.2],
            scale: [1, 1.1, 1]
          }}
          transition={{ duration: 5, repeat: Infinity }}
          className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(88,28,135,0.2)_0%,transparent_50%)]"
        />
        {/* Horizontal Data Lines */}
        <div className="absolute inset-0 opacity-[0.05] pointer-events-none bg-[linear-gradient(rgba(168,85,247,1)_1px,transparent_1px)] bg-[size:100%_80px]" />
      </div>

      <div className="relative z-10 px-4 w-full max-w-6xl">

        {/* Header - Glitch-In Effect */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={transition}
          className="mb-16 border-l-4 border-purple-500 pl-6"
        >
          <h2 className="text-white font-black uppercase italic text-4xl md:text-7xl leading-none tracking-tighter">
            SYSTEM <span className="text-purple-500">DIAGNOSTICS</span>
          </h2>
          <p className="text-purple-400/60 font-bold tracking-[0.3em] text-xs mt-2 uppercase">Analysis of challenge protocols</p>
        </motion.div>

        {/* 2. MAIN KPI: PASS RATE - The "Focus" Panel */}
        <div className="flex flex-col lg:flex-row gap-8 mb-8 items-stretch">

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, ...transition }}
            className="flex-[2] relative bg-purple-950/20 backdrop-blur-3xl border border-purple-500/30 p-10 rounded-3xl overflow-hidden group"
          >
            {/* Subtle glow behind number */}
            <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-purple-600/10 blur-[80px] rounded-full group-hover:bg-purple-600/20 transition-all" />

            <p className="text-purple-400 font-bold uppercase text-xs tracking-widest mb-2 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
              Efficiency Rating
            </p>
            <div className="text-white font-black italic flex items-baseline gap-2"
              style={{ fontSize: 'clamp(5rem, 15vw, 11rem)', lineHeight: '0.8' }}>
              <AnimatedNumber value={challenges.passRate} decimals={0} duration={2000} />
              <span className="text-purple-500 text-4xl md:text-6xl">%</span>
            </div>
            <p className="text-white/40 font-bold text-sm mt-6 uppercase tracking-widest">Successful Protocols Deciphered</p>
          </motion.div>

          {/* Time Invested Panel */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5, ...transition }}
            className="flex-1 bg-white/5 border border-white/10 p-10 rounded-3xl flex flex-col justify-center"
          >
            <p className="text-purple-400/70 font-bold uppercase text-[10px] tracking-[0.4em] mb-4">Total Uptime</p>
            <div className="text-white font-black italic text-5xl md:text-7xl mb-2">
              <AnimatedNumber value={challenges.totalHours} decimals={1} duration={1500} />
              <span className="text-xl ml-2 text-purple-500/50 italic">HRS</span>
            </div>
            <div className="h-[1px] w-full bg-gradient-to-r from-purple-500/50 to-transparent my-4" />
            <p className="text-white/40 text-[10px] font-bold uppercase">Dedicated Combat Sessions</p>
          </motion.div>
        </div>

        {/* 3. PERFORMANCE LOGS (Attempts, Fastest, Longest) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: 'Avg Attempts', val: challenges.avgAttempts.toFixed(1), color: 'purple' },
            { label: 'Fastest Sync', val: formatDuration(challenges.fastestCompletion), color: 'white' },
            { label: 'Max Persistence', val: formatDuration(challenges.longestCompletion), color: 'purple' }
          ].map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 + i * 0.1 }}
              className="bg-black/40 border border-white/5 px-6 py-6 rounded-2xl group hover:border-purple-500/40 transition-colors"
            >
              <p className="text-white/30 font-bold uppercase text-[10px] tracking-widest mb-2 group-hover:text-purple-400 transition-colors">
                {item.label}
              </p>
              <p className="text-white font-black italic text-2xl md:text-3xl uppercase tracking-tighter">
                {item.val}
              </p>
            </motion.div>
          ))}
        </div>

        {/* 4. VERDICT FOOTER */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.4 }}
          className="mt-12 text-center"
        >
          <div className="inline-block px-10 py-3 rounded-full bg-gradient-to-r from-purple-900/50 via-purple-600/50 to-purple-900/50 border border-purple-400/30 backdrop-blur-xl">
            <p className="text-white font-black text-lg md:text-xl uppercase italic tracking-wider">
              {challenges.passRate >= 90 ? "Superior Logic Detected" : challenges.passRate >= 75 ? "Combat Ready" : "Protocol Refinement Required"}
            </p>
          </div>
        </motion.div>
      </div>

      {/* Global Grainy Overlay */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] mix-blend-overlay bg-[url(https://grainy-gradients.vercel.app/noise.svg)]" />
    </div>
  );
}
