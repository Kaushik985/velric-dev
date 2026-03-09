import React, { useEffect, useState } from "react";
import { BlurCircle } from "./blur-circle";
import { FadeBar } from "./fade-bar";

interface BackgroundEffectsProps {
  barsPosition?: "left" | "right" | "both";
}

export const BackgroundEffects: React.FC<BackgroundEffectsProps> = ({
  barsPosition = "both",
}) => {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      // Normalize mouse position to -1 to 1 range
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      setMousePosition({ x, y });
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  // Blur circle configurations with staggered animation delays
  const allBlurCircles = [
    {
      color: "rgba(106, 13, 173, 1)", // Deep Purple
      position: { left: "-15%", top: "15%" },
      delay: 0,
      parallaxStrength: 15,
      side: "left" as const,
    },
    {
      color: "rgba(147, 51, 234, 1)", // Medium Purple
      position: { left: "0%", top: "45%" },
      delay: 2,
      parallaxStrength: 25,
      side: "left" as const,
    },
    {
      color: "rgba(192, 132, 252, 1)", // Light Purple
      position: { right: "-15%", top: "25%" },
      delay: 4,
      parallaxStrength: 20,
      side: "right" as const,
    },
    {
      color: "rgba(139, 92, 246, 1)", // Violet
      position: { right: "0%", top: "55%" },
      delay: 6,
      parallaxStrength: 30,
      side: "right" as const,
    },
  ];

  // Filter circles based on barsPosition
  const blurCircles = allBlurCircles.filter((circle) => {
    if (barsPosition === "both") return true;
    if (barsPosition === "left") return circle.side === "left";
    if (barsPosition === "right") return circle.side === "right";
    return true;
  });

  // Fade bar configurations
  const fadeBarConfig = {
    count: 8,
    spacing: 80,
    opacities: [0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45],
  };

  return (
    <>
      
      <div className="absolute inset-0 z-0 pointer-events-none">
        {blurCircles.map((circle, index) => (
          <div
            key={`blur-${index}`}
            style={{
              transform: `translate(${
                mousePosition.x * circle.parallaxStrength
              }px, ${mousePosition.y * circle.parallaxStrength}px)`,
              transition: "transform 0.3s ease-out",
            }}
          >
            <BlurCircle
              color={circle.color}
              position={circle.position}
              animationDelay={circle.delay}
            />
          </div>
        ))}
      </div>

      
      {(barsPosition === "left" || barsPosition === "both") && (
        <div className="absolute inset-0 z-0 pointer-events-none">
          {Array.from({ length: fadeBarConfig.count }).map((_, index) => (
            <FadeBar
              key={`left-${index}`}
              position={index * fadeBarConfig.spacing}
              side="left"
              opacity={fadeBarConfig.opacities[index]}
              hiddenOnMobile={index >= 6}
              animationDelay={index * 0.3}
            />
          ))}
        </div>
      )}

      
      {(barsPosition === "right" || barsPosition === "both") && (
        <div className="absolute inset-0 z-0 pointer-events-none">
          {Array.from({ length: fadeBarConfig.count }).map((_, index) => (
            <FadeBar
              key={`right-${index}`}
              position={index * fadeBarConfig.spacing}
              side="right"
              opacity={fadeBarConfig.opacities[index]}
              hiddenOnMobile={index >= 6}
              animationDelay={index * 0.4 + 0.5}
            />
          ))}
        </div>
      )}
    </>
  );
};
