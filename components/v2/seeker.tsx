import { GradientButton } from "./ui/gradient-button";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import Image from "next/image";
import Link from "next/link";

export default function JobSeeker() {

  return (
    <div
      id="for-candidates"
      className="min-h-screen bg-[#0D0D0D]  text-white selection:bg-[#6A0DAD] selection:text-white px-4 relative overflow-hidden"
    >
      {/* Background purple glows */}
      <motion.div
        className="absolute top-1/3 left-[-12%] w-[450px] h-[450px] bg-[#9333EA]/15 rounded-full blur-3xl"
        animate={{
          scale: [1, 1.25, 1],
          opacity: [0.15, 0.25, 0.15],
        }}
        transition={{
          duration: 9,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-1/3 right-[-12%] w-[450px] h-[450px] bg-[#6A0DAD]/15 rounded-full blur-3xl"
        animate={{
          scale: [1.25, 1, 1.25],
          opacity: [0.15, 0.25, 0.15],
        }}
        transition={{
          duration: 9,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 1.5,
        }}
      />

      <div className="container mx-auto px-0 py-16 md:py-24 relative z-10">
        <div className="flex flex-col space-y-8 mb-24">
          <div className="flex w-fit items-center gap-2 bg-[#6A0DAD]/20 text-[#C084FC] border border-[#6A0DAD]/30 px-3 py-1 rounded-md text-xs font-semibold uppercase tracking-wide">

            <span>For Job Seekers</span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-serif font-[500] tracking-tight max-w-8xl leading-[1.15] text-white">
            Showcase your skills with{" "}
            <span className="relative inline-block text-[#9333EA]">
              proof of work
              <svg
                className="absolute w-[105%] h-4 -bottom-2 left-[-2%] text-[#6A0DAD] -z-10"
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
            </span>{" "}
            and connect with companies who value what you can do
          </h1>

          <p className="text-gray-300 max-w-6xl text-base md:text-lg leading-relaxed">
            Build a Velric Score. Receive real execution feedback. Be discovered
            by companies hiring on merit.
          </p>

          <Link href="/signup">
            <GradientButton className="w-fit">
              Start Building Your Profile
            </GradientButton>
          </Link>
        </div>

        <section className="bg-[#0D0D0D] py-16 md:py-32">
          <div className="mx-auto container md:px-6">
            <div className="mx-auto grid grid-cols-1 gap-4 md:grid-cols-5 md:gap-2">
              <Card className="group overflow-hidden py-6 shadow-black/5 md:col-span-3 rounded-xl md:rounded-none md:rounded-tl-xl bg-[#0D0D0D] border-[#6A0DAD]/30">
                <CardHeader>
                  <div className="md:p-6">
                    <div className="space-y-6">
                      <h2 className="text-2xl sm:text-2xl md:text-3xl font-serif font-[400] leading-tight text-white">
                        Complete personalized
                        missions that <br className="hidden sm:flex" /> showcase 
                        your actual skills
                      </h2>

                      <ul className="space-y-4 text-gray-300 font-[300]">
                        {[
                          "Work on projects tailored to your field and experience level",
                          "Demonstrate problem-solving and technical abilities in real scenarios",
                          "Get evaluated by AI that understands your actual capabilities",
                        ].map((item, idx) => (
                          <li key={idx} className="flex items-start gap-3">
                            <div className="mt-1 min-w-[20px]">
                              <IconDoubleCheck />
                            </div>
                            <span className="leading-snug text-base sm:text-md">
                              {item}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardHeader>

                <div className="relative h-fit pl-0 md:pl-12">
                  {/* <div className="absolute -inset-6 [background:radial-gradient(75%_95%_at_50%_0%,transparent,hsl(var(--background))_100%)]"></div> */}
                  <div className="bg-background overflow-hidden rounded-tl-lg border-l border-t pl-2 pt-2 dark:bg-zinc-950">
                    <motion.div
                      // className="bg-white/[0.02] border border-white/10 p-4 rounded relative"
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.4 }}
                    >
                      <div className="relative h-[280px] sm:h-[360px] md:h-[420px] lg:h-[500px]">
                        <Image
                          src="/assets/V-1.png"
                          alt="Mission Interface"
                          fill
                          className="object-contain"
                        />
                      </div>
                    </motion.div>
                  </div>
                </div>
              </Card>

              <Card className="group overflow-hidden shadow-zinc-950/5 md:col-span-2 rounded-xl md:rounded-none md:rounded-tr-xl bg-[#0D0D0D] border-[#6A0DAD]/30">
                <CardHeader>
                  <div className="md:p-6">
                    <div className="space-y-6">
                      <h2 className="text-2xl sm:text-2xl md:text-3xl font-serif font-[400] leading-tight text-white">
                        Get your Velric Score <br className="hidden sm:flex" />
                        and see how companies <br className="hidden sm:flex" />
                        evaluate your work
                      </h2>

                      <ul className="space-y-4 text-gray-300 font-[300]">
                        {[
                          "Receive instant feedback on your mission submissions",
                          "See how your skills compare with detailed performance metrics",
                          "Track your progress and improve your Velric Score over time",
                        ].map((item, idx) => (
                          <li key={idx} className="flex items-start gap-3">
                            <div className="mt-1 min-w-[20px]">
                              <IconDoubleCheck />
                            </div>
                            <span className="leading-snug text-base sm:text-md">
                              {item}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="mt-auto h-fit">
                  <div className="relative mb-6 sm:mb-0">
                    {/* <div className="absolute -inset-6 [background:radial-gradient(50%_75%_at_75%_50%,transparent,hsl(var(--background))_100%)]"></div> */}
                    <div className="aspect-76/59 overflow-hidden rounded-r-lg border">
                      <motion.div
                        className="rounded-lg shadow-sm relative h-[280px] sm:h-[360px] md:h-[420px] lg:h-[500px] overflow-hidden flex items-center justify-center md:p-6"
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.6 }}
                      >
                        <div className="relative w-full h-full">
                          <Image
                            src="/assets/V-2.png"
                            alt="Velric Score"
                            fill
                            className="object-contain"
                          />
                        </div>
                      </motion.div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="group p-6 shadow-black/5 md:col-span-2 rounded-xl md:rounded-none md:rounded-bl-xl md:p-12 bg-[#0D0D0D] border-[#6A0DAD]/30">
                <div className="space-y-6 mb-6">
                  <h2 className="text-2xl sm:text-2xl md:text-3xl font-serif font-[400] leading-tight text-white">
                    Interview Scheduling <br className="hidden sm:flex" />
                  </h2>

                  <ul className="space-y-4 text-gray-300 font-[300]">
                    {[
                      "Schedule interviews around your availability",
                      "Choose interview times that work best for you after completing missions",
                      "Automatically receive interview links and details—no emails or follow-ups Move through multiple interview rounds and offers in one platform",
                    ].map((item, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <div className="mt-1 min-w-[20px]">
                          <IconDoubleCheck />
                        </div>
                        <span className="leading-snug text-base sm:text-md">
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <motion.div
                  className="rounded-lg shadow-sm relative overflow-hidden h-[280px] sm:h-[360px] md:h-[420px] lg:h-[550px] flex items-center justify-center md:p-6"
                  initial={{ opacity: 0, scale: 0.95 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6 }}
                >
                  <div className="relative w-full h-full">
                    <Image
                      src="/assets/V-8.png"
                      alt="Track Your Skills"
                      fill
                      className="object-contain"
                    />
                  </div>
                </motion.div>
              </Card>

              <Card className="group relative shadow-black/5 md:col-span-3 rounded-xl md:rounded-none md:rounded-br-xl bg-[#0D0D0D] border-[#6A0DAD]/30">
                <CardHeader>
                  <div className="md:p-6">
                    <div className="space-y-6">
                      <h2 className="text-2xl sm:text-2xl md:text-3xl font-serif font-[400] leading-tight text-white">
                        Generate personalized missions based on<br className="hidden sm:flex" />
                         
                        your experience
                      </h2>

                      <ul className="space-y-4 text-gray-300 font-[300]">
                        {[
                          "Upload your resume to get missions tailored to your skills",
                          "AI analyzes your background and suggests relevant challenges",
                          "Start with missions that match your current experience level",
                        ].map((item, idx) => (
                          <li key={idx} className="flex items-start gap-3">
                            <div className="mt-1 min-w-[20px]">
                              <IconDoubleCheck />
                            </div>
                            <span className="leading-snug text-base sm:text-md">
                              {item}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardHeader>

                <div className="relative h-fit md:pl-12">
                  <div className="absolute -inset-6 [background:radial-gradient(75%_95%_at_50%_0%,transparent,hsl(var(--background))_100%)]"></div>
                  <div className="bg-background overflow-hidden rounded-tl-lg border-l border-t pl-2 pt-2 dark:bg-zinc-950">
                    <motion.div
                      className="shadow-sm relative h-[280px] sm:h-[360px] md:h-[420px] lg:h-[550px] overflow-hidden flex items-center justify-center px-6"
                      initial={{ opacity: 0, scale: 0.95 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.6 }}
                    >
                      <div className="relative w-full h-full">
                        <Image
                          src="/assets/V-4.png"
                          alt="Personalized Resume Missions"
                          fill
                          className="object-contain"
                        />
                      </div>
                    </motion.div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

// Custom Hollow Check Icon Helper
function IconDoubleCheck() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 20C7.59 20 4 16.41 4 12C4 7.59 7.59 4 12 4C16.41 4 20 7.59 20 12C20 16.41 16.41 20 12 20ZM16.59 7.58L10 14.17L7.41 11.59L6 13L10 17L18 9L16.59 7.58Z"
        fill="currentColor"
        className="text-[#9333EA]"
      />
      <path
        d="M15 9L10 14L8 12"
        stroke="#0D0D0D"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
