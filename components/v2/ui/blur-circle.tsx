import React from "react";

interface BlurCircleProps {
  color: string; // rgba string like "rgba(106, 13, 173, 1)"
  position: {
    left?: string;
    right?: string;
    top: string;
  };
  size?: number;
  blur?: number;
  opacity?: {
    start: number;
    middle: number;
  };
  animationDelay?: number;
}

export const BlurCircle: React.FC<BlurCircleProps> = ({
  color,
  position,
  size = 500,
  blur = 120,
  opacity = { start: 0.6, middle: 0.3 },
  animationDelay = 0,
}) => {
  // Extract RGB values from rgba string
  const rgbMatch = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  const rgb = rgbMatch
    ? { r: rgbMatch[1], g: rgbMatch[2], b: rgbMatch[3] }
    : { r: "106", g: "13", b: "173" }; // Default purple

  return (
    <>
      <style jsx>{`
        @keyframes float {
          0%, 100% {
            transform: translate(0, 0) scale(1);
          }
          25% {
            transform: translate(15px, -20px) scale(1.05);
          }
          50% {
            transform: translate(-10px, 15px) scale(0.95);
          }
          75% {
            transform: translate(20px, 10px) scale(1.02);
          }
        }

        @keyframes pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.7;
          }
        }

        .blur-circle-animated {
          animation:
            float 20s ease-in-out infinite,
            pulse 8s ease-in-out infinite;
          animation-delay: ${animationDelay}s, ${animationDelay * 0.7}s;
        }
      `}</style>
      <div
        className="absolute rounded-full pointer-events-none blur-circle-animated"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          background: `radial-gradient(circle, rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${opacity.start}) 0%, rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${opacity.middle}) 40%, transparent 70%)`,
          filter: `blur(${blur}px)`,
          ...position,
        }}
      />
    </>
  );
};

