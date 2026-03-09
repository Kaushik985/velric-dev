"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Image from "next/image";

const integrations = [
  {
    image: "/assets/integration-calendar.png",
    name: "Calendar Sync",
    description: "Automatically schedule interviews with Google Calendar, Outlook, and Calendly integration.",
  },
  {
    image: "/assets/integration-interview.png",
    name: "Interview Booking",
    description: "One-click video interview setup with Zoom, Google Meet, and Microsoft Teams support.",
  },
  {
    image: "/assets/integration-ats.png",
    name: "ATS Integration",
    description: "Connect to your existing ATS. Velric enhances your workflow without replacing it.",
  },
];

const atsLogos = [
  { name: "Greenhouse", logo: "🌱" },
  { name: "Lever", logo: "⚡" },
  { name: "Workday", logo: "💼" },
  { name: "SAP", logo: "🔷" },
  { name: "BambooHR", logo: "🎋" },
  { name: "Custom API", logo: "🔌" },
];

export default function Integrations() {
  return (
    <div className="min-h-fit bg-gradient-to-b from-[#000] via-[#0D0D0D] to-[#000] text-white py-16 sm:py-20 md:py-24 px-4 sm:px-6 relative overflow-hidden">
      {/* Background purple glows */}
      <motion.div
        className="absolute top-1/3 right-[-12%] w-[450px] h-[450px] bg-[#9333EA]/20 rounded-full blur-3xl"
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.2, 0.3, 0.2],
        }}
        transition={{
          duration: 7,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-1/3 left-[-12%] w-[450px] h-[450px] bg-[#6A0DAD]/20 rounded-full blur-3xl"
        animate={{
          scale: [1.2, 1, 1.2],
          opacity: [0.2, 0.3, 0.2],
        }}
        transition={{
          duration: 7,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 1,
        }}
      />

      <div className="container mx-auto relative z-10">
        <motion.div
          className="text-center mb-12 sm:mb-16 md:mb-20"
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
            
            <span>Integrations</span>
          </motion.div>

          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-serif font-[400] tracking-tight leading-[1.15] text-white mb-6">
            Works with your{" "}
            <span className="text-[#9333EA]">existing tools</span>
          </h2>

          <p className="text-gray-300 max-w-3xl mx-auto text-base md:text-lg leading-relaxed">
            Velric integrates seamlessly into your hiring workflow. We enhance what you have, not replace it.
          </p>
        </motion.div>

        {/* Integration cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
          {integrations.map((integration, idx) => (
            <motion.div
              key={idx}
              className="group relative bg-[#000] border border-[#6A0DAD]/30 rounded-2xl p-6 sm:p-8 hover:border-[#9333EA]/60 transition-all duration-500 overflow-hidden"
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
                <div className="w-full h-40 relative flex items-center justify-center mb-6">
                  <div className="relative w-40 h-40">
                    <Image
                      src={integration.image}
                      alt={integration.name}
                      fill
                      className="object-contain"
                    />
                  </div>
                </div>

                <h3 className="text-xl md:text-2xl font-[500] text-white mb-3">
                  {integration.name}
                </h3>

                <p className="text-gray-400 text-sm md:text-base leading-relaxed font-[300]">
                  {integration.description}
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
      </div>
    </div>
  );
}
