import { useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, Check, Users, Building2, UserPlus, Lock } from 'lucide-react';
import { formatCompanyCode } from '@/utils/companyCodeUtils';
import { usePermissions } from '@/hooks/usePermissions';
import InviteRecruiterModal from './InviteRecruiterModal';

interface CompanyInfoBannerProps {
  companyCode?: string;
  companyName?: string;
  companyRole?: string;
  recruitersCount?: number;
}

export default function CompanyInfoBanner({
  companyCode,
  companyName,
  companyRole,
  recruitersCount = 1
}: CompanyInfoBannerProps) {
  const [copied, setCopied] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const { can } = usePermissions();

  if (!companyCode) {
    return null;
  }

  const handleCopy = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(companyCode);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = companyCode;
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Copy failed silently
    }
  };

  const isCreator = companyRole === 'creator';
  const formattedCode = formatCompanyCode(companyCode);

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="mb-6 rounded-xl border border-[#6A0DAD]/30 bg-gradient-to-r from-[#6A0DAD]/10 to-[#9333EA]/5 backdrop-blur-sm overflow-hidden"
    >
      <div className="p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 flex-1 min-w-0">
          {/* Company Name Section */}
          {companyName && (
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-lg bg-[#6A0DAD]/20">
                <Building2 size={24} className="text-[#9333EA]" />
              </div>
              <div>
                <p className="text-gray-400 text-xs uppercase tracking-wider font-semibold mb-1">
                  Company
                </p>
                <h3 className="text-white text-xl font-semibold">{companyName}</h3>
                <p className="text-gray-500 text-xs mt-1">
                  {isCreator ? 'Company Creator' : 'Team Member'}
                </p>
              </div>
            </div>
          )}

          {/* Company Code Section */}
          <div className="flex flex-col gap-3">
            <div>
              <p className="text-gray-400 text-xs uppercase tracking-wider font-semibold mb-2">
                {isCreator ? 'Team Invite Code' : 'Company Code'}
              </p>
              <div className="flex items-center gap-3">
                <div className="px-4 py-3 rounded-lg bg-[#0D0D0D]/50 border border-[#6A0DAD]/20 font-mono text-white text-lg tracking-widest font-semibold">
                  {formattedCode}
                </div>
                {isCreator && (
                  <button
                    onClick={handleCopy}
                    disabled={!can("settings", "accessCode")}
                    title={!can("settings", "accessCode") ? "You don't have permission to access company code" : copied ? 'Copied!' : 'Copy code'}
                    className={`p-2 rounded-lg transition-colors group ${
                      can("settings", "accessCode")
                        ? "hover:bg-[#6A0DAD]/20 cursor-pointer"
                        : "opacity-60 cursor-not-allowed"
                    }`}
                  >
                    {copied ? (
                      <Check size={20} className="text-green-400" />
                    ) : (
                      <Copy size={20} className={can("settings", "accessCode") ? "text-gray-400 group-hover:text-[#9333EA]" : "text-gray-500"} />
                    )}
                  </button>
                )}
              </div>
            </div>

            {isCreator && (
              <div className="flex items-center gap-2 text-gray-400 text-xs">
                <Users size={14} />
                <span>{recruitersCount} {recruitersCount === 1 ? 'member' : 'members'}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right corner: Invite button + help text */}
        {isCreator && (
          <div className="flex flex-col items-end gap-3 shrink-0">
            <button
              type="button"
              onClick={() => { if (can("teamManagement", "approveMemberRequests")) { setInviteModalOpen(true); } }}
              disabled={!can("teamManagement", "approveMemberRequests")}
              title={!can("teamManagement", "approveMemberRequests") ? "You don't have permission to invite team members" : ""}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                can("teamManagement", "approveMemberRequests")
                  ? "bg-[#6A0DAD]/30 hover:bg-[#6A0DAD]/50 border border-[#9333EA]/40 text-[#C084FC] cursor-pointer"
                  : "bg-gray-600/20 border border-gray-500/30 text-gray-400 cursor-not-allowed opacity-60"
              }`}
            >
              <UserPlus size={18} />
              Invite
            </button>
            <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-right max-w-[240px]">
              <p className="text-blue-300 text-xs">
                💡 Share the team invite code with other recruiters to let them join your company
              </p>
            </div>
          </div>
        )}
      </div>

      <InviteRecruiterModal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        companyName={companyName}
        companyCode={companyCode}
      />
    </motion.div>
  );
}
