import { useEffect, useState } from 'react';
import { api } from '@/utils/apiClient';

interface MessageNotification {
  hasNotification: boolean;
  unreadCount: number;
}

/**
 * MessageNotificationCenter - Polls for unread candidate messages
 * and dispatches notification events for UI components to consume.
 * 
 * Similar to GradingStatusNotificationCenter but for inbox messages.
 * Dispatches custom event 'messageNotificationUpdate' that contains:
 * - hasNotification: boolean (true if there are unread messages)
 * - unreadCount: number (count of unread messages)
 */
export function MessageNotificationCenter() {
  const [hasNotification, setHasNotification] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const checkMessageStatus = async () => {
      try {
        const data = await api.get('/api/candidate/inbox-messages');

        console.log('[MessageNotificationCenter] API Response:', data);

        if (data.success) {
          const unreadCount = data.data?.unreadCount || data.unreadCount || 0;
          const hasNotification = unreadCount > 0;

          setHasNotification(hasNotification);
          setUnreadCount(unreadCount);

          console.log('[MessageNotificationCenter] Dispatching event:', {
            hasNotification,
            unreadCount,
            rawData: data,
          });

          // Dispatch event for other components to consume
          window.dispatchEvent(
            new CustomEvent('messageNotificationUpdate', {
              detail: {
                hasNotification,
                unreadCount,
              },
            })
          );
        }
      } catch (error) {
        console.error('[MessageNotificationCenter] Error checking message status:', error);
      }
    };

    // Check immediately on mount
    checkMessageStatus();

    // Set up interval to check every 10 seconds
    const interval = setInterval(checkMessageStatus, 10000);

    // Cleanup interval on unmount
    return () => {
      clearInterval(interval);
    };
  }, []);

  // Listen for inbox open event to clear notifications
  useEffect(() => {
    const handleClearMessageNotification = () => {
      console.log('[MessageNotificationCenter] Clearing notification');
      setHasNotification(false);
      setUnreadCount(0);

      window.dispatchEvent(
        new CustomEvent('messageNotificationUpdate', {
          detail: {
            hasNotification: false,
            unreadCount: 0,
          },
        })
      );
    };

    window.addEventListener('clearMessageNotification', handleClearMessageNotification);

    return () => {
      window.removeEventListener('clearMessageNotification', handleClearMessageNotification);
    };
  }, []);

  // This component doesn't render anything, it's just a notification dispatcher
  return null;
}

export default MessageNotificationCenter;
