import React from "react";

interface FadeBarProps {
  position: number;
  side: "left" | "right";
  opacity: number;
  height?: number;
  width?: number;
  hiddenOnMobile?: boolean;
  animationDelay?: number;
}

export const FadeBar: React.FC<FadeBarProps> = ({
  position,
  side,
  opacity,
  height = 1036,
  width = 80,
  hiddenOnMobile = false,
  animationDelay = 0,
}) => {
  const gradientDirection = side === "left" ? "90deg" : "270deg";
  const positionStyle =
    side === "left"
      ? { left: `${position}px` }
      : { right: `${position}px` };

  return (
    <>
      <style jsx>{`
        @keyframes shimmer {
          0% {
            transform: translateY(-100%);
          }
          100% {
            transform: translateY(100%);
          }
        }

        @keyframes shimmerHorizontal {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }

        @keyframes fadeBarPulse {
          0%, 100% {
            opacity: ${opacity};
          }
          50% {
            opacity: ${opacity * 0.5};
          }
        }

        @keyframes slideDown {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(20px);
          }
        }

        @keyframes slideRight {
          0%, 100% {
            transform: translateX(0);
          }
          50% {
            transform: translateX(20px);
          }
        }

        .fade-bar-container {
          animation:
            fadeBarPulse 6s ease-in-out infinite,
            slideDown 10s ease-in-out infinite;
          animation-delay: ${animationDelay}s, ${animationDelay * 0.5}s;
        }

        @media (max-width: 1023px) {
          .fade-bar-container {
            animation:
              fadeBarPulse 6s ease-in-out infinite,
              slideRight 10s ease-in-out infinite;
            animation-delay: ${animationDelay}s, ${animationDelay * 0.5}s;
          }
        }

        .shimmer-effect {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 150%;
          background: linear-gradient(
            180deg,
            transparent 0%,
            hsla(270, 70%, 70%, 0.3) 50%,
            transparent 100%
          );
          animation: shimmer 4s ease-in-out infinite;
          animation-delay: ${animationDelay * 1.2}s;
        }

        @media (max-width: 1023px) {
          .shimmer-effect {
            width: 150%;
            height: 100%;
            background: linear-gradient(
              90deg,
              transparent 0%,
              hsla(270, 70%, 70%, 0.3) 50%,
              transparent 100%
            );
            animation: shimmerHorizontal 4s ease-in-out infinite;
            animation-delay: ${animationDelay * 1.2}s;
          }
        }
      `}</style>

      {/* Desktop: Vertical bars */}
      <div
        className={`absolute top-0 fade-bar-container hidden lg:block ${hiddenOnMobile ? "hidden lg:block" : ""}`}
        style={{
          ...positionStyle,
          width: `${width}px`,
          height: `${height}px`,
          background: `linear-gradient(${gradientDirection}, hsla(270, 70%, 60%, .2), hsla(270, 70%, 60%, 0))`,
          border: "1px solid hsla(270, 70%, 60%, .25)",
          mask: "linear-gradient(180deg, #000, #000 70%, transparent)",
          WebkitMask: "linear-gradient(180deg, #000, #000 70%, transparent)",
          overflow: "hidden",
        }}
      >
        <div className="shimmer-effect" />
      </div>

      {/* Mobile: Horizontal bars (half screen) */}
      <div
        className={`absolute fade-bar-container lg:hidden ${hiddenOnMobile ? "hidden" : ""}`}
        style={{
          top: `${position}px`,
          left: "-20px",
          width: "100vw",
          height: `${width}px`,
          maxHeight: "50vh",
          background: `linear-gradient(180deg, hsla(270, 70%, 60%, .2), hsla(270, 70%, 60%, 0))`,
          border: "1px solid hsla(270, 70%, 60%, .25)",
          mask: "linear-gradient(90deg, #000, #000 70%, transparent)",
          WebkitMask: "linear-gradient(90deg, #000, #000 70%, transparent)",
          overflow: "hidden",
        }}
      >
        <div className="shimmer-effect" />
      </div>
    </>
  );
};

