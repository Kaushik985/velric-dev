import { motion } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import { ShareButton } from '../shared/ShareButton';
import { RefObject } from 'react';

interface ArchetypeSlideProps {
  slideContainerRef?: RefObject<HTMLDivElement>;
}

export default function ArchetypeSlide({ slideContainerRef }: ArchetypeSlideProps) {
  const analysis = useWrappedStore((state) => state.analysis);
  if (!analysis) return null;
  const { archetype } = analysis;

  const transition = { duration: 1.2, ease: [0.76, 0, 0.24, 1] };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-[#020202] overflow-hidden">
      
      {/* 1. KINETIC REVEAL - Energy Slices */}
      <div className="absolute inset-0 z-0">
        <motion.div
          initial={{ x: '-100%', skewX: 20 }}
          animate={{ x: '-20%' }}
          transition={transition}
          className="absolute inset-0 bg-gradient-to-r from-purple-900/40 via-purple-600/10 to-transparent"
        />
        <motion.div
          initial={{ x: '100%', skewX: 20 }}
          animate={{ x: '20%' }}
          transition={{ ...transition, delay: 0.1 }}
          className="absolute inset-0 bg-gradient-to-l from-purple-950/30 via-transparent to-transparent opacity-50"
        />
        {/* Central Radial Light Source */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-purple-600/10 rounded-full blur-[120px]" />
      </div>

      {/* 2. CONTENT CONTAINER */}
      <div className="relative z-10 px-4 text-center max-w-6xl">
        
        {/* Title - The Rank Label */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-4"
        >
          <p className="text-purple-400 font-bold uppercase tracking-[0.8em] text-xs">Profile Classification</p>
          <h2 className="text-white font-black uppercase italic mt-4"
            style={{ 
              fontSize: 'clamp(2rem, 6vw, 4rem)',
              letterSpacing: '-0.02em',
              textShadow: '0 0 20px rgba(168, 85, 247, 0.4)' 
            }}>
            IDENTIFIED AS:
          </h2>
        </motion.div>

        {/* 3. HERO SECTION - Massive Emoji with Aura */}
        <div className="relative mb-8">
          <motion.div
            initial={{ opacity: 0, scale: 0, rotate: -45 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ delay: 0.4, type: 'spring', stiffness: 100, damping: 15 }}
            className="relative z-10"
            style={{
              fontSize: 'clamp(8rem, 25vw, 16rem)',
              filter: 'drop-shadow(0 0 50px rgba(168, 85, 247, 0.3))',
            }}
          >
            {archetype.emoji}
          </motion.div>
          
          {/* Decorative Back-Ring */}
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full border border-purple-500/10 rounded-full border-dashed"
          />
        </div>

        {/* 4. ARCHETYPE NAME - Obsidian Glass Panel */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.7, ...transition }}
          className="relative inline-block mb-10 group"
        >
          <div className="absolute inset-0 bg-purple-600/20 blur-2xl group-hover:bg-purple-600/30 transition-all" />
          <div className="relative bg-black/40 backdrop-blur-3xl border border-purple-500/40 px-12 py-6 rounded-2xl overflow-hidden shadow-[inset_0_0_20px_rgba(168,85,247,0.1)]">
            <p className="text-white font-black uppercase italic leading-tight"
              style={{ 
                fontSize: 'clamp(2.5rem, 8vw, 6rem)',
                letterSpacing: '-0.03em' 
              }}>
              {archetype.name}
            </p>
          </div>
        </motion.div>

        {/* Description - Technical Brief */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.8 }}
          transition={{ delay: 1 }}
          className="text-white font-medium italic mx-auto max-w-2xl mb-10 leading-relaxed"
          style={{ fontSize: 'clamp(1rem, 2.5vw, 1.4rem)' }}
        >
          "{archetype.description}"
        </motion.p>

        {/* Traits - Glass Chips */}
        <div className="flex flex-wrap items-center justify-center gap-3 max-w-4xl mx-auto">
          {archetype.traits.map((trait, index) => (
            <motion.div
              key={trait}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.2 + index * 0.1 }}
              className="bg-white/5 border border-white/10 px-6 py-2 rounded-full backdrop-blur-md"
            >
              <p className="text-purple-300 font-bold uppercase text-[10px] md:text-xs tracking-widest">{trait}</p>
            </motion.div>
          ))}
        </div>

        {/* Bottom Tagline - Minimalist Status */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.4 }}
          transition={{ delay: 1.8 }}
          className="mt-16 pt-8 border-t border-white/5"
        >
          <p className="text-white font-bold tracking-[0.6em] text-[10px] uppercase">
            Signature Authenticated • Career Path Established
          </p>
        </motion.div>
      </div>

      {/* Download Button - Absolute positioned at bottom-right */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2 }}
        className="absolute bottom-8 right-8 z-50"
      >
        <ShareButton slideRef={slideContainerRef} slideTitle="archetype" />
      </motion.div>

      {/* Global Grainy texture for that premium film look */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] mix-blend-overlay bg-[url(https://grainy-gradients.vercel.app/noise.svg)]" />
    </div>
  );
}