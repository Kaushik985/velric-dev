import { useState, useEffect, useCallback, useRef } from "react";
import { Check, X, UserPlus, RefreshCw, Users, ShieldCheck, Briefcase, Eye, Crown, Lock, Pencil } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/utils/apiClient";
import { usePermissions } from "@/hooks/usePermissions";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../ui/table";
import { Badge } from "../ui/badge";
import { io as ioClient, type Socket } from "socket.io-client";

type CompanyMember = {
  id: string;
  name: string;
  email: string;
  created_at: string;
  profile_image: string | null;
  company_approval_status: string | null;
  company_role: string | null;
};

const ROLES = [
  { value: "creator", label: "Owner", icon: Crown, description: "Full access — can manage company settings, team members, and all operations" },
  { value: "recruiter", label: "Recruiter", icon: Briefcase, description: "Can post jobs, review candidates, and manage interviews" },
  { value: "manager", label: "Hiring Manager", icon: ShieldCheck, description: "Can review candidates and provide feedback on hiring decisions" },
  { value: "viewer", label: "Viewer", icon: Eye, description: "Can view candidates and reports but cannot take actions" },
] as const;

const statusConfig: Record<string, { label: string; className: string }> = {
  pending: { label: "Pending", className: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
  approved: { label: "Active", className: "bg-green-500/20 text-green-400 border-green-500/30" },
  rejected: { label: "Rejected", className: "bg-red-500/20 text-red-400 border-red-500/30" },
};

const roleLabels: Record<string, string> = {
  creator: "Owner",
  recruiter: "Recruiter",
  manager: "Hiring Manager",
  viewer: "Viewer",
};

interface PendingApprovalsProps {
  creatorUserId?: string;
}

export default function PendingApprovals({ creatorUserId }: PendingApprovalsProps) {
  const [members, setMembers] = useState<CompanyMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const { can } = usePermissions();
  const socketRef = useRef<Socket | null>(null);

  // Role selection modal state (approve)
  const [approveTarget, setApproveTarget] = useState<CompanyMember | null>(null);
  const [selectedRole, setSelectedRole] = useState<string>("recruiter");

  // Edit role modal state
  const [editTarget, setEditTarget] = useState<CompanyMember | null>(null);
  const [editRole, setEditRole] = useState<string>("");

  const fetchMembers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/recruiter/pending-approvals");
      if (res.success) {
        setMembers(res.data?.companyMembers || []);
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  // Single initial fetch — all subsequent updates come via Socket.IO or local state
  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  // Real-time: listen for new join requests via Socket.IO (no re-fetch, just add to state)
  useEffect(() => {
    if (!creatorUserId) return;
    let mounted = true;

    const initSocket = async () => {
      try {
        await fetch("/api/socket");
        const socket = ioClient({ transports: ["websocket", "polling"] });
        socketRef.current = socket;

        socket.on("connect", () => {
          socket.emit("join-user", { userId: creatorUserId });
        });

        socket.on("new-join-request", (data: { userId: string; name: string; email: string }) => {
          if (!mounted) return;
          setMembers((prev) => {
            if (prev.some((m) => m.id === data.userId)) return prev;
            return [
              {
                id: data.userId,
                name: data.name || "Unnamed",
                email: data.email || "",
                created_at: new Date().toISOString(),
                profile_image: null,
                company_approval_status: "pending",
                company_role: null,
              },
              ...prev,
            ];
          });
        });
      } catch {
        // Socket.IO unavailable — initial fetch already loaded data
      }
    };

    initSocket();
    return () => {
      mounted = false;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [creatorUserId]);

  const handleApproveWithRole = async () => {
    if (!approveTarget) return;
    setActionLoading(approveTarget.id);
    try {
      const res = await api.post("/api/recruiter/pending-approvals", {
        userId: approveTarget.id,
        action: "approve",
        role: selectedRole,
      });
      if (res.success) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === approveTarget.id
              ? { ...m, company_approval_status: "approved", company_role: selectedRole }
              : m
          )
        );
      }
    } catch {
      // silently fail
    } finally {
      setActionLoading(null);
      setApproveTarget(null);
      setSelectedRole("recruiter");
    }
  };

  const handleReject = async (userId: string) => {
    setActionLoading(userId);
    try {
      const res = await api.post("/api/recruiter/pending-approvals", { userId, action: "reject" });
      if (res.success) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === userId ? { ...m, company_approval_status: "rejected" } : m
          )
        );
      }
    } catch {
      // silently fail
    } finally {
      setActionLoading(null);
    }
  };

  const handleEditRole = async () => {
    if (!editTarget || !editRole) return;
    setActionLoading(editTarget.id);
    try {
      const res = await api.post("/api/recruiter/pending-approvals", {
        userId: editTarget.id,
        action: "update-role",
        role: editRole,
      });
      if (res.success) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === editTarget.id ? { ...m, company_role: editRole } : m
          )
        );
      }
    } catch {
      // silently fail
    } finally {
      setActionLoading(null);
      setEditTarget(null);
      setEditRole("");
    }
  };

  if (loading) {
    return (
      <Card className="bg-[#1C1C1E] border border-[#6A0DAD]/20 mb-6">
        <CardContent className="py-8">
          <div className="flex items-center justify-center gap-2 text-gray-400 text-sm">
            <RefreshCw className="w-4 h-4 animate-spin" />
            Loading team members...
          </div>
        </CardContent>
      </Card>
    );
  }

  if (members.length === 0) return null;

  const pendingCount = members.filter((m) => m.company_approval_status === "pending").length;

  return (
    <>
      <Card className={`bg-[#1C1C1E] border ${pendingCount > 0 ? "border-yellow-500/30" : "border-[#6A0DAD]/20"} mb-6`}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${pendingCount > 0 ? "bg-yellow-500/20" : "bg-[#6A0DAD]/20"}`}>
                {pendingCount > 0 ? (
                  <UserPlus className="w-5 h-5 text-yellow-400" />
                ) : (
                  <Users className="w-5 h-5 text-[#9333EA]" />
                )}
              </div>
              <div>
                <CardTitle className="text-white text-lg">Company Recruiters</CardTitle>
                <CardDescription className="text-gray-400 text-sm">
                  {members.length} recruiter{members.length !== 1 ? "s" : ""} in your company
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {pendingCount > 0 && (
                <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
                  {pendingCount} Pending
                </Badge>
              )}
              <Badge className="bg-[#6A0DAD]/20 text-[#9333EA] border-[#6A0DAD]/30">
                {members.filter((m) => m.company_approval_status === "approved").length} Active
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-[#2A2A2E] overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-[#2A2A2E] hover:bg-transparent">
                  <TableHead className="text-gray-400 text-xs font-medium">Name</TableHead>
                  <TableHead className="text-gray-400 text-xs font-medium">Email</TableHead>
                  <TableHead className="text-gray-400 text-xs font-medium">Joined</TableHead>
                  <TableHead className="text-gray-400 text-xs font-medium">Role</TableHead>
                  <TableHead className="text-gray-400 text-xs font-medium">Status</TableHead>
                  <TableHead className="text-gray-400 text-xs font-medium text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => {
                  const status = member.company_approval_status || "pending";
                  const config = statusConfig[status] || statusConfig.pending;
                  const isPending = status === "pending";

                  return (
                    <TableRow key={member.id} className="border-b border-[#2A2A2E]">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {member.profile_image ? (
                            <img
                              src={member.profile_image}
                              alt={member.name}
                              className="w-8 h-8 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#6A0DAD]/30 flex items-center justify-center text-xs text-white font-medium">
                              {member.name?.charAt(0)?.toUpperCase() || "?"}
                            </div>
                          )}
                          <span className="text-white text-sm font-medium">{member.name || "Unnamed"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-gray-400 text-sm">{member.email}</TableCell>
                      <TableCell className="text-gray-400 text-sm">
                        {new Date(member.created_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell>
                        <span className="text-gray-300 text-sm">
                          {member.company_role ? (roleLabels[member.company_role] || member.company_role) : "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge className={config.className}>{config.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {isPending ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => { if (can("teamManagement", "assignRoles")) { setApproveTarget(member); setSelectedRole("recruiter"); } }}
                              disabled={!can("teamManagement", "assignRoles") || actionLoading === member.id}
                              title={!can("teamManagement", "assignRoles") ? "You don't have permission to assign roles" : ""}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                can("teamManagement", "assignRoles")
                                  ? "bg-green-500/20 text-green-400 hover:bg-green-500/30 disabled:opacity-50"
                                  : "bg-gray-600/20 text-gray-400 cursor-not-allowed opacity-60"
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              onClick={() => { if (can("teamManagement", "assignRoles")) { handleReject(member.id); } }}
                              disabled={!can("teamManagement", "assignRoles") || actionLoading === member.id}
                              title={!can("teamManagement", "assignRoles") ? "You don't have permission to manage team members" : ""}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                can("teamManagement", "assignRoles")
                                  ? "bg-red-500/20 text-red-400 hover:bg-red-500/30 disabled:opacity-50"
                                  : "bg-gray-600/20 text-gray-400 cursor-not-allowed opacity-60"
                              }`}
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        ) : status === "approved" ? (
                          <button
                            onClick={() => {
                              if (can("teamManagement", "assignRoles")) {
                                setEditTarget(member);
                                setEditRole(member.company_role || "recruiter");
                              }
                            }}
                            disabled={!can("teamManagement", "assignRoles") || actionLoading === member.id}
                            title={!can("teamManagement", "assignRoles") ? "You don't have permission to edit roles" : "Edit role"}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                              can("teamManagement", "assignRoles")
                                ? "bg-[#6A0DAD]/20 text-[#9333EA] hover:bg-[#6A0DAD]/30 disabled:opacity-50"
                                : "bg-gray-600/20 text-gray-400 cursor-not-allowed opacity-60"
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit Role
                          </button>
                        ) : (
                          <span className="text-gray-500 text-xs">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Role Selection Modal (Approve) */}
      <AnimatePresence>
        {approveTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
            onClick={() => { setApproveTarget(null); setSelectedRole("recruiter"); }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              className="bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-2xl w-full max-w-md p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-xl font-semibold text-white mb-1">Assign Role</h2>
              <p className="text-gray-400 text-sm mb-5">
                Select a role for <span className="text-white font-medium">{approveTarget.name || approveTarget.email}</span>
              </p>

              <div className="space-y-3 mb-6">
                {ROLES.map(({ value, label, icon: Icon, description }) => (
                  <button
                    key={value}
                    onClick={() => setSelectedRole(value)}
                    className={`w-full flex items-start gap-3 p-4 rounded-xl border transition-all text-left ${
                      selectedRole === value
                        ? "border-[#9333EA] bg-[#9333EA]/10"
                        : "border-[#2A2A2E] bg-[#2A2A2E]/30 hover:border-[#6A0DAD]/50"
                    }`}
                  >
                    <div className={`p-2 rounded-lg mt-0.5 ${
                      selectedRole === value ? "bg-[#9333EA]/20" : "bg-[#2A2A2E]"
                    }`}>
                      <Icon className={`w-4 h-4 ${selectedRole === value ? "text-[#9333EA]" : "text-gray-400"}`} />
                    </div>
                    <div>
                      <p className={`text-sm font-medium ${selectedRole === value ? "text-white" : "text-gray-300"}`}>
                        {label}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">{description}</p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => { setApproveTarget(null); setSelectedRole("recruiter"); }}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-[#2A2A2E] text-gray-400 hover:text-white hover:bg-[#2A2A2E] transition-colors text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleApproveWithRole}
                  disabled={actionLoading === approveTarget.id}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-green-600 hover:bg-green-500 text-white transition-colors text-sm font-medium disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  Approve as {ROLES.find((r) => r.value === selectedRole)?.label}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Role Modal */}
      <AnimatePresence>
        {editTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
            onClick={() => { setEditTarget(null); setEditRole(""); }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              className="bg-[#1C1C1E] border border-[#6A0DAD]/30 rounded-2xl w-full max-w-md p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-xl font-semibold text-white mb-1">Edit Role</h2>
              <p className="text-gray-400 text-sm mb-5">
                Change role for <span className="text-white font-medium">{editTarget.name || editTarget.email}</span>
              </p>

              <div className="space-y-3 mb-6">
                {ROLES.map(({ value, label, icon: Icon, description }) => {
                  const isCurrent = editTarget.company_role === value && editRole !== value;
                  const isSelected = editRole === value;

                  return (
                    <button
                      key={value}
                      onClick={() => setEditRole(value)}
                      className={`w-full flex items-start gap-3 p-4 rounded-xl border transition-all text-left ${
                        isSelected
                          ? "border-[#9333EA] bg-[#9333EA]/10"
                          : "border-[#2A2A2E] bg-[#2A2A2E]/30 hover:border-[#6A0DAD]/50"
                      }`}
                    >
                      <div className={`p-2 rounded-lg mt-0.5 ${
                        isSelected ? "bg-[#9333EA]/20" : "bg-[#2A2A2E]"
                      }`}>
                        <Icon className={`w-4 h-4 ${isSelected ? "text-[#9333EA]" : "text-gray-400"}`} />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className={`text-sm font-medium ${isSelected ? "text-white" : "text-gray-300"}`}>
                            {label}
                          </p>
                          {editTarget.company_role === value && (
                            <span className="text-[10px] font-medium text-[#9333EA] bg-[#9333EA]/10 px-1.5 py-0.5 rounded">
                              current
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">{description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => { setEditTarget(null); setEditRole(""); }}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-[#2A2A2E] text-gray-400 hover:text-white hover:bg-[#2A2A2E] transition-colors text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleEditRole}
                  disabled={actionLoading === editTarget.id || editRole === editTarget.company_role}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-[#6A0DAD] hover:bg-[#7C3AED] text-white transition-colors text-sm font-medium disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <Pencil className="w-4 h-4" />
                  Update Role
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
