import { useTransform, motion, useScroll } from "framer-motion";
import { useRef } from "react";

const projects = [
  {
    title: "The Problem",
    subtitle: "Traditional hiring relies on signals that don't predict success",
    items: [
      {
        title: "Resumes are inflated",
        description:
          "Candidates exaggerate skills and experience, making it hard to assess true capabilities.",
      },
      {
        title: "GPA is inconsistent globally",
        description:
          "Academic standards vary across countries and institutions, making GPA an unreliable metric.",
      },
      {
        title: "Interviews are subjective",
        description:
          "Interview performance doesn't always reflect actual job performance or technical ability.",
      },
      {
        title: "Early hiring mistakes are expensive",
        description:
          "Bad hires cost time, money, and team morale. The traditional process is slow and inefficient.",
      },
    ],
    color: "#8B5CF6",
    imageUrl: "https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=900&auto=format&fit=crop&q=80",
  },
  {
    title: "How Velric Works",
    subtitle:
      "A simple, powerful process that replaces resumes with proof of work",
    items: [
      {
        title: "1. Candidates complete AI missions",
        description:
          "Real work that demonstrates actual skills, tailored to each candidate's background.",
      },
      {
        title: "2. Velric scores execution",
        description:
          "AI evaluates actual work output, not claims. Scores update in real-time.",
      },
      {
        title: "3. Recruiters hire with data",
        description:
          "Search and filter candidates by proven execution scores. See what they can do.",
      },
    ],
    color: "#06B6D4",
    imageUrl: "https://images.unsplash.com/photo-1551434678-e076c223a692?w=900&auto=format&fit=crop&q=80",
  },
  {
    title: "Trust Layer",
    subtitle: "Verified credentials for a global talent pool",
    items: [
      {
        title: "International GPA normalization",
        description:
          "Standardize academic performance across different education systems and countries.",
      },
      {
        title: "Transcript authenticity verification",
        description:
          "Verify the authenticity of academic credentials to ensure trust and prevent fraud.",
      },
      {
        title: "Longitudinal performance data",
        description:
          "Track candidate improvement over time with historical mission performance data.",
      },
    ],
    color: "#10B981",
    imageUrl: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=900&auto=format&fit=crop&q=80",
  }
];

const Card = ({ i, project, progress, range, targetScale }) => {
  const container = useRef(null);
  const scale = useTransform(progress, range, [1, targetScale]);

  const isEven = i % 2 === 0;

  return (
    <div
      ref={container}
      className="card-container"
      style={{
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "sticky",
        top: 0,
      }}
    >
      <motion.div
        style={{
          scale,
          transformOrigin: "top center",
        }}
        className="card-inner"
      >
        <div
          className="card-content"
          style={{
            top: `calc(${i * 28}px)`,
            position: "relative",
            display: "flex",
            flexDirection: isEven ? "row" : "row-reverse",
            height: "80vh",
            width: "95vw",
            maxWidth: "1800px",
            borderRadius: "12px",
            overflow: "hidden",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            background: "rgba(28, 28, 30, 0.5)",
            backdropFilter: "blur(12px)",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "linear-gradient(135deg, rgba(106, 13, 173, 0.1) 0%, transparent 50%, rgba(147, 51, 234, 0.05) 100%)",
              pointerEvents: "none",
              zIndex: 0,
            }}
          />

          <div
            style={{
              width: "50%",
              height: "100%",
              padding: "clamp(40px, 5vw, 96px)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              background: "#000",
              position: "relative",
              zIndex: 10,
            }}
          >
            <h2
              style={{
                fontSize: "clamp(2.25rem, 4.5vw, 4rem)",
                fontFamily: "Georgia, serif",
                fontWeight: 400,
                lineHeight: 1.1,
                color: "#fff",
                marginBottom: "2rem",
              }}
            >
              {project.subtitle || project.title}
            </h2>

            {project.description && (
              <p
                style={{
                  fontSize: "clamp(1.1rem, 1.35vw, 1.35rem)",
                  fontWeight: 100,
                  color: "rgba(255, 255, 255, 0.8)",
                  marginBottom: "2.5rem",
                  lineHeight: 1.6,
                  maxWidth: "600px",
                }}
              >
              {project.description}
            </p>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem", marginBottom: "2rem" }}>
              {project.items.map((item, idx) => (
                <div key={idx}>
                  <h3
                    style={{
                      fontSize: "clamp(1.15rem, 1.5vw, 1.4rem)",
                      fontWeight: 400,
                      marginBottom: "0.75rem",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.75rem",
                      color: "#fff",
                    }}
                  >
                    <span
                      style={{
                        height: "6px",
                        width: "6px",
                        borderRadius: "50%",
                        flexShrink: 0,
                        backgroundColor: project.color,
                      }}
                    />
                    {item.title}
                  </h3>
                  <p
                    style={{
                      fontSize: "clamp(0.95rem, 1.2vw, 1.1rem)",
                      fontWeight: 100,
                      lineHeight: 1.5,
                      color: "rgba(255, 255, 255, 0.8)",
                      paddingLeft: "1.25rem",
                    }}
                  >
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              position: "relative",
              width: "50%",
              height: "100%",
              overflow: "hidden",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#0A0A0C",
            }}
          >
            <div
              style={{
                position: "relative",
                width: "85%",
                height: "85%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "24px",
                  background: "linear-gradient(135deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0.02) 50%, rgba(255,255,255,0.05) 100%)",
                  backdropFilter: "blur(20px)",
                  WebkitBackdropFilter: "blur(20px)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  boxShadow: "0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.2)",
                }}
              />

              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: "16px",
                  right: "16px",
                  height: "1px",
                  borderRadius: "9999px",
                  background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.3) 50%, transparent 100%)",
                }}
              />

               <div
                 style={{
                   position: "relative",
                   width: "calc(100% - 32px)",
                   height: "calc(100% - 32px)",
                   borderRadius: "16px",
                   overflow: "hidden",
                 }}
               >
                <img
                  src={project.imageUrl}
                  alt={project.title}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
               </div>

            </div>

          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default function Cards() {
  const container = useRef(null);
  
  const { scrollYProgress } = useScroll({
    target: container,
    offset: ["start start", "end end"],
  });

  return (
    <main
      style={{
        position: "relative",
        background: "#0D0D0D",
        minHeight: "100vh",
    
      }}
    >
      <div ref={container} style={{ position: "relative" }}>
        {projects.map((project, i) => {
          const targetScale = 1 - (projects.length - i) * 0.04;
          return (
            <Card
              key={`card-${i}`}
              i={i}
              project={project}
              progress={scrollYProgress}
              range={[i * (1 / projects.length), 1]}
              targetScale={targetScale}
            />
          );
        })}
      </div>
    </main>
  );
}