import { ReactNode } from 'react';
import Link from 'next/link';

interface RecruiterSurveyLayoutProps {
  children: ReactNode;
}

export function RecruiterSurveyLayout({ children }: RecruiterSurveyLayoutProps) {
  return (
    <div className="min-h-screen bg-[#0D0D0D] text-white font-sans antialiased flex flex-col">
      {/* Background Effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl" />
      </div>

      {/* Header */}
      <header className="relative z-10 p-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-3">
            <img
              src="/assets/logo.png"
              alt="Velric Logo"
              className="h-10 brightness-110"
            />
            <span className="text-xl font-bold text-white">Velric</span>
          </Link>

          <div className="text-sm text-white/60">
            Recruiter Verification
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col">
        {children}
      </main>

      {/* Footer */}
      <footer className="relative z-10 p-6">
        <div className="max-w-7xl mx-auto text-center">
          <p className="text-gray-400 text-sm">
            Need help? <Link href="/contact" className="text-purple-400 hover:text-purple-300 transition-colors">Contact support</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
