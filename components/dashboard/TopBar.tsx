import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { Bell, Menu, Calendar, LayoutDashboard, Target, BarChart3, Inbox, Loader } from 'lucide-react';
import InterviewRequestsDropdown from './InterviewRequestsDropdown';
import { api } from '@/utils/apiClient';
import ProfileDropdown from '@/components/ui/profile-drop';
import { useMissionProcessingStatus } from '@/hooks/useMissionProcessingStatus';
import { performLogout } from '@/utils/authUtils';

interface TopBarProps {
  onMenuClick: () => void;
  sidebarExpanded?: boolean;
  activeTab?: string;
  isGeneratingMissions?: boolean;
}

export default function TopBar({ onMenuClick, activeTab, isGeneratingMissions = false }: TopBarProps) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [showInterviewDropdown, setShowInterviewDropdown] = useState(false);
  const [interviewRequestCount, setInterviewRequestCount] = useState(0);
  const [pendingFeedbackCount, setPendingFeedbackCount] = useState(0);
  const [hasNotification, setHasNotification] = useState(false);
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);
  const [unreadReplyCount, setUnreadReplyCount] = useState(0);

  // Use mission processing status hook
  const { isProcessing } = useMissionProcessingStatus(user?.id);
  
  // Check if missions button should be disabled (either generating or processing)
  const isMissionsDisabled = isGeneratingMissions || isProcessing;

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, route: '/user-dashboard' },
    { id: 'missions', label: 'Missions', icon: Target, route: '/missions' },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, route: '/analytics' },
    { id: 'inbox', label: 'Inbox', icon: Inbox, route: '/inbox' },
  ];

  const currentActiveTab = activeTab || (() => {
    const currentPath = router.pathname;
    if (currentPath === '/analytics') return 'analytics';
    if (currentPath === '/missions' || currentPath.startsWith('/missions/')) return 'missions';
    if (currentPath === '/inbox') return 'inbox';
    return 'dashboard';
  })();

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

    // Listen for profile updates (e.g. avatar) so navbar shows updated image
    const handleProfileUpdate = () => {
      try {
        const userData = localStorage.getItem('velric_user');
        if (userData) {
          const parsed = JSON.parse(userData);
          setUser(parsed);
        }
      } catch (e) {
        console.error('Error refreshing user from storage:', e);
      }
    };
    const handleMessageNotificationUpdate = (e: any) => {
      setUnreadMessageCount(e.detail?.unreadCount || 0);
    };

    const handleReplyNotificationUpdate = (e: any) => {
      setUnreadReplyCount(e.detail?.unreadCount || 0);
    };

    window.addEventListener('analyticsNotificationUpdate', handleNotificationUpdate);
    window.addEventListener('messageNotificationUpdate', handleMessageNotificationUpdate);
    window.addEventListener('recruiterReplyNotificationUpdate', handleReplyNotificationUpdate);
    window.addEventListener('velric_user_updated', handleProfileUpdate);

    return () => {
      window.removeEventListener('velric_user_updated', handleProfileUpdate);
      window.removeEventListener('analyticsNotificationUpdate', handleNotificationUpdate);
      window.removeEventListener('messageNotificationUpdate', handleMessageNotificationUpdate);
      window.removeEventListener('recruiterReplyNotificationUpdate', handleReplyNotificationUpdate);
    };
  }, []);

  // Get current user ID from localStorage (always fresh, not stale state)
  const currentUserIdFromStorage = typeof window !== 'undefined' 
    ? JSON.parse(localStorage.getItem('velric_user') || '{}')?.id 
    : null;
  const userIdToUse = currentUserIdFromStorage || user?.id;

  // Get current user data from localStorage (always fresh, not stale state)
  const currentUserFromStorage = typeof window !== 'undefined'
    ? JSON.parse(localStorage.getItem('velric_user') || 'null')
    : null;
  const displayUser = currentUserFromStorage || user;

  // Fetch interview request count
  useEffect(() => {
    if (!userIdToUse) return;

    const fetchInterviewCount = async () => {
      try {
        const response = await api.get(`/api/user/interview-requests`);
        if (response.success && response.data) {
          const result = response.data;
          setInterviewRequestCount(result.count || 0);
        }
      } catch (error) {
        console.error("Error fetching interview request count:", error);
      }
    };

    fetchInterviewCount();
    const interval = setInterval(fetchInterviewCount, 30000);
    return () => clearInterval(interval);
  }, [userIdToUse]);

  // Fetch pending feedback count
  useEffect(() => {
    if (!userIdToUse) return;

    const fetchPendingFeedbackCount = async () => {
      try {
        const response = await api.get(`/api/user/pending-feedback`);
        if (response.success && response.data) {
          setPendingFeedbackCount(response.data.count || 0);
        }
      } catch (error) {
        console.error("Error fetching pending feedback count:", error);
      }
    };

    fetchPendingFeedbackCount();
    const interval = setInterval(fetchPendingFeedbackCount, 60000); // Check every minute
    return () => clearInterval(interval);
  }, [userIdToUse]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showInterviewDropdown && !target.closest('.notification-dropdown-container')) {
        setShowInterviewDropdown(false);
      }
    };

    if (showInterviewDropdown) {
      document.addEventListener('click', handleClickOutside);
    }

    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [showInterviewDropdown]);

  const handleLogout = () => {
    // Use performLogout to clear localStorage, cookies, and redirect
    performLogout(true);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  return (
    <header
      className="fixed top-0 right-0 h-20 p-2 bg-[#0D0D0D] border-b border-white/10 z-30 left-0 lg:left-20"
    >
      <div className="h-full px-6 flex items-center justify-between gap-6">
        {/* Left: Navigation Links */}
        <nav className="hidden border border-white/10 rounded-2xl bg-[#1C1C1E]/40 backdrop-blur-md p-2 lg:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentActiveTab === item.id;
            const isMissionButton = item.id === 'missions';
            const isDisabled = isMissionButton && isMissionsDisabled;
            const showLoader = isMissionButton && isDisabled;

            return (
              <div key={item.id} className="relative">
                <button
                  onClick={() => {
                    if (!isDisabled) {
                      // Clear the analytics notification when analytics is clicked
                      if (item.id === 'analytics') {
                        window.dispatchEvent(new CustomEvent('clearAnalyticsNotification'));
                      }
                      // Clear the message notification when inbox is clicked
                      if (item.id === 'inbox') {
                        window.dispatchEvent(new Event('clearMessageNotification'));
                        window.dispatchEvent(new Event('clearRecruiterReplyNotification'));
                      }
                      router.push(item.route);
                    }
                  }}
                  disabled={isDisabled}
                  data-analytics-button={item.id === 'analytics' ? true : undefined}
                  className={`flex items-center gap-2 p-3 rounded-xl transition-all duration-200 ${
                    isDisabled
                      ? 'opacity-50 cursor-not-allowed'
                      : isActive
                      ? 'bg-white/10 border border-white/20 text-white'
                      : 'text-gray-400 hover:bg-white/10 border border-transparent hover:border-white/20'
                  }`}
                  title={isDisabled ? (isGeneratingMissions ? 'Generating missions... Please wait' : 'Processing missions... Please wait') : item.label}
                >
                  {showLoader ? (
                    <Loader strokeWidth={1.1} className="w-4 h-4 animate-spin" />
                  ) : (
                    <Icon strokeWidth={1.1} className={`w-4 h-4 ${isActive ? 'text-white' : ''}`} />
                  )}
                  <span className="text-sm font-medium tracking-tight leading-tight">{item.label}</span>
                </button>

                {/* Red dot notification indicator */}
                {item.id === 'analytics' && (
                  <div 
                    className={`absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full transition-opacity duration-300 ${
                      hasNotification ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}

                {item.id === 'inbox' && (
                  <div 
                    className={`absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full transition-opacity duration-300 ${
                      (unreadMessageCount > 0 || unreadReplyCount > 0) ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}

                {showLoader && (
                  <div className="absolute -bottom-8 left-0 bg-gray-900 border border-white/10 rounded-lg px-2 py-1 text-xs text-gray-300 whitespace-nowrap z-50">
                    {isGeneratingMissions ? 'Generating...' : 'Processing...'}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Right: Icons + Profile */}
        <div className="flex items-center gap-4 ml-auto">
          {/* Hamburger Menu - Mobile Only */}
          <button
            onClick={onMenuClick}
            className="lg:hidden w-6 h-6 flex items-center justify-center focus:outline-none"
          >
            <Menu strokeWidth={1.1} className="w-6 h-6 text-white" />
          </button>

          {/* Calendar/Tasks Icon */}
          <button
            className="relative w-6 h-6 items-center justify-center focus:outline-none hidden lg:flex"
            title="Tasks"
          >
            <Calendar strokeWidth={1.1} className="w-6 h-6 text-gray-400 hover:text-white transition-colors" />
          </button>

          {/* Notification Bell */}
          <div className="relative notification-dropdown-container">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowInterviewDropdown(!showInterviewDropdown);
              }}
              className="relative w-6 h-6 flex items-center justify-center focus:outline-none"
              title="Notifications"
            >
              <Bell strokeWidth={1.1} className="w-6 h-6 text-gray-400 hover:text-white transition-colors" />
              {(interviewRequestCount > 0 || pendingFeedbackCount > 0) && (
                <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 flex items-center justify-center">
                  <span className="text-[10px] font-bold text-white">
                    {interviewRequestCount > 99 ? "99+" : interviewRequestCount}
                  </span>
                </div>
              )}
            </button>

            {showInterviewDropdown && userIdToUse && (
              <InterviewRequestsDropdown
                isOpen={showInterviewDropdown}
                onClose={() => setShowInterviewDropdown(false)}
                userId={userIdToUse}
                onUpdateCount={async () => {
                  try {
                    const response = await api.get(`/api/user/interview-requests`);
                    if (response.success && response.data) {
                      // Count all requests (not just pending)
                      setInterviewRequestCount(response.data.count || 0);
                    }
                  } catch (error) {
                    console.error('Error refetching count:', error);
                  }
                }}
              />
            )}
          </div>

          {/* Divider */}
          <div className="hidden lg:block w-px h-8 bg-white/20"></div>

          {/* Profile menu dropdown – shows name, email, avatar (updated when profile picture changes) */}
          <ProfileDropdown
            data={{
              name: displayUser?.name || 'User',
              email: displayUser?.email || 'user@velric.com',
              avatar: displayUser?.profile_image || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayUser?.name || 'User')}&background=9333EA&color=fff`,
            }}
            onLogout={handleLogout}
            onProfileClick={() => router.push('/profile')}
          />
        </div>
      </div>
    </header>
  );
}
