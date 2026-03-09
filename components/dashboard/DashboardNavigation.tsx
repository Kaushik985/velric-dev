import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Target,
  BarChart3,
  User,
  LogOut,
  ChevronDown,
  Bell,
  Inbox
} from 'lucide-react';
import InterviewRequestsDropdown from './InterviewRequestsDropdown';
import { api } from '@/utils/apiClient';
import { performLogout } from '@/utils/authUtils';

interface DashboardNavigationProps {
  activeTab?: string;
}

export default function DashboardNavigation({
  activeTab
}: DashboardNavigationProps) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showInterviewDropdown, setShowInterviewDropdown] = useState(false);
  const [interviewRequestCount, setInterviewRequestCount] = useState(0);
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);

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
  }, []);

  // Fetch interview request count
  useEffect(() => {
    if (!user?.id) return;

    const fetchInterviewCount = async () => {
      try {
        const response = await api.get(`/api/user/interview-requests`);
        if (response.success && response.data) {
          // Count all requests (not just pending) for notification badge
          const result = response.data;
          setInterviewRequestCount(result.count || 0);
        }
      } catch (error) {
        console.error("Error fetching interview request count:", error);
      }
    };

    fetchInterviewCount();
    // Refresh every 30 seconds
    const interval = setInterval(fetchInterviewCount, 30000);
    return () => clearInterval(interval);
  }, [user?.id]);

  // Listen for message notifications
  useEffect(() => {
    const handleMessageNotificationUpdate = (event: CustomEvent) => {
      const { unreadCount } = event.detail;
      setUnreadMessageCount(unreadCount || 0);
      console.log('[DashboardNavigation] Message notification update:', unreadCount);
    };

    window.addEventListener(
      'messageNotificationUpdate' as any,
      handleMessageNotificationUpdate as EventListener
    );

    return () => {
      window.removeEventListener(
        'messageNotificationUpdate' as any,
        handleMessageNotificationUpdate as EventListener
      );
    };
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showUserDropdown && !target.closest('.user-dropdown-container')) {
        setShowUserDropdown(false);
      }
      if (showInterviewDropdown && !target.closest('.notification-dropdown-container')) {
        setShowInterviewDropdown(false);
      }
    };

    if (showUserDropdown || showInterviewDropdown) {
      document.addEventListener('click', handleClickOutside);
    }

    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [showUserDropdown, showInterviewDropdown]);

  const handleLogout = () => {
    // Use performLogout to clear localStorage, cookies, and redirect
    performLogout(true);
  };

  // Determine active tab based on current route
  const getCurrentActiveTab = () => {
    if (activeTab) return activeTab;
    const currentPath = router.pathname;

    if (currentPath === '/analytics') return 'analytics';
    if (currentPath === '/profile') return 'profile';
    if (currentPath === '/missions' || currentPath.startsWith('/missions/')) return 'missions';
    if (currentPath === '/inbox') return 'inbox';
    if (currentPath === '/dashboard' || currentPath === '/user-dashboard') return 'dashboard';
    return 'dashboard';
  };

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, route: '/user-dashboard' },
    { id: 'missions', label: 'Missions', icon: Target, route: '/missions' },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, route: '/analytics' },
    { id: 'inbox', label: 'Inbox', icon: Inbox, route: '/inbox' },
  ];

  const currentActiveTab = getCurrentActiveTab();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 h-16 bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 h-full flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center space-x-4">
          <img
            src="/assets/logo.png"
            alt="Velric Logo"
            className="h-12"
          />
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center space-x-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentActiveTab === tab.id;

            return (
              <button
                key={tab.id}
                data-tour={`nav-${tab.id}`}
                onClick={() => {
                  router.push(tab.route);
                  // Clear message notification when opening inbox
                  if (tab.id === 'inbox') {
                    window.dispatchEvent(new Event('clearMessageNotification'));
                  }
                }}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors relative ${isActive
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
              >
                <Icon className="w-4 h-4" />
                <span className="font-medium">{tab.label}</span>
                {tab.id === 'inbox' && unreadMessageCount > 0 && (
                  <div className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        {/* Right Side - Profile & User Dropdown */}
        <div className="flex items-center space-x-4">
          {/* Notification Bell */}
          <div className="relative notification-dropdown-container">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowInterviewDropdown(!showInterviewDropdown);
              }}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors relative"
              title="Interview Requests"
            >
              <Bell className="w-5 h-5 text-gray-600" />
              {interviewRequestCount > 0 && (
                <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 flex items-center justify-center">
                  <span className="text-xs font-bold text-white">
                    {interviewRequestCount > 9 ? "9+" : interviewRequestCount}
                  </span>
                </div>
              )}
            </button>
            {showInterviewDropdown && user?.id && (
              <InterviewRequestsDropdown
                isOpen={showInterviewDropdown}
                onClose={() => setShowInterviewDropdown(false)}
                userId={user.id}
                onUpdateCount={async () => {
                  // Refetch count after action
                  try {
                    const response = await api.get(`/api/user/interview-requests`);
                    if (response.success && response.data?.interviewRequests) {
                      const pendingCount = response.data.interviewRequests.filter(
                        (req: any) => req.status === "pending"
                      ).length || 0;
                      setInterviewRequestCount(pendingCount);
                    }
                  } catch (error) {
                    console.error('Error refetching count:', error);
                  }
                }}
              />
            )}
          </div>

          {/* Profile Icon */}
          <button
            onClick={() => router.push('/profile')}
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
            title="Go to Profile"
          >
            {user?.profile_image ? (
              <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-gray-200">
                <img
                  src={user.profile_image}
                  alt={user.name || 'User'}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <User className="w-5 h-5 text-gray-600" />
            )}
          </button>

          {/* User Dropdown */}
          <div className="relative user-dropdown-container">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowUserDropdown(!showUserDropdown);
              }}
              className="flex items-center space-x-3 p-2 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center overflow-hidden">
                {user?.profile_image ? (
                  <img
                    src={user.profile_image}
                    alt={user.name || 'User'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-sm font-bold text-white">{user?.name?.charAt(0)?.toUpperCase() || 'V'}</span>
                )}
              </div>
              <span className="text-sm font-medium text-gray-900">{user?.name || 'User'}</span>
              <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showUserDropdown ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu */}
            {showUserDropdown && (
              <div className="absolute right-0 top-full mt-2 w-48 rounded-xl overflow-hidden z-50 bg-white border border-gray-200 shadow-lg">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowUserDropdown(false);
                    handleLogout();
                  }}
                  className="w-full flex items-center space-x-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                >
                  <LogOut className="w-4 h-4 text-red-500" />
                  <span className="text-sm font-medium text-gray-900">Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
