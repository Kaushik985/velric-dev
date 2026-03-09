/**
 * BlueprintCard Component
 * Displays a blueprint for selection and mission generation
 */

import { motion } from 'framer-motion';
import { Code, Clock, FileText, Zap, Loader2 } from 'lucide-react';

interface BlueprintCardProps {
  blueprint: {
    id: string;
    name: string;
    description: string;
    category: string;
    subcategory?: string;
    difficulty: string;
    language: string;
    framework?: string;
    skills: string[];
    expectedTestCount: number;
  };
  onGenerate: (blueprintId: string) => void;
  isGenerating?: boolean;
}

const difficultyColors: Record<string, { bg: string; text: string; border: string }> = {
  beginner: { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30' },
  intermediate: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30' },
  advanced: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' },
};

const categoryColors: Record<string, { bg: string; text: string }> = {
  backend: { bg: 'bg-blue-500/20', text: 'text-blue-400' },
  frontend: { bg: 'bg-purple-500/20', text: 'text-purple-400' },
  devops: { bg: 'bg-orange-500/20', text: 'text-orange-400' },
  mobile: { bg: 'bg-pink-500/20', text: 'text-pink-400' },
  data: { bg: 'bg-cyan-500/20', text: 'text-cyan-400' },
};

export default function BlueprintCard({ blueprint, onGenerate, isGenerating }: BlueprintCardProps) {
  const difficulty = difficultyColors[blueprint.difficulty] || difficultyColors.beginner;
  const category = categoryColors[blueprint.category] || categoryColors.backend;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4, boxShadow: '0 20px 40px rgba(147, 51, 234, 0.15)' }}
      className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden hover:border-purple-500/30 transition-all duration-300"
    >
      {/* Header */}
      <div className="p-5 border-b border-white/10">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h3 className="text-lg font-semibold text-white line-clamp-1">{blueprint.name}</h3>
          <span className={`px-2 py-1 rounded-md text-xs font-medium ${category.bg} ${category.text}`}>
            {blueprint.category}
          </span>
        </div>
        <p className="text-sm text-gray-400 line-clamp-2 min-h-[40px]">{blueprint.description}</p>
      </div>

      {/* Meta Info */}
      <div className="p-5 space-y-4">
        {/* Tags Row */}
        <div className="flex flex-wrap gap-2">
          <span className={`px-2 py-1 rounded-md text-xs font-medium border ${difficulty.bg} ${difficulty.text} ${difficulty.border}`}>
            {blueprint.difficulty}
          </span>
          <span className="px-2 py-1 rounded-md text-xs font-medium bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
            {blueprint.language}
          </span>
          {blueprint.framework && (
            <span className="px-2 py-1 rounded-md text-xs font-medium bg-gray-500/20 text-gray-400 border border-gray-500/30">
              {blueprint.framework}
            </span>
          )}
        </div>

        {/* Info Row */}
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <div className="flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" />
            <span>{blueprint.expectedTestCount} tests</span>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {blueprint.difficulty === 'beginner' ? '30 min' : blueprint.difficulty === 'intermediate' ? '45 min' : '60 min'}
            </span>
          </div>
        </div>

        {/* Skills */}
        {blueprint.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {blueprint.skills.slice(0, 3).map((skill, idx) => (
              <span key={idx} className="px-2 py-0.5 rounded text-xs bg-white/5 text-gray-400">
                {skill}
              </span>
            ))}
            {blueprint.skills.length > 3 && (
              <span className="px-2 py-0.5 rounded text-xs bg-white/5 text-gray-500">
                +{blueprint.skills.length - 3} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Action */}
      <div className="p-5 pt-0">
        <motion.button
          onClick={() => onGenerate(blueprint.id)}
          disabled={isGenerating}
          whileHover={{ scale: isGenerating ? 1 : 1.02 }}
          whileTap={{ scale: isGenerating ? 1 : 0.98 }}
          className="w-full py-2.5 px-4 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg font-medium text-sm flex items-center justify-center gap-2 hover:from-purple-600 hover:to-blue-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/20"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Zap className="w-4 h-4" />
              Generate Mission
            </>
          )}
        </motion.button>
      </div>
    </motion.div>
  );
}
