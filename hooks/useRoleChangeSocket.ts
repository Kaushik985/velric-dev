import { useEffect, useRef } from "react";
import { io as ioClient, type Socket } from "socket.io-client";
import { useAuth } from "@/hooks/useAuth";

/**
 * Listens for real-time role changes via Socket.IO.
 * When the company creator updates a recruiter's role, this hook
 * receives the event and syncs the new role into Redux + localStorage.
 */
export function useRoleChangeSocket() {
  const { user, updateUser } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let mounted = true;

    const init = async () => {
      try {
        await fetch("/api/socket");
        const socket = ioClient({ transports: ["websocket", "polling"] });
        socketRef.current = socket;

        socket.on("connect", () => {
          socket.emit("join-user", { userId });
        });

        socket.on("role-changed", (data: { company_role: string }) => {
          if (!mounted || !data?.company_role) return;
          updateUser({ company_role: data.company_role } as any);
          window.dispatchEvent(
            new CustomEvent("velric-role-changed", { detail: data })
          );
        });
      } catch {
        // Socket unavailable — role will sync on next page load via /api/user
      }
    };

    init();

    return () => {
      mounted = false;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [userId, updateUser]);
}
