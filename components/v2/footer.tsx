'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, Mail } from 'lucide-react';
import { BackgroundEffects } from './ui/background-effects';


interface LinkGroup {
  title?: string; // Optional because Socials/Nav don't have visible headers in the design
  links: { label: string; href: string }[];
}

const navLinks: LinkGroup = {
  links: [
    { label: 'Home', href: '/' },
    { label: 'Enterprise', href: '/enterprise' },
    { label: 'Advisors', href: '/advisors' },
    { label: 'Contact', href: '/contact' },
  ],
};

const socialLinks: LinkGroup = {
  links: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/company/velric' },
    { label: 'Instagram', href: 'https://www.instagram.com/velric.ai/' },
    { label: 'WhatsApp', href: 'https://wa.me/17787723980' },
  ],
};


const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};


const Footer = () => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="w-full max-w-screen overflow-x-hidden bg-black text-white pt-12 sm:pt-16 md:pt-20 pb-8 md:pb-10 px-4 sm:px-6 md:px-12 lg:px-24 relative">
      <BackgroundEffects barsPosition='right'/>
      <motion.div
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
        className="mx-auto"
      >
        
        
        <div className="flex flex-col md:flex-row md:justify-between md:items-start mb-16 sm:mb-20 md:mb-24 relative gap-6 md:gap-0">
          
          <div className="max-w-3xl pr-20 md:pr-0">
            <motion.h2 
              variants={itemVariants} 
              className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-serif font-normal tracking-tight mb-6 sm:mb-8 leading-tight text-white"
            >
              The Global Benchmark<br />for Hiring
            </motion.h2>

            <motion.a
              href="mailto:contact@velric.ai"
              variants={itemVariants}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="group flex items-center justify-between gap-4 px-4 sm:px-6 py-2.5 sm:py-3 border border-white/20 rounded-full w-full max-w-[280px] bg-white/10 backdrop-blur-sm hover:bg-white/20 hover:border-white/30 transition-all duration-300"
            >
              <span className="text-white/80 group-hover:text-white font-[400] text-sm sm:text-base">Get in Touch</span>
              <Mail className="w-4 h-4 text-white/80 group-hover:text-white flex-shrink-0" />
            </motion.a>
          </div>

          
          <motion.button
            variants={itemVariants}
            onClick={scrollToTop}
            className="absolute top-2 right-0 md:relative md:top-0 flex items-center gap-2 text-sm sm:text-base md:text-lg font-[100] text-white/80 hover:text-white transition-colors group cursor-pointer"
          >
            Back To Top
            <ArrowUp className="w-4 h-4 transition-transform group-hover:-translate-y-1" />
          </motion.button>
        </div>

        
        <motion.div 
          variants={containerVariants}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10 md:gap-12 mb-12 sm:mb-16 md:mb-20 text-sm sm:text-base md:text-lg font-[100] leading-relaxed"
        >

          <motion.div variants={itemVariants} className="flex flex-col gap-1">
            <h3 className="font-serif font-normal mb-1 text-white">Contact</h3>
            <a href="mailto:contact@velric.ai" className="text-white/80 hover:text-white transition-colors">
              contact@velric.ai
            </a>
            <a href="https://wa.me/17787723980" target="_blank" rel="noopener noreferrer" className="text-white/80 hover:text-white transition-colors">
              WhatsApp
            </a>
          </motion.div>

          
          <motion.div variants={itemVariants} className="flex flex-col gap-1">
            <h3 className="font-serif font-normal mb-1 text-white">Company</h3>
            <p className="text-white/80 font-serif font-normal">The Global Benchmark for Hiring</p>
            <p className="text-white/80">Redefining how the world hires</p>
          </motion.div>

          
          <motion.div variants={itemVariants} className="flex flex-col gap-1 lg:pl-12">
             {navLinks.links.map((link) => (
               <a 
                 key={link.label} 
                 href={link.href} 
                 className="block text-white/80 hover:text-white transition-colors w-fit font-[100]"
               >
                 {link.label}
               </a>
             ))}
          </motion.div>

          
          <motion.div variants={itemVariants} className="flex flex-col gap-1">
            {socialLinks.links.map((link) => (
               <a 
                 key={link.label} 
                 href={link.href}
                 target={link.href.startsWith('http') ? '_blank' : undefined}
                 rel={link.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                 className="block text-white/80 hover:text-white transition-colors w-fit font-[100]"
               >
                 {link.label}
               </a>
             ))}
          </motion.div>
        </motion.div>

        
        <motion.div 
          variants={itemVariants}
          className="pt-6 sm:pt-8 border-t border-white/20 flex flex-col sm:flex-row justify-between items-center text-xs sm:text-sm md:text-base font-[100] text-white/80 gap-3 sm:gap-4"
        >
          <p>© {new Date().getFullYear()} Velric. All rights reserved.</p>
          <div className="flex gap-6">
            <a href="/terms" className="hover:text-white transition-colors">Terms of Use</a>
            <a href="/privacy" className="hover:text-white transition-colors">Privacy Policy</a>
          </div>
        </motion.div>

      </motion.div>
    </footer>
  );
};

export default Footer;