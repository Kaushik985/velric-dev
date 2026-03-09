import React from 'react';
import Head from 'next/head';
import Navbar from '@/components/v2/navbar';
import SkilloraFooter from '@/components/v2/footer';
import { motion } from 'framer-motion';
import Image from 'next/image';

const advisors = [
  {
    name: 'Aaron McKay',
    title: 'Senior Partner Technology Strategist',
    company: 'Microsoft',
    image: '/assets/WhatsApp Image 2026-01-21 at 5.34.02 PM.jpeg',
    bio: [
      `Aaron McKay is a Senior Partner Technology Strategist at Microsoft, aligned to AI solutions and services, where he leads large-scale partner transformation initiatives across cloud, data, security, and artificial intelligence. He brings more than nine years of experience spanning global enterprises, public sector organizations, and complex partner ecosystems.`,
      `In his current role, Aaron serves as the AI Services and Solutions Transformation Lead for Lenovo, shaping multi-year strategies across intelligent devices, infrastructure, and managed services portfolios. His work has influenced tens of millions of dollars in revenue, accelerated Azure AI adoption, enabled marketplace commercialization, and positioned partners as co-sell–ready providers.`,
      `Aaron holds a Technology Management MBA from the University of Washington Foster School of Business, a Master of Science in Information Systems Technology from George Washington University, and a Bachelor of Science in Management with a specialization in Entrepreneurship from the University of Maryland.`,
      `He is deeply committed to empowering individuals, teams, and organizations to thrive amid rapid technological change. Aaron continues to explore how advances in AI, machine learning, and cloud platforms can drive inclusive growth, operational resilience, and equitable access to opportunity.`,
    ],
  },
  {
    name: 'Margaret Buj',
    title: 'Global Head of Recruitment',
    company: 'Mixmax',
    image: '/assets/WhatsApp Image 2026-01-21 at 5.34.22 PM.jpeg',
    bio: [
      `Margaret Buj currently leads global recruitment at Mixmax and brings over 20 years of experience, hiring and scaling teams across engineering, product, marketing, and leadership roles worldwide. She's hired for and worked closely with teams at companies including Expedia Group, Typeform, Box, VMware, Avanade, WorldRemit and King, across the U.S., EMEA, and LATAM.`,
      `She is a Linkedin Top Voice and is widely recognized for her clarity of thinking on hiring signals, evaluation, and decision making. Her work and insights have been featured in Forbes, Business Insider, Financial Times, Management Today, CIO Online, Cosmopolitan and Fox Business Network.`,
    ],
  },
];

export default function Advisors() {
  return (
    <>
      <Head>
        <title>Advisors | Velric</title>
        <meta name="description" content="Meet our advisors - industry leaders guiding Velric's vision" />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <div className="relative min-h-screen bg-[#050505] text-white selection:bg-[#9333EA] selection:text-white overflow-hidden">
        {/* Ambient Background Noise/Texture */}
        <div className="fixed inset-0 opacity-[0.03] pointer-events-none z-0" 
             style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")` }} 
        />

        {/* Dynamic Glowing Orbs */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
          <motion.div
            className="absolute -top-[10%] -left-[10%] w-[600px] h-[600px] bg-[#9333EA]/10 rounded-full blur-[120px]"
            animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.5, 0.3] }}
            transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute top-[40%] -right-[10%] w-[500px] h-[500px] bg-[#6A0DAD]/10 rounded-full blur-[100px]"
            animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.4, 0.2] }}
            transition={{ duration: 12, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          />
          <motion.div
            className="absolute -bottom-[10%] left-[20%] w-[600px] h-[600px] bg-blue-900/10 rounded-full blur-[120px]"
            animate={{ scale: [1.1, 1, 1.1], opacity: [0.2, 0.4, 0.2] }}
            transition={{ duration: 15, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          />
        </div>

        <div className="relative z-10">
          <Navbar />

          {/* Hero Section */}
          <section className="relative pt-48 pb-24 px-6 md:px-12 lg:px-20">
            <div className="max-w-7xl mx-auto text-center">
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              >
                <div className="inline-block mb-6">
                  <div className="flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#9333EA]/30 bg-[#9333EA]/10 backdrop-blur-md">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-purple-500"></span>
                    </span>
                    <span className="text-xs font-semibold text-purple-200 tracking-wider uppercase">World Class Expertise</span>
                  </div>
                </div>

                <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-serif tracking-tight text-white mb-8">
                  The minds behind <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#C084FC] via-[#9333EA] to-[#6A0DAD]">
                    Velric's Vision.
                  </span>
                </h1>

                <p className="text-gray-400 max-w-2xl mx-auto text-lg md:text-xl font-light leading-relaxed">
                  We are guided by industry veterans who have shaped the future of technology, recruitment, and enterprise transformation.
                </p>
              </motion.div>
            </div>
          </section>

          {/* Advisors Section - Editorial Layout */}
          <section className="relative px-6 md:px-12 lg:px-20 pb-40">
            <div className="max-w-7xl mx-auto space-y-32">
              {advisors.map((advisor, index) => (
                <motion.div
                  key={advisor.name}
                  initial={{ opacity: 0, y: 50 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-100px" }}
                  transition={{ duration: 0.8 }}
                  className={`flex flex-col lg:flex-row items-start gap-12 lg:gap-24 ${
                    index % 2 === 1 ? 'lg:flex-row-reverse' : ''
                  }`}
                >
                  {/* Image Column */}
                  <div className="w-full lg:w-5/12 flex-shrink-0 relative group">
                    <div className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden shadow-2xl shadow-purple-900/20">
                      {/* Image Border Gradient */}
                      <div className="absolute inset-0 z-20 border-[1px] border-white/10 rounded-2xl group-hover:border-purple-500/30 transition-colors duration-500" />
                      
                      <Image
                        src={advisor.image}
                        alt={advisor.name}
                        fill
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                        sizes="(max-width: 768px) 100vw, 50vw"
                      />
                      
                      {/* Overlay Gradient for Text readability on image (bottom) */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60" />
                      
                      {/* Floating Name on Image (Mobile only styling mostly, but visible on all) */}
                      <div className="absolute bottom-0 left-0 p-8 z-20 lg:hidden">
                        <h3 className="text-3xl font-serif text-white">{advisor.name}</h3>
                        <p className="text-purple-300">{advisor.company}</p>
                      </div>
                    </div>

                    {/* Decorative Elements behind image */}
                    <div className={`absolute -z-10 top-[-20px] ${index % 2 === 0 ? 'left-[-20px]' : 'right-[-20px]'} w-full h-full border border-[#9333EA]/20 rounded-2xl hidden lg:block`} />
                  </div>

                  {/* Content Column */}
                  <div className="w-full lg:w-7/12 relative">
                    <div className="sticky top-32">
                      <div className="hidden lg:block mb-8">
                        <motion.h2 
                          className="text-4xl md:text-5xl lg:text-6xl font-serif text-white mb-3"
                          whileHover={{ x: 10 }}
                          transition={{ type: "spring", stiffness: 300 }}
                        >
                          {advisor.name}
                        </motion.h2>
                        <div className="flex flex-wrap items-center gap-3 text-lg">
                          <span className="text-[#C084FC] font-medium">{advisor.title}</span>
                          <span className="text-gray-600">•</span>
                          <span className="text-gray-300 font-light">{advisor.company}</span>
                        </div>
                      </div>

                      <div className="space-y-6 relative">
                         {/* Decorative Line */}
                        <div className="absolute left-[-20px] top-0 bottom-0 w-[1px] bg-gradient-to-b from-purple-500/50 to-transparent hidden lg:block" />
                        
                        {advisor.bio.map((paragraph, pIndex) => (
                          <p
                            key={pIndex}
                            className="text-gray-300 text-base md:text-lg leading-relaxed font-light hover:text-white transition-colors duration-300"
                          >
                            {paragraph}
                          </p>
                        ))}
                      </div>

                      {/* Optional: Social or Connect Button could go here */}
                      <div className="mt-8 pt-8 border-t border-white/5">
                        <div className="flex items-center gap-2 text-sm text-gray-500 uppercase tracking-widest">
                          <span className="w-8 h-[1px] bg-purple-500/50"></span>
                          <span>Advisor</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </section>

          <SkilloraFooter />
        </div>
      </div>
    </>
  );
}