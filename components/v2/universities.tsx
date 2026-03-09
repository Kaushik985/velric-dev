"use client";

import React from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { GradientButton } from "./ui/gradient-button";

const features = [
  {
    image: "/assets/V-16.png",
    title: "From Enrollment to Employability",
    description: "Partner with Velric to embed real world skill building into the student journey from day one. Students complete personalized background based missions starting freshman year, creating verified proof of skills long before graduation.",
  },
  {
    image: "/assets/V-3.png",
    title: "Longitudinal Skill Progression",
    description: "Velric tracks how students improve over time, not just where they end up. Universities and employers can see clear performance growth across missions, giving visibility into effort, learning, and trajectory.",
  },
  {
    image: "/assets/V-11.png",
    title: "Employer Trust and Signal Integrity",
    description: "Velric strengthens employer confidence in university talent by standardizing academic and performance signals while protecting against fraud and misuse.",
  },
];

const benefits = [
  {
    icon: "🎓",
    title: "Early Talent Access",
    description: "Connect with students before graduation through structured programs",
  },
  {
    icon: "📊",
    title: "Performance Analytics",
    description: "Track student performance with real-time mission completion data",
  },
  {
    icon: "🤝",
    title: "Seamless Integration",
    description: "Integrate Velric into your curriculum and career services",
  },
  {
    icon: "🌍",
    title: "Global Reach",
    description: "Access talent from partner universities across the globe",
  },
];

export default function Universities() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#000] via-[#0D0D0D] to-[#000] text-white py-16 sm:py-20 md:py-24 px-4 sm:px-6 relative overflow-hidden">
      {/* Background purple glows */}
      <motion.div
        className="absolute top-1/4 left-[-12%] w-[450px] h-[450px] bg-[#9333EA]/20 rounded-full blur-3xl"
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.2, 0.3, 0.2],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-1/4 right-[-12%] w-[450px] h-[450px] bg-[#6A0DAD]/20 rounded-full blur-3xl"
        animate={{
          scale: [1.2, 1, 1.2],
          opacity: [0.2, 0.3, 0.2],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 1,
        }}
      />

      <div className="container mx-auto relative z-10">
        {/* Header */}
        <motion.div
          className="text-center mb-20"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <motion.div
            className="inline-flex items-center gap-2 bg-[#6A0DAD]/20 text-[#C084FC] border border-[#6A0DAD]/30 px-3 py-1 rounded-md text-xs font-semibold uppercase tracking-wide mb-6"
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            
            <span>University Partnerships</span>
          </motion.div>

          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-serif font-[400] tracking-tight leading-[1.15] text-white mb-6">
            Bridge the gap between{" "}
            <span className="text-[#9333EA]">education and employment</span>
          </h2>

          <p className="text-gray-300 max-w-3xl mx-auto text-base md:text-lg leading-relaxed">
            Partner with Velric to give your students real-world experience and measurable proof of their skills before they graduate.
          </p>
        </motion.div>

        {/* Feature cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-20">
          {features.map((feature, idx) => (
            <motion.div
              key={idx}
              className="group relative bg-[#0D0D0D] border border-[#6A0DAD]/30 rounded-2xl p-6 sm:p-8 hover:border-[#9333EA]/60 transition-all duration-500 overflow-hidden"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: idx * 0.15 }}
              whileHover={{ y: -8 }}
            >
              {/* Gradient background on hover */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-br from-[#9333EA]/5 via-transparent to-[#6A0DAD]/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
              />

              <div className="relative z-10">
                {/* Image */}
                <div className="w-full h-96 md:h-[30rem] relative mb-6">
                  <Image
                    src={feature.image}
                    alt={feature.title}
                    // fill
                    width={2000}
                    height={200}
                    className="h-full rounded-2xl "
                  />
                </div>

                <h3 className="text-xl md:text-2xl font-[500] text-white mb-3">
                  {feature.title}
                </h3>

                <p className="text-gray-400 text-sm md:text-base leading-relaxed font-[300]">
                  {feature.description}
                </p>
              </div>

              {/* Shimmer effect */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-0 group-hover:opacity-100"
                animate={{ x: ["-100%", "200%"] }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  repeatDelay: 2,
                }}
              />
            </motion.div>
          ))}
        </div>



        {/* CTA Section */}
        <motion.div
          className="mt-12 md:mt-20 text-center bg-gradient-to-br from-[#9333EA]/10 via-[#6A0DAD]/10 to-transparent border border-[#6A0DAD]/30 rounded-2xl p-6 sm:p-8 md:p-12"
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h3 className="text-2xl sm:text-3xl md:text-4xl font-serif font-[400] text-white mb-4">
            Ready to partner with Velric?
          </h3>
          <p className="text-gray-300 text-base md:text-lg mb-8 max-w-2xl mx-auto">
            Join leading universities worldwide in preparing students for the future of work with skills-based evaluation.
          </p>
          <Link href="/contact">
            <GradientButton className="px-8 py-3">
              Become a Partner University
            </GradientButton>
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
