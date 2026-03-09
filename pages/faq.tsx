import React from 'react';
import Head from 'next/head';
import { motion } from 'framer-motion';
import Navbar from '@/components/v2/navbar';
import { BackgroundEffects } from '@/components/v2/ui/background-effects';
import SkilloraLanding from '@/components/v2/faq';

const FAQ: React.FC = () => {
  return (
    <>
      <Head>
        <title>FAQ - Velric | Questions About Skills-Based Hiring</title>
        <meta name="description" content="Everything you need to know about Velric's skills-based hiring platform. Get answers to common questions about scoring, candidates, and companies." />
      </Head>

      <div className="relative min-h-screen w-full overflow-hidden antialiased bg-black">
        <Navbar />
        
        {/* Hero Section */}
        <section className="relative h-[50vh] w-full overflow-hidden selection:bg-white/20">
          <BackgroundEffects />
          
          <div className="relative z-10 h-full flex flex-col items-center justify-center px-4">
            <div className="max-w-4xl mx-auto text-center">
              <motion.h1 
                className="text-4xl md:text-6xl lg:text-7xl font-[400] text-white mb-6"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
              >
                Questions About{' '}
                <span className="bg-gradient-to-r from-[#9333EA] to-[#6A0DAD] bg-clip-text text-transparent">
                  Velric?
                </span>
              </motion.h1>
              
              <motion.p 
                className="text-lg md:text-xl lg:text-2xl text-white/80 max-w-2xl mx-auto font-[100]"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2 }}
              >
                We've Got Answers. Everything you need to know about skills-based hiring, in one place.
              </motion.p>
            </div>
          </div>
        </section>

        {/* FAQ Component */}
        <SkilloraLanding />
      </div>
    </>
  );
};

export default FAQ;
