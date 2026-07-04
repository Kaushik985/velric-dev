import { ReactNode, useState } from 'react';
import RecruiterSidebar from '../recruiter/RecruiterSidebar';
import RecruiterTopBar from '../recruiter/RecruiterTopBar';
import { RecruiterNotificationCenter } from '../dashboard/RecruiterNotificationCenter';
import { ChatNotificationCenter } from '../dashboard/ChatNotificationCenter';
import { useRoleChangeSocket } from '@/hooks/useRoleChangeSocket';

interface RecruiterDashboardLayoutProps {
  children: ReactNode;
  activeTab?: string;
  /** 'dark' (default glassmorphism) or 'light' (dashboard v2 spec: #F9FAFB page, white surfaces). */
  variant?: 'dark' | 'light';
}

export default function RecruiterDashboardLayout({ children, activeTab = 'dashboard', variant = 'dark' }: RecruiterDashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useRoleChangeSocket();

  return (
    <div className={`min-h-screen relative overflow-hidden ${variant === 'light' ? 'bg-page' : 'bg-[#0D0D0D]'}`}>
      {/* Notification Centers */}
      <RecruiterNotificationCenter />
      <ChatNotificationCenter />

      {/* Subtle Background Gradient (dark variant only) */}
      {variant === 'dark' && (
        <div className="fixed inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-[800px] h-[800px] bg-purple-500/5 rounded-full blur-[120px]" />
          <div className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-purple-600/3 rounded-full blur-[100px]" />
        </div>
      )}

      {/* Sidebar */}
      <RecruiterSidebar
        activeTab={activeTab}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isExpanded={false}
        onToggleExpand={() => {}}
        variant={variant}
      />

      {/* Top Bar */}
      <RecruiterTopBar
        onMenuClick={() => setSidebarOpen(!sidebarOpen)}
        sidebarExpanded={false}
        activeTab={activeTab}
        variant={variant}
      />

      {/* Main Content */}
      <main className="pt-16 min-h-screen lg:pl-20 relative">
        <div className="mx-auto px-4 lg:px-8 py-6 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
