import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Terminal, Code2, Cpu, Zap, CheckCircle2, Copy, ArrowRight,
  Sparkles, Lock, Globe, TrendingUp, Users, BarChart3,
  Play, CheckCircle, Circle, Layers, Shield, Rocket
} from 'lucide-react';
import { BackgroundEffects } from '@/components/v2/ui/background-effects';
import Navbar from '@/components/v2/navbar';
import SkilloraFooter from '@/components/v2/footer';
import { GradientButton } from '@/components/v2/ui/gradient-button';
import Link from 'next/link';

const API_PRODUCTS = [
  {
    title: "Mission v1",
    subtitle: "Non-Technical Assessments",
    description: "AI-generated behavioral and strategic missions that adapt to each candidate's background, role, and experience level.",
    gradient: "from-purple-500 via-violet-500 to-purple-600",
    icon: Terminal,
    features: [
      "Product Strategy & Roadmaps",
      "Business Case Analysis",
      "Leadership Scenarios",
      "Market Research Tasks"
    ]
  },
  {
    title: "Mission v2",
    subtitle: "Technical Assessments",
    description: "Code challenges with automated test execution and debugging scenarios tailored to specific tech stacks and seniority.",
    gradient: "from-cyan-500 via-blue-500 to-indigo-600",
    icon: Cpu,
    features: [
      "Live Code Execution",
      "Multi-Language Support",
      "Bug Hunt Challenges",
      "System Design Scenarios"
    ]
  },
  {
    title: "Scoring & Feedback",
    subtitle: "Structured Intelligence",
    description: "Extract actionable hiring signals with AI-powered grading, rubric analysis, and candidate feedback—all automated.",
    gradient: "from-fuchsia-500 via-pink-500 to-rose-500",
    icon: BarChart3,
    features: [
      "Multi-Dimensional Scoring",
      "Detailed Feedback Reports",
      "Comparative Analytics",
      "Pass/Fail Automation"
    ]
  }
];

const CODE_EXAMPLES = {
  request: `// Create a personalized assessment
const assessment = await velric.assessments.create({
  candidate_id: "cand_8f2k9l",
  type: "technical", // or "non-technical"
  context: {
    resume_url: "https://example.com/resume.pdf",
    survey_responses: {
      experience_level: "senior",
      tech_stack: ["react", "node", "postgres"],
      interests: ["system_design", "backend"]
    }
  }
});`,
  response: `// Tailored mission generated automatically
{
  "id": "mission_9x4k2p",
  "type": "technical",
  "title": "Build a Real-Time Notification System",
  "description": "Design and implement a scalable...",
  "difficulty": "senior",
  "estimated_time": "90 minutes",
  "test_cases": [...],
  "grading_criteria": {
    "code_quality": { "weight": 0.3 },
    "system_design": { "weight": 0.4 },
    "scalability": { "weight": 0.3 }
  }
}`,
  scoring: `// Get structured results instantly
const result = await velric.submissions.grade({
  submission_id: "sub_7h3m1k",
  mission_id: "mission_9x4k2p"
});

// Returns comprehensive analysis
{
  "overall_score": 8.5,
  "letter_grade": "A",
  "breakdown": {
    "technical_accuracy": 9.0,
    "code_quality": 8.0,
    "creativity": 8.5,
    "completeness": 8.5
  },
  "feedback": "Excellent implementation with...",
  "recommendation": "strong_hire"
}`
};

const STATS = [
  { value: "10ms", label: "Average API Response", icon: Zap },
  { value: "99.99%", label: "Uptime SLA", icon: Shield },
  { value: "6K+", label: "Assessments/Month", icon: TrendingUp },
  { value: "30+", label: "Companies", icon: Users }
];

const INTEGRATION_STEPS = [
  {
    step: "1",
    title: "Get API Keys",
    description: "Sign up and generate your production keys in seconds",
    color: "from-purple-500 to-violet-500"
  },
  {
    step: "2",
    title: "Send Candidate Data",
    description: "Resume + survey responses = personalized mission",
    color: "from-cyan-500 to-blue-500"
  },
  {
    step: "3",
    title: "Receive Structured Results",
    description: "Scores, feedback, and hiring signals delivered instantly",
    color: "from-fuchsia-500 to-pink-500"
  }
];

export default function ApiLandingPage() {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'request' | 'response' | 'scoring'>('request');
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    setIsTyping(true);
    const timer = setTimeout(() => setIsTyping(false), 1500);
    return () => clearTimeout(timer);
  }, [activeTab]);

  const copyCode = () => {
    navigator.clipboard.writeText(CODE_EXAMPLES[activeTab]);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative min-h-screen bg-black text-white selection:bg-purple-500/30 overflow-x-hidden">
      <Navbar />
      <BackgroundEffects />

      {/* Hero Section - Stripe-inspired */}
      <section className="relative pt-32 pb-20 overflow-hidden">
        {/* Animated gradient orbs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.3, 0.5, 0.3],
            }}
            transition={{ duration: 8, repeat: Infinity }}
            className="absolute top-0 right-1/4 w-96 h-96 bg-purple-500/30 rounded-full blur-3xl"
          />
          <motion.div
            animate={{
              scale: [1.2, 1, 1.2],
              opacity: [0.2, 0.4, 0.2],
            }}
            transition={{ duration: 10, repeat: Infinity }}
            className="absolute bottom-0 left-1/3 w-96 h-96 bg-fuchsia-500/20 rounded-full blur-3xl"
          />
        </div>

        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="text-center max-w-4xl mx-auto mb-16">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 mb-8 text-sm font-medium bg-gradient-to-r from-purple-500/20 to-fuchsia-500/20 backdrop-blur-sm border border-purple-500/30 rounded-full">
                <span>Now Available: Mission Generation APIs</span>
              </div>

              <h1 className="text-5xl md:text-6xl lg:text-7xl font-light tracking-tight mb-8 leading-[1.1]">
                <span className="block mb-2">Candidate-specific</span>
                <span className="font-normal text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-fuchsia-400 to-pink-400">
                  assessments at scale
                </span>
              </h1>

              <p className="text-xl text-white/70 mb-10 max-w-3xl mx-auto leading-relaxed font-light">
                Build hiring intelligence into your platform. Generate personalized missions
                that adapt to every candidate's background—no prompt engineering required.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-4">
                <button className="h-14 px-8 rounded-xl border border-white/20 bg-white/5 backdrop-blur-sm text-white hover:bg-white/10 hover:border-purple-500/50 transition-all duration-300 font-medium">
                  View Documentation
                </button>
              </div>
            </motion.div>
          </div>

          {/* Interactive Code Window */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="max-w-5xl mx-auto"
          >
            {/* Tab Bar */}
            <div className="flex items-center gap-2 mb-4">
              {(['request', 'response', 'scoring'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-6 py-3 rounded-t-xl font-medium transition-all duration-300 ${
                    activeTab === tab
                      ? 'bg-white/10 border border-b-0 border-white/20 text-white'
                      : 'bg-transparent text-white/50 hover:text-white/80'
                  }`}
                >
                  {tab === 'request' && 'Request'}
                  {tab === 'response' && 'Response'}
                  {tab === 'scoring' && 'Scoring'}
                </button>
              ))}
            </div>

            {/* Code Block */}
            <div className="bg-[#0D1117] rounded-2xl overflow-hidden border border-white/10 shadow-2xl shadow-purple-500/10">
              <div className="flex items-center justify-between px-6 py-4 bg-[#161B22] border-b border-white/10">
                <div className="flex items-center gap-3">
                  <div className="flex gap-2">
                    <div className="w-3 h-3 rounded-full bg-[#FF5F56]" />
                    <div className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
                    <div className="w-3 h-3 rounded-full bg-[#27C93F]" />
                  </div>
                  <span className="text-sm font-mono text-white/50">
                    {activeTab === 'request' && 'create-assessment.js'}
                    {activeTab === 'response' && 'mission-payload.json'}
                    {activeTab === 'scoring' && 'grade-submission.js'}
                  </span>
                </div>
                <button
                  onClick={copyCode}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/10 transition-all"
                >
                  {copied ? (
                    <>
                      <CheckCircle2 size={16} className="text-green-400" />
                      <span className="text-green-400">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={16} />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="relative">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.3 }}
                    className="p-6 overflow-x-auto"
                  >
                    <pre className="font-mono text-sm leading-relaxed">
                      <code className="text-[#C9D1D9]">{CODE_EXAMPLES[activeTab]}</code>
                    </pre>
                  </motion.div>
                </AnimatePresence>

                {isTyping && (
                  <div className="absolute bottom-4 right-6 flex items-center gap-2 px-3 py-1.5 bg-purple-500/20 border border-purple-500/30 rounded-full backdrop-blur-sm">
                    <div className="flex gap-1">
                      <motion.div
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 0.6, repeat: Infinity }}
                        className="w-1.5 h-1.5 rounded-full bg-purple-400"
                      />
                      <motion.div
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }}
                        className="w-1.5 h-1.5 rounded-full bg-purple-400"
                      />
                      <motion.div
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }}
                        className="w-1.5 h-1.5 rounded-full bg-purple-400"
                      />
                    </div>
                    <span className="text-xs text-purple-300">Generating...</span>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="py-16 relative z-10 border-y border-white/10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {STATS.map((stat, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                viewport={{ once: true }}
                className="text-center"
              >
                <div className="inline-flex items-center justify-center w-12 h-12 mb-4 rounded-xl bg-gradient-to-br from-purple-500/20 to-fuchsia-500/20 border border-purple-500/30">
                  <stat.icon size={20} className="text-purple-400" />
                </div>
                <div className="text-3xl font-light text-white mb-1">{stat.value}</div>
                <div className="text-sm text-white/60">{stat.label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Product Cards - Enhanced */}
      <section className="py-32 relative z-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20">
            <h2 className="text-4xl md:text-5xl font-light text-white mb-4">
              Three APIs. Infinite possibilities.
            </h2>
            <p className="text-xl text-white/60 max-w-2xl mx-auto">
              Mix and match to build the perfect assessment flow for your platform
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {API_PRODUCTS.map((api, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.2 }}
                viewport={{ once: true }}
                whileHover={{ y: -8, scale: 1.02 }}
                className="group relative p-8 rounded-3xl bg-gradient-to-b from-white/5 to-white/0 backdrop-blur-sm border border-white/10 hover:border-purple-500/50 transition-all duration-500"
              >
                {/* Gradient glow on hover */}
                <div className={`absolute inset-0 rounded-3xl bg-gradient-to-br ${api.gradient} opacity-0 group-hover:opacity-10 blur-xl transition-opacity duration-500`} />

                <div className="relative z-10">
                  {/* <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br ${api.gradient} mb-6 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                    <api.icon size={28} className="text-white" />
                  </div> */}

                  <h3 className="text-2xl font-normal mb-2 text-white">{api.title}</h3>
                  <p className="text-purple-400 font-medium text-sm mb-4 uppercase tracking-wide">{api.subtitle}</p>
                  <p className="text-white/70 leading-relaxed mb-6">
                    {api.description}
                  </p>

                  <ul className="space-y-3">
                    {api.features.map((feature, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm text-white/60">
                        <CheckCircle size={16} className="text-purple-400 flex-shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-32 relative z-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20">
            <h2 className="text-4xl md:text-5xl font-light text-white mb-4">
              From candidate to hire in <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-fuchsia-400">three API calls</span>
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-12 relative">
            {/* Connection Lines */}
            <div className="hidden md:block absolute top-1/2 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent -translate-y-1/2 z-0" />

            {INTEGRATION_STEPS.map((step, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ delay: idx * 0.2 }}
                viewport={{ once: true }}
                className="relative z-10 text-center"
              >
                <div className={`inline-flex items-center justify-center w-20 h-20 mb-6 rounded-2xl bg-gradient-to-br ${step.color} text-white text-2xl font-bold shadow-lg mx-auto`}>
                  {step.step}
                </div>
                <h3 className="text-xl font-medium text-white mb-3">{step.title}</h3>
                <p className="text-white/60 leading-relaxed">{step.description}</p>
              </motion.div>
            ))}
          </div>

          <div className="mt-16 text-center">
            <Link href="/signup">
              <GradientButton className="h-14 px-10">
                Get Started Now
              </GradientButton>
            </Link>
          </div>
        </div>
      </section>

      {/* What You Don't Manage */}
      <section className="py-32 relative z-10 bg-white/[0.02]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-4xl font-light text-white mb-6">
                What you <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-fuchsia-400">don't</span> manage
              </h2>
              <p className="text-lg text-white/70 mb-8 leading-relaxed">
                We handle the complex infrastructure so you can focus on your candidate experience.
              </p>

              <div className="space-y-4">
                {[
                  { icon: Lock, text: "No prompt engineering or template management" },
                  { icon: Layers, text: "No mission blueprints or test case generation" },
                  { icon: Code2, text: "No scoring rubrics or grading logic" },
                  { icon: Globe, text: "No data normalization or input preprocessing" },
                ].map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    viewport={{ once: true }}
                    className="flex items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/10"
                  >
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500/20 to-fuchsia-500/20 flex items-center justify-center">
                      <item.icon size={20} className="text-purple-400" />
                    </div>
                    <p className="text-white/90">{item.text}</p>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="relative">
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="relative"
              >
                <div className="bg-gradient-to-br from-purple-500 to-fuchsia-500 rounded-3xl p-1 shadow-2xl">
                  <div className="bg-[#0D1117] rounded-[calc(1.5rem-4px)] p-8">
                    <div className="space-y-6">
                      {/* Animated flow */}
                      <div className="flex items-center gap-3">
                        {/* <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-violet-500 flex items-center justify-center">
                          <Users size={24} className="text-white" />
                        </div> */}
                        <div className="flex-1">
                          <div className="text-sm text-white/60 mb-1">Input</div>
                          <div className="text-white font-medium">Candidate Profile</div>
                        </div>
                      </div>

                      <motion.div
                        animate={{ scaleY: [0, 1] }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                        className="w-px h-12 bg-gradient-to-b from-purple-500 to-transparent mx-6 origin-top"
                      />

                      <div className="flex items-center gap-3">
                        {/* <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center animate-pulse">
                          <Rocket size={24} className="text-white" />
                        </div> */}
                        <div className="flex-1">
                          <div className="text-sm text-white/60 mb-1">Processing</div>
                          <div className="text-white font-medium">AI Generation</div>
                        </div>
                      </div>

                      <motion.div
                        animate={{ scaleY: [0, 1] }}
                        transition={{ duration: 1.5, repeat: Infinity, delay: 0.5 }}
                        className="w-px h-12 bg-gradient-to-b from-cyan-500 to-transparent mx-6 origin-top"
                      />

                      <div className="flex items-center gap-3">
                        {/* <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-fuchsia-500 to-pink-500 flex items-center justify-center">
                          <BarChart3 size={24} className="text-white" />
                        </div> */}
                        <div className="flex-1">
                          <div className="text-sm text-white/60 mb-1">Output</div>
                          <div className="text-white font-medium">Personalized Mission</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-32 relative z-10">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-light text-white mb-6 leading-[1.2]">
              Build hiring intelligence<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-fuchsia-400 to-pink-400">
                that scales with you
              </span>
            </h2>
            <p className="text-xl text-white/70 mb-12 max-w-2xl mx-auto leading-relaxed">
              Get your API keys and start generating candidate-specific assessments in minutes.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/signup">
                <GradientButton className="h-16 px-12 text-lg">
                  Create Developer Account
                </GradientButton>
              </Link>
              <button className="h-16 px-12 rounded-xl border border-white/20 bg-white/5 backdrop-blur-sm text-white hover:bg-white/10 hover:border-purple-500/50 transition-all duration-300 text-lg font-medium">
                Schedule Demo
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      <SkilloraFooter />
    </div>
  );
}
