"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { BackgroundEffects } from "./ui/background-effects";
import { AnimatedShinyText } from "./ui/animated-shiny-text";
import { Highlighter } from "./ui/text-highlighter";
import { GradientButton } from "./ui/gradient-button";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

type TabType = "jobseeker" | "recruiter";

export default function Hero() {
  const [activeTab, setActiveTab] = useState<TabType>("jobseeker");
  return (
    <div className="relative min-h-screen w-full overflow-hidden antialiased selection:bg-white/20">
      <BackgroundEffects />

      <div className="relative z-10 pt-28 sm:pt-36 md:pt-40 pb-16 sm:pb-24 flex flex-col items-center justify-center min-h-screen px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col items-center text-center">
          <AnimatedShinyText className="inline-flex md:items-center gap-1 justify-center px-4 py-1 transition ease-out text-white hover:text-neutral-600 hover:duration-300 hover:dark:text-neutral-400 mb-3">

            <span className=""></span> Introducing Velric
          </AnimatedShinyText>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-[400] text-left md:text-center max-w-7xl mx-auto md:leading-tight text-white">
            Hire based on{" "}
            <Highlighter action="underline" color="#6A0DAD">
              execution
            </Highlighter>
            ,<br className="hidden md:block" /> not <span className="font-serif">
            
            resumes
             </span> .
          </h1>

          <p className="text-sm sm:text-base md:text-lg lg:text-xl font-[100] text-left md:text-center max-w-4xl mx-auto mt-8 text-white/80 leading-relaxed">
            Velric is the execution benchmark for hiring. Candidates complete real work. Recruiters hire with a live execution score.
          </p>
          <div className="flex flex-wrap items-center justify-center md:justify-center gap-3 sm:gap-4 mt-8 sm:mt-10">
            <Link href="/signup">
              <GradientButton>Get Started</GradientButton>
            </Link>
            <Link href="/contact" className="px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg border border-white/20 bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 hover:border-white/30 transition-all duration-300 font-medium text-sm sm:text-base">
              Book a Demo
            </Link>
          </div>
        </div>

        <motion.div
          className="university-ticker-container"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1.2 }}
        >
          <div className="university-ticker">
            <div className="ticker-track-logos">
              <div className="company-logo">
                <Image
                  src="/assets/multihexa-logo.png"
                  alt="Multihexa"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/innivec-logo.png"
                  alt="Innivec"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/msm-unify-logo.png"
                  alt="MSM Unify"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/eton-college-logo.png"
                  alt="Eton College"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/florida-coastal-logo.png"
                  alt="Florida Coastal University"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/seedlegals.png"
                  alt="SeedLegals"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/Chillz-Logo-Text-and-Symbol-White.png"
                  alt="Chillz"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/rovo-stack-logo-5-AQExyjnJD8TwkVkV.jpg"
                  alt="Rovo Stack"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/1200x630wa.png"
                  alt="Partner"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/1_1NuO-cE1zqzMBU7bWq0JQQ.png"
                  alt="Partner"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/download.png"
                  alt="Partner"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              {/* <div className="company-logo">
                <Image
                  src="/assets/IMG_5408.PNG"
                  alt="Partner"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div> */}

              <div className="company-logo">
                <Image
                  src="/assets/multihexa-logo.png"
                  alt="Multihexa"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/innivec-logo.png"
                  alt="Innivec"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/msm-unify-logo.png"
                  alt="MSM Unify"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/eton-college-logo.png"
                  alt="Eton College"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/florida-coastal-logo.png"
                  alt="Florida Coastal University"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/seedlegals.png"
                  alt="SeedLegals"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/Chillz-Logo-Text-and-Symbol-White.png"
                  alt="Chillz"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/rovo-stack-logo-5-AQExyjnJD8TwkVkV.jpg"
                  alt="Rovo Stack"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/1200x630wa.png"
                  alt="Partner"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/1_1NuO-cE1zqzMBU7bWq0JQQ.png"
                  alt="Partner"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/download.png"
                  alt="Partner"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
              <div className="company-logo">
                <Image
                  src="/assets/IMG_5408.PNG"
                  alt="Partner"
                  width={150}
                  height={70}
                  className="object-contain max-w-full max-h-full"
                />
              </div>
            </div>
          </div>
        </motion.div>

        <div className="relative mx-auto w-full overflow-hidden h-[25rem] sm:h-[30rem] md:h-[35rem] lg:h-[40rem] rounded-xl mt-16 sm:mt-24 md:mt-32 flex flex-col justify-between">
          <Image
            src="https://images.unsplash.com/photo-1573496130407-57329f01f769?q=80&w=2669&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D"
            alt="Velric Logo"
            width={1000}
            height={100}
            className="w-full absolute top-0 left-0 h-full object-cover"
          />
          <div className="absolute top-0 left-0 w-full h-full bg-black/70" />
          <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-0 p-4 sm:p-6">
            <div className="bg-white/60 backdrop-blur-sm flex items-center gap-2 pl-1 pr-1 py-1 rounded-md text-neutral-800 text-sm sm:text-base">
              <button
                onClick={() => setActiveTab("jobseeker")}
                className={`font-[100] whitespace-nowrap px-3 sm:px-4 py-1.5 sm:py-2 rounded transition-all ${
                  activeTab === "jobseeker"
                    ? "bg-white font-[300] text-neutral-900 shadow-sm"
                    : "text-neutral-600 hover:text-neutral-800"
                }`}
              >
                Candidates
              </button>
              <button
                onClick={() => setActiveTab("recruiter")}
                className={`font-[100] px-3 sm:px-4 md:px-6 py-1.5 sm:py-2 rounded-sm text-sm sm:text-base transition-all ${
                  activeTab === "recruiter"
                    ? "bg-white font-[300] text-neutral-900 shadow-sm"
                    : "text-neutral-600 hover:text-neutral-800"
                }`}
              >
                Recruiters
              </button>
            </div>
            <div>
              <Link
                href="/signup"
                className="bg-white/30 py-1.5 sm:py-2 px-3 sm:px-4 rounded-sm flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base hover:bg-white/40 transition-all duration-300"
              >
                Find Yours <ArrowUpRight strokeWidth={1.4} className="w-3 h-3 sm:w-4 sm:h-4" />
              </Link>
            </div>
          </div>
          <div className="relative z-10 flex p-4 sm:p-6 justify-between items-center py-6 sm:py-8 md:py-10 bg-gradient-to-b from-transparent via-transparent to-black/20 backdrop-blur-sm">
            <div className="max-w-4xl w-full">
              {activeTab === "jobseeker" ? (
                <>
                  <p className="text-xs sm:text-sm p-1.5 sm:p-2 px-2 sm:px-3 rounded border w-fit">
                    Build Your Profile
                  </p>
                  <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-[300] my-3 sm:my-4 font-serif">
                    Get interviewed. {" "}
                    <br className="hidden sm:block" /> Get discovered. Get hired
                  </h1>
                  <p className="text-xs sm:text-sm md:text-base">
                    Complete real-world missions to test your knowledge, build in-demand skills, and gain direct visibility with companies interviewing inside the Velric platform.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs sm:text-sm p-1.5 sm:p-2 px-2 sm:px-3 rounded border w-fit">
                    Job Opportunities
                  </p>
                  <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-[300] my-3 sm:my-4 font-serif">
                    Efficiently transform your <br className="hidden sm:block" /> candidate experience.
                  </h1>
                  <p className="text-xs sm:text-sm md:text-base">
                    Hire based on execution, not resumes. Access candidates with proven Velric Scores and real work samples. Make data-driven hiring decisions with live execution metrics.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
