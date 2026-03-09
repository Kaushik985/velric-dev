"use client";

import React from "react";
import { motion } from "framer-motion";
import { Sparkles, Target, TrendingUp } from "lucide-react";

const steps = [
  {
    number: "01",
    icon: Sparkles,
    title: "Candidates complete AI-generated missions",
    description:
      "Personalized, real-world challenges that test actual skills — not memorized answers. Each mission adapts to experience level and career goals.",
    color: "#9333EA",
  },
  {
    number: "02",
    icon: Target,
    title: "Velric scores execution continuously",
    description:
      "Every submission is analyzed for code quality, problem-solving, execution speed, and best practices. Your Velric Score updates in real-time.",
    color: "#6A0DAD",
  },
  {
    number: "03",
    icon: TrendingUp,
    title: "Recruiters hire using verified data",
    description:
      "Search candidates by execution score, not pedigree. Make confident hiring decisions backed by real work, not inflated resumes.",
    color: "#C084FC",
  },
];

export default function HowItWorks() {
  return (
    <div id="how-it-works" className="min-h-screen bg-[#0D0D0D] text-white py-24 px-4 sm:px-6 relative overflow-hidden">
      {/* Background decoration */}
      <motion.div
        className="absolute top-20 left-[-10%] w-96 h-96 bg-[#9333EA]/20 rounded-full blur-3xl"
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
        className="absolute bottom-20 right-[-10%] w-96 h-96 bg-[#6A0DAD]/20 rounded-full blur-3xl"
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
            <Sparkles size={14} className="fill-current" />
            <span>How It Works</span>
          </motion.div>

          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-serif font-[400] tracking-tight leading-[1.15] text-white mb-6">
            Execution-based hiring in{" "}
            <span className="text-[#9333EA]">three steps</span>
          </h2>

          <p className="text-gray-300 max-w-3xl mx-auto text-base md:text-lg leading-relaxed">
            We've replaced the broken resume-interview-hire process with something better.
          </p>
        </motion.div>

        <div className="space-y-12 lg:space-y-16">
          {steps.map((step, idx) => (
            <motion.div
              key={idx}
              className="relative"
              initial={{ opacity: 0, x: idx % 2 === 0 ? -50 : 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: idx * 0.2 }}
            >
              <div
                className={`flex flex-col ${
                  idx % 2 === 0 ? "lg:flex-row" : "lg:flex-row-reverse"
                } items-center gap-8 lg:gap-12`}
              >
                {/* Number and Icon Side */}
                <motion.div
                  className="lg:w-1/2 flex flex-col items-center lg:items-start"
                  initial={{ scale: 0.8, opacity: 0 }}
                  whileInView={{ scale: 1, opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: idx * 0.2 + 0.2 }}
                >
                  <div className="relative">
                    {/* Large number in background */}
                    <motion.div
                      className="text-[120px] sm:text-[160px] md:text-[200px] font-bold opacity-5 leading-none"
                      style={{ color: step.color }}
                      initial={{ opacity: 0 }}
                      whileInView={{ opacity: 0.05 }}
                      viewport={{ once: true }}
                      transition={{ duration: 1, delay: idx * 0.2 }}
                    >
                      {step.number}
                    </motion.div>

                    {/* Icon overlay */}
                    <motion.div
                      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 sm:w-28 sm:h-28 rounded-2xl flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${step.color}30, ${step.color}10)`,
                        border: `2px solid ${step.color}40`,
                      }}
                      whileHover={{ scale: 1.1, rotate: 5 }}
                      transition={{ type: "spring", stiffness: 300 }}
                    >
                      <step.icon size={48} style={{ color: step.color }} />
                    </motion.div>
                  </div>
                </motion.div>

                {/* Content Side */}
                <motion.div
                  className="lg:w-1/2"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: idx * 0.2 + 0.3 }}
                >
                  <div className="bg-gradient-to-br from-[#1C1C1E] to-[#0D0D0D] border border-[#6A0DAD]/30 rounded-2xl p-8 hover:border-[#9333EA]/50 transition-all duration-300 group">
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-[#9333EA]/0 via-[#9333EA]/5 to-[#9333EA]/0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                      initial={{ x: "-100%" }}
                      whileHover={{ x: "100%" }}
                      transition={{ duration: 1.5 }}
                    />

                    <h3 className="text-2xl sm:text-3xl md:text-4xl font-[500] text-white mb-4 relative z-10">
                      {step.title}
                    </h3>

                    <p className="text-gray-300 text-base md:text-lg leading-relaxed font-[300] relative z-10">
                      {step.description}
                    </p>
                  </div>
                </motion.div>
              </div>

              {/* Connecting line (except for last step) */}
              {idx < steps.length - 1 && (
                <motion.div
                  className="hidden lg:block absolute left-1/2 -translate-x-1/2 w-0.5 h-16 bg-gradient-to-b from-[#6A0DAD]/50 to-transparent mt-8"
                  initial={{ scaleY: 0 }}
                  whileInView={{ scaleY: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, delay: idx * 0.2 + 0.5 }}
                  style={{ transformOrigin: "top" }}
                />
              )}
            </motion.div>
          ))}
        </div>

        <motion.div
          className="mt-20 text-center"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.8 }}
        >
          <div className="inline-flex flex-col sm:flex-row gap-4">
            <motion.button
              className="px-8 py-4 bg-gradient-to-r from-[#9333EA] to-[#6A0DAD] text-white rounded-lg font-[500] text-lg hover:shadow-lg hover:shadow-[#9333EA]/50 transition-all duration-300"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Start as a Candidate
            </motion.button>
            <motion.button
              className="px-8 py-4 border border-[#6A0DAD]/50 text-white rounded-lg font-[500] text-lg hover:bg-[#6A0DAD]/20 transition-all duration-300"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Book a Demo
            </motion.button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
