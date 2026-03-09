import React from 'react';
import { Users, BarChart3, Shield, Zap, Target, TrendingUp, CheckCircle2, ArrowUpRight, Building2, Search, Clock, FileCheck } from 'lucide-react';

const ServiceCard = ({ number, title, description, cta }: { number: string, title: string, description: string, cta: string }) => (
  <div className="bg-white p-12 border border-slate-100 shadow-sm flex flex-col items-start">
    <div className="relative mb-6">
      <span className="text-2xl font-semibold text-[#6A0DAD]">{number}</span>
      <div className="absolute -top-1 -right-1 w-2 h-2 bg-[#6A0DAD]" />
    </div>
    <h3 className="text-2xl font-light mb-3">{title}</h3>
    <p className="text-neutral-500 font-light text-lg leading-relaxed mb-8">
      {description}
    </p>
    <button className="flex items-center gap-2 text-lg font-semibold border-b border-slate-900 pb-1 hover:text-[#6A0DAD] hover:border-[#6A0DAD] transition-all">
      {cta}
      <div className="w-4 h-4 rounded-full border border-slate-900 flex items-center justify-center">
        <ArrowUpRight className="w-2.5 h-2.5" />
      </div>
    </button>
  </div>
);

export default function EnterpriseContentSection() {
  return (
    <div className="min-h-screen bg-white font-sans text-slate-900">
      <section className="px-6 py-20 mx-16">
        <div className="mb-16">
          {/* <div className="bg-[#6A0DAD] w-10 h-10 flex items-center justify-center mb-8">
             <div className="w-4 h-4 border-2 border-white rotate-45" /> 
          </div> */}
          <h1 className="text-5xl font-serif font-light tracking-tight mb-6 max-w-3xl">
            Enterprise Hiring <br /> Built on Execution, Not Resumes.
          </h1>
          <p className="text-neutral-500 max-w-2xl font-light text-lg leading-relaxed">
            Transform your talent acquisition with Velric's execution-based platform. Replace resume screening 
            with real work assessment and hire candidates who prove they can deliver.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-20">
          <div>
            <div className="relative w-fit mb-6">
              <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100">
                <Target className="w-6 h-6 text-[#6A0DAD]" strokeWidth={1}/>
              </div>
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-[#6A0DAD]" />
            </div>
            <h3 className="text-2xl font-light mb-3">Hire Based on Execution</h3>
            <p className="text-neutral-500 font-light text-lg leading-relaxed">
              Candidates complete real work assessments tailored to your roles. See actual performance 
              and problem-solving ability, not inflated resumes or inconsistent credentials.
            </p>
          </div>

          <div>
            <div className="relative w-fit mb-6">
              <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100">
                <Clock className="w-6 h-6 text-[#6A0DAD]" strokeWidth={1}/>
              </div>
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-[#6A0DAD]" />
            </div>
            <h3 className="text-2xl font-light mb-3">Reduce Time-to-Hire</h3>
            <p className="text-neutral-500 font-light text-lg leading-relaxed">
              Cut interview cycles in half with verified execution scores. Filter candidates by proven 
              capabilities and focus interviews on culture fit, not skill verification.
            </p>
          </div>

          <div>
            <div className="relative w-fit mb-6">
              <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100">
                <TrendingUp className="w-6 h-6 text-[#6A0DAD]" strokeWidth={1}/>
              </div>
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-[#6A0DAD]" />
            </div>
            <h3 className="text-2xl font-light mb-3">Scale with Confidence</h3>
            <p className="text-neutral-500 font-light text-lg leading-relaxed">
              Hire at volume without compromising quality. Our AI-powered execution scoring standardizes 
              evaluation across teams, roles, and regions for consistent hiring decisions.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-slate-50/80 py-24 px-6">
        <div className=" mx-16 grid lg:grid-cols-[1fr_2fr] gap-16">
          <div className="sticky top-24 h-fit">
            <div className="bg-[#6A0DAD] w-10 h-10 flex items-center justify-center mb-8">
              <Building2 className="text-white w-6 h-6" strokeWidth={1} />
            </div>
            <h2 className="text-4xl font-serif font-light mb-6 leading-tight">
              Enterprise Features, <br /> Built for Scale.
            </h2>
            <p className="text-neutral-500 font-light text-lg max-w-xs leading-relaxed">
              Everything you need to transform hiring at your organization, from candidate assessment 
              to team analytics and ATS integrations.
            </p>
          </div>

          <div className="space-y-6">
            <ServiceCard 
              number="01"
              title="Advanced Candidate Search & Filtering"
              description="Search candidates by execution score, skills, and performance metrics. Filter by role-specific capabilities, international GPA normalization, and longitudinal performance data. Find the right talent faster with AI-powered matching."
              cta="Explore Search Features"
            />
            <ServiceCard 
              number="02"
              title="Team Analytics & Reporting"
              description="Track hiring metrics, candidate pipeline health, and team performance with comprehensive analytics dashboards. Monitor execution scores, time-to-hire, and hiring quality across all roles and departments."
              cta="View Analytics"
            />
            <ServiceCard 
              number="03"
              title="ATS Integration & API Access"
              description="Seamlessly integrate Velric with your existing ATS and HR systems. Our API-first approach ensures smooth data flow, calendar scheduling, interview booking, and candidate management across your tech stack."
              cta="Learn About Integrations"
            />
          </div>
        </div>
      </section>

      {/* Features Grid Section */}
      <section className="px-6 py-24 mx-16">
        <div className="mb-16 text-center">
          <h2 className="text-4xl font-serif font-light mb-6">Everything You Need to Transform Hiring</h2>
          <p className="text-neutral-500 font-light text-lg max-w-2xl mx-auto">
            Comprehensive tools and features designed for enterprise-scale talent acquisition
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          <div className="bg-white p-8 border border-slate-100">
            <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100 mb-6">
              <Search className="w-6 h-6 text-[#6A0DAD]" strokeWidth={1} />
            </div>
            <h3 className="text-2xl font-light mb-3">Smart Candidate Discovery</h3>
            <p className="text-neutral-500 font-light text-base leading-relaxed">
              AI-powered search finds candidates by execution score, skills, and role fit. Filter by verified capabilities, not keywords.
            </p>
          </div>

          <div className="bg-white p-8 border border-slate-100">
            <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100 mb-6">
              <BarChart3 className="w-6 h-6 text-[#6A0DAD]" strokeWidth={1} />
            </div>
            <h3 className="text-2xl font-light mb-3">Real-Time Analytics</h3>
            <p className="text-neutral-500 font-light text-base leading-relaxed">
              Track pipeline health, hiring velocity, and quality metrics. Make data-driven decisions with comprehensive dashboards.
            </p>
          </div>

          <div className="bg-white p-8 border border-slate-100">
            <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100 mb-6">
              <Users className="w-6 h-6 text-[#6A0DAD]" strokeWidth={1} />
            </div>
            <h3 className="text-2xl font-light mb-3">Team Collaboration</h3>
            <p className="text-neutral-500 font-light text-base leading-relaxed">
              Share candidate profiles, add notes, and coordinate hiring decisions across your entire recruiting team.
            </p>
          </div>

          <div className="bg-white p-8 border border-slate-100">
            <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100 mb-6">
              <FileCheck className="w-6 h-6 text-[#6A0DAD]" strokeWidth={1} />
            </div>
            <h3 className="text-2xl font-light mb-3">Custom Mission Templates</h3>
            <p className="text-neutral-500 font-light text-base leading-relaxed">
              Create role-specific assessments that mirror your actual work. Tailor missions to your company's unique requirements.
            </p>
          </div>

          <div className="bg-white p-8 border border-slate-100">
            <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100 mb-6">
              <Shield className="w-6 h-6 text-[#6A0DAD]" strokeWidth={1} />
            </div>
            <h3 className="text-2xl font-light mb-3">Enterprise Security</h3>
            <p className="text-neutral-500 font-light text-base leading-relaxed">
              SOC 2 compliant with end-to-end encryption, SSO, and role-based access controls. Your data is secure and compliant.
            </p>
          </div>

          <div className="bg-white p-8 border border-slate-100">
            <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100 mb-6">
              <Zap className="w-6 h-6 text-[#6A0DAD]" strokeWidth={1} />
            </div>
            <h3 className="text-2xl font-light mb-3">Bulk Operations</h3>
            <p className="text-neutral-500 font-light text-base leading-relaxed">
              Process hundreds of candidates simultaneously. Schedule interviews, send assessments, and manage pipelines at scale.
            </p>
          </div>
        </div>
      </section>

      {/* Security & Compliance Section */}
      <section className="bg-slate-50/80 py-24 px-6">
        <div className="mx-16">
          <div className="max-w-4xl">
            <div className="bg-[#6A0DAD] w-10 h-10 flex items-center justify-center mb-8">
              <Shield className="text-white w-6 h-6" strokeWidth={1} />
            </div>
            <h2 className="text-4xl font-serif font-light mb-6 leading-tight">
              Enterprise-Grade Security <br /> & Compliance
            </h2>
            <p className="text-neutral-500 font-light text-lg leading-relaxed mb-12">
              Built with security and compliance at the core. Meet the highest standards for data protection and regulatory requirements.
            </p>

            <div className="grid md:grid-cols-2 gap-8">
              <div className="flex items-start gap-4">
                <CheckCircle2 className="w-6 h-6 text-[#6A0DAD] flex-shrink-0 mt-1" strokeWidth={1} />
                <div>
                  <h3 className="text-xl font-light mb-2">SOC 2 Type II Certified</h3>
                  <p className="text-neutral-500 font-light text-base leading-relaxed">
                    Independently audited security controls and processes
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <CheckCircle2 className="w-6 h-6 text-[#6A0DAD] flex-shrink-0 mt-1" strokeWidth={1} />
                <div>
                  <h3 className="text-xl font-light mb-2">GDPR & CCPA Compliant</h3>
                  <p className="text-neutral-500 font-light text-base leading-relaxed">
                    Full compliance with global data protection regulations
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <CheckCircle2 className="w-6 h-6 text-[#6A0DAD] flex-shrink-0 mt-1" strokeWidth={1} />
                <div>
                  <h3 className="text-xl font-light mb-2">End-to-End Encryption</h3>
                  <p className="text-neutral-500 font-light text-base leading-relaxed">
                    All data encrypted in transit and at rest with industry-standard protocols
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <CheckCircle2 className="w-6 h-6 text-[#6A0DAD] flex-shrink-0 mt-1" strokeWidth={1} />
                <div>
                  <h3 className="text-xl font-light mb-2">SSO & RBAC</h3>
                  <p className="text-neutral-500 font-light text-base leading-relaxed">
                    Single sign-on and role-based access controls for secure team management
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <CheckCircle2 className="w-6 h-6 text-[#6A0DAD] flex-shrink-0 mt-1" strokeWidth={1} />
                <div>
                  <h3 className="text-xl font-light mb-2">Regular Security Audits</h3>
                  <p className="text-neutral-500 font-light text-base leading-relaxed">
                    Continuous monitoring and third-party security assessments
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <CheckCircle2 className="w-6 h-6 text-[#6A0DAD] flex-shrink-0 mt-1" strokeWidth={1} />
                <div>
                  <h3 className="text-xl font-light mb-2">Data Residency Options</h3>
                  <p className="text-neutral-500 font-light text-base leading-relaxed">
                    Choose where your data is stored to meet regional compliance requirements
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Integrations Section */}
      <section className="px-6 py-24 mx-16">
        <div className="mb-16">
          <div className="bg-[#6A0DAD] w-10 h-10 flex items-center justify-center mb-8">
            <Zap className="text-white w-6 h-6" strokeWidth={1} />
          </div>
          <h2 className="text-4xl font-serif font-light mb-6 leading-tight max-w-2xl">
            Integrates with Your <br /> Existing Tech Stack
          </h2>
          <p className="text-neutral-500 font-light text-lg leading-relaxed max-w-xl">
            Connect Velric with your ATS, HRIS, calendar, and communication tools. Our API-first architecture 
            ensures seamless integration with the tools you already use.
          </p>
        </div>

        <div className="grid md:grid-cols-4 gap-6">
          {['ATS Systems', 'Calendar Apps', 'Video Conferencing', 'HRIS Platforms', 'Slack & Teams', 'Email Systems', 'CRM Tools', 'Analytics Platforms'].map((integration, idx) => (
            <div key={idx} className="bg-white p-6 border border-slate-100 text-center">
              <div className="w-12 h-12 bg-slate-50 border border-slate-100 rounded-lg mx-auto mb-4 flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-[#6A0DAD] rounded" />
              </div>
              <p className="text-neutral-700 font-light text-base">{integration}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <button className="text-lg font-semibold text-[#6A0DAD] border-b border-[#6A0DAD] pb-1 hover:opacity-80 transition-all">
            View All Integrations
            <ArrowUpRight className="w-4 h-4 inline-block ml-2" />
          </button>
        </div>
      </section>
    </div>
  );
}

