import React, { useState, useEffect } from 'react';
import { motion, useInView } from 'framer-motion';
import Image from 'next/image';

// Count up animation component
const CountUpNumber = ({ target, duration = 2, delay = 0 }: { target: number; duration?: number; delay?: number }) => {
  const [count, setCount] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const ref = React.useRef(null);
  const isInView = useInView(ref, { once: true });

  useEffect(() => {
    if (isInView && !hasStarted) {
      setHasStarted(true);
      setTimeout(() => {
        const increment = target / (duration * 60);
        let current = 0;
        const timer = setInterval(() => {
          current += increment;
          if (current >= target) {
            setCount(Number(target.toFixed(1)));
            clearInterval(timer);
          } else {
            setCount(Number(current.toFixed(1)));
          }
        }, 1000 / 60);
        return () => clearInterval(timer);
      }, delay * 1000);
    }
  }, [isInView, target, duration, delay, hasStarted]);

  return <span ref={ref}>{count}</span>;
};

export default function RecruiterSection() {
  const [hoveredItem, setHoveredItem] = useState<number | null>(null);

  return (
    <div id="for-recruiters" className="min-h-screen bg-gradient-to-b from-[#000] via-[#0D0D0D] to-[#000] text-white py-16 sm:py-20 md:py-24 px-4 sm:px-6 relative overflow-hidden">
      {/* Background purple glows */}
      <motion.div
        className="absolute top-1/4 right-[-10%] w-[400px] h-[400px] bg-[#9333EA]/20 rounded-full blur-3xl"
        animate={{
          scale: [1, 1.3, 1],
          opacity: [0.2, 0.3, 0.2],
        }}
        transition={{
          duration: 7,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-1/4 left-[-10%] w-[400px] h-[400px] bg-[#6A0DAD]/20 rounded-full blur-3xl"
        animate={{
          scale: [1.3, 1, 1.3],
          opacity: [0.2, 0.3, 0.2],
        }}
        transition={{
          duration: 7,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 0.5,
        }}
      />

      <div className="container mx-auto relative z-10">
        
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-8 mb-16">
          <div className="max-w-2xl space-y-6">
            
            <motion.div
              className="flex items-center gap-2 bg-[#6A0DAD]/20 text-[#C084FC] border border-[#6A0DAD]/30 px-3 py-1 rounded-md text-xs font-semibold uppercase tracking-wide w-fit"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <span>For Recruiters & Hiring Teams</span>
            </motion.div>

            <motion.h2
              className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-[400] font-serif tracking-tight leading-[1.1] text-white"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              Hire based on skills, <br />
              not credentials
            </motion.h2>

            <motion.p
              className="text-gray-300 text-sm md:text-base leading-relaxed max-w-xl"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              Search based on execution, not pedigree. Trust international and junior talent. Reduce interviews and time-to-hire.
            </motion.p>
          </div>

          
          <div className="relative hidden md:flex items-center pr-12">
             
             <motion.svg
               className="absolute -left-32 top-1/2 -translate-y-1/2 w-24 h-8 text-[#6A0DAD]/40"
               viewBox="0 0 100 30"
               fill="none"
               initial={{ pathLength: 0, opacity: 0 }}
               whileInView={{ pathLength: 1, opacity: 1 }}
               viewport={{ once: true }}
               transition={{ duration: 1.5, ease: "easeInOut" }}
             >
                <motion.path
                  d="M1 15C10 5 20 25 30 15C40 5 50 25 60 15C70 5 80 25 90 15"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.5, ease: "easeInOut" }}
                />
             </motion.svg>

             
             <div className="flex -space-x-4">
                <motion.div
                  className="w-16 h-16 rounded-full border-4 border-[#6A0DAD] bg-[#1C1C1E] flex items-center justify-center p-3 shadow-sm z-30"
                  initial={{ opacity: 0, scale: 0 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: 0.3, type: "spring", stiffness: 200 }}
                >
                   <img src="https://cdn-icons-png.flaticon.com/512/3135/3135715.png" alt="recruiter 1" />
                </motion.div>
                <motion.div
                  className="w-16 h-16 rounded-full border-4 border-[#9333EA] bg-[#1C1C1E] flex items-center justify-center p-3 shadow-sm z-20"
                  initial={{ opacity: 0, scale: 0 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: 0.45, type: "spring", stiffness: 200 }}
                >
                   <img src="https://cdn-icons-png.flaticon.com/512/3135/3135768.png" alt="recruiter 2" />
                </motion.div>
                <motion.div
                  className="w-16 h-16 rounded-full border-4 border-[#A855F7] bg-[#1C1C1E] flex items-center justify-center p-3 shadow-sm z-10"
                  initial={{ opacity: 0, scale: 0 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: 0.6, type: "spring", stiffness: 200 }}
                >
                   <img src="https://cdn-icons-png.flaticon.com/512/4333/4333609.png" alt="recruiter 3" />
                </motion.div>
             </div>
          </div>
        </div>

        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 md:gap-16 items-start">
          
          
          <div className="relative pl-4 sm:pl-6 md:pl-8 space-y-0">
             
             <motion.div
               className="absolute left-0 top-4 bottom-4 w-1.5 bg-[#6A0DAD]/30 rounded-full"
               initial={{ scaleY: 0 }}
               whileInView={{ scaleY: 1 }}
               viewport={{ once: true }}
               transition={{ duration: 0.8, ease: "easeOut" }}
               style={{ transformOrigin: "top" }}
             ></motion.div>

             <motion.div
               className="absolute -left-8 top-0 bottom-0 w-1.5 bg-[#9333EA] z-10"
               initial={{ scaleY: 1, y: 0 }}
               animate={{ y: hoveredItem === 1 ? -40 : hoveredItem === 3 ? 40 : 0 }}
               transition={{ duration: 0.5 }}
               style={{ transformOrigin: "top" }}
             ></motion.div>

             
             <motion.div
               className="relative py-8 border-b border-dashed border-[#6A0DAD]/30 hover:bg-[#6A0DAD]/20 hover:px-8 transition-all duration-300"
               initial={{ opacity: 0, x: -30 }}
               whileInView={{ opacity: 1, x: 0 }}
               viewport={{ once: true }}
               transition={{ duration: 0.5, delay: 0.2 }}
               onMouseEnter={() => setHoveredItem(1)}
               onMouseLeave={() => setHoveredItem(null)}
             >
                <div className="flex gap-4">
                   <div>
                      <h4 className="text-base sm:text-lg md:text-xl font-[500] mb-2 text-white ">Stop wasting time on unqualified candidates</h4>
                      <p className="text-gray-400 text-sm md:text-base font-[300]">Spend 60% less time screening. See actual skills through proof of work, not resumes</p>
                   </div>
                </div>
             </motion.div>


             <motion.div
               className="relative py-8 border-b border-dashed border-[#6A0DAD]/30 hover:bg-[#6A0DAD]/20 hover:px-8 transition-all duration-300"
               initial={{ opacity: 0, x: -30 }}
               whileInView={{ opacity: 1, x: 0 }}
               viewport={{ once: true }}
               transition={{ duration: 0.5, delay: 0.4 }}
               onMouseEnter={() => setHoveredItem(2)}
               onMouseLeave={() => setHoveredItem(null)}
             >
                <div className="flex gap-4">
                   
                   <div className="relative">

                      <motion.div
                        className="absolute -inset-x-4 -inset-y-2 -z-10 rounded-lg"
                        initial={{ opacity: 0, scale: 0.9 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: 0.5 }}
                      ></motion.div>
                      <h4 className="text-base sm:text-lg md:text-xl font-[500] mb-2 text-white">Skills-based evaluation eliminates bias</h4>
                      <p className="text-[#C084FC] text-sm md:text-base font-[400]">Every candidate gets a fair, standardized assessment based on actual capabilities</p>
                   </div>
                </div>
             </motion.div>


             <motion.div
               className="relative py-8 hover:bg-[#6A0DAD]/20 hover:px-8 transition-all duration-300"
               initial={{ opacity: 0, x: -30 }}
               whileInView={{ opacity: 1, x: 0 }}
               viewport={{ once: true }}
               transition={{ duration: 0.5, delay: 0.6 }}
               onMouseEnter={() => setHoveredItem(3)}
               onMouseLeave={() => setHoveredItem(null)}
             >
                <div className="flex gap-4">
                   
                   <div>
                      <h4 className="text-base sm:text-lg md:text-xl font-[500] mb-2 text-white">Scale hiring without scaling costs</h4>
                      <p className="text-gray-400 text-sm md:text-base font-[300]">Evaluate 10x more candidates through automated skills assessments</p>
                   </div>
                </div>
             </motion.div>
          </div>


          <motion.div
            className="bg-gradient-to-br from-[#000]/20 via-[#000]/10 to-[#9333EA]/20 border border-[#6A0DAD]/30 rounded-lg shadow-sm flex items-center justify-center p-8"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
             <div className="relative w-full min-h-[280px] h-[320px] sm:h-[400px] md:h-[500px]">
               <Image
                 src="/assets/V-5.png"
                 alt="Hire based on skills"
                 fill
                 className="object-contain"
               />
             </div>
          </motion.div>

        </div>

      </div>
    </div>
  );
}