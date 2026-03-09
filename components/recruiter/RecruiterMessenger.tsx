import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Search, MessageSquare, ChevronLeft, Loader2, Plus, Clock } from "lucide-react";
import { api } from "@/utils/apiClient";

interface Message {
  id: string;
  candidate_id: string;
  recruiter_id: string;
  message: string;
  message_type: string;
  title: string;
  recruiter_name: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
  sender_type: "recruiter" | "candidate"; // We'll determine this based on recruiter_id
}

interface Conversation {
  candidate_id: string;
  candidate_name?: string;
  candidate_email?: string;
  latest_message: string;
  latest_timestamp: string;
  unread_count: number;
  messages: Message[];
}

interface RecruiterMessengerProps {
  recruiterId: string;
  onClose?: () => void;
  showSnackbar: (message: string, type: "success" | "error") => void;
  onConversationRead?: (hasUnread: boolean) => void;
}

export default function RecruiterMessenger({
  recruiterId,
  onClose,
  showSnackbar,
  onConversationRead,
}: RecruiterMessengerProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const formatMessageDateTime = (dateString: string): string => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // Check if same day
    if (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    ) {
      // Today - show only time
      return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } else if (
      date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear()
    ) {
      // Yesterday
      return "Yesterday " + date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } else {
      // Older messages - show full date and time
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
      }) + " " + date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  };

  const getMessageDateLabel = (dateString: string): string => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    ) {
      return "Today";
    } else if (
      date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear()
    ) {
      return "Yesterday";
    } else {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
      });
    }
  };

  const shouldShowDateSeparator = (currentMessage: Message, previousMessage?: Message): boolean => {
    if (!previousMessage) return true;
    return getMessageDateLabel(currentMessage.created_at) !== getMessageDateLabel(previousMessage.created_at);
  };

  // Fetch conversations
  useEffect(() => {
    fetchConversations();
  }, []);

  // Cache read conversations in localStorage
  const getReadConversations = (): Set<string> => {
    try {
      const cached = localStorage.getItem("readConversations");
      return new Set(cached ? JSON.parse(cached) : []);
    } catch {
      return new Set();
    }
  };

  const saveReadConversations = (conversationIds: Set<string>) => {
    try {
      localStorage.setItem("readConversations", JSON.stringify(Array.from(conversationIds)));
    } catch {
      console.error("Failed to save read conversations to localStorage");
    }
  };

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedConversation?.messages]);

  // Report unread status to parent
  useEffect(() => {
    if (onConversationRead) {
      const hasUnread = conversations.some((conv) => conv.unread_count > 0);
      onConversationRead(hasUnread);
    }
  }, [conversations, onConversationRead]);

  const fetchConversations = async () => {
    setIsLoading(true);
    try {
      const response = await api.get("/api/recruiter/conversations");
      if (response.success && response.data) {
        const conversationsData = response.data.conversations || [];
        const readConversations = getReadConversations();
        
        // Apply cached read state to conversations
        const updatedConversations = conversationsData.map((conv: Conversation) => {
          if (readConversations.has(conv.candidate_id)) {
            return { ...conv, unread_count: 0 };
          }
          return conv;
        });
        
        setConversations(updatedConversations);
      }
    } catch (error) {
      console.error("Error fetching conversations:", error);
      showSnackbar("Failed to load conversations", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectConversation = async (conversation: Conversation) => {
    setSelectedConversation(conversation);
    setIsLoadingMessages(true);
    try {
      const response = await api.get(
        `/api/recruiter/conversation/${conversation.candidate_id}`
      );
      if (response.success && response.data) {
        const updatedConversation = {
          ...conversation,
          messages: response.data.messages || [],
        };
        setSelectedConversation(updatedConversation);
        
        // Mark as read
        await api.post(`/api/recruiter/mark-conversation-read`, {
          candidateId: conversation.candidate_id,
        });

        // Update the conversation in the list to mark as read
        setConversations((prev) => {
          const updated = prev.map((conv) =>
            conv.candidate_id === conversation.candidate_id
              ? { ...conv, unread_count: 0 }
              : conv
          );
          
          // Cache the read conversation
          const readConversations = getReadConversations();
          readConversations.add(conversation.candidate_id);
          saveReadConversations(readConversations);
          
          // Notify parent of unread status
          if (onConversationRead) {
            const hasUnread = updated.some((conv) => conv.unread_count > 0);
            onConversationRead(hasUnread);
          }
          
          return updated;
        });
      }
    } catch (error) {
      console.error("Error fetching conversation messages:", error);
      showSnackbar("Failed to load messages", "error");
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation) return;

    setIsSending(true);
    try {
      const response = await api.post("/api/recruiter/send-message", {
        candidateId: selectedConversation.candidate_id,
        message: newMessage.trim(),
      });

      if (response.success) {
        // Add message to local state
        const newMsg: Message = {
          id: response.data.id,
          candidate_id: selectedConversation.candidate_id,
          recruiter_id: recruiterId,
          message: newMessage.trim(),
          message_type: "message",
          title: `Message from recruiter`,
          recruiter_name: "",
          is_read: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          sender_type: "recruiter",
        };

        setSelectedConversation((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            messages: [...(prev.messages || []), newMsg],
            latest_message: newMessage.trim(),
            latest_timestamp: new Date().toISOString(),
          };
        });

        setNewMessage("");
        showSnackbar("Message sent successfully", "success");
      } else {
        showSnackbar(response.error || "Failed to send message", "error");
      }
    } catch (error: any) {
      console.error("Error sending message:", error);
      const errorMessage = error?.message || "Failed to send message";
      showSnackbar(errorMessage, "error");
    } finally {
      setIsSending(false);
    }
  };

  const filteredConversations = conversations.filter(
    (conv) =>
      (conv.candidate_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (conv.candidate_email?.toLowerCase() || "").includes(searchTerm.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full py-12">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-purple-600 mx-auto mb-4" />
          <p className="text-gray-400">Loading conversations...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[600px] rounded-2xl border border-white/10 bg-gradient-to-br from-white/5 to-transparent overflow-hidden">
      {/* Conversations List */}
      <div
        className={`${
          selectedConversation ? "hidden md:flex" : "flex"
        } flex-col w-full md:w-80 border-r border-white/10 bg-white/2.5`}
      >
        {/* Search */}
        <div className="p-4 border-b border-white/10">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg bg-white/10 border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 transition-colors"
            />
          </div>
        </div>

        {/* Conversations */}
        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-8 px-4 text-center">
              <MessageSquare className="w-12 h-12 text-gray-600 mb-3" />
              <p className="text-gray-400 text-sm">No conversations yet</p>
            </div>
          ) : (
            <div className="space-y-1 p-2">
              {filteredConversations.map((conversation) => (
                <motion.button
                  key={conversation.candidate_id}
                  onClick={() => handleSelectConversation(conversation)}
                  whileHover={{ x: 4 }}
                  className={`w-full text-left px-4 py-3 rounded-lg transition-all ${
                    selectedConversation?.candidate_id === conversation.candidate_id
                      ? "bg-purple-600/30 border border-purple-500/50"
                      : "hover:bg-white/10 border border-transparent"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-white truncate">
                        {conversation.candidate_name || "Candidate"}
                      </h4>
                      <p className="text-xs text-gray-500 truncate">
                        {conversation.candidate_email}
                      </p>
                      <p className="text-xs text-gray-400 truncate mt-1">
                        {conversation.latest_message}
                      </p>
                    </div>
                    {conversation.unread_count > 0 && (
                      <div className="flex-shrink-0 w-5 h-5 rounded-full bg-red-500 flex items-center justify-center">
                        <span className="text-xs font-semibold text-white">
                          {conversation.unread_count}
                        </span>
                      </div>
                    )}
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Chat View */}
      {selectedConversation ? (
        <div className="flex-1 flex flex-col">
          {/* Chat Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/5">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSelectedConversation(null)}
                className="md:hidden p-2 hover:bg-white/10 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-5 h-5 text-gray-400" />
              </button>
              <div>
                <h3 className="font-semibold text-white">
                  {selectedConversation.candidate_name || "Candidate"}
                </h3>
                <p className="text-xs text-gray-400">
                  {selectedConversation.candidate_email}
                </p>
              </div>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-2">
            {isLoadingMessages ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-purple-600 mx-auto mb-2" />
                  <p className="text-gray-400 text-sm">Loading messages...</p>
                </div>
              </div>
            ) : (selectedConversation.messages || []).length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-gray-400 text-center">
                  Start a conversation by sending a message
                </p>
              </div>
            ) : (
              (selectedConversation.messages || []).map((message, index) => {
                const previousMessage = index > 0 ? (selectedConversation.messages || [])[index - 1] : undefined;
                const showDateSeparator = shouldShowDateSeparator(message, previousMessage);

                return (
                  <div key={message.id}>
                    {showDateSeparator && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex items-center gap-3 my-4"
                      >
                        <div className="flex-1 h-px bg-gradient-to-r from-transparent to-white/20" />
                        <span className="text-xs font-medium text-gray-500 px-2 whitespace-nowrap">
                          {getMessageDateLabel(message.created_at)}
                        </span>
                        <div className="flex-1 h-px bg-gradient-to-l from-transparent to-white/20" />
                      </motion.div>
                    )}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex ${
                        message.sender_type === "recruiter" ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-xs px-4 py-2 rounded-lg ${
                          message.sender_type === "recruiter"
                            ? "bg-purple-600/50 text-white rounded-br-none"
                            : "bg-white/10 text-gray-200 rounded-bl-none"
                        }`}
                      >
                        <p className="text-sm break-words">{message.message}</p>
                        <p className="text-xs mt-1 opacity-70">
                          {formatMessageDateTime(message.created_at)}
                        </p>
                      </div>
                    </motion.div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Message Input */}
          <div className="px-6 py-4 border-t border-white/10 bg-white/5">
            <div className="flex gap-3">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Type your message..."
                className="flex-1 px-4 py-2 rounded-lg bg-white/10 border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 transition-colors text-sm"
              />
              <button
                onClick={handleSendMessage}
                disabled={!newMessage.trim() || isSending}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 disabled:bg-purple-600/50 disabled:cursor-not-allowed text-white font-medium transition-all flex items-center gap-2"
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="hidden md:flex flex-1 items-center justify-center text-center">
          <div>
            <MessageSquare className="w-16 h-16 text-gray-600 mx-auto mb-4" />
            <p className="text-gray-400">Select a conversation to start messaging</p>
          </div>
        </div>
      )}
    </div>
  );
}
