import React from "react";
import Image from "next/image";
import Link from "next/link";
import { GradientButton } from "@/components/v2/ui/gradient-button";

export default function EnterpriseHero() {
  return (
    <div className="relative w-full h-[80vh] overflow-hidden antialiased selection:bg-white/20">
      <div className="absolute inset-0 z-0">
        <Image
          src="https://images.unsplash.com/photo-1635776063328-153b13e3c245?q=80&w=3432&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D"
          alt="Background"
          fill
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-black/40" />
      </div>

      <div className="relative z-10 h-[80vh] max-h-[80vh] flex flex-col justify-end px-6 md:px-12 lg:px-20 pb-12">
        <div className="max-w-5xl">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-serif font-light leading-tight text-white mb-6">
            Transform your enterprise hiring with <br />
            execution-based talent assessment
          </h1>
          <p className="text-lg md:text-xl font-light text-white/80 leading-relaxed mb-8">
            Scale your hiring with Velric's enterprise-grade execution platform that replaces traditional resume screening with real work assessment. <br />
            Transform how you identify, evaluate, and hire top talent at scale with data-driven execution scores that predict actual job performance.
          </p>
          <Link href="/signup">
            <GradientButton>
              Get Started
            </GradientButton>
          </Link>
        </div>
      </div>
    </div>
  );
}

