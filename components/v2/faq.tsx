"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus, Sparkles } from "lucide-react";


const Badge = ({ text }: { text: string }) => (
  <div className="inline-flex items-center gap-1.5 bg-[#6A0DAD]/20 text-[#C084FC] border border-[#6A0DAD]/30 text-[10px] font-semibold px-3 py-1 rounded-md uppercase tracking-wider">
    <Sparkles size={10} fill="currentColor" />
    {text}
  </div>
);

const AccordionItem = ({ question, answer, isOpen, onClick }: any) => (
  <div className="border-b border-[#6A0DAD]/30 border-dashed py-6">
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between text-left p-6 rounded-xl transition-colors ${
        isOpen ? "bg-[#6A0DAD]/20" : "hover:bg-[#6A0DAD]/10"
      }`}
    >
      <span className="text-base sm:text-lg md:text-xl font-[400] text-white">
        {question}
      </span>
      {isOpen ? (
        <Minus size={28} className="text-[#C084FC]" />
      ) : (
        <Plus size={28} className="text-gray-400" />
      )}
    </button>
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="overflow-hidden"
        >
          <div className="p-6 text-sm md:text-base lg:text-lg leading-relaxed text-gray-300 font-[300]">
            {answer}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);


export default function SkilloraLanding() {
  const [openIndex, setOpenIndex] = useState(0);

  const faqs = [
    {
      q: "How is Velric different from other hiring platforms?",
      a: "Velric focuses on proof of work through real-world missions. Instead of relying on resumes, candidates complete actual projects that demonstrate their skills. You see what they can build, not just what they claim to know.",
    },
    {
      q: "Is there a free trial available for Velric?",
      a: "Yes, we offer a free tier for job seekers to experience the platform and start building their profile with missions.",
    },
    {
      q: "Who should use Velric?",
      a: "Job seekers who want to showcase their real skills, and recruiters who want to hire based on proof of work rather than credentials.",
    },
    {
      q: "How long does it take to complete a mission?",
      a: "Missions vary in complexity, typically ranging from 30 minutes to a few hours depending on the skill being assessed.",
    },
  ];

  return (
    <div className="bg-[#000] selection:text-white">

      <section className="bg-gradient-to-b from-[#000] via-[#000] to-[#000] py-24 px-6 relative overflow-hidden">
        {/* Background purple glows */}
        <motion.div
          className="absolute top-1/4 left-[-15%] w-[500px] h-[500px] bg-[#9333EA]/15 rounded-full blur-3xl"
          animate={{
            scale: [1, 1.3, 1],
            opacity: [0.15, 0.25, 0.15],
          }}
          transition={{
            duration: 8,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
        <motion.div
          className="absolute bottom-1/4 right-[-15%] w-[500px] h-[500px] bg-[#6A0DAD]/15 rounded-full blur-3xl"
          animate={{
            scale: [1.3, 1, 1.3],
            opacity: [0.15, 0.25, 0.15],
          }}
          transition={{
            duration: 8,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 1,
          }}
        />

        <div className="container mx-auto flex flex-col md:flex-row relative z-10">
          <div className="md:w-7/12">
            <Badge text="For Job Seekers" />
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl underline font-[200] text-white mt-8 mb-4">
              Frequently asked questions
            </h2>
            <p className="text-gray-300 font-[300] text-base md:text-lg mb-12">
              Everything you need to know about Velric's skills-based platform
            </p>
          </div>

          <div className="md:w-5/12">
            {faqs.map((faq, idx) => (
              <AccordionItem
                key={idx}
                question={faq.q}
                answer={faq.a}
                isOpen={openIndex === idx}
                onClick={() => setOpenIndex(openIndex === idx ? -1 : idx)}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
