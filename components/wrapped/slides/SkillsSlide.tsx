import { motion } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';

export default function SkillsSlide() {
  const analysis = useWrappedStore((state) => state.analysis);
  if (!analysis) return null;
  const { skills } = analysis;

  const transition = { duration: 0.8, ease: [0.16, 1, 0.3, 1] };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#020202] overflow-hidden">
      
      {/* 1. KINETIC BACKGROUND - Wireframe "Pulse" */}
      <div className="absolute inset-0 z-0">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 4, repeat: Infinity }}
          className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:40px_40px]"
        />
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1.2, opacity: 0.4 }}
          transition={{ duration: 2, ease: "easeOut" }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-purple-600/20 rounded-full blur-[120px]"
        />
      </div>

      <div className="relative z-10 px-4 w-full max-w-5xl flex flex-col items-center">
        
        {/* Header - Kinetic Split */}
        <motion.div
          initial={{ opacity: 0, letterSpacing: "1em" }}
          animate={{ opacity: 1, letterSpacing: "0.2em" }}
          transition={{ duration: 1 }}
          className="mb-12"
        >
          <h2 className="text-white font-black uppercase italic text-center text-4xl md:text-7xl tracking-tighter">
            ARSENAL <span className="text-purple-500">EXPANDED</span>
          </h2>
          <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-purple-500 to-transparent mt-2" />
        </motion.div>

        {/* 2. TOP LANGUAGES - Holographic Hexagons/Cards */}
        <div className="flex flex-wrap items-center justify-center gap-4 mb-16">
          {skills.languages.slice(0, 5).map((lang, i) => (
            <motion.div 
              key={lang.name} 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + i * 0.1, ...transition }}
              className="relative group"
            >
              <div className="absolute inset-0 bg-purple-500/20 blur-lg opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative bg-white/5 backdrop-blur-xl border border-white/10 px-8 py-5 rounded-tr-3xl rounded-bl-3xl">
                <p className="text-purple-400 font-bold text-[10px] uppercase tracking-widest mb-1">Core Tech</p>
                <p className="text-white font-black text-2xl md:text-4xl italic uppercase">{lang.name}</p>
                <div className="mt-2 text-[10px] text-white/40 font-bold">
                   {lang.count} SUCCESSFUL DEPLOYMENTS
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* 3. SKILL CLOUD - Subtle Floating Tags */}
        <div className="flex flex-wrap items-center justify-center gap-2 max-w-3xl mb-12">
          {skills.topSkills.map((skill, i) => (
            <motion.div 
              key={skill.name} 
              initial={{ opacity: 0, scale: 0.9 }} 
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.8 + i * 0.05 }}
              className="bg-purple-950/30 border border-purple-500/30 px-3 py-1 rounded-md"
            >
              <p className="text-purple-200/80 font-bold uppercase text-[10px] tracking-wider">{skill.name}</p>
            </motion.div>
          ))}
        </div>

        {/* 4. TOTAL UNIQUE SKILLS - The Power Core */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.5 }} 
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.2, type: 'spring', damping: 15 }}
          className="relative group cursor-default"
        >
          <div className="absolute inset-0 bg-purple-600 rounded-full blur-[40px] opacity-20 group-hover:opacity-40 transition-opacity" />
          <div className="relative bg-[#0a0a0a] border-2 border-purple-500/50 w-40 h-40 md:w-56 md:h-56 rounded-full flex flex-col items-center justify-center shadow-[inset_0_0_30px_rgba(168,85,247,0.2)]">
            <p className="text-purple-400 font-bold uppercase text-[10px] tracking-tighter">Unique Skills</p>
            <p className="text-white font-black italic text-6xl md:text-8xl leading-none">
              {skills.totalUniqueSkills}
            </p>
            <div className="absolute -inset-2 border border-purple-500/20 rounded-full animate-[spin_10s_linear_infinite]" />
            <div className="absolute -inset-4 border border-purple-500/10 rounded-full animate-[spin_15s_linear_infinite_reverse]" />
          </div>
        </motion.div>

        {/* Footer Message */}
        <motion.p 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 0.5 }} 
          transition={{ delay: 1.6 }}
          className="text-white font-bold text-center mt-12 uppercase tracking-[0.4em] text-[10px]"
        >
          {skills.languages.length >= 3 ? "Multidisciplinary Proficiency Detected" : "Skill Tree Augmentation Recommended"}
        </motion.p>
      </div>

      {/* Side Vignette Gradient */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_0%_0%,rgba(88,28,135,0.15)_0%,transparent_50%),radial-gradient(circle_at_100%_100%,rgba(88,28,135,0.15)_0%,transparent_50%)]" />
    </div>
  );
}