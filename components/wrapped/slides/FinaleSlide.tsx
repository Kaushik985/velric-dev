import { motion } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import { useState, RefObject } from 'react';
import { useRouter } from 'next/router';
import { ShareButton } from '../shared/ShareButton';
import { downloadAllSlidesAsPDF } from '@/lib/wrapped/pdfGenerator';
import { FileDown } from 'lucide-react';

interface FinaleSlideProps {
  slideContainerRef?: RefObject<HTMLDivElement>;
}

export default function FinaleSlide({ slideContainerRef }: FinaleSlideProps) {
  const router = useRouter();
  const analysis = useWrappedStore((state) => state.analysis);
  const currentSlide = useWrappedStore((state) => state.currentSlide);
  const goToSlide = useWrappedStore((state) => state.goToSlide);
  const totalSlides = useWrappedStore((state) => state.totalSlides);
  const [copied, setCopied] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(0);

  if (!analysis) return null;

  const { overview, skills } = analysis;
  const shareText = `My year on Velric: ${overview.totalMissions} missions, ${overview.velricScore.toFixed(1)} score. Part of the ${overview.topPercentageGroup}! 🚀`;
  const shareUrl = typeof window !== 'undefined' ? window.location.origin + '/wrapped' : '';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const handleShareTwitter = () => {
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
    window.open(twitterUrl, '_blank');
  };

  const handleShareLinkedIn = () => {
    const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
    window.open(linkedInUrl, '_blank');
  };

  const handleDownloadPDF = async () => {
    setIsGeneratingPDF(true);
    setPdfProgress(0);

    try {
      await downloadAllSlidesAsPDF(
        currentSlide,
        goToSlide,
        totalSlides,
        (current, total) => {
          setPdfProgress(current);
        }
      );

      // Success feedback
      alert('PDF downloaded successfully!');
    } catch (error) {
      console.error('PDF generation failed:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setIsGeneratingPDF(false);
      setPdfProgress(0);
    }
  };

  const transition = { duration: 1.2, ease: [0.76, 0, 0.24, 1] };

  return (
    <div className="relative w-full h-full flex items-start justify-center bg-[#020202] overflow-hidden pt-20 md:pt-24">
      
      {/* 1. KINETIC AMBIANCE - Dual Energy Vortex */}
      <div className="absolute inset-0 z-0">
        <motion.div 
          animate={{ rotate: 360 }} 
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute -top-[20%] -left-[10%] w-[80%] h-[80%] bg-purple-600/10 blur-[120px] rounded-full" 
        />
        <motion.div 
          animate={{ rotate: -360 }} 
          transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
          className="absolute -bottom-[20%] -right-[10%] w-[80%] h-[80%] bg-blue-600/10 blur-[120px] rounded-full" 
        />
      </div>

      <div className="relative z-10 px-4 w-full max-w-5xl text-center">
        
        {/* Header - The Year Brand */}
        <motion.div initial={{ opacity: 0, y: 0 }} animate={{ opacity: 1, y: 0 }} transition={transition} className="mb-6">
          <h2 className="text-white font-black italic tracking-tighter"
            style={{ fontSize: 'clamp(4rem, 15vw, 9rem)', lineHeight: '0.8' }}>
            MISSION <span className="text-purple-500">COMPLETE</span>
          </h2>
          <div className="flex flex-col md:flex-row items-center justify-center gap-2 md:gap-4 mt-4">
            <p className="text-purple-400/60 font-bold uppercase tracking-[0.5em] text-sm md:text-base">PERFORMANCE REPORT</p>
            <span className="hidden md:inline text-purple-400/40">•</span>
            <p className="text-purple-400/60 font-bold uppercase tracking-[0.5em] text-[10px] md:text-sm">VERIFIED MISSION SUMMARY</p>
          </div>
        </motion.div>

        {/* 2. MASTER SUMMARY CARD - Glassmorphic Identity */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }} 
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4, ...transition }}
          className="relative max-w-3xl mx-auto my-6 bg-white/[0.03] backdrop-blur-3xl border border-white/10 rounded-[2.5rem] p-8 md:p-12 shadow-2xl overflow-hidden"
        >
          {/* Subtle internal scanline effect */}
          <div className="absolute inset-0 bg-gradient-to-br from-purple-500/[0.05] to-transparent pointer-events-none" />
          
          <div className="relative z-10">
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}
              className="text-white/40 font-bold uppercase tracking-widest text-[10px] mb-6">
              Protocol Status: <span className="text-purple-400">Authenticated</span>
            </motion.p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-6">
              <div className="flex flex-col items-center md:items-start">
                <p className="text-purple-400 text-[10px] font-bold uppercase tracking-widest mb-2 italic">Total Load</p>
                <p className="text-white font-black italic text-4xl md:text-5xl tracking-tighter">{overview.totalMissions}</p>
                <p className="text-white/20 text-[9px] font-bold uppercase mt-1 tracking-widest">Missions</p>
              </div>

              <div className="flex flex-col items-center md:items-start border-y md:border-y-0 md:border-x border-white/10 py-6 md:py-0 md:px-8">
                <p className="text-purple-400 text-[10px] font-bold uppercase tracking-widest mb-2 italic">Velric Score</p>
                <p className="text-white font-black italic text-4xl md:text-5xl tracking-tighter">{overview.velricScore.toFixed(1)}</p>
                <p className="text-white/20 text-[9px] font-bold uppercase mt-1 tracking-widest">Global Index</p>
              </div>

              <div className="flex flex-col items-center md:items-start">
                <p className="text-purple-400 text-[10px] font-bold uppercase tracking-widest mb-2 italic">Rank Standing</p>
                <p className="text-white font-black italic text-2xl md:text-3xl uppercase leading-tight text-center md:text-left tracking-tighter">
                   {overview.topPercentageGroup}
                </p>
                <p className="text-white/20 text-[9px] font-bold uppercase mt-1 tracking-widest">Efficiency Tier</p>
              </div>
            </div>

            <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-white/10 to-transparent mb-6" />
            
            <p className="text-white font-black uppercase italic tracking-[0.2em] text-sm md:text-xl">
              Next Objective: <span className="text-purple-500">Crush 2027</span>
            </p>
          </div>
        </motion.div>

        {/* 3. SHARING ACTIONS - HUD Pill Buttons */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2 }}
          className="space-y-6 mt-6"
        >
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <button onClick={handleShareTwitter}
              className="px-8 py-3 bg-white text-black rounded-full font-black text-[10px] uppercase tracking-widest hover:bg-purple-500 hover:text-white transition-all duration-300">
              Share on X
            </button>

            <button onClick={handleShareLinkedIn}
              className="px-8 py-3 bg-transparent border border-white/20 text-white rounded-full font-black text-[10px] uppercase tracking-widest hover:bg-white hover:text-black transition-all duration-300">
              LinkedIn
            </button>

            <button onClick={handleCopyLink}
              className="px-8 py-3 bg-transparent border border-white/20 text-white rounded-full font-black text-[10px] uppercase tracking-widest hover:bg-white hover:text-black transition-all duration-300">
              {copied ? 'Copied' : 'Copy Link'}
            </button>

            <ShareButton slideRef={slideContainerRef} slideTitle="finale" />
          </div>

          {/* PDF Download and Return Buttons */}
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <button
              onClick={handleDownloadPDF}
              disabled={isGeneratingPDF}
              className="flex items-center gap-3 px-8 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-full font-black text-[10px] uppercase tracking-widest hover:bg-gradient-to-r hover:from-purple-700 hover:to-blue-700 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(168,85,247,0.3)] hover:shadow-[0_0_30px_rgba(168,85,247,0.5)]"
            >
              {isGeneratingPDF ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Generating PDF... {pdfProgress}/{totalSlides}</span>
                </>
              ) : (
                <>
                  <FileDown size={16} strokeWidth={2.5} />
                  <span>Download Full Report (PDF)</span>
                </>
              )}
            </button>

            <button 
              onClick={() => router.push('/user-dashboard')}
              className="px-8 py-3 bg-transparent border-2 border-white/30 text-white rounded-full font-black text-[10px] uppercase tracking-widest hover:bg-white/10 hover:border-white/50 transition-all duration-300"
            >
              Return to Command Center
            </button>
          </div>
        </motion.div>

        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.3 }} transition={{ delay: 1.6 }}
          className="text-white text-[9px] mt-12 uppercase tracking-[0.5em]">
          End of Transmission • Velric Wrapped 2026
        </motion.p>
      </div>

      {/* Global Grainy overlay for that high-end film texture */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] mix-blend-overlay bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
    </div>
  );
}