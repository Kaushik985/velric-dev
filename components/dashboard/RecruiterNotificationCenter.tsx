import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { api } from '@/utils/apiClient';

/**
 * RecruiterNotificationCenter - Polls for unread candidate replies
 * and dispatches notification events for UI components to consume.
 * 
 * Dispatches custom event 'recruiterReplyNotificationUpdate' that contains:
 * - hasNotification: boolean (true if there are unread replies)
 * - unreadCount: number (count of unread replies)
 */
export function RecruiterNotificationCenter() {
  console.log('[RecruiterNotificationCenter] Component mounted');
  const [hasNotification, setHasNotification] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [user, setUser] = useState<any>(null);
  const router = useRouter();

  // Load user data to check if recruiter
  useEffect(() => {
    const userData = localStorage.getItem("velric_user");
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        setUser(parsedUser);
        console.log('[RecruiterNotificationCenter] User loaded:', parsedUser);
        console.log('[RecruiterNotificationCenter] is_recruiter:', parsedUser?.is_recruiter);
      } catch (error) {
        console.error("Error parsing user data:", error);
      }
    }
  }, []);

  useEffect(() => {
    // Check if on recruiter routes or if user is marked as recruiter
    const isRecruiterRoute = router.pathname.includes('/recruiter');
    const isRecruiterUser = user?.is_recruiter === true;
    
    console.log('[RecruiterNotificationCenter] Route check:', {
      pathname: router.pathname,
      isRecruiterRoute,
      isRecruiterUser,
      user,
    });

    // Only run for recruiters (either by route or user flag)
    if (!isRecruiterRoute && !isRecruiterUser) {
      console.log('[RecruiterNotificationCenter] Not a recruiter route/user, skipping notifications');
      return;
    }

    const checkReplyStatus = async () => {
      try {
        console.log('[RecruiterNotificationCenter] Checking reply status for recruiter:', user?.id);
        const data = await api.get('/api/recruiter/candidate-replies');

        console.log('[RecruiterNotificationCenter] Full API Response:', JSON.stringify(data, null, 2));

        if (data.success) {
          const unreadCount = data.data?.unread_reply_count || 0;
          const hasNotification = unreadCount > 0;

          console.log('[RecruiterNotificationCenter] Parsed unreadCount:', unreadCount);
          console.log('[RecruiterNotificationCenter] data.data:', data.data);

          setHasNotification(hasNotification);
          setUnreadCount(unreadCount);

          console.log('[RecruiterNotificationCenter] Dispatching event:', {
            hasNotification,
            unreadCount,
          });

          // Dispatch event for other components to consume
          window.dispatchEvent(
            new CustomEvent('recruiterReplyNotificationUpdate', {
              detail: {
                hasNotification,
                unreadCount,
              },
            })
          );
        } else {
          console.log('[RecruiterNotificationCenter] API response not successful:', data);
        }
      } catch (error) {
        console.error('[RecruiterNotificationCenter] Error checking reply status:', error);
      }
    };

    // Check immediately on mount
    checkReplyStatus();

    // Set up interval to check every 10 seconds
    const interval = setInterval(checkReplyStatus, 10000);

    // Cleanup interval on unmount
    return () => {
      clearInterval(interval);
    };
  }, [router.pathname, user?.id]);

  // Listen for inbox open event to clear notifications
  useEffect(() => {
    const handleClearReplyNotification = () => {
      console.log('[RecruiterNotificationCenter] Clearing notification');
      setHasNotification(false);
      setUnreadCount(0);

      window.dispatchEvent(
        new CustomEvent('recruiterReplyNotificationUpdate', {
          detail: {
            hasNotification: false,
            unreadCount: 0,
          },
        })
      );
    };

    window.addEventListener('clearRecruiterReplyNotification', handleClearReplyNotification);
    return () => {
      window.removeEventListener('clearRecruiterReplyNotification', handleClearReplyNotification);
    };
  }, []);

  // This component doesn't render anything, just manages notifications
  return null;
}
