"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Mail,
  Send,
  AlertCircle,
  CheckCircle,
  Copy,
  Check,
  Link2,
  Share2,
} from "lucide-react";
import { api } from "@/utils/apiClient";

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

interface InviteRecruiterModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyName?: string;
  companyCode?: string;
}

type Tab = "email" | "share";

function buildInviteLink(companyCode: string) {
  const base =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_SITE_URL || "https://velric.com";
  return `${base}/signup?role=recruiter&join=1&code=${encodeURIComponent(companyCode)}`;
}

const SHARE_PLATFORMS = [
  {
    id: "whatsapp",
    label: "WhatsApp",
    color: "#25D366",
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    ),
    getUrl: (link: string, msg: string) =>
      `https://wa.me/?text=${encodeURIComponent(msg + "\n" + link)}`,
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    color: "#0A66C2",
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
      </svg>
    ),
    getUrl: (link: string) =>
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`,
  },
  {
    id: "twitter",
    label: "X (Twitter)",
    color: "#000000",
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
    getUrl: (link: string, msg: string) =>
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(msg)}&url=${encodeURIComponent(link)}`,
  },
  {
    id: "telegram",
    label: "Telegram",
    color: "#26A5E4",
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
        <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
      </svg>
    ),
    getUrl: (link: string, msg: string) =>
      `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(msg)}`,
  },
];

export default function InviteRecruiterModal({
  isOpen,
  onClose,
  companyName,
  companyCode,
}: InviteRecruiterModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>("share");
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const inviteLink = companyCode ? buildInviteLink(companyCode) : "";
  const shareMessage = `Join ${companyName || "our company"} as a recruiter on Velric!`;

  const emailValid = !!email.trim() && EMAIL_REGEX.test(email.trim());
  const emailError =
    touched && email.trim() && !EMAIL_REGEX.test(email.trim())
      ? "Please enter a valid email address"
      : touched && !email.trim()
      ? "Email is required"
      : null;

  const handleSend = async () => {
    setTouched(true);
    if (!email.trim()) {
      setError("Please enter an email address.");
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    setError(null);
    setSending(true);
    try {
      const res = await api.post<{ success: boolean; error?: string }>(
        "/api/recruiter/send-invite",
        { email: email.trim() }
      );
      if (res.success) {
        setSuccess(true);
        setEmail("");
        setTouched(false);
      } else {
        setError(res.error || "Failed to send invitation.");
      }
    } catch (err: any) {
      setError(err?.message || "Failed to send invitation. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const handleClose = () => {
    setEmail("");
    setTouched(false);
    setSuccess(false);
    setError(null);
    setLinkCopied(false);
    setActiveTab("share");
    onClose();
  };

  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  if (!isOpen || !portalTarget) return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[200]"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="fixed inset-0 z-[201] flex items-center justify-center p-4 pointer-events-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative w-full max-w-md rounded-xl border border-[#6A0DAD]/30 bg-[#1C1C1E] shadow-xl pointer-events-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[#6A0DAD]/20">
                <Share2 className="w-5 h-5 text-[#9333EA]" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Invite recruiter</h2>
                <p className="text-xs text-gray-400">
                  {companyName
                    ? `Share invite link to join ${companyName}`
                    : "Share invitation link or send via email"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-white/10">
            <button
              onClick={() => setActiveTab("share")}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === "share"
                  ? "text-[#9333EA] border-b-2 border-[#9333EA]"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Link2 className="w-4 h-4" />
              Share Link
            </button>
            <button
              onClick={() => { setActiveTab("email"); setSuccess(false); }}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === "email"
                  ? "text-[#9333EA] border-b-2 border-[#9333EA]"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Mail className="w-4 h-4" />
              Email
            </button>
          </div>

          <div className="p-6">
            {/* ── Share Link Tab ── */}
            {activeTab === "share" && (
              <div className="space-y-5">
                {/* Copy link */}
                <div>
                  <label className="block text-sm font-medium text-white/80 mb-2">
                    Invite link
                  </label>
                  <div className="flex gap-2">
                    <div className="flex-1 px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-gray-300 text-sm truncate select-all">
                      {inviteLink}
                    </div>
                    <button
                      onClick={handleCopyLink}
                      className={`shrink-0 px-4 py-3 rounded-lg border text-sm font-medium transition-all ${
                        linkCopied
                          ? "bg-green-500/20 border-green-500/30 text-green-400"
                          : "bg-[#6A0DAD]/20 border-[#9333EA]/30 text-[#C084FC] hover:bg-[#6A0DAD]/30"
                      }`}
                    >
                      {linkCopied ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Check className="w-4 h-4" /> Copied
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          <Copy className="w-4 h-4" /> Copy
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Share on platforms */}
                <div>
                  <p className="text-sm font-medium text-white/80 mb-3">Share via</p>
                  <div className="grid grid-cols-2 gap-3">
                    {SHARE_PLATFORMS.map((platform) => (
                      <a
                        key={platform.id}
                        href={platform.getUrl(inviteLink, shareMessage)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 px-4 py-3 rounded-lg border border-[#2A2A2E] bg-[#2A2A2E]/30 hover:bg-[#2A2A2E]/60 transition-colors group"
                      >
                        <span style={{ color: platform.color }}>{platform.icon}</span>
                        <span className="text-gray-300 group-hover:text-white text-sm font-medium">
                          {platform.label}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>

                <p className="text-gray-500 text-xs text-center">
                  Anyone with this link can sign up and request to join your company. You will need to approve them.
                </p>
              </div>
            )}

            {/* ── Email Tab ── */}
            {activeTab === "email" && (
              <>
                {success ? (
                  <div className="flex flex-col items-center gap-4 py-4">
                    <div className="p-3 rounded-full bg-green-500/20">
                      <CheckCircle className="w-10 h-10 text-green-400" />
                    </div>
                    <p className="text-white text-center">
                      Invitation sent successfully. They will receive an email
                      with the company code and signup link.
                    </p>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-6 py-2.5 rounded-lg bg-[#6A0DAD] hover:bg-[#7C3AED] text-white font-medium transition-colors"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <>
                    <label className="block text-sm font-medium text-white/80 mb-2">
                      Email address *
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError(null);
                      }}
                      onBlur={() => setTouched(true)}
                      placeholder="colleague@company.com"
                      className={`w-full px-4 py-3 rounded-lg bg-white/5 border text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#9333EA] ${
                        emailError ? "border-red-500/50" : "border-white/10"
                      }`}
                      disabled={sending}
                      autoFocus
                    />
                    {emailError && (
                      <div className="flex items-center gap-2 mt-2 text-red-400 text-sm">
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        <span>{emailError}</span>
                      </div>
                    )}
                    {error && (
                      <div className="flex items-center gap-2 mt-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}
                    <p className="text-gray-400 text-xs mt-3">
                      They will receive an email with your company invite code
                      and a link to sign up and join as a recruiter.
                    </p>
                    <div className="flex justify-end gap-3 mt-6">
                      <button
                        type="button"
                        onClick={handleClose}
                        className="px-4 py-2.5 rounded-lg text-gray-300 hover:text-white transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSend}
                        disabled={sending || !emailValid}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#6A0DAD] hover:bg-[#7C3AED] disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors"
                      >
                        {sending ? (
                          <>
                            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            Sending...
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            Send invitation
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>,
    portalTarget
  );
}
