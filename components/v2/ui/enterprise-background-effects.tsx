import React, { useEffect, useState } from "react";
import { BlurCircle } from "./blur-circle";

export const EnterpriseBackgroundEffects: React.FC = () => {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      setMousePosition({ x, y });
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const blurCircles = [
    {
      color: "rgba(14, 165, 233, 1)",
      position: { left: "10%", top: "20%" },
      delay: 0,
      parallaxStrength: 20,
      size: 600,
    },
    {
      color: "rgba(6, 182, 212, 1)",
      position: { left: "50%", top: "10%" },
      delay: 1.5,
      parallaxStrength: 30,
      size: 500,
    },
    {
      color: "rgba(34, 211, 238, 1)",
      position: { right: "15%", top: "40%" },
      delay: 3,
      parallaxStrength: 25,
      size: 550,
    },
    {
      color: "rgba(59, 130, 246, 1)",
      position: { left: "20%", top: "60%" },
      delay: 4.5,
      parallaxStrength: 15,
      size: 450,
    },
    {
      color: "rgba(96, 165, 250, 1)",
      position: { right: "10%", top: "70%" },
      delay: 6,
      parallaxStrength: 35,
      size: 500,
    },
  ];

  return (
    <>
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        {blurCircles.map((circle, index) => (
          <div
            key={`enterprise-blur-${index}`}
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
              size={circle.size}
              blur={140}
              opacity={{ start: 0.5, middle: 0.2 }}
            />
          </div>
        ))}
      </div>

      <div className="absolute inset-0 z-0 pointer-events-none">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              radial-gradient(circle at 20% 30%, rgba(14, 165, 233, 0.15) 0%, transparent 50%),
              radial-gradient(circle at 80% 70%, rgba(6, 182, 212, 0.15) 0%, transparent 50%),
              radial-gradient(circle at 50% 50%, rgba(34, 211, 238, 0.1) 0%, transparent 60%)
            `,
          }}
        />
      </div>

      <div className="absolute inset-0 z-0 pointer-events-none">
        <svg className="absolute inset-0 w-full h-full opacity-20">
          <defs>
            <pattern
              id="grid-pattern"
              width="60"
              height="60"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 60 0 L 0 0 0 60"
                fill="none"
                stroke="rgba(14, 165, 233, 0.3)"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid-pattern)" />
        </svg>
      </div>
    </>
  );
};

