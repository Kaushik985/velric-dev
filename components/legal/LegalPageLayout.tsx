import React from "react";
import Navbar from "@/components/v2/navbar";
import Footer from "@/components/v2/footer";

export type LegalSection = {
  id: string;
  title: string;
  content: string | string[];
};

type LegalPageLayoutProps = {
  title: string;
  lastUpdated: string;
  /** e.g. "Last updated" or "Effective Date" */
  dateLabel?: string;
  sections: LegalSection[];
};

const LEGAL_EMAILS = ["legal@velric.ai", "legal@Velric.ai", "contact@velric.ai"] as const;

function linkEmailsInText(text: string) {
  let result: React.ReactNode[] = [text];
  for (const email of LEGAL_EMAILS) {
    if (!text.includes(email)) continue;
    const next: React.ReactNode[] = [];
    result.forEach((node) => {
      if (typeof node !== "string") {
        next.push(node);
        return;
      }
      const parts = node.split(email);
      parts.forEach((p, i) => {
        next.push(p);
        if (i < parts.length - 1) {
          next.push(
            <a
              key={`${email}-${i}`}
              href={`mailto:${email}`}
              className="text-[#00D9FF] underline hover:no-underline"
            >
              {email}
            </a>
          );
        }
      });
    });
    result = next;
  }
  return result.length === 1 && typeof result[0] === "string" ? result[0] : <>{result}</>;
}

function renderParagraph(text: string) {
  const parts = text.split(/\n/);
  if (parts.length <= 1) return <>{linkEmailsInText(text)}</>;
  return (
    <>
      {parts.map((line, j) => (
        <span key={j}>
          {j > 0 && <br />}
          {linkEmailsInText(line)}
        </span>
      ))}
    </>
  );
}

function renderSectionContent(content: string | string[]) {
  if (typeof content === "string") {
    const paragraphs = content.split(/\n\n+/).filter(Boolean);
    if (paragraphs.length <= 1) {
      return <>{renderParagraph(content)}</>;
    }
    return (
      <div className="space-y-3">
        {paragraphs.map((p, i) => (
          <p key={i}>{renderParagraph(p)}</p>
        ))}
      </div>
    );
  }
  return (
    <ul className="list-disc pl-6 space-y-1">
      {content.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export default function LegalPageLayout({
  title,
  lastUpdated,
  dateLabel = "Last updated",
  sections,
}: LegalPageLayoutProps) {
  return (
    <div className="bg-[#0D0D0D] text-white min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-grow max-w-4xl mx-auto px-4 md:px-8 lg:px-16 pt-40 mb-24 space-y-10">
        <section>
          <h1 className="text-4xl md:text-5xl font-bold text-[#F5F5F5] mb-4">
            {title}
          </h1>
          <p className="text-white/80 text-lg">{dateLabel}: {lastUpdated}</p>
        </section>
        {sections.map((sec) => (
          <section key={sec.id}>
            {sec.title ? (
              <h2 className="text-2xl font-semibold text-[#00D9FF] mb-2">
                {sec.title}
              </h2>
            ) : null}
            <div className="text-white/70">
              {renderSectionContent(sec.content)}
            </div>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
