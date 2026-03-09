import { ReactNode } from "react";
import Link from "next/link";
import { SnackbarProvider } from "@/contexts/SnackbarContext";

interface SurveyLayoutProps {
  children: ReactNode;
}

export function SurveyLayout({ children }: SurveyLayoutProps) {
  return (
    <SnackbarProvider>
      <div className="min-h-screen bg-[#050505] text-white font-sans antialiased flex flex-col">
        {/* Subtle ambient background */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-[-20%] right-[-15%] w-[600px] h-[600px] bg-purple-600/6 rounded-full blur-[150px]" />
          <div className="absolute bottom-[-20%] left-[-15%] w-[500px] h-[500px] bg-purple-500/5 rounded-full blur-[120px]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-purple-400/[0.02] rounded-full blur-[100px]" />
        </div>

        {/* Header */}
        <header className="relative z-10 py-8 px-6 border-b border-white/[0.05] bg-[#050505]/80 backdrop-blur-md sticky top-0">
          <div className="max-w-5xl mx-auto flex items-center justify-between">
            <Link href="/" className="flex items-center space-x-2 group">
              <img
                src="/assets/logo.png"
                alt="Velric Logo"
                className="h-8 w-auto brightness-110 transition-transform group-hover:scale-105"
              />
              <span className="text-lg font-bold tracking-tight text-white/90">Velric</span>
            </Link>
            
            <div className="hidden md:block text-sm font-medium text-white/40">
              Onboarding Survey
            </div>

            <Link 
              href="/user-dashboard" 
              className="text-sm font-medium text-white/60 hover:text-white transition-colors"
            >
              Exit
            </Link>
          </div>
        </header>

        {/* Main Content */}
        <main className="relative z-10 flex-1 flex flex-col items-center">
          <div className="w-full max-w-5xl px-6">
            {children}
          </div>
        </main>

        {/* Footer */}
        <footer className="relative z-10 py-12 px-6 border-t border-white/[0.05]">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
            <p className="text-white/40 text-sm">
              &copy; {new Date().getFullYear()} Velric. All rights reserved.
            </p>
            <div className="flex items-center gap-8">
              <Link href="/privacy" className="text-white/40 hover:text-white text-sm transition-colors">Privacy Policy</Link>
              <Link href="/terms" className="text-white/40 hover:text-white text-sm transition-colors">Terms of Service</Link>
              <Link href="/contact" className="text-white/40 hover:text-white text-sm transition-colors">Support</Link>
            </div>
          </div>
        </footer>
      </div>
    </SnackbarProvider>
  );
}