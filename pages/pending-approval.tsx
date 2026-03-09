import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { motion } from "framer-motion";
import { Clock, LogOut } from "lucide-react";
import { api } from "@/utils/apiClient";
import Image from "next/image";
import { io as ioClient, type Socket } from "socket.io-client";

export default function PendingApprovalPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem("velric_user");
    if (!raw) {
      router.replace("/login");
      return;
    }
    try {
      setUser(JSON.parse(raw));
    } catch {
      router.replace("/login");
    }
  }, [router]);

  const handleApproved = useCallback((userData: any) => {
    const updatedUser = { ...user, ...userData, company_approval_status: "approved" };
    localStorage.setItem("velric_user", JSON.stringify(updatedUser));
    setStatus("approved");
    router.replace("/recruiter-dashboard");
  }, [user, router]);

  const handleRejected = useCallback((userData: any) => {
    const updatedUser = { ...user, ...userData, company_approval_status: "rejected" };
    localStorage.setItem("velric_user", JSON.stringify(updatedUser));
    setStatus("rejected");
  }, [user]);

  // Real-time: connect to Socket.IO and listen for approval events
  useEffect(() => {
    if (!user?.id) return;
    let mounted = true;

    const initSocket = async () => {
      try {
        await fetch("/api/socket");
        const socket = ioClient({ transports: ["websocket", "polling"] });
        socketRef.current = socket;

        socket.on("connect", () => {
          socket.emit("join-user", { userId: user.id });
        });

        socket.on("approval-status-changed", (data: { status: string; companyName?: string; role?: string }) => {
          if (!mounted) return;
          if (data.status === "approved") {
            handleApproved({ company: data.companyName, company_role: data.role });
          } else if (data.status === "rejected") {
            handleRejected({});
          }
        });
      } catch (err) {
        console.error("[PendingApproval] Socket init failed, using polling fallback:", err);
      }
    };

    initSocket();
    return () => {
      mounted = false;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [user?.id, handleApproved, handleRejected]);

  // Polling fallback: check every 10s in case Socket.IO isn't available
  useEffect(() => {
    if (!user?.id) return;
    const interval = setInterval(async () => {
      try {
        const res = await api.get("/api/user");
        const u = res?.data?.user;
        if (u?.company_approval_status === "approved") {
          handleApproved(u);
        } else if (u?.company_approval_status === "rejected") {
          handleRejected(u);
        }
      } catch {}
    }, 10000);
    return () => clearInterval(interval);
  }, [user?.id, handleApproved, handleRejected]);

  const handleLogout = () => {
    localStorage.removeItem("velric_user");
    localStorage.removeItem("velric_token");
    localStorage.removeItem("velric_refresh_token");
    router.replace("/login");
  };

  return (
    <>
      <Head>
        <title>Pending Approval | Velric</title>
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <div className="min-h-screen flex items-center justify-center bg-[#0D0D0D] px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center"
        >
          <div className="mb-8">
            <Image src="/assets/logo.png" alt="Velric" width={60} height={60} className="mx-auto mb-6" />
          </div>

          <div className="p-8 rounded-2xl border border-[#6A0DAD]/30 bg-[#1C1C1E]">
            {status === "rejected" ? (
              <>
                <div className="mx-auto w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center mb-6">
                  <LogOut className="w-8 h-8 text-red-400" />
                </div>
                <h1 className="text-2xl font-bold text-white mb-3">Request Rejected</h1>
                <p className="text-gray-400 text-sm leading-relaxed mb-6">
                  Your request to join the company has been declined by the company admin. Please contact them if you believe this was a mistake.
                </p>
              </>
            ) : (
              <>
                <div className="mx-auto w-16 h-16 rounded-full bg-yellow-500/20 flex items-center justify-center mb-6">
                  <Clock className="w-8 h-8 text-yellow-400" />
                </div>
                <h1 className="text-2xl font-bold text-white mb-3">Approval Pending</h1>
                <p className="text-gray-400 text-sm leading-relaxed mb-6">
                  Your request to join the company has been submitted. The company admin will review and approve your access.
                </p>
                <p className="text-gray-500 text-xs mb-6">
                  This page will automatically update once your request is approved.
                </p>
                <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20 mb-6">
                  <p className="text-blue-300 text-xs">
                    If this is taking too long, please reach out to your company admin to approve your request.
                  </p>
                </div>
              </>
            )}

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors text-sm"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </motion.div>
      </div>
    </>
  );
}
