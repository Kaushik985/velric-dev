import { useState } from "react";
import { motion } from "framer-motion";
import {
  Github,
  Code,
  Trophy,
  Check,
  ExternalLink,
  Loader2,
  Linkedin,
  ArrowRight,
  Share2
} from "lucide-react";
import { GradientButton } from "@/components/v2/ui/gradient-button";
import { initiateOAuthFlow } from "../../utils/oauthHandlers";

interface StepPlatformConnectionsProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

const PLATFORMS = [
  {
    id: 'github',
    name: 'GitHub',
    icon: Github,
    description: 'Repositories, code quality, and open source work',
    color: '#6366F1'
  },
  {
    id: 'codesignal',
    name: 'CodeSignal',
    icon: Code,
    description: 'Technical assessment scores and abilities',
    color: '#10B981'
  },
  {
    id: 'hackerrank',
    name: 'HackerRank',
    icon: Trophy,
    description: 'Problem-solving skills and achievements',
    color: '#F59E0B'
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    icon: Linkedin,
    description: 'Professional experience and endorsements',
    color: '#0A66C2'
  }
];

export function StepPlatformConnections({ 
  formData, 
  updateFormData, 
  onNext, 
  onPrev, 
  onSkip,
  canProceed, 
  isSubmitting 
}: StepPlatformConnectionsProps) {
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null);
  const platformConnections = formData.platformConnections || {};

  const getPlatformConnection = (platformId: string) => {
    return platformConnections[platformId] || { connected: false, loading: false };
  };

  const handleConnect = async (platformId: string) => {
    setConnectingPlatform(platformId);
    updateFormData({
      platformConnections: {
        ...platformConnections,
        [platformId]: { ...getPlatformConnection(platformId), loading: true }
      }
    });

    try {
      await initiateOAuthFlow(platformId);
    } catch (error) {
      console.error(`${platformId} connection error:`, error);
    } finally {
      setConnectingPlatform(null);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-12 pb-20">
      {/* Header Section */}
      <div className="text-center space-y-4">
        <h2 className="text-4xl font-bold text-white tracking-tight">Verified Profiles</h2>
        <p className="text-white/40 text-lg max-w-xl mx-auto">
          Link your professional accounts to automatically verify your skills and accomplishments. (Optional)
        </p>
      </div>

      {/* Platforms Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PLATFORMS.map((platform) => {
          const connection = getPlatformConnection(platform.id);
          const isConnected = connection.connected;
          const Icon = platform.icon;
          
          return (
            <div
              key={platform.id}
              className={`p-6 rounded-3xl border transition-all duration-300 flex items-center justify-between gap-6 ${
                isConnected 
                  ? "bg-green-500/[0.05] border-green-500/30 shadow-[0_0_20px_rgba(34,197,94,0.05)]" 
                  : "bg-white/[0.02] border-white/[0.08] hover:border-white/[0.15] hover:bg-white/[0.04]"
              }`}
            >
              <div className="flex items-center gap-4">
                <div 
                  className="w-14 h-14 rounded-2xl flex items-center justify-center transition-all"
                  style={{ background: `${platform.color}10`, border: `1px solid ${platform.color}20` }}
                >
                  <Icon className="w-7 h-7" style={{ color: platform.color }} />
                </div>
                <div>
                  <h3 className="font-bold text-white">{platform.name}</h3>
                  <p className="text-xs text-white/30 font-semibold uppercase tracking-wider">
                    {isConnected ? `@${connection.username || 'Connected'}` : 'Not Linked'}
                  </p>
                </div>
              </div>

              {isConnected ? (
                <div className="bg-green-500 rounded-full p-1.5">
                  <Check className="w-4 h-4 text-white" strokeWidth={4} />
                </div>
              ) : (
                <button
                  onClick={() => handleConnect(platform.id)}
                  disabled={connection.loading}
                  className="h-10 px-4 rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10 transition-all text-sm font-bold"
                >
                  {connection.loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Connect"}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Navigation Footer */}
      <footer className="flex items-center justify-between pt-12 border-t border-white/[0.05]">
        <button
          onClick={onPrev}
          className="h-12 px-6 rounded-2xl text-sm font-semibold text-white/40 hover:text-white hover:bg-white/5 transition-all"
        >
          Previous Step
        </button>
        <div className="flex items-center gap-6">
          <button onClick={onSkip} className="text-sm font-bold text-white/20 hover:text-white transition-colors">
            Skip for now
          </button>
          <GradientButton
            onClick={onNext}
            disabled={isSubmitting}
            className="h-14 px-10 rounded-2xl text-lg font-bold transition-all"
          >
            {isSubmitting ? "Processing..." : (
              <>
                Continue <ArrowRight className="w-5 h-5 ml-2" />
              </>
            )}
          </GradientButton>
        </div>
      </footer>
    </div>
  );
}
