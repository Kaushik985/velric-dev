import { ReactNode, useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';
import Sidebar from '../dashboard/Sidebar';
import TopBar from '../dashboard/TopBar';
import MessageNotificationCenter from '../dashboard/MessageNotificationCenter';
import { RecruiterNotificationCenter } from '../dashboard/RecruiterNotificationCenter';

interface DashboardLayoutProps {
  children: ReactNode;
  activeTab?: string;
}

export default function DashboardLayout({ children, activeTab = 'dashboard' }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  
  // Get mission generation status from Redux
  const { isGenerating } = useSelector((state: RootState) => state.missionGeneration);

  return (
    <div className="min-h-screen bg-[#0D0D0D]">
      {/* Message Notification Center */}
      <MessageNotificationCenter />

      {/* Recruiter Reply Notification Center */}
      <RecruiterNotificationCenter />

      {/* Sidebar */}
      <Sidebar
        activeTab={activeTab}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isExpanded={false}
        onToggleExpand={() => {}}
        isGeneratingMissions={isGenerating}
      />

      {/* Top Bar */}
      <TopBar
        onMenuClick={() => setSidebarOpen(!sidebarOpen)}
        sidebarExpanded={false}
        activeTab={activeTab}
        isGeneratingMissions={isGenerating}
      />

      {/* Main Content */}
      <main className="pt-16 min-h-screen lg:pl-20 bg-[#0D0D0D]">
        <div className="mx-auto px-4 lg:px-8 py-6 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
