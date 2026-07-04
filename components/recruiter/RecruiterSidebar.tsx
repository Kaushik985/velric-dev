import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Search,
  Inbox,
  Settings,
  LogOut,
  Briefcase,
  MessageSquare,
  Users
} from 'lucide-react';
import Image from 'next/image';
import { performLogout } from '@/utils/authUtils';
import { usePermissions } from '@/hooks/usePermissions';

interface RecruiterSidebarProps {
  activeTab: string;
  isOpen: boolean;
  onClose: () => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  /** 'dark' (default glassmorphism) or 'light' (dashboard v2 spec). */
  variant?: 'dark' | 'light';
}

export default function RecruiterSidebar({ activeTab, isOpen, onClose, variant = 'dark' }: RecruiterSidebarProps) {
  const router = useRouter();
  const { can } = usePermissions();
  const [unreadReplyCount, setUnreadReplyCount] = useState(0);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  // Listen for recruiter reply notification updates
  useEffect(() => {
    const handleReplyNotificationUpdate = (e: any) => {
      setUnreadReplyCount(e.detail?.unreadCount || 0);
    };

    window.addEventListener('recruiterReplyNotificationUpdate', handleReplyNotificationUpdate);
    return () => {
      window.removeEventListener('recruiterReplyNotificationUpdate', handleReplyNotificationUpdate);
    };
  }, []);

  // Listen for company chat unread updates
  useEffect(() => {
    const handleChatUnreadUpdate = (e: any) => {
      setUnreadChatCount(e.detail?.unreadCount || 0);
    };

    window.addEventListener('companyChatUnreadUpdate', handleChatUnreadUpdate);
    return () => {
      window.removeEventListener('companyChatUnreadUpdate', handleChatUnreadUpdate);
    };
  }, []);

  const handleLogout = () => {
    // Use performLogout to clear localStorage, cookies, and redirect
    performLogout(true);
  };

  const allNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, route: '/recruiter-dashboard' },
    { id: 'pipeline', label: 'Pipeline', icon: Users, route: '/recruiter/dashboard' },
    { id: 'job-postings', label: 'Hiring Roles', icon: Briefcase, route: '/recruiter-job-postings' },
    { id: 'candidates', label: 'Candidates', icon: Search, route: '/recruiter/candidates' },
    { id: 'messaging', label: 'Company Chat', icon: MessageSquare, route: '/recruiter/messaging', requiredPermission: 'view' },
    { id: 'inbox', label: 'Inbox', icon: Inbox, route: '/recruiter/inbox' },
  ];

  // Filter out messaging if user doesn't have permission (only allow send permission users)
  const navItems = allNavItems.filter((item) => {
    if (item.id === 'messaging') {
      return can('messaging', 'send');
    }
    return true;
  });

  const accountItems = [
    { id: 'settings', label: 'Settings', icon: Settings, route: '/recruiter/settings' },
  ];

  const currentActiveTab = activeTab || (() => {
    const currentPath = router.pathname;
    if (currentPath === '/recruiter/dashboard') return 'pipeline';
    if (currentPath === '/recruiter-job-postings') return 'job-postings';
    if (currentPath === '/recruiter/candidates') return 'candidates';
    if (currentPath === '/recruiter/messaging') return 'messaging';
    if (currentPath === '/recruiter/inbox') return 'inbox';
    if (currentPath === '/recruiter/settings') return 'settings';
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
          fixed top-0 left-0 h-full z-50
          ${variant === 'light' ? 'bg-white border-r border-line' : 'bg-[#0D0D0D] border-r border-white/10'}
          transition-all duration-300 ease-in-out
          ${isOpen ? 'translate-x-0 w-64' : '-translate-x-full'}
          lg:translate-x-0 lg:w-20
          flex flex-col pb-8
        `}
      >
        {/* Logo */}
        <div className={`mb-12 h-20 border-b flex justify-center items-center ${variant === 'light' ? 'border-line' : 'border-white/10'}`}>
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

              return (
                <button
                  key={item.id}
                  data-tour={`nav-${item.id}`}
                  onClick={() => {
                    if (item.id === 'inbox') {
                      window.dispatchEvent(new Event('clearRecruiterReplyNotification'));
                    }
                    if (item.id === 'messaging') {
                      setUnreadChatCount(0);
                    }
                    router.push(item.route);
                    onClose();
                  }}
                  className="relative w-12 h-12 flex items-center justify-center focus:outline-none group"
                  title={item.label}
                >
                  <div className={`w-12 h-12 flex items-center justify-center rounded-md transition-all ${
                    variant === 'light'
                      ? isActive
                        ? 'bg-purple-pale'
                        : 'hover:bg-page'
                      : isActive
                        ? 'bg-gradient-to-br from-purple-500/10 to-transparent border border-white/5'
                        : 'hover:bg-gradient-to-br hover:from-purple-500/5 hover:to-transparent'
                  }`}>
                    <Icon
                      strokeWidth={1.1}
                      className={`w-6 h-6 transition-colors ${
                        variant === 'light'
                          ? isActive ? 'text-purple-primary' : 'text-ink-faint group-hover:text-ink-soft'
                          : isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-200'
                      }`}
                    />
                  </div>

                  {/* Red dot for inbox if there are unread replies */}
                  {item.id === 'inbox' && (
                    <div 
                      className={`absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full transition-opacity duration-300 ${
                        unreadReplyCount > 0 ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  )}

                  {/* Unread badge for company chat */}
                  {item.id === 'messaging' && unreadChatCount > 0 && (
                    <div className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-[#7C3AED] rounded-full flex items-center justify-center">
                      <span className="text-[10px] font-bold text-white leading-none">
                        {unreadChatCount > 99 ? '99+' : unreadChatCount}
                      </span>
                    </div>
                  )}

                  {/* Tooltip */}
                  <div className={`hidden lg:block absolute left-full ml-4 px-3 py-2 text-sm rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50 border ${variant === 'light' ? 'bg-ink text-white border-ink' : 'bg-white/10 backdrop-blur-md text-white border-white/20'}`}>
                    {item.label}
                    {item.id === 'messaging' && unreadChatCount > 0 && (
                      <span className="ml-2 text-[#C084FC]">({unreadChatCount})</span>
                    )}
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
                    isActive ? (variant === 'light' ? 'bg-purple-pale' : 'bg-white/10') : ''
                  }`}>
                    <Icon
                      strokeWidth={1.1}
                      className={`w-6 h-6 ${
                        variant === 'light'
                          ? isActive ? 'text-purple-primary' : 'text-ink-faint'
                          : isActive ? 'text-white' : 'text-gray-400'
                      }`}
                    />
                  </div>

                  {/* Tooltip */}
                  <div className={`hidden lg:block absolute left-full ml-4 px-3 py-2 text-sm rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50 border ${variant === 'light' ? 'bg-ink text-white border-ink' : 'bg-white/10 backdrop-blur-md text-white border-white/20'}`}>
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
            <LogOut strokeWidth={1.5} className={`w-6 h-6 transition-colors ${variant === 'light' ? 'text-ink-faint hover:text-ink' : 'text-gray-400 hover:text-white'}`} />

            {/* Tooltip */}
            <div className={`hidden lg:block absolute left-full ml-4 px-3 py-2 text-sm rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50 border ${variant === 'light' ? 'bg-ink text-white border-ink' : 'bg-white/10 backdrop-blur-md text-white border-white/20'}`}>
              Logout
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}
