import { motion } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import AnimatedNumber from '../shared/AnimatedNumber';
import { ShareButton } from '../shared/ShareButton';
import { RefObject } from 'react';

interface MissionSlideProps {
  slideContainerRef?: RefObject<HTMLDivElement>;
}

export default function MissionSlide({ slideContainerRef }: MissionSlideProps) {
  const analysis = useWrappedStore((state) => state.analysis);
  if (!analysis) return null;
  const { missions } = analysis;

  const transition = { duration: 1, ease: [0.76, 0, 0.24, 1] };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-[#020202] overflow-hidden">
      
      {/* 1. KINETIC ARCHITECTURE */}
      <div className="absolute inset-0 z-0">
        <motion.div 
          initial={{ opacity: 0, scale: 1.2 }} 
          animate={{ opacity: 1, scale: 1 }} 
          transition={{ duration: 2 }}
          className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(124,58,237,0.1)_0%,transparent_70%)]" 
        />
        {/* Decorative Vertical Grid Lines */}
        <div className="absolute inset-0 flex justify-around opacity-10 pointer-events-none">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="w-[1px] h-full bg-gradient-to-b from-transparent via-purple-500 to-transparent" />
          ))}
        </div>
      </div>

      <div className="relative z-10 px-4 w-full max-w-6xl">
        
        {/* Header - Sliced Reveal */}
        <div className="overflow-hidden mb-16">
          <motion.h2 
            initial={{ y: 80, skewY: 5 }} 
            animate={{ y: 0, skewY: 0 }} 
            transition={transition}
            className="text-white font-black uppercase italic text-center"
            style={{ 
              fontSize: 'clamp(3rem, 10vw, 7rem)', 
              letterSpacing: '-0.02em',
              textShadow: '0 0 30px rgba(139, 92, 246, 0.3)' 
            }}
          >
            THE GRIND
          </motion.h2>
        </div>

        {/* 2. PRIMARY DATA TILES (V1/V2) */}
        <div className="flex flex-col md:flex-row items-stretch justify-center gap-4 mb-12">
          
          {/* V1 Block */}
          <motion.div 
            initial={{ opacity: 0, x: -30 }} 
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...transition, delay: 0.2 }}
            className="flex-1 bg-gradient-to-br from-purple-900/40 to-black border-l-4 border-purple-500 p-8 backdrop-blur-md"
          >
            <p className="text-purple-400 font-bold uppercase text-xs tracking-[0.4em] mb-4">Module V1</p>
            <div className="flex items-baseline gap-4">
              <span className="text-white font-black italic" style={{ fontSize: 'clamp(4rem, 10vw, 7rem)' }}>
                <AnimatedNumber value={missions.v1Completed} />
              </span>
              <span className="text-purple-500/50 font-bold text-xl uppercase">Completed</span>
            </div>
          </motion.div>

          {/* Minimalist Divider */}
          <div className="hidden md:flex items-center justify-center px-2">
            <div className="h-20 w-[1px] bg-white/10" />
          </div>

          {/* V2 Block */}
          <motion.div 
            initial={{ opacity: 0, x: 30 }} 
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...transition, delay: 0.4 }}
            className="flex-1 bg-gradient-to-br from-purple-900/20 to-black border-r-4 border-purple-400 p-8 backdrop-blur-md text-right"
          >
            <p className="text-purple-300 font-bold uppercase text-xs tracking-[0.4em] mb-4">Module V2</p>
            <div className="flex items-baseline justify-end gap-4">
              <span className="text-purple-400/50 font-bold text-xl uppercase">Completed</span>
              <span className="text-white font-black italic" style={{ fontSize: 'clamp(4rem, 10vw, 7rem)' }}>
                <AnimatedNumber value={missions.v2Total} />
              </span>
            </div>
          </motion.div>
        </div>

        {/* 3. PERFORMANCE GLASS CARDS (Best/Avg) */}
        <div className="grid grid-cols-2 gap-6 max-w-3xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="relative p-[1px] rounded-2xl overflow-hidden bg-gradient-to-b from-white/20 to-transparent"
          >
            <div className="bg-[#0a0a0a] rounded-2xl p-6 flex flex-col items-center">
              <p className="text-purple-400/70 text-[10px] font-bold uppercase tracking-[0.3em] mb-2">Peak Grade</p>
              <p className="text-white font-black italic text-4xl md:text-6xl">{missions.bestGrade}</p>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
            className="relative p-[1px] rounded-2xl overflow-hidden bg-gradient-to-b from-purple-500/40 to-transparent"
          >
            <div className="bg-[#0a0a0a] rounded-2xl p-6 flex flex-col items-center">
              <p className="text-purple-400/70 text-[10px] font-bold uppercase tracking-[0.3em] mb-2">Stability</p>
              <p className="text-white font-black italic text-4xl md:text-6xl">
                {missions.avgGrade > 0 ? <AnimatedNumber value={missions.avgGrade} decimals={1} /> : 'N/A'}
              </p>
            </div>
          </motion.div>
        </div>

        {/* 4. FOOTER QUOTE */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
          className="mt-16 relative"
        >
          <div className="absolute left-1/2 -translate-x-1/2 -top-6 w-12 h-[1px] bg-purple-500/50" />
          <p className="text-purple-200/60 font-medium text-center uppercase tracking-[0.2em] italic text-sm md:text-lg">
            "That's a mission every
            <span className="text-white font-black mx-2">
              {missions.missionsPerDay < 1 ? `${Math.round(1 / missions.missionsPerDay)} days` : `${missions.missionsPerDay.toFixed(1)} per day`}
            </span>
            effort."
          </p>
        </motion.div>

        {/* Download Button */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.4 }}
          className="mt-8 flex justify-center"
        >
          <ShareButton slideRef={slideContainerRef} slideTitle="missions" />
        </motion.div>
      </div>

      {/* Subtle Scanline Overlay */}
      <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.02),rgba(0,255,0,0.01),rgba(0,0,255,0.02))] z-50 bg-[length:100%_4px,3px_100%]" />
    </div>
  );
}