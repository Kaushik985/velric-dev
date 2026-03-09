import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Target,
  BarChart3,
  Inbox,
  User,
  LogOut,
  Loader,
  Shield,
} from 'lucide-react';
import Image from 'next/image';
import { useMissionProcessingStatus } from '@/hooks/useMissionProcessingStatus';
import { performLogout } from '@/utils/authUtils';

interface SidebarProps {
  activeTab: string;
  isOpen: boolean;
  onClose: () => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  isGeneratingMissions?: boolean;
}

export default function Sidebar({ activeTab, isOpen, onClose, isGeneratingMissions }: SidebarProps) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [hasNotification, setHasNotification] = useState(false);
  const [hasMessageNotification, setHasMessageNotification] = useState(false);
  const [hasReplyNotification, setHasReplyNotification] = useState(false);

  // Load user data
  useEffect(() => {
    const userData = localStorage.getItem("velric_user");
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        setUser(parsedUser);
      } catch (error) {
        console.error("Error parsing user data:", error);
      }
    }

    // Listen for notification state changes via DOM events
    const handleNotificationUpdate = (e: any) => {
      setHasNotification(e.detail?.hasNotification || false);
    };

    const handleMessageNotificationUpdate = (e: any) => {
      setHasMessageNotification(e.detail?.hasNotification || false);
    };

    const handleReplyNotificationUpdate = (e: any) => {
      setHasReplyNotification(e.detail?.hasNotification || false);
    };

    window.addEventListener('analyticsNotificationUpdate', handleNotificationUpdate);
    window.addEventListener('messageNotificationUpdate', handleMessageNotificationUpdate);
    window.addEventListener('recruiterReplyNotificationUpdate', handleReplyNotificationUpdate);
    return () => {
      window.removeEventListener('analyticsNotificationUpdate', handleNotificationUpdate);
      window.removeEventListener('messageNotificationUpdate', handleMessageNotificationUpdate);
      window.removeEventListener('recruiterReplyNotificationUpdate', handleReplyNotificationUpdate);
    };
  }, []);

  // Use mission processing status hook
  const { isProcessing } = useMissionProcessingStatus(user?.id);
  
  // Check if missions button should be disabled (either generating or processing)
  const isMissionsDisabled = isGeneratingMissions || isProcessing;

  const handleLogout = () => {
    // Use performLogout to clear localStorage, cookies, and redirect
    performLogout(true);
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, route: '/user-dashboard' },
    { id: 'missions', label: 'Missions', icon: Target, route: '/missions' },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, route: '/analytics' },
    { id: 'docverify', label: 'Document Verification', icon: Shield, route: '/docverify' },
    { id: 'inbox', label: 'Inbox', icon: Inbox, route: '/inbox' },
  ];

  const accountItems = [
    { id: 'profile', label: 'Profile', icon: User, route: '/profile' },
  ];

  const currentActiveTab = activeTab || (() => {
    const currentPath = router.pathname;
    if (currentPath === '/analytics') return 'analytics';
    if (currentPath === '/missions' || currentPath.startsWith('/missions/')) return 'missions';
    if (currentPath === '/docverify') return 'docverify';
    if (currentPath === '/inbox') return 'inbox';
    return 'dashboard';
  })();

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full bg-[#0D0D0D] border-r border-white/10 z-50
          transition-all duration-300 ease-in-out
          ${isOpen ? 'translate-x-0 w-64' : '-translate-x-full'}
          lg:translate-x-0 lg:w-20
          flex flex-col pb-8
        `}
      >
        {/* Logo */}
        <div className="mb-12 h-20 border-b border-white/10 flex justify-center items-center ">
          <div className="w-12 h-12 rounded-full flex items-center justify-center p-2">
            <Image
              src="/assets/trans%20logo.png"
              alt="Velric Logo"
              width={100}
              height={100}
              className="object-contain"
            />
          </div>
        </div>

        {/* Divider */}
        {/* <div className="w-full h-px bg-white/10 mb-8"></div> */}

        {/* Navigation Items */}
        <nav className="flex-1 flex flex-col w-full items-center">
          {/* Main Navigation */}
          <div className="space-y-4 mb-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentActiveTab === item.id;
              const isMissionButton = item.id === 'missions';
              const isDisabled = isMissionButton && isMissionsDisabled;
              const showLoader = isMissionButton && isDisabled;

              return (
                <button
                  key={item.id}
                  data-tour={`nav-${item.id}`}
                  data-analytics-button={item.id === 'analytics' ? true : undefined}
                  onClick={() => {
                    if (!isDisabled) {
                      // Clear the analytics notification when analytics is clicked
                      if (item.id === 'analytics') {
                        window.dispatchEvent(new CustomEvent('clearAnalyticsNotification'));
                      }
                      // Clear message notification when inbox is clicked
                      if (item.id === 'inbox') {
                        window.dispatchEvent(new Event('clearMessageNotification'));
                        window.dispatchEvent(new Event('clearRecruiterReplyNotification'));
                      }
                      router.push(item.route);
                      onClose();
                    }
                  }}
                  disabled={isDisabled}
                  className={`relative w-12 h-12 flex items-center justify-center focus:outline-none group transition-opacity ${isDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                  title={isDisabled ? (isGeneratingMissions ? 'Generating missions... Please wait' : 'Processing missions... Please wait') : item.label}
                >
                  <div className={`w-12 h-12 flex items-center justify-center rounded-md transition-colors ${
                    isActive ? 'bg-white/10' : ''
                  }`}>
                    {showLoader ? (
                      <Loader
                        strokeWidth={1.1}
                        className="w-6 h-6 animate-spin text-white"
                      />
                    ) : (
                      <Icon
                        strokeWidth={1.1}
                        className={`w-6 h-6 ${isActive ? 'text-white' : 'text-gray-400'}`}
                      />
                    )}
                  </div>

                  {/* Red dot notification indicator */}
                  {item.id === 'analytics' && (
                    <div 
                      className={`absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full transition-opacity duration-300 ${
                        hasNotification ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  )}

                  {item.id === 'inbox' && (
                    <div 
                      className={`absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full transition-opacity duration-300 ${
                        (hasMessageNotification || hasReplyNotification) ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  )}

                  {/* Tooltip */}
                  <div className="hidden lg:block absolute left-full ml-4 px-3 py-2 bg-white/10 backdrop-blur-md text-white text-sm rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50 border border-white/20">
                    {showLoader ? (isGeneratingMissions ? 'Generating...' : 'Processing...') : item.label}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Account Section */}
          <div className="space-y-4 mb-8">
            {accountItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentActiveTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    router.push(item.route);
                    onClose();
                  }}
                  className="relative w-12 h-12 flex items-center justify-center focus:outline-none group"
                  title={item.label}
                >
                  <div className={`w-12 h-12 flex items-center justify-center rounded-2xl transition-colors ${
                    isActive ? 'bg-white/10' : ''
                  }`}>
                    <Icon
                      strokeWidth={1.1}
                      className={`w-6 h-6 ${isActive ? 'text-white' : 'text-gray-400'}`}
                    />
                  </div>

                  {/* Tooltip */}
                  <div className="hidden lg:block absolute left-full ml-4 px-3 py-2 bg-white/10 backdrop-blur-md text-white text-sm rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50 border border-white/20">
                    {item.label}
                  </div>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Logout Button */}
        <div className="flex justify-center">
          <button
            onClick={handleLogout}
            className="relative w-12 h-12 flex items-center justify-center focus:outline-none group"
            title="Logout"
          >
            <LogOut strokeWidth={1.5} className="w-6 h-6 text-gray-400 hover:text-white transition-colors" />

            {/* Tooltip */}
            <div className="hidden lg:block absolute left-full ml-4 px-3 py-2 bg-white/10 backdrop-blur-md text-white text-sm rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50 border border-white/20">
              Logout
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}
