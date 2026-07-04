import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { Bell, Menu, LayoutDashboard, Search, Inbox, Briefcase, LogOut, Users } from 'lucide-react';
import RecruiterNotificationsDropdown from './RecruiterNotificationsDropdown';
import { api } from '@/utils/apiClient';
import { performLogout } from '@/utils/authUtils';

interface RecruiterTopBarProps {
  onMenuClick: () => void;
  sidebarExpanded?: boolean;
  activeTab?: string;
  /** 'dark' (default glassmorphism) or 'light' (dashboard v2 spec). */
  variant?: 'dark' | 'light';
}

export default function RecruiterTopBar({ onMenuClick, activeTab, variant = 'dark' }: RecruiterTopBarProps) {
  const light = variant === 'light';
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);
  const [interviewRequestCount, setInterviewRequestCount] = useState(0);
  const [pendingFeedbackCount, setPendingFeedbackCount] = useState(0);
  const [unreadReplyCount, setUnreadReplyCount] = useState(0);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, route: '/recruiter-dashboard' },
    { id: 'pipeline', label: 'Pipeline', icon: Users, route: '/recruiter/dashboard' },
    { id: 'job-postings', label: 'Hiring Roles', icon: Briefcase, route: '/recruiter-job-postings' },
    { id: 'candidates', label: 'Candidates', icon: Search, route: '/recruiter/candidates' },
    { id: 'inbox', label: 'Inbox', icon: Inbox, route: '/recruiter/inbox' },
  ];

  const currentActiveTab = activeTab || (() => {
    const currentPath = router.pathname;
    if (currentPath === '/recruiter/dashboard') return 'pipeline';
    if (currentPath === '/recruiter-job-postings') return 'job-postings';
    if (currentPath === '/recruiter/candidates') return 'candidates';
    if (currentPath === '/recruiter/inbox') return 'inbox';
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

    // Listen for recruiter reply notification updates
    const handleReplyNotificationUpdate = (e: any) => {
      setUnreadReplyCount(e.detail?.unreadCount || 0);
    };

    window.addEventListener('recruiterReplyNotificationUpdate', handleReplyNotificationUpdate);
    return () => {
      window.removeEventListener('recruiterReplyNotificationUpdate', handleReplyNotificationUpdate);
    };
  }, []);

  const CANDIDATES_SCOPE_KEY = 'velric_recruiter_candidates_scope';

  // Fetch interview request count; also clear candidates tab from localStorage when path is not candidates or profile
  useEffect(() => {
    const path = router.pathname;
    const onCandidates = path === '/recruiter/candidates';
    const onProfile = path.startsWith('/profile/');
    if (!onCandidates && !onProfile && typeof window !== 'undefined' && localStorage.getItem(CANDIDATES_SCOPE_KEY) != null) {
      localStorage.removeItem(CANDIDATES_SCOPE_KEY);
    }

    if (!user?.id) return;

    const fetchInterviewCount = async () => {
      try {
        const response = await api.get(`/api/recruiter/interview-requests`);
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
  }, [user?.id, router.pathname]);

  // Fetch pending feedback count
  useEffect(() => {
    if (!user?.id) return;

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
  }, [user?.id]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showNotificationsDropdown && !target.closest('.notification-dropdown-container')) {
        setShowNotificationsDropdown(false);
      }
    };

    if (showNotificationsDropdown) {
      document.addEventListener('click', handleClickOutside);
    }

    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [showNotificationsDropdown]);

  const handleLogout = () => {
    // Use performLogout to clear localStorage, cookies, and redirect
    performLogout(true);
  };

  return (
    <header
      className={`fixed top-0 right-0 h-20 p-2 z-30 left-0 lg:left-20 ${
        light
          ? 'bg-white border-b border-line'
          : 'bg-gradient-to-r from-[#0D0D0D] via-purple-950/20 to-[#0D0D0D] backdrop-blur-md border-b border-white/10'
      }`}
    >
      <div className="h-full px-6 flex items-center justify-between gap-6">
        {/* Left: Navigation Links */}
        <nav className={`hidden border rounded-2xl p-2 lg:flex items-center gap-1 ${light ? 'border-line bg-page' : 'border-white/10 bg-white/5'}`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentActiveTab === item.id;

            return (
              <div key={item.id} className="relative">
                <button
                  data-tour={`nav-${item.id}`}
                  onClick={() => {
                    // Clear recruiter reply notification when inbox is clicked
                    if (item.id === 'inbox') {
                      window.dispatchEvent(new Event('clearRecruiterReplyNotification'));
                    }
                    router.push(item.route);
                  }}
                  className={`flex items-center gap-2 p-3 rounded-xl transition-all duration-200 ${
                    light
                      ? isActive
                        ? 'bg-purple-primary text-white border border-purple-primary'
                        : 'text-ink-soft hover:bg-purple-pale border border-transparent'
                      : isActive
                        ? 'bg-gradient-to-br from-purple-500/15 to-purple-600/5 border border-purple-500/20 text-white'
                        : 'text-gray-400 hover:bg-white/10 border border-transparent hover:border-white/20'
                  }`}
                >
                  <Icon strokeWidth={1.1} className={`w-4 h-4 ${isActive && !light ? 'text-white' : ''}`} />
                  <span className="text-sm font-medium tracking-tight leading-tight">{item.label}</span>
                </button>

                {/* Red dot for inbox if there are unread replies */}
                {item.id === 'inbox' && (
                  <div 
                    className={`absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full transition-opacity duration-300 ${
                      unreadReplyCount > 0 ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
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
            <Menu strokeWidth={1.1} className={`w-6 h-6 ${light ? 'text-ink' : 'text-white'}`} />
          </button>

          {/* Notification Bell */}
          <div className="relative notification-dropdown-container">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowNotificationsDropdown(!showNotificationsDropdown);
              }}
              className="relative w-6 h-6 flex items-center justify-center focus:outline-none"
              title="Notifications"
            >
              <Bell strokeWidth={1.1} className={`w-6 h-6 transition-colors ${light ? 'text-ink-faint hover:text-ink' : 'text-gray-400 hover:text-white'}`} />
              {(interviewRequestCount > 0 || pendingFeedbackCount > 0) && (
                <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 flex items-center justify-center">
                  <span className="text-[10px] font-bold text-white">
                    {(interviewRequestCount + pendingFeedbackCount) > 9 ? "9+" : (interviewRequestCount + pendingFeedbackCount)}
                  </span>
                </div>
              )}
            </button>

            {showNotificationsDropdown && user?.id && (
              <RecruiterNotificationsDropdown
                isOpen={showNotificationsDropdown}
                onClose={() => setShowNotificationsDropdown(false)}
                recruiterId={user.id}
              />
            )}
          </div>

          {/* Sign Out Button */}
          <button
            onClick={handleLogout}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
              light ? 'text-ink-faint hover:text-ink hover:bg-page' : 'text-gray-400 hover:text-white hover:bg-white/10'
            }`}
            title="Sign Out"
          >
            <LogOut strokeWidth={1.1} className="w-5 h-5" />
            <span className="hidden lg:inline text-sm font-medium">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
