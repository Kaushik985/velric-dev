import { motion } from 'framer-motion';
import GlassCard from '@/components/ui/GlassCard';
import { User, Mail, Award, Edit3, Pencil, ShieldCheck } from 'lucide-react';

interface ProfileCardProps {
  user?: {
    name?: string;
    email?: string;
    avatar?: string;
    profile_image?: string | null;
    status?: string;
    statusDescription?: string;
    isUserVerified?: boolean;
  };
  onImageClick?: () => void;
}

export default function ProfileCard({ user, onImageClick }: ProfileCardProps) {
  // Mock user data if not provided; use profile_image (API) or avatar for image
  const userData = user || {
    name: "John Doe",
    email: "john.doe@example.com",
    avatar: "/assets/default-avatar.png",
    status: "Top 5%",
    statusDescription: "You're in the top 5% of all Velric users"
  };
  const avatarUrl = userData.avatar || userData.profile_image;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <GlassCard className="p-8 text-center" glow="cyan">
        {/* Avatar */}
        <div className="relative inline-block mb-6">
          <div 
            className={`relative w-24 h-24 md:w-32 md:h-32 rounded-full bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center border-2 border-cyan-500/30 overflow-hidden group ${onImageClick ? 'cursor-pointer' : ''}`}
            onClick={onImageClick}
          >
            {avatarUrl && avatarUrl !== "/assets/default-avatar.png" ? (
              <img
                src={avatarUrl}
                alt={userData.name}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <User className="w-12 h-12 md:w-16 md:h-16 text-cyan-400" />
            )}
            {/* Hover overlay with pencil icon */}
            {onImageClick && (
              <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <div className="relative w-10 h-10 rounded-full overflow-hidden flex items-center justify-center group/icon">
                  <div className="absolute inset-0 rounded-full bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#9333EA]"></div>
                  <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#A855F7] via-[#9333EA] to-[#6A0DAD]"></div>
                  <div className="absolute inset-0 rounded-full bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0 group-hover/icon:opacity-100 transition-opacity duration-300"></div>
                  <Pencil className="w-5 h-5 text-white relative z-10" />
                </div>
              </div>
            )}
          </div>
          {/* Online indicator - positioned at bottom right of avatar */}
          <div className="absolute bottom-0 right-0 w-5 h-5 md:w-6 md:h-6 bg-green-500 rounded-full border-[3px] border-white shadow-lg z-10" style={{ boxShadow: '0 0 0 2px rgba(0, 0, 0, 0.3)' }}></div>
        </div>

        {/* User Info */}
        <div className="space-y-4 mb-6">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <h2 className="text-2xl font-bold text-white">
              {userData.name}
            </h2>
            {user?.isUserVerified && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-green-500/20 border border-green-500/40 text-green-400 text-xs font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                Verified
              </span>
            )}
          </div>

          <div className="flex items-center justify-center space-x-2 text-white/60">
            <Mail className="w-4 h-4" />
            <span className="text-sm">{userData.email}</span>
          </div>
        </div>

      </GlassCard>
    </motion.div>
  );
}