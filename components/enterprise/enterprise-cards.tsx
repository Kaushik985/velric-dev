import { useTransform, motion, useScroll, MotionValue } from "framer-motion";
import { useRef } from "react";
import { ArrowUpRight } from 'lucide-react';
import Image from "next/image";

interface EnterpriseCardProps {
  i: number;
  CardComponent: React.ComponentType;
  progress: MotionValue<number>;
  range: [number, number];
  targetScale: number;
}

const Card1 = () => (
  <section className="w-full px-4 sm:px-8 md:px-12 lg:px-16 py-12 sm:py-16 md:py-20 lg:py-24 bg-black rounded border-x border-white/10 relative overflow-hidden">
    {/* Subtle background decoration */}
    <div className="absolute top-0 right-0 w-48 h-48 sm:w-64 sm:h-64 md:w-80 md:h-80 lg:w-96 lg:h-96 bg-[#6A0DAD]/20 rounded-full blur-3xl -z-0" />
    <div className="absolute bottom-0 left-0 w-40 h-40 sm:w-56 sm:h-56 md:w-64 md:h-64 lg:w-80 lg:h-80 bg-purple-600/10 rounded-full blur-3xl -z-0" />

    <div className="container mx-auto relative z-10">
      <div className="mb-12 sm:mb-16 md:mb-20 lg:mb-24 text-center">
        <div className="inline-block mb-3 sm:mb-4">
          <span className="text-xs sm:text-sm font-[300] text-[#9333EA] tracking-wider uppercase bg-[#6A0DAD]/20 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-[#6A0DAD]/30">
            Enterprise Platform
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-serif font-normal tracking-tight mb-4 sm:mb-6 md:mb-8 text-white leading-[1.1] px-2 sm:px-0">
          Enterprise Hiring Built on <br className="hidden sm:block" />
          <span className="italic text-[#9333EA]">Execution</span>, Not Resumes.
        </h1>
        <p className="text-slate-300 max-w-3xl mx-auto font-normal text-base sm:text-lg md:text-xl leading-relaxed px-4 sm:px-6 md:px-0">
          Transform your talent acquisition with Velric's execution-based platform. Replace resume screening
          with real work assessment and hire candidates who prove they can deliver.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
        <div className="group relative bg-gradient-to-br from-white/5 to-white/[0.02] p-6 sm:p-7 md:p-8 rounded-2xl border border-white/10 hover:border-[#6A0DAD]/40 transition-all duration-300 hover:shadow-lg hover:shadow-[#6A0DAD]/10">
          <div className="absolute top-4 right-4 sm:top-6 sm:right-6 text-6xl sm:text-7xl md:text-8xl font-serif text-white/[0.02] select-none">01</div>
          <div className="relative mb-6 sm:mb-8">
            <div className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 bg-gradient-to-br from-[#6A0DAD]/20 to-[#6A0DAD]/5 flex items-center justify-center rounded-2xl border border-[#6A0DAD]/30 group-hover:border-[#6A0DAD]/50 transition-all p-3">
              <div className="relative w-full h-full">
                <Image
                  src="/assets/enterprise-execution.png"
                  alt="Hire Based on Execution"
                  fill
                  className="object-contain"
                />
              </div>
            </div>
          </div>
          <h3 className="text-xl sm:text-2xl md:text-3xl font-serif mb-4 sm:mb-5 text-white leading-tight group-hover:text-[#9333EA] transition-colors">
            Hire Based on Execution
          </h3>
          <p className="text-slate-400 font-normal text-sm sm:text-base leading-relaxed mb-4 sm:mb-6">
            Candidates complete real work assessments tailored to your roles. See actual performance
            and problem-solving ability, not inflated resumes or inconsistent credentials.
          </p>
          <div className="h-1 w-12 bg-gradient-to-r from-[#9333EA] to-transparent rounded-full" />
        </div>

        <div className="group relative bg-gradient-to-br from-white/5 to-white/[0.02] p-6 sm:p-7 md:p-8 rounded-2xl border border-white/10 hover:border-[#6A0DAD]/40 transition-all duration-300 hover:shadow-lg hover:shadow-[#6A0DAD]/10">
          <div className="absolute top-4 right-4 sm:top-6 sm:right-6 text-6xl sm:text-7xl md:text-8xl font-serif text-white/[0.02] select-none">02</div>
          <div className="relative mb-6 sm:mb-8">
            <div className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 bg-gradient-to-br from-[#6A0DAD]/20 to-[#6A0DAD]/5 flex items-center justify-center rounded-2xl border border-[#6A0DAD]/30 group-hover:border-[#6A0DAD]/50 transition-all p-3">
              <div className="relative w-full h-full">
                <Image
                  src="/assets/enterprise-time-to-hire.png"
                  alt="Reduce Time-to-Hire"
                  fill
                  className="object-contain"
                />
              </div>
            </div>
          </div>
          <h3 className="text-xl sm:text-2xl md:text-3xl font-serif mb-4 sm:mb-5 text-white leading-tight group-hover:text-[#9333EA] transition-colors">
            Reduce Time-to-Hire
          </h3>
          <p className="text-slate-400 font-normal text-sm sm:text-base leading-relaxed mb-4 sm:mb-6">
            Cut interview cycles in half with verified execution scores. Filter candidates by proven
            capabilities and focus interviews on culture fit, not skill verification.
          </p>
          <div className="h-1 w-12 bg-gradient-to-r from-[#9333EA] to-transparent rounded-full" />
        </div>

        <div className="group relative bg-gradient-to-br from-white/5 to-white/[0.02] p-6 sm:p-7 md:p-8 rounded-2xl border border-white/10 hover:border-[#6A0DAD]/40 transition-all duration-300 hover:shadow-lg hover:shadow-[#6A0DAD]/10">
          <div className="absolute top-4 right-4 sm:top-6 sm:right-6 text-6xl sm:text-7xl md:text-8xl font-serif text-white/[0.02] select-none">03</div>
          <div className="relative mb-6 sm:mb-8">
            <div className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 bg-gradient-to-br from-[#6A0DAD]/20 to-[#6A0DAD]/5 flex items-center justify-center rounded-2xl border border-[#6A0DAD]/30 group-hover:border-[#6A0DAD]/50 transition-all p-3">
              <div className="relative w-full h-full">
                <Image
                  src="/assets/enterprise-scale.png"
                  alt="Scale with Confidence"
                  fill
                  className="object-contain"
                />
              </div>
            </div>
          </div>
          <h3 className="text-xl sm:text-2xl md:text-3xl font-serif mb-4 sm:mb-5 text-white leading-tight group-hover:text-[#9333EA] transition-colors">
            Scale with Confidence
          </h3>
          <p className="text-slate-400 font-normal text-sm sm:text-base leading-relaxed mb-4 sm:mb-6">
            Hire at volume without compromising quality. Our AI-powered execution scoring standardizes
            evaluation across teams, roles, and regions for consistent hiring decisions.
          </p>
          <div className="h-1 w-12 bg-gradient-to-r from-[#9333EA] to-transparent rounded-full" />
        </div>
      </div>
    </div>
  </section>
);

const Card2 = () => (
  <section className="w-full bg-[#0A0A0C] py-12 sm:py-16 md:py-20 lg:py-24 px-4 sm:px-8 md:px-12 lg:px-16 rounded-2xl border-x border-white/5 relative overflow-hidden">
    {/* Background decoration */}
    <div className="absolute top-0 left-0 w-48 h-48 sm:w-64 sm:h-64 md:w-80 md:h-80 lg:w-96 lg:h-96 bg-[#6A0DAD]/15 rounded-full blur-3xl" />
    <div className="absolute bottom-0 right-0 w-40 h-40 sm:w-56 sm:h-56 md:w-64 md:h-64 lg:w-80 lg:h-80 bg-purple-600/10 rounded-full blur-3xl" />

    <div className="container mx-auto relative z-10">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.5fr] gap-8 sm:gap-12 md:gap-16 lg:gap-20">
        {/* Left side - Header */}
        <div className="lg:sticky lg:top-24 h-fit">
          <div className="inline-block mb-4 sm:mb-5 md:mb-6">
            <span className="text-xs sm:text-sm font-[300] text-[#9333EA] tracking-wider uppercase bg-[#6A0DAD]/20 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-[#6A0DAD]/30">
              Powerful Features
            </span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-serif font-normal mb-4 sm:mb-5 md:mb-6 leading-tight text-white">
            Enterprise Features, <br className="hidden sm:block" />
            Built for <span className="italic text-[#9333EA]">Scale</span>.
          </h2>
          <p className="text-slate-300 font-normal text-base sm:text-lg leading-relaxed">
            Everything you need to transform hiring at your organization, from candidate assessment
            to team analytics and ATS integrations.
          </p>
        </div>

        {/* Right side - List */}
        <div className="space-y-8 sm:space-y-10 md:space-y-12">
          <div className="group">
            <div className="flex items-start gap-3 sm:gap-4 mb-3 sm:mb-4">
              <span className="text-4xl sm:text-5xl md:text-6xl font-serif text-[#6A0DAD]/30 group-hover:text-[#9333EA]/60 transition-colors font-light">01</span>
            </div>
            <h3 className="text-xl sm:text-2xl md:text-3xl font-serif mb-3 sm:mb-4 text-white leading-tight">
              Advanced Candidate Search & Filtering
            </h3>
            <p className="text-slate-400 font-normal text-sm sm:text-base leading-relaxed">
              Search candidates by execution score, skills, and performance metrics. Filter by role-specific capabilities, international GPA normalization, and longitudinal performance data. Find the right talent faster with AI-powered matching.
            </p>
          </div>

          <div className="h-px bg-gradient-to-r from-white/20 via-white/10 to-transparent" />

          <div className="group">
            <div className="flex items-start gap-3 sm:gap-4 mb-3 sm:mb-4">
              <span className="text-4xl sm:text-5xl md:text-6xl font-serif text-[#6A0DAD]/30 group-hover:text-[#9333EA]/60 transition-colors font-light">02</span>
            </div>
            <h3 className="text-xl sm:text-2xl md:text-3xl font-serif mb-3 sm:mb-4 text-white leading-tight">
              Team Analytics & Reporting
            </h3>
            <p className="text-slate-400 font-normal text-sm sm:text-base leading-relaxed">
              Track hiring metrics, candidate pipeline health, and team performance with comprehensive analytics dashboards. Monitor execution scores, time-to-hire, and hiring quality across all roles and departments.
            </p>
          </div>

          <div className="h-px bg-gradient-to-r from-white/20 via-white/10 to-transparent" />

          <div className="group">
            <div className="flex items-start gap-3 sm:gap-4 mb-3 sm:mb-4">
              <span className="text-4xl sm:text-5xl md:text-6xl font-serif text-[#6A0DAD]/30 group-hover:text-[#9333EA]/60 transition-colors font-light">03</span>
            </div>
            <h3 className="text-xl sm:text-2xl md:text-3xl font-serif mb-3 sm:mb-4 text-white leading-tight">
              ATS Integration & API Access
            </h3>
            <p className="text-slate-400 font-normal text-sm sm:text-base leading-relaxed">
              Seamlessly integrate Velric with your existing ATS and HR systems. Our API-first approach ensures smooth data flow, calendar scheduling, interview booking, and candidate management across your tech stack.
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
);

const Card4 = () => {
  const securityFeatures = [
    {
      image: "/assets/security-soc2.png",
      title: "SOC 2 Type II Certified",
      description: "Independently audited security controls and processes"
    },
    {
      image: "/assets/security-gdpr.png",
      title: "GDPR & CCPA Compliant",
      description: "Full compliance with global data protection regulations"
    },
    {
      image: "/assets/security-encryption.png",
      title: "End-to-End Encryption",
      description: "All data encrypted in transit and at rest with industry-standard protocols"
    },
    {
      image: "/assets/security-sso.png",
      title: "SSO & RBAC",
      description: "Single sign-on and role-based access controls for secure team management"
    },
    {
      image: "/assets/security-soc2.png",
      title: "Regular Security Audits",
      description: "Continuous monitoring and third-party security assessments"
    },
    {
      image: "/assets/security-gdpr.png",
      title: "Data Residency Options",
      description: "Choose where your data is stored to meet regional compliance requirements"
    }
  ];

  return (
    <section className="w-full bg-[#0A0A0C] py-12 sm:py-16 md:py-20 lg:py-24 px-4 sm:px-8 md:px-12 lg:px-16 rounded-2xl border-x border-white/5 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 left-0 w-48 h-48 sm:w-64 sm:h-64 md:w-80 md:h-80 lg:w-96 lg:h-96 bg-[#6A0DAD]/15 rounded-full blur-3xl" />
      <div className="absolute bottom-0 right-0 w-40 h-40 sm:w-56 sm:h-56 md:w-64 md:h-64 lg:w-80 lg:h-80 bg-purple-600/10 rounded-full blur-3xl" />

      <div className="relative z-10">
        <div className="mb-8 sm:mb-10 md:mb-12 text-center max-w-4xl mx-auto px-2 sm:px-4">
          <div className="inline-block mb-3 sm:mb-4">
            <span className="text-xs sm:text-sm font-[300] text-[#9333EA] tracking-wider uppercase bg-[#6A0DAD]/20 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-[#6A0DAD]/30">
              Security & Compliance
            </span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-serif font-normal mb-4 sm:mb-5 md:mb-6 leading-tight text-white">
            Enterprise-Grade <span className="italic text-[#9333EA]">Security</span> <br className="hidden sm:block" />
            & Compliance
          </h2>
          <p className="text-slate-300 font-normal text-base sm:text-lg md:text-xl leading-relaxed px-2 sm:px-0">
            Built with security and compliance at the core. Meet the highest standards for data protection and regulatory requirements.
          </p>
        </div>

        <div className="relative overflow-hidden">
          <style jsx>{`
            @keyframes marquee {
              0% {
                transform: translateX(0);
              }
              100% {
                transform: translateX(-50%);
              }
            }
            .marquee-container {
              animation: marquee 40s linear infinite;
            }
            .marquee-container:hover {
              animation-play-state: paused;
            }
            @media (max-width: 640px) {
              .marquee-container {
                animation-duration: 30s;
              }
            }
          `}</style>

          <div className="flex gap-4 sm:gap-5 md:gap-6 marquee-container">
            {[...securityFeatures, ...securityFeatures].map((feature, idx) => {
              return (
                <div key={idx} className="group bg-gradient-to-br from-white/5 to-white/[0.02] p-5 sm:p-6 md:p-7 lg:p-8 rounded-2xl border border-white/10 hover:border-[#6A0DAD]/40 transition-all duration-300 flex-shrink-0 w-[280px] sm:w-[320px] md:w-[350px] lg:w-[380px] hover:shadow-xl hover:shadow-[#6A0DAD]/10">
                  <div className="mb-4 sm:mb-5 md:mb-6 relative w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16">
                    <Image
                      src={feature.image}
                      alt={feature.title}
                      fill
                      className="object-contain group-hover:scale-110 transition-transform duration-500"
                    />
                  </div>
                  <h3 className="text-lg sm:text-xl md:text-2xl font-serif mb-2 sm:mb-3 text-white leading-tight">{feature.title}</h3>
                  <p className="text-slate-400 font-normal text-sm sm:text-base leading-relaxed">
                    {feature.description}
                  </p>
                  <div className="h-1 w-12 bg-gradient-to-r from-[#9333EA] to-transparent rounded-full mt-4 sm:mt-5 md:mt-6" />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

const Card5 = () => (
  <section className="w-full bg-[#0A0A0C] py-12 sm:py-16 md:py-20 lg:py-24 px-4 sm:px-8 md:px-12 lg:px-16 rounded-2xl border-x border-white/5 relative overflow-hidden">
    {/* Background decoration */}
    <div className="absolute top-0 right-0 w-48 h-48 sm:w-64 sm:h-64 md:w-80 md:h-80 lg:w-96 lg:h-96 bg-[#6A0DAD]/15 rounded-full blur-3xl" />
    <div className="absolute bottom-0 left-0 w-40 h-40 sm:w-56 sm:h-56 md:w-64 md:h-64 lg:w-80 lg:h-80 bg-purple-600/10 rounded-full blur-3xl" />

    <div className="container mx-auto relative z-10">
      <div className="mb-10 sm:mb-12 md:mb-14 lg:mb-16 text-center max-w-4xl mx-auto px-2 sm:px-4">
        <div className="inline-block mb-3 sm:mb-4">
          <span className="text-xs sm:text-sm font-[300] text-[#9333EA] tracking-wider uppercase bg-[#6A0DAD]/20 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-[#6A0DAD]/30">
            Seamless Integration
          </span>
        </div>
        <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-serif font-normal mb-4 sm:mb-5 md:mb-6 leading-tight text-white">
          Integrates with Your <br className="hidden sm:block" />
          <span className="italic text-[#9333EA]">Existing</span> Tech Stack
        </h2>
        <p className="text-slate-300 font-normal text-base sm:text-lg md:text-xl leading-relaxed max-w-2xl mx-auto px-2 sm:px-0">
          Connect Velric with your ATS, HRIS, calendar, and communication tools. Our API-first architecture
          ensures seamless integration with the tools you already use.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-5 md:gap-6 mb-8 sm:mb-10 md:mb-12">
        {['ATS Systems', 'Calendar Apps', 'Video Conferencing', 'HRIS Platforms', 'Slack & Teams', 'Email Systems', 'CRM Tools', 'Analytics Platforms'].map((integration, idx) => (
          <div key={idx} className="group bg-gradient-to-br from-white/5 to-white/[0.02] p-5 sm:p-6 md:p-7 lg:p-8 border border-white/10 rounded-xl hover:border-[#6A0DAD]/40 hover:shadow-lg hover:shadow-[#6A0DAD]/10 transition-all duration-300">
            <div className="w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 bg-gradient-to-br from-[#6A0DAD]/20 to-[#6A0DAD]/5 border border-[#6A0DAD]/30 group-hover:border-[#6A0DAD]/50 rounded-xl mx-auto mb-3 sm:mb-4 md:mb-5 flex items-center justify-center transition-all">
              <div className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 border-2 border-[#9333EA] rounded-md" />
            </div>
            <p className="text-white font-serif text-sm sm:text-base md:text-lg text-center group-hover:text-[#9333EA] transition-colors">{integration}</p>
          </div>
        ))}
      </div>

      <div className="text-center px-2 sm:px-0">
        <button className="inline-flex items-center gap-2 sm:gap-3 text-base sm:text-lg font-semibold text-white hover:text-[#9333EA] transition-all group">
          <span className="border-b-2 border-white group-hover:border-[#9333EA] pb-1 transition-all">View All Integrations</span>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-white group-hover:border-[#9333EA] flex items-center justify-center transition-all">
            <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </button>
      </div>
    </div>
  </section>
);

const cardComponents = [Card1, Card2, Card4, Card5];

const EnterpriseCard = ({ i, CardComponent, progress, range, targetScale }: EnterpriseCardProps) => {
  const container = useRef<HTMLDivElement>(null);
  const scale = useTransform(progress, range, [1, targetScale]);

  return (
    <div
      ref={container}
      className="card-container"
      style={{
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "sticky",
        top: 0,
      }}
    >
      <motion.div
        style={{
          scale,
          transformOrigin: "top center",
          width: "95vw",
          maxWidth: "1800px",
          height: "auto",
          maxHeight: "85vh",
        }}
        className="card-inner card-inner-mobile"
      >
        <div
          style={{
            top: `calc(${i * 28}px)`,
            position: "relative",
          }}
        >
          <CardComponent />
        </div>
      </motion.div>
    </div>
  );
};

export default function EnterpriseCards() {
  const container = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: container,
    offset: ["start start", "end end"],
  });

  return (
    <main
      style={{
        position: "relative",
        background: "#000000",
        minHeight: "100vh",
        padding: "2rem 0",
      }}
    >
      <div ref={container} style={{ position: "relative" }}>
        {cardComponents.map((CardComponent, i) => {
          const targetScale = 1 - (cardComponents.length - i) * 0.04;
          return (
            <EnterpriseCard
              key={`card-${i}`}
              i={i}
              CardComponent={CardComponent}
              progress={scrollYProgress}
              range={[i * (1 / cardComponents.length), 1]}
              targetScale={targetScale}
            />
          );
        })}
      </div>
    </main>
  );
}
