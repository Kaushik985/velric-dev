import React, { useState } from 'react';
import { User } from 'lucide-react';

interface ProfileAvatarProps {
  imageUrl?: string | null;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export default function ProfileAvatar({
  imageUrl,
  name = 'User',
  size = 'md',
  className = ''
}: ProfileAvatarProps) {
  const [imageError, setImageError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Size mappings
  const sizeMap = {
    sm: { container: 'w-12 h-12', icon: 'w-6 h-6' },
    md: { container: 'w-20 h-20', icon: 'w-10 h-10' },
    lg: { container: 'w-32 h-32', icon: 'w-16 h-16' }
  };

  const { container, icon } = sizeMap[size];
  const hasImage = imageUrl && !imageError;

  return (
    <div
      className={`${container} rounded-xl overflow-hidden border-4 border-[#1C1C1E] shadow-lg flex items-center justify-center relative bg-gradient-to-br from-slate-700 to-slate-900 ${className}`}
    >
      {hasImage ? (
        <>
          {isLoading && (
            <div className="absolute inset-0 bg-gray-800 animate-pulse" />
          )}
          <img
            src={imageUrl}
            alt={name}
            className="w-full h-full object-cover"
            onLoad={() => setIsLoading(false)}
            onError={() => {
              setImageError(true);
              setIsLoading(false);
            }}
          />
        </>
      ) : (
        // Animated grey man placeholder
        <div className="flex flex-col items-center justify-center gap-2 w-full h-full bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 relative overflow-hidden">
          {/* Animated background gradient */}
          <div className="absolute inset-0 opacity-20 animate-pulse">
            <div className="absolute inset-0 bg-gradient-to-r from-slate-600 via-slate-700 to-slate-600 animate-gradient" />
          </div>

          {/* Man icon */}
          <div className="relative z-10">
            <User className={`${icon} text-gray-400 drop-shadow-lg`} />
          </div>

          {/* Subtle animated accent lines */}
          <div className="absolute bottom-1 left-1/2 transform -translate-x-1/2 w-1/2 h-0.5 bg-gradient-to-r from-transparent via-slate-500 to-transparent opacity-30 animate-pulse" />
        </div>
      )}

      {/* Loading spinner overlay */}
      {hasImage && isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900/50">
          <div className="w-4 h-4 border-2 border-gray-400 border-t-white rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}
