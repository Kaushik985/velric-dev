import { useEffect, useRef, useState, useCallback } from "react";
import { io as ioClient, type Socket } from "socket.io-client";

interface TypingUser {
  userId: string;
  userName: string;
}

interface OnlineUser {
  userId: string;
  userName: string;
  companyCode: string;
}

interface UseCompanySocketOptions {
  userId: string;
  userName: string;
  companyCode: string | null;
  onNewMessage?: (msg: any) => void;
}

export function useCompanySocket({
  userId,
  userName,
  companyCode,
  onNewMessage,
}: UseCompanySocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const onNewMessageRef = useRef(onNewMessage);
  const typingTimeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );
  const emitTypingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  useEffect(() => {
    onNewMessageRef.current = onNewMessage;
  }, [onNewMessage]);

  useEffect(() => {
    if (!companyCode) return;

    let mounted = true;

    const initSocket = async () => {
      try {
        await fetch("/api/socket");

        const socket = ioClient({
          transports: ["websocket", "polling"],
        });

        socketRef.current = socket;

        socket.on("connect", () => {
          if (mounted) setConnected(true);
          socket.emit("join-company", { userId, userName, companyCode });
        });

        socket.on("disconnect", () => {
          if (mounted) {
            setConnected(false);
            setTypingUsers([]);
          }
        });

        socket.on("new-message", (msg: any) => {
          onNewMessageRef.current?.(msg);
        });

        socket.on("user-typing", (data: TypingUser) => {
          if (data.userId === userId) return;
          if (!mounted) return;

          setTypingUsers((prev) => {
            const filtered = prev.filter((u) => u.userId !== data.userId);
            return [...filtered, data];
          });

          if (typingTimeoutsRef.current.has(data.userId)) {
            clearTimeout(typingTimeoutsRef.current.get(data.userId));
          }
          typingTimeoutsRef.current.set(
            data.userId,
            setTimeout(() => {
              if (mounted) {
                setTypingUsers((prev) =>
                  prev.filter((u) => u.userId !== data.userId)
                );
              }
              typingTimeoutsRef.current.delete(data.userId);
            }, 3500)
          );
        });

        socket.on("user-stop-typing", (data: { userId: string }) => {
          if (mounted) {
            setTypingUsers((prev) =>
              prev.filter((u) => u.userId !== data.userId)
            );
          }
          if (typingTimeoutsRef.current.has(data.userId)) {
            clearTimeout(typingTimeoutsRef.current.get(data.userId));
            typingTimeoutsRef.current.delete(data.userId);
          }
        });

        socket.on("online-users", (users: OnlineUser[]) => {
          if (mounted) setOnlineUsers(users);
        });
      } catch (err) {
        console.error("[useCompanySocket] Init failed, using REST fallback:", err);
      }
    };

    initSocket();

    return () => {
      mounted = false;
      typingTimeoutsRef.current.forEach((t) => clearTimeout(t));
      typingTimeoutsRef.current.clear();
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [userId, userName, companyCode]);

  const emitMessage = useCallback((message: any) => {
    socketRef.current?.emit("new-message", message);
  }, []);

  const emitTyping = useCallback(() => {
    socketRef.current?.emit("typing");
    if (emitTypingTimeoutRef.current)
      clearTimeout(emitTypingTimeoutRef.current);
    emitTypingTimeoutRef.current = setTimeout(() => {
      socketRef.current?.emit("stop-typing");
    }, 2500);
  }, []);

  const emitStopTyping = useCallback(() => {
    socketRef.current?.emit("stop-typing");
    if (emitTypingTimeoutRef.current)
      clearTimeout(emitTypingTimeoutRef.current);
  }, []);

  return {
    connected,
    typingUsers,
    onlineUsers,
    emitMessage,
    emitTyping,
    emitStopTyping,
  };
}
