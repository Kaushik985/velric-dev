import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, BuildingIcon, Users } from 'lucide-react';

interface RecruiterSignupChoiceProps {
  onSelectOption: (option: 'create' | 'join') => void;
  isRecruiter: boolean;
}

export default function RecruiterSignupChoice({
  onSelectOption,
  isRecruiter
}: RecruiterSignupChoiceProps) {
  if (!isRecruiter) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="mb-8">
        <p className="text-gray-300 text-sm leading-relaxed font-[300]">
          Choose how you'd like to proceed with your recruiter account
        </p>
      </div>

      {/* Options Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Create a Company Option */}
        <motion.button
          whileHover={{ scale: 1.02, translateY: -4 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onSelectOption('create')}
          className="group relative p-6 rounded-xl border border-[#6A0DAD]/30 bg-gradient-to-br from-[#6A0DAD]/10 to-transparent hover:border-[#9333EA]/60 hover:from-[#6A0DAD]/20 transition-all duration-300 text-left"
        >
          <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#9333EA]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          <div className="relative z-10">
            <div className="mb-4 p-3 w-fit rounded-lg bg-[#6A0DAD]/20 group-hover:bg-[#6A0DAD]/40 transition-colors">
              <BuildingIcon size={24} className="text-[#9333EA]" />
            </div>
            <h4 className="text-white font-semibold text-lg mb-2">Add a Company</h4>
            <p className="text-gray-400 text-xs mb-4 leading-relaxed">
              Create a new company account and get a unique company code to share with team members
            </p>
            <div className="flex items-center text-[#9333EA] text-sm font-medium group-hover:gap-2 transition-all">
              Get Started
              <ArrowRight size={16} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </motion.button>

        {/* Join a Company Option */}
        <motion.button
          whileHover={{ scale: 1.02, translateY: -4 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onSelectOption('join')}
          className="group relative p-6 rounded-xl border border-[#6A0DAD]/30 bg-gradient-to-br from-[#6A0DAD]/10 to-transparent hover:border-[#9333EA]/60 hover:from-[#6A0DAD]/20 transition-all duration-300 text-left"
        >
          <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#9333EA]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          <div className="relative z-10">
            <div className="mb-4 p-3 w-fit rounded-lg bg-[#6A0DAD]/20 group-hover:bg-[#6A0DAD]/40 transition-colors">
              <Users size={24} className="text-[#9333EA]" />
            </div>
            <h4 className="text-white font-semibold text-lg mb-2">Join a Company</h4>
            <p className="text-gray-400 text-xs mb-4 leading-relaxed">
              Already have a company code? Join an existing team and start recruiting
            </p>
            <div className="flex items-center text-[#9333EA] text-sm font-medium group-hover:gap-2 transition-all">
              Join Now
              <ArrowRight size={16} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </motion.button>
      </div>
    </motion.div>
  );
}
