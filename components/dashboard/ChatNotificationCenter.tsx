import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/router";
import { api } from "@/utils/apiClient";
import { useCompanySocket } from "@/hooks/useCompanySocket";

function broadcastUnread(count: number) {
  window.dispatchEvent(
    new CustomEvent("companyChatUnreadUpdate", { detail: { unreadCount: count } })
  );
}

/**
 * ChatNotificationCenter — connects to Socket.IO and tracks unread
 * company-chat messages in real time, dispatching `companyChatUnreadUpdate`
 * events for the sidebar / topbar badges.
 *
 * The unread count is derived from `company_chat_read_status.last_read_at`
 * in the database, so it survives logout / login cycles.
 */
export function ChatNotificationCenter() {
  const [user, setUser] = useState<any>(null);
  const [companyCode, setCompanyCode] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const router = useRouter();

  const isChatPage = router.pathname === "/recruiter/messaging";
  const isChatPageRef = useRef(isChatPage);
  const userIdRef = useRef<string>("");

  useEffect(() => {
    isChatPageRef.current = isChatPage;
  }, [isChatPage]);

  useEffect(() => {
    const userData = localStorage.getItem("velric_user");
    if (userData) {
      try {
        const parsed = JSON.parse(userData);
        setUser(parsed);
        userIdRef.current = parsed?.id || "";
      } catch {}
    }
  }, []);

  // One-time initial fetch: get unread count + companyCode for socket connection.
  // The API reads last_read_at from the DB so it works even after re-login.
  useEffect(() => {
    const isRecruiterRoute = router.pathname.includes("/recruiter");
    const isRecruiterUser = user?.is_recruiter === true;
    if (!isRecruiterRoute && !isRecruiterUser) return;
    if (!user?.id) return;

    const fetchInitial = async () => {
      try {
        const data: any = await api.get(
          `/api/recruiter/company-chat-unread?userId=${user.id}`
        );

        if (data.success) {
          if (data.companyCode) setCompanyCode(data.companyCode);

          if (!isChatPageRef.current && data.count > 0) {
            setUnreadCount(data.count);
            broadcastUnread(data.count);
          }
        }
      } catch (err) {
        console.error("[ChatNotificationCenter] Initial fetch error:", err);
      }
    };

    fetchInitial();
  }, [user?.id]);

  // Socket message handler — increment unread when not on chat page
  const handleSocketMessage = useCallback((msg: any) => {
    if (isChatPageRef.current) return;
    if (msg.sender_id === userIdRef.current) return;

    setUnreadCount((prev) => {
      const next = prev + 1;
      broadcastUnread(next);
      return next;
    });
  }, []);

  useCompanySocket({
    userId: user?.id || "",
    userName: user?.name || "",
    companyCode,
    onNewMessage: handleSocketMessage,
  });

  // Listen for "mark as read" from CompanyMessaging (already persists to DB)
  useEffect(() => {
    const handleClear = () => {
      setUnreadCount(0);
      broadcastUnread(0);
    };

    window.addEventListener("clearCompanyChatUnread", handleClear);
    return () => window.removeEventListener("clearCompanyChatUnread", handleClear);
  }, []);

  // When navigating to the chat page, clear badge + persist read timestamp
  useEffect(() => {
    if (isChatPage && unreadCount > 0) {
      setUnreadCount(0);
      broadcastUnread(0);

      // Persist "now" as last read so DB is up-to-date even if
      // CompanyMessaging hasn't mounted yet
      api.post("/api/recruiter/mark-chat-read", {
        timestamp: new Date().toISOString(),
      }).catch(() => {});
    }
  }, [isChatPage]);

  return null;
}
