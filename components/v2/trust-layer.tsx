"use client";

import React from "react";
import { motion } from "framer-motion";
import { Shield, Award, TrendingUp, CheckCircle2 } from "lucide-react";

const features = [
  {
    icon: Award,
    title: "International GPA Normalization",
    description:
      "We normalize academic performance across countries and institutions so you can compare a 3.8 from Stanford with a First Class from Oxford or an 85% from IIT.",
    stats: "150+ institutions",
  },
  {
    icon: Shield,
    title: "Transcript Authenticity Verification",
    description:
      "Advanced fraud detection catches tampered documents, deepfakes, and misrepresented credentials before they waste your time.",
    stats: "99.7% accuracy",
  },
  {
    icon: TrendingUp,
    title: "Longitudinal Performance Data",
    description:
      "Track skill growth over time, not just a single snapshot. See how candidates improve, adapt, and respond to feedback across multiple missions.",
    stats: "Real-time updates",
  },
];

export default function TrustLayer() {
  return (
    <div className="min-h-screen bg-[#0D0D0D] text-white py-24 px-4 sm:px-6 relative overflow-hidden">
      {/* Animated particles in background */}
      {[...Array(15)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-1 h-1 bg-[#C084FC] rounded-full"
          style={{
            left: `${10 + i * 6}%`,
            top: `${20 + (i % 4) * 20}%`,
          }}
          animate={{
            y: [0, -30, 0],
            opacity: [0, 1, 0],
            scale: [0, 1.5, 0],
          }}
          transition={{
            duration: 3,
            repeat: Infinity,
            delay: i * 0.2,
            ease: "easeInOut",
          }}
        />
      ))}

      <div className="container mx-auto max-w-7xl relative z-10">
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
            <Shield size={14} className="fill-current" />
            <span>Trust Layer</span>
          </motion.div>

          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-serif font-[400] tracking-tight leading-[1.15] text-white mb-6">
            Hiring with{" "}
            <span className="relative inline-block text-[#9333EA]">
              confidence
              <svg
                className="absolute w-[105%] h-4 -bottom-2 left-[-2%] text-[#6A0DAD]"
                viewBox="0 0 200 9"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M2.00025 6.99997C25.7951 3.51532 108.795 -2.48468 197.999 2.00002"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            , not guesswork
          </h2>

          <p className="text-gray-300 max-w-3xl mx-auto text-base md:text-lg leading-relaxed">
            Every data point on Velric is verified, normalized, and continuously updated. Trust the signal.
          </p>
        </motion.div>

        {/* Main trust features grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-16">
          {features.map((feature, idx) => (
            <motion.div
              key={idx}
              className="group relative bg-gradient-to-br from-[#1C1C1E] via-[#1C1C1E] to-[#0D0D0D] border border-[#6A0DAD]/30 rounded-2xl p-8 hover:border-[#9333EA]/60 transition-all duration-500 overflow-hidden"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: idx * 0.15 }}
              whileHover={{ y: -5 }}
            >
              {/* Animated gradient background on hover */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-br from-[#9333EA]/10 via-[#6A0DAD]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                initial={{ scale: 0.8 }}
                whileHover={{ scale: 1 }}
                transition={{ duration: 0.5 }}
              />

              <div className="relative z-10">
                {/* Icon */}
                <motion.div
                  className="w-16 h-16 rounded-xl bg-[#6A0DAD]/20 border border-[#9333EA]/30 flex items-center justify-center mb-6"
                  whileHover={{ rotate: 360, scale: 1.1 }}
                  transition={{ duration: 0.6, type: "spring" }}
                >
                  <feature.icon size={32} className="text-[#C084FC]" />
                </motion.div>

                {/* Title */}
                <h3 className="text-xl md:text-2xl font-[500] text-white mb-4">
                  {feature.title}
                </h3>

                {/* Description */}
                <p className="text-gray-400 text-sm md:text-base leading-relaxed font-[300] mb-6">
                  {feature.description}
                </p>

                {/* Stats badge */}
                <motion.div
                  className="inline-flex items-center gap-2 bg-[#9333EA]/20 border border-[#9333EA]/30 px-3 py-1.5 rounded-full text-xs font-semibold text-[#C084FC]"
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.15 + 0.3 }}
                >
                  <CheckCircle2 size={14} className="fill-current" />
                  {feature.stats}
                </motion.div>
              </div>

              {/* Shine effect on hover */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-0 group-hover:opacity-100"
                animate={{ x: ["-100%", "200%"] }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  repeatDelay: 3,
                }}
              />
            </motion.div>
          ))}
        </div>

        {/* Bottom showcase card */}
        <motion.div
          className="relative bg-gradient-to-br from-[#000]/40 via-[#1C1C1E]/60 to-[#9333EA]/20 border border-[#6A0DAD]/40 rounded-2xl p-8 md:p-12 overflow-hidden"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.5 }}
        >
          {/* Background glow */}
          <motion.div
            className="absolute top-0 right-0 w-96 h-96 bg-[#9333EA]/20 rounded-full blur-3xl"
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.2, 0.4, 0.2],
            }}
            transition={{
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />

          <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="lg:w-2/3">
              <h3 className="text-2xl sm:text-3xl md:text-4xl font-[500] text-white mb-4">
                Every candidate is verified. Every score is earned.
              </h3>
              <p className="text-gray-300 text-base md:text-lg leading-relaxed font-[300]">
                Our trust layer runs in the background on every submission, ensuring that what you see is what you get. No inflated claims. No fake credentials. Just real execution data.
              </p>
            </div>

            <motion.div
              className="lg:w-1/3 flex justify-center"
              initial={{ scale: 0.8, opacity: 0 }}
              whileInView={{ scale: 1, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.7 }}
            >
              <div className="relative">
                <motion.div
                  className="w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-gradient-to-br from-[#9333EA] to-[#6A0DAD] flex items-center justify-center"
                  animate={{
                    boxShadow: [
                      "0 0 30px rgba(147, 51, 234, 0.3)",
                      "0 0 60px rgba(147, 51, 234, 0.6)",
                      "0 0 30px rgba(147, 51, 234, 0.3)",
                    ],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                >
                  <Shield size={64} className="text-white" />
                </motion.div>

                {/* Rotating ring */}
                <motion.div
                  className="absolute inset-0 border-4 border-dashed border-[#C084FC]/30 rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{
                    duration: 20,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                />
              </div>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
