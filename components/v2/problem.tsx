"use client";

import React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Highlighter } from "./ui/text-highlighter";
import Image from "next/image";

const problems = [
  {
    image: "/assets/problem-resume-inflated.png",
    title: "Resumes are inflated",
    description:
      "Self-reported skills and exaggerated achievements make it impossible to know what candidates can actually do. Every resume claims 'expert-level' proficiency, but you won't discover the truth until week three on the job.",
  },
  {
    image: "/assets/problem-gpa.png",
    title: "GPA is inconsistent globally",
    description:
      "A 3.8 GPA means different things at different institutions across different countries. You can't compare a First Class from Oxford with an 85% from IIT or a 3.5 from Stanford.",
  },
  {
    image: "/assets/problem-interviews.png",
    title: "Interviews are subjective",
    description:
      "Traditional interviews favor charisma over capability and introduce unconscious bias. The candidate who performs best under pressure isn't always the one who performs best on the job. Interview performance rarely correlates with job performance.",
  },
  {
    image: "/assets/problem-early-hiring.png",
    title: "Early hiring mistakes are expensive and slow",
    description:
      "Bad hires cost 30% of first-year earnings and slow down your entire team. Every missed hire sets you back months in productivity.",
  },
  {
    image: "/assets/problem-credentials.png",
    title: "Credentials don't prove capability",
    description:
      "Degrees and certificates show that someone attended a program, not that they can execute. The best predictor of performance is actual work.",
  },
];

const ProblemCard: React.FC<{
  className?: string;
  image: string;
  title: string;
  description: string;
  index: number;
}> = ({ className = "", image, title, description, index }) => {
  return (
    <motion.div
      className={cn(
        "relative border border-dashed border-[#6A0DAD]/40 rounded-2xl p-5 sm:p-6 md:p-8 bg-[#000] min-h-[200px] sm:min-h-[240px]",
        "flex flex-col justify-between group hover:border-[#9333EA]/60 transition-all duration-500",
        "hover:bg-[#1C1C1E]/40",
        className
      )}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay: index * 0.1 }}
      whileHover={{ y: -5 }}
    >
      <CornerPlusIcons />

      {/* Animated glow effect */}
      <motion.div
        className="absolute inset-0 bg-gradient-to-br from-[#9333EA]/5 via-transparent to-[#6A0DAD]/5 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        initial={{ scale: 0.95 }}
        whileHover={{ scale: 1 }}
      />

      {/* Content */}
      <div className="relative z-10 space-y-4">
        <div className="w-full h-24 sm:h-28 md:h-32 relative flex items-center justify-start mb-3 md:mb-4">
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 md:w-32 md:h-32 rounded-xl flex-shrink-0">
            <Image
              src={image}
              alt={title}
              fill
              className="object-contain"
            />
          </div>
        </div>

        <h3 className="text-xl md:text-2xl font-[500] text-white">
          {title}
        </h3>
        <p className="text-gray-400 text-sm md:text-base leading-relaxed font-[300]">
          {description}
        </p>
      </div>

      {/* Shimmer effect on hover */}
      <motion.div
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-0 group-hover:opacity-100 rounded-2xl"
        animate={{ x: ["-100%", "200%"] }}
        transition={{
          duration: 1.5,
          repeat: Infinity,
          repeatDelay: 2,
        }}
      />
    </motion.div>
  );
};

const CornerPlusIcons = () => (
  <>
    <PlusIcon className="absolute -top-3 -left-3" />
    <PlusIcon className="absolute -top-3 -right-3" />
    <PlusIcon className="absolute -bottom-3 -left-3" />
    <PlusIcon className="absolute -bottom-3 -right-3" />
  </>
);

const PlusIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    width={24}
    height={24}
    strokeWidth="1.5"
    stroke="currentColor"
    className={`text-[#C084FC] size-6 ${className}`}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m6-6H6" />
  </svg>
);

export default function ProblemSection() {
  return (
    <div className="min-h-screen relative text-white py-24 px-4 sm:px-6 overflow-hidden bg-gradient-to-b from-[#000] via-[#0D0D0D] to-[#000]">
      {/* Background purple glows */}
      <motion.div
        className="absolute top-20 left-[-15%] w-[500px] h-[500px] bg-[#9333EA]/15 rounded-full blur-3xl"
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.15, 0.25, 0.15],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-20 right-[-15%] w-[500px] h-[500px] bg-[#6A0DAD]/15 rounded-full blur-3xl"
        animate={{
          scale: [1.2, 1, 1.2],
          opacity: [0.15, 0.25, 0.15],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 1,
        }}
      />

      <div className="container mx-auto relative z-10">
        <motion.div
          className="mb-16"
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
            The Problem
          </motion.div>

          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl 2xl:text-7xl font-[400] tracking-tight leading-[1.1] text-white mb-6 sm:mb-8 max-w-3xl">
            Traditional hiring creates{" "}
            <Highlighter action="underline" color="#fff">
              noise
            </Highlighter> not{" "}
            <Highlighter action="box" color="#9333EA">
              signal
            </Highlighter>
          </h2>

          <p className="text-gray-300 max-w-4xl text-lg md:text-xl leading-relaxed font-[300]">
            Resumes lie. GPAs are inconsistent. Interviews are subjective.
            <br className="hidden sm:block" />
            Here's why the old way fails — and what we're doing about it.
          </p>
        </motion.div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 auto-rows-auto gap-6 mb-16">
          <ProblemCard
            {...problems[0]}
            index={0}
            className="lg:col-span-3 lg:row-span-2"
          />
          <ProblemCard
            {...problems[1]}
            index={1}
            className="lg:col-span-2 lg:row-span-2"
          />
          <ProblemCard
            {...problems[2]}
            index={2}
            className="lg:col-span-4 lg:row-span-1"
          />
          <ProblemCard
            {...problems[3]}
            index={3}
            className="lg:col-span-2 lg:row-span-1"
          />
          <ProblemCard
            {...problems[4]}
            index={4}
            className="lg:col-span-2 lg:row-span-1"
          />
        </div>

        {/* Section Footer */}
        <motion.div
          className="max-w-3xl w-full md:ml-auto text-left md:text-right"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.5 }}
        >
          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-serif font-[400] text-white mb-4 leading-tight">
            That's why we built{" "}
            <span className="text-[#9333EA]">Velric</span>
          </h2>
          <p className="text-gray-400 text-base md:text-lg leading-relaxed font-[300]">
            To replace guesswork with proof of work. To make hiring decisions based on what candidates can actually do, not what they claim they can do.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
