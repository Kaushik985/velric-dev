import { motion } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import AnimatedNumber from '../shared/AnimatedNumber';
import { ShareButton } from '../shared/ShareButton';
import { RefObject } from 'react';

interface InfluenceSlideProps {
  slideContainerRef?: RefObject<HTMLDivElement>;
}

export default function InfluenceSlide({ slideContainerRef }: InfluenceSlideProps) {
  const analysis = useWrappedStore((state) => state.analysis);
  if (!analysis) return null;
  const { influence } = analysis;

  const transition = { duration: 1, ease: [0.76, 0, 0.24, 1] };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#020202] overflow-hidden">

      {/* 1. BACKGROUND SIGNAL PULSE */}
      <div className="absolute inset-0 z-0 flex items-center justify-center">
        {[...Array(3)].map((_, i) => (
          <motion.div
            key={i}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 2.5, opacity: [0, 0.15, 0] }}
            transition={{
              duration: 4,
              repeat: Infinity,
              delay: i * 1.2,
              ease: "easeOut"
            }}
            className="absolute w-[500px] h-[500px] border border-purple-500 rounded-full"
          />
        ))}
        {/* Top-down purple spotlight */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[60%] bg-gradient-to-b from-purple-900/20 to-transparent blur-3xl" />
      </div>

      <div className="relative z-10 px-4 w-full max-w-6xl flex flex-col items-center">

        {/* Header - Kinetic Title */}
        <div className="text-center mb-16">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 0.6, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-purple-400 font-bold tracking-[0.6em] text-[10px] uppercase mb-2"
          >
            Network Transmission
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={transition}
            className="text-white font-black uppercase italic"
            style={{
              fontSize: 'clamp(2.5rem, 8vw, 6rem)',
              textShadow: '0 0 40px rgba(168, 85, 247, 0.4)'
            }}
          >
            GLOBAL <span className="text-purple-500">REACH</span>
          </motion.h2>
        </div>

        {/* 2. MAIN METRICS - Elevated Glass Panels */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12 w-full max-w-5xl">

          {/* Profile Views */}
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...transition, delay: 0.4 }}
            className="relative bg-gradient-to-br from-purple-950/40 to-black/40 border border-white/10 p-10 rounded-3xl backdrop-blur-xl group"
          >
            <div className="absolute top-4 right-6 text-purple-500/20 font-black text-6xl italic group-hover:text-purple-500/40 transition-colors">EYE</div>
            <p className="text-purple-400 font-bold uppercase text-[10px] tracking-widest mb-4">Signal Strength (Views)</p>
            <div className="text-white font-black italic flex items-baseline gap-2">
              <span style={{ fontSize: 'clamp(4rem, 10vw, 8rem)', lineHeight: '0.9' }}>
                <AnimatedNumber value={influence.profileViews} duration={2000} />
              </span>
            </div>
            <p className="text-white/40 font-bold text-xs mt-4 uppercase tracking-tighter italic">Broadcasting to potential partners</p>
          </motion.div>

          {/* Interview Requests */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...transition, delay: 0.6 }}
            className="relative bg-gradient-to-br from-black/40 to-purple-950/40 border border-white/10 p-10 rounded-3xl backdrop-blur-xl group overflow-hidden"
          >
            <div className="absolute top-4 left-6 text-purple-500/20 font-black text-6xl italic">REQ</div>
            <div className="relative z-10 text-right">
              <p className="text-purple-400 font-bold uppercase text-[10px] tracking-widest mb-4">Inbound Requests</p>
              <div className="text-white font-black italic flex items-baseline justify-end gap-2">
                <span style={{ fontSize: 'clamp(4rem, 10vw, 8rem)', lineHeight: '0.9' }}>
                  <AnimatedNumber value={influence.interviewRequests} duration={2000} />
                </span>
              </div>
              <p className="text-white/40 font-bold text-xs mt-4 uppercase tracking-tighter italic">High-Value Opportunities</p>
            </div>
          </motion.div>
        </div>

        {/* 3. RATINGS & COMPLETENESS - The "Status Bars" */}
        <div className="w-full max-w-4xl flex flex-col md:flex-row items-center gap-6">

          {/* Progress Circle (Completeness) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.8 }}
            className="flex flex-col items-center bg-white/5 border border-white/10 px-8 py-6 rounded-2xl"
          >
            <div className="relative w-20 h-20 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="40" cy="40" r="36" fill="transparent" stroke="rgba(168, 85, 247, 0.2)" strokeWidth="4" />
                <motion.circle
                  cx="40" cy="40" r="36" fill="transparent" stroke="#a855f7" strokeWidth="4"
                  strokeDasharray="226"
                  initial={{ strokeDashoffset: 226 }}
                  animate={{ strokeDashoffset: 226 - (226 * influence.profileCompleteness) / 100 }}
                  transition={{ delay: 1.2, duration: 1.5 }}
                />
              </svg>
              <span className="absolute text-white font-black text-lg italic">{influence.profileCompleteness}%</span>
            </div>
            <p className="text-purple-400/60 font-bold text-[9px] uppercase mt-3 tracking-widest">Profile Optimized</p>
          </motion.div>

          {/* Ratings Grid */}
          <div className="flex-1 grid grid-cols-2 gap-4 w-full">
            {[
              { label: 'Technical Score', val: influence.ratings.technical, icon: 'TC' },
              { label: 'Comms Feedback', val: influence.ratings.communication, icon: 'CM' }
            ].map((rating, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1 + (i * 0.1) }}
                className="bg-white/5 border border-white/10 p-4 rounded-2xl flex flex-col justify-center"
              >
                <div className="flex justify-between items-center mb-1">
                  <span className="text-purple-400 text-[9px] font-bold uppercase tracking-wider">{rating.label}</span>
                  <span className="text-purple-500/40 font-black text-[10px] italic">{rating.icon}</span>
                </div>
                <div className="text-white font-black text-3xl italic">
                  <AnimatedNumber value={rating.val} decimals={1} duration={1000} />
                  <span className="text-sm text-white/30 ml-1">/ 5.0</span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Footer Message */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ delay: 1.6 }}
          className="mt-16 text-white font-bold tracking-[0.5em] text-[10px] uppercase italic text-center"
        >
          {influence.profileViews > 100 ? "Magnetic Signature Detected" : "Signal Persistence: Stable"}
        </motion.p>

        {/* Download Button */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.8 }}
          className="mt-8 flex justify-center"
        >
          <ShareButton slideRef={slideContainerRef} slideTitle="influence" />
        </motion.div>
      </div>

      {/* Grid Overlay for texture */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.05] bg-[url(https://grainy-gradients.vercel.app/noise.svg)] mix-blend-overlay" />
    </div>
  );
}
