import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  MessageSquare,
  Loader2,
  Users,
  X,
  Hash,
  Wifi,
  WifiOff,
  Circle,
} from "lucide-react";
import { api } from "@/utils/apiClient";
import { usePermissions } from "@/hooks/usePermissions";
import { useCompanySocket } from "@/hooks/useCompanySocket";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface CompanyMember {
  id: string;
  name: string;
  email: string;
  profile_image?: string;
}

interface Message {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_email: string;
  message: string;
  created_at: string;
}

interface CompanyMessagingProps {
  userId: string;
  userName: string;
}

/* ------------------------------------------------------------------ */
/*  Read / Unread helpers                                              */
/* ------------------------------------------------------------------ */

const STORAGE_KEY_PREFIX = "velric_chat_last_read_";

function getLastReadAt(userId: string): string | null {
  try {
    return localStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`);
  } catch {
    return null;
  }
}

function setLastReadAt(userId: string, isoTimestamp: string) {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${userId}`, isoTimestamp);
  } catch {}
}

// Debounced DB persist — batches rapid-fire calls (e.g. multiple socket
// messages arriving while the chat is open) into a single API call.
let _persistTimer: ReturnType<typeof setTimeout> | null = null;
let _pendingTimestamp: string | null = null;

function persistReadTimestampToDB(timestamp: string) {
  _pendingTimestamp = timestamp;
  if (_persistTimer) clearTimeout(_persistTimer);
  _persistTimer = setTimeout(() => {
    if (_pendingTimestamp) {
      api.post("/api/recruiter/mark-chat-read", { timestamp: _pendingTimestamp }).catch(() => {});
      _pendingTimestamp = null;
    }
  }, 1000);
}

function markChatAsRead(userId: string, messages: Message[]) {
  if (messages.length === 0) return;
  const latest = messages[messages.length - 1].created_at;
  setLastReadAt(userId, latest);
  window.dispatchEvent(new Event("clearCompanyChatUnread"));
  persistReadTimestampToDB(latest);
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const AVATAR_COLORS = [
  "from-violet-500 to-purple-600",
  "from-blue-500 to-cyan-500",
  "from-emerald-500 to-teal-500",
  "from-amber-500 to-orange-500",
  "from-pink-500 to-rose-500",
  "from-indigo-500 to-blue-600",
  "from-teal-400 to-green-500",
  "from-fuchsia-500 to-pink-500",
];

function getAvatarColor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDateLabel(dateStr: string) {
  const d = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function showDateSeparator(msgs: Message[], idx: number): boolean {
  if (idx === 0) return true;
  return (
    new Date(msgs[idx - 1].created_at).toDateString() !==
    new Date(msgs[idx].created_at).toDateString()
  );
}

function isConsecutive(msgs: Message[], idx: number): boolean {
  if (idx === 0) return false;
  const prev = msgs[idx - 1];
  const curr = msgs[idx];
  if (prev.sender_id !== curr.sender_id) return false;
  return new Date(curr.created_at).getTime() - new Date(prev.created_at).getTime() < 120_000;
}

function isLastInGroup(msgs: Message[], idx: number): boolean {
  if (idx === msgs.length - 1) return true;
  return !isConsecutive(msgs, idx + 1) || msgs[idx + 1].sender_id !== msgs[idx].sender_id;
}

/* ------------------------------------------------------------------ */
/*  Typing Indicator                                                   */
/* ------------------------------------------------------------------ */

function TypingBubble({ names }: { names: string[] }) {
  const label =
    names.length === 1
      ? `${names[0]} is typing`
      : names.length === 2
        ? `${names[0]} and ${names[1]} are typing`
        : `${names[0]} and ${names.length - 1} others are typing`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 6 }}
      className="flex items-end gap-2 mt-2"
    >
      <div className="w-7 h-7 rounded-full bg-[#27272A] flex items-center justify-center flex-shrink-0">
        <span className="text-[9px] font-bold text-gray-400">
          {names[0]?.charAt(0)?.toUpperCase()}
        </span>
      </div>
      <div>
        <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-[#18181B] border border-[#27272A]">
          <div className="flex gap-[3px] items-center h-4">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="w-[5px] h-[5px] rounded-full bg-gray-400"
                animate={{ y: [0, -3, 0] }}
                transition={{
                  duration: 0.55,
                  repeat: Infinity,
                  delay: i * 0.15,
                  ease: "easeInOut",
                }}
              />
            ))}
          </div>
        </div>
        <p className="text-[10px] text-gray-600 mt-0.5 ml-1">{label}</p>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Avatar                                                             */
/* ------------------------------------------------------------------ */

function Avatar({
  member,
  name,
  id,
  size = "sm",
  online,
}: {
  member?: CompanyMember | null;
  name: string;
  id: string;
  size?: "sm" | "md";
  online?: boolean;
}) {
  const dim = size === "md" ? "w-9 h-9" : "w-7 h-7";
  const textSize = size === "md" ? "text-xs" : "text-[10px]";

  return (
    <div className="relative flex-shrink-0">
      {member?.profile_image ? (
        <img
          src={member.profile_image}
          alt=""
          className={`${dim} rounded-full object-cover`}
        />
      ) : (
        <div
          className={`${dim} rounded-full bg-gradient-to-br ${getAvatarColor(id)} flex items-center justify-center ${textSize} font-bold text-white`}
        >
          {getInitials(name)}
        </div>
      )}
      {online !== undefined && (
        <span
          className={`absolute -bottom-[1px] -right-[1px] w-2.5 h-2.5 rounded-full border-2 border-[#09090B] ${
            online ? "bg-green-400" : "bg-gray-600"
          }`}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export default function CompanyMessaging({ userId, userName }: CompanyMessagingProps) {
  const [members, setMembers] = useState<CompanyMember[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [companyCode, setCompanyCode] = useState<string | null>(null);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [unreadDividerTimestamp, setUnreadDividerTimestamp] = useState<string | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { can } = usePermissions();

  const canSendMessage = can("messaging", "send");

  /* --- Socket ---------------------------------------------------- */

  const handleSocketMessage = useCallback(
    (msg: Message) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        const next = [...prev, msg];
        // Mark as read immediately since the user has the chat open
        markChatAsRead(userId, next);
        return next;
      });
    },
    [userId]
  );

  const {
    connected,
    typingUsers,
    onlineUsers,
    emitMessage,
    emitTyping,
    emitStopTyping,
  } = useCompanySocket({
    userId,
    userName,
    companyCode,
    onNewMessage: handleSocketMessage,
  });

  const onlineUserIds = new Set(onlineUsers.map((u) => u.userId));

  /* --- Data Fetching --------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      try {
        const [membersRes, messagesRes]: any[] = await Promise.all([
          api.get(`/api/recruiter/company-members?recruiterId=${userId}`),
          api.get(`/api/recruiter/company-messages?userId=${userId}&limit=100`),
        ]);

        if (cancelled) return;

        if (membersRes.success) {
          setMembers(membersRes.members || []);
          if (membersRes.companyCode) setCompanyCode(membersRes.companyCode);
        }
        if (messagesRes.success) {
          const msgs: Message[] = messagesRes.messages || [];
          setMessages(msgs);
          if (messagesRes.companyCode) setCompanyCode(messagesRes.companyCode);

          if (!initialLoadDone) {
            // Capture the divider position before marking as read
            const savedLastRead = getLastReadAt(userId);
            if (savedLastRead && msgs.length > 0) {
              const hasUnread = msgs.some(
                (m: Message) =>
                  m.sender_id !== userId &&
                  new Date(m.created_at).getTime() > new Date(savedLastRead).getTime()
              );
              if (hasUnread) setUnreadDividerTimestamp(savedLastRead);
            }

            // Mark everything as read now that the user is viewing the chat
            markChatAsRead(userId, msgs);

            setInitialLoadDone(true);
            setTimeout(() => {
              messagesContainerRef.current?.scrollTo(
                0,
                messagesContainerRef.current.scrollHeight
              );
            }, 80);
          }
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchData();
  }, []);

  /* --- Auto-scroll on new messages ------------------------------- */

  useEffect(() => {
    if (!initialLoadDone) return;
    const el = messagesContainerRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (isNearBottom) {
      setTimeout(() => el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }), 30);
    }
  }, [messages.length, initialLoadDone]);

  /* --- Send Message ---------------------------------------------- */

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || sendingMessage || !canSendMessage) return;

    emitStopTyping();
    setSendingMessage(true);

    try {
      const response: any = await api.post("/api/recruiter/send-company-message", {
        senderId: userId,
        message: newMessage,
      });

      if (response.success) {
        setMessages((prev) => {
          const next = [...prev, response.message];
          markChatAsRead(userId, next);
          return next;
        });
        emitMessage(response.message);
        setNewMessage("");
      } else {
        console.error("Error sending message:", response.error);
      }
    } catch (error) {
      console.error("Error sending message:", error);
    } finally {
      setSendingMessage(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    if (e.target.value.trim()) {
      emitTyping();
    } else {
      emitStopTyping();
    }
  };

  /* --- Member lookup --------------------------------------------- */

  const membersMap = members.reduce<Record<string, CompanyMember>>((acc, m) => {
    acc[m.id] = m;
    return acc;
  }, {});

  const onlineMemberCount = members.filter((m) => onlineUserIds.has(m.id)).length + (onlineUserIds.has(userId) ? 1 : 0);

  /* --- Loading --------------------------------------------------- */

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-[#09090B]">
        <div className="text-center">
          <div className="relative w-14 h-14 mx-auto mb-4">
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#7C3AED]/20 to-[#6D28D9]/10" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#7C3AED]" />
            </div>
          </div>
          <p className="text-[#71717A] text-sm">Loading messages...</p>
        </div>
      </div>
    );
  }

  /* --- Render ---------------------------------------------------- */

  return (
    <div className="w-full h-full overflow-hidden flex flex-col bg-[#09090B] rounded-xl border border-[#1E1E22]">
      {/* ───────────── Header ───────────── */}
      <div className="flex-shrink-0 px-5 py-3.5 border-b border-[#1E1E22] bg-[#0F0F12]">
        <div className="flex items-center justify-between">
          {/* Left */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#6D28D9] flex items-center justify-center shadow-lg shadow-purple-500/15">
              <Hash className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold text-white leading-tight">
                  Company Chat
                </h2>
                {connected ? (
                  <span className="flex items-center gap-1 text-[10px] text-green-400/80 bg-green-400/10 px-1.5 py-0.5 rounded-full font-medium">
                    <Wifi className="w-2.5 h-2.5" /> Live
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[10px] text-yellow-400/80 bg-yellow-400/10 px-1.5 py-0.5 rounded-full font-medium">
                    <WifiOff className="w-2.5 h-2.5" /> Polling
                  </span>
                )}
              </div>
              <p className="text-xs text-[#52525B] mt-0.5">
                {members.length + 1} members
                {connected && onlineMemberCount > 0 && (
                  <span className="text-green-400/70"> &middot; {onlineMemberCount} online</span>
                )}
              </p>
            </div>
          </div>

          {/* Right — members button */}
          <button
            onClick={() => setShowMembers(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#27272A] bg-[#18181B] hover:bg-[#1F1F23] transition-colors"
          >
            <div className="flex -space-x-1.5">
              {members.slice(0, 3).map((m) => (
                <div
                  key={m.id}
                  className="w-6 h-6 rounded-full border-[1.5px] border-[#0F0F12] overflow-hidden"
                >
                  {m.profile_image ? (
                    <img src={m.profile_image} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${getAvatarColor(m.id)} flex items-center justify-center text-[7px] font-bold text-white`}
                    >
                      {m.name?.charAt(0)?.toUpperCase()}
                    </div>
                  )}
                </div>
              ))}
              {members.length > 3 && (
                <div className="w-6 h-6 rounded-full border-[1.5px] border-[#0F0F12] bg-[#27272A] flex items-center justify-center text-[8px] font-semibold text-[#A1A1AA]">
                  +{members.length - 3}
                </div>
              )}
            </div>
            <Users className="w-4 h-4 text-[#71717A]" />
          </button>
        </div>
      </div>

      {/* ───────────── Members Modal ───────────── */}
      <AnimatePresence>
        {showMembers && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setShowMembers(false)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 8 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              className="bg-[#111113] rounded-2xl border border-[#27272A] w-full max-w-md max-h-[28rem] overflow-hidden flex flex-col shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal header */}
              <div className="p-5 border-b border-[#27272A] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">Team Members</h3>
                  <p className="text-xs text-[#52525B] mt-0.5">
                    {members.length + 1} people in this workspace
                  </p>
                </div>
                <button
                  onClick={() => setShowMembers(false)}
                  className="p-2 rounded-lg hover:bg-[#27272A] transition-colors"
                >
                  <X className="w-4 h-4 text-[#71717A]" />
                </button>
              </div>

              {/* List */}
              <div className="overflow-y-auto flex-1 py-1">
                {/* Current user first */}
                <div className="px-5 py-3 flex items-center gap-3 bg-[#7C3AED]/[0.04]">
                  <Avatar
                    name={userName}
                    id={userId}
                    size="md"
                    online={onlineUserIds.has(userId)}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-white text-sm truncate">{userName}</p>
                      <span className="text-[10px] font-medium text-[#7C3AED] bg-[#7C3AED]/10 px-1.5 py-0.5 rounded">
                        you
                      </span>
                    </div>
                  </div>
                  {onlineUserIds.has(userId) && (
                    <Circle className="w-2.5 h-2.5 fill-green-400 text-green-400" />
                  )}
                </div>

                {members.map((member) => {
                  const isOnline = onlineUserIds.has(member.id);
                  return (
                    <div
                      key={member.id}
                      className="px-5 py-3 flex items-center gap-3 hover:bg-white/[0.02] transition-colors"
                    >
                      <Avatar
                        member={member}
                        name={member.name}
                        id={member.id}
                        size="md"
                        online={isOnline}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-white text-sm truncate">{member.name}</p>
                        <p className="text-xs text-[#52525B] truncate">{member.email}</p>
                      </div>
                      {isOnline && (
                        <Circle className="w-2.5 h-2.5 fill-green-400 text-green-400" />
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ───────────── Messages ───────────── */}
      <div
        ref={messagesContainerRef}
        className="flex-1 min-h-0 overflow-y-auto"
      >
        <div className="px-5 py-4">
          {messages.length === 0 ? (
            /* Empty state */
            <div className="flex items-center justify-center min-h-[320px]">
              <div className="text-center max-w-[280px]">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#7C3AED]/10 to-transparent border border-[#7C3AED]/10 flex items-center justify-center mx-auto mb-5">
                  <MessageSquare className="w-7 h-7 text-[#7C3AED]/50" />
                </div>
                <h3 className="text-white font-medium mb-1.5">No messages yet</h3>
                <p className="text-[#52525B] text-sm leading-relaxed">
                  Start a conversation with your team. Messages are visible to all company members.
                </p>
              </div>
            </div>
          ) : (
            /* Message list */
            <div className="space-y-0">
              {messages.map((msg, idx) => {
                const isOwn = msg.sender_id === userId;
                const consecutive = isConsecutive(messages, idx);
                const lastInGroup = isLastInGroup(messages, idx);
                const showDate = showDateSeparator(messages, idx);
                const member = membersMap[msg.sender_id];

                // Show "New messages" divider before the first unread message from others
                const showUnreadDivider =
                  unreadDividerTimestamp &&
                  !isOwn &&
                  new Date(msg.created_at).getTime() > new Date(unreadDividerTimestamp).getTime() &&
                  (idx === 0 ||
                    messages[idx - 1].sender_id === userId ||
                    new Date(messages[idx - 1].created_at).getTime() <=
                      new Date(unreadDividerTimestamp).getTime());

                return (
                  <div key={msg.id}>
                    {/* Unread messages divider */}
                    {showUnreadDivider && (
                      <div className="flex items-center gap-3 py-3">
                        <div className="flex-1 h-px bg-[#7C3AED]/40" />
                        <span className="text-[11px] font-medium text-[#7C3AED] select-none whitespace-nowrap">
                          New messages
                        </span>
                        <div className="flex-1 h-px bg-[#7C3AED]/40" />
                      </div>
                    )}

                    {/* Date separator */}
                    {showDate && (
                      <div className="flex items-center gap-3 py-5 first:pt-0">
                        <div className="flex-1 h-px bg-[#1E1E22]" />
                        <span className="text-[11px] font-medium text-[#52525B] select-none">
                          {formatDateLabel(msg.created_at)}
                        </span>
                        <div className="flex-1 h-px bg-[#1E1E22]" />
                      </div>
                    )}

                    {/* Message row */}
                    <motion.div
                      initial={initialLoadDone && idx === messages.length - 1 ? { opacity: 0, y: 6 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`flex gap-2 ${isOwn ? "flex-row-reverse" : ""} ${
                        consecutive ? "mt-[2px]" : "mt-3"
                      } ${showDate && !consecutive ? "mt-0" : ""}`}
                    >
                      {/* Avatar column */}
                      <div className="w-7 flex-shrink-0">
                        {!consecutive && !isOwn && (
                          <Avatar member={member} name={msg.sender_name} id={msg.sender_id} />
                        )}
                      </div>

                      {/* Bubble column */}
                      <div className={`max-w-[70%] min-w-0 ${isOwn ? "items-end" : "items-start"} flex flex-col`}>
                        {/* Sender name */}
                        {!consecutive && !isOwn && (
                          <span className="text-[11px] font-medium text-[#71717A] mb-0.5 ml-1 truncate max-w-full">
                            {msg.sender_name}
                          </span>
                        )}

                        {/* Bubble */}
                        <div
                          className={`px-3 py-2 text-[13.5px] leading-[1.45] break-words ${
                            isOwn
                              ? `bg-[#6D28D9] text-white ${
                                  consecutive ? "rounded-2xl rounded-tr-md" : "rounded-2xl rounded-tr-md"
                                }`
                              : `bg-[#18181B] text-[#E4E4E7] border border-[#27272A] ${
                                  consecutive ? "rounded-2xl rounded-tl-md" : "rounded-2xl rounded-tl-md"
                                }`
                          }`}
                        >
                          {msg.message}
                        </div>

                        {/* Timestamp — only at last message in a group */}
                        {lastInGroup && (
                          <span
                            className={`text-[10px] text-[#3F3F46] mt-1 ${
                              isOwn ? "mr-1 self-end" : "ml-1 self-start"
                            }`}
                          >
                            {formatTime(msg.created_at)}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  </div>
                );
              })}

              {/* Typing indicator */}
              <AnimatePresence>
                {typingUsers.length > 0 && (
                  <TypingBubble names={typingUsers.map((u) => u.userName.split(" ")[0])} />
                )}
              </AnimatePresence>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* ───────────── Input ───────────── */}
      {canSendMessage ? (
        <form onSubmit={handleSendMessage} className="flex-shrink-0 px-4 py-3 border-t border-[#1E1E22] bg-[#0F0F12]">
          <div className="flex items-center gap-2 bg-[#18181B] border border-[#27272A] rounded-xl px-3 focus-within:border-[#7C3AED]/40 focus-within:ring-1 focus-within:ring-[#7C3AED]/20 transition-all">
            <input
              type="text"
              value={newMessage}
              onChange={handleInputChange}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) return;
              }}
              placeholder="Write a message..."
              disabled={sendingMessage}
              className="flex-1 bg-transparent py-2.5 text-sm text-white placeholder-[#52525B] focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={sendingMessage || !newMessage.trim()}
              className={`p-1.5 rounded-lg transition-all flex-shrink-0 ${
                newMessage.trim()
                  ? "bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-md shadow-purple-500/20"
                  : "text-[#3F3F46]"
              } disabled:opacity-40 disabled:shadow-none disabled:hover:bg-transparent`}
            >
              {sendingMessage ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex-shrink-0 px-4 py-3 border-t border-[#1E1E22] bg-[#0F0F12]">
          <div className="px-4 py-2.5 rounded-xl bg-yellow-500/5 border border-yellow-500/15 text-center">
            <p className="text-xs text-yellow-400/70">
              You don&apos;t have permission to send messages
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
