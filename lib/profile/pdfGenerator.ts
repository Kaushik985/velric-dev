import jsPDF from "jspdf";

/* ======================================================
   TYPES
====================================================== */

type RGB = [number, number, number];

export interface ProfileData {
  user: {
    name?: string;
    email?: string;
    location?: string;
    timezone?: string;
    role?: string;
    level?: string;
    linkedin_url?: string;
    portfolio?: string;
    bio?: string;
    tools_skills?: string[];
    work_experience?: any[];
    education_level?: string;
    industry?: string;
    mission_focus?: string[] | string;
    strength_areas?: string[] | string;
    learning_preference?: string;
    verification_status?: string;
    experience_summary?: string;
  };
  velricStats?: {
    averageVelricScore?: number;
    missionsCompleted?: number;
  };
  stats?: {
    profileViews?: number;
    profileComplete?: boolean;
  };
  interviews?: any[];
  surveyData?: {
    experience_summary?: string;
    education_level?: string;
    industry?: string;
    level?: string;
    learning_preference?: string;
    year_of_graduation?: number | string;
    joining_availability?: string;
    mission_focus?: string[] | string;
    mission_subareas?: string[];
    strength_areas?: string[] | string;
    logistics_preferences?: {
      current_region?: string;
      legal_authorized_work?: string;
      requires_sponsorship?: string;
      relocation_openness?: string;
      work_preference?: string;
      remote_work_international?: boolean | string;
      sponsorship_consideration?: boolean | string;
      legal_work_regions?: string[];
    };
    interview_availability?: {
      timezone?: string;
      timeSlots?: string[] | { day?: string; slots?: string[] }[];
    };
  };
}

/* ======================================================
   LAYOUT & THEME
====================================================== */

const PAGE = {
  w: 210,
  h: 297,
  m: 16,
};

const COLORS = {
  primary: [15, 23, 42] as RGB,
  secondary: [71, 85, 105] as RGB,
  muted: [100, 116, 139] as RGB,
  accent: [79, 70, 229] as RGB,
  border: [226, 232, 240] as RGB,
  success: [22, 163, 74] as RGB,
  danger: [239, 68, 68] as RGB,
};

const FONT = {
  title: 22,
  subtitle: 12,
  section: 11,
  body: 10,
  small: 9,
};

/* ======================================================
   HELPERS
====================================================== */

const toArray = (v?: string | string[] | null) =>
  !v ? [] : Array.isArray(v) ? v : [v];

const formatTimeSlots = (slots: string[] | { day?: string; slots?: string[] }[] | undefined): string => {
  if (!slots?.length) return "";
  const first = slots[0];
  if (typeof first === "string") return slots.join(", ");
  return (slots as { day?: string; slots?: string[] }[])
    .map((s) => (s.day ? `${s.day}: ${(s.slots || []).join(", ")}` : (s.slots || []).join(", ")))
    .filter(Boolean)
    .join("; ");
};

const formatDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "";

const setColor = (pdf: jsPDF, c: RGB) =>
  pdf.setTextColor(c[0], c[1], c[2]);

/* ======================================================
   PDF GENERATOR
====================================================== */

export function generateProfilePDF(data: ProfileData): Blob {
  const pdf = new jsPDF("p", "mm", "a4");
  let y = PAGE.m;
  const width = PAGE.w - PAGE.m * 2;

  const pageBreak = (h = 10) => {
    if (y + h > PAGE.h - PAGE.m) {
      pdf.addPage();
      y = PAGE.m;
    }
  };

  const section = (title: string) => {
    pageBreak(20);
    y += 6;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(FONT.section);
    setColor(pdf, COLORS.primary);
    pdf.text(title.toUpperCase(), PAGE.m, y);
    y += 2;
    pdf.setDrawColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
    pdf.setLineWidth(0.4);
    pdf.line(PAGE.m, y, PAGE.w - PAGE.m, y);
    pdf.setLineWidth(0.2);
    y += 6;
  };

  const text = (t?: string, bold = false) => {
    if (!t) return;
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(FONT.body);
    setColor(pdf, COLORS.secondary);
    const lines = pdf.splitTextToSize(t, width);
    lines.forEach((l: string) => {
      pageBreak(6);
      pdf.text(l, PAGE.m, y);
      y += 5;
    });
  };

  const textKeyValue = (key: string, value: string) => {
    if (value == null || value === "") return;
    pageBreak(6);
    pdf.setFontSize(FONT.body);
    setColor(pdf, COLORS.secondary);
    pdf.setFont("helvetica", "bold");
    pdf.text(`${key}: `, PAGE.m, y);
    const keyW = pdf.getTextWidth(`${key}: `);
    pdf.setFont("helvetica", "normal");
    const valueLines = pdf.splitTextToSize(value, width - keyW);
    valueLines.forEach((l: string, i: number) => {
      pdf.text(l, PAGE.m + (i === 0 ? keyW : 0), y);
      y += 5;
    });
  };

  /* ======================================================
     HEADER
  ===================================================== */

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(FONT.title);
  setColor(pdf, COLORS.primary);
  pdf.text(data.user.name || "Candidate Name", PAGE.m, y);
  y += 8;

  if (data.user.role) {
    pdf.setFontSize(FONT.subtitle);
    setColor(pdf, COLORS.accent);
    pdf.text(data.user.role, PAGE.m, y);
    y += 6;
  }

  pdf.setFontSize(FONT.small);
  setColor(pdf, COLORS.muted);

  const metaValue = (v: unknown): string => {
    if (v == null) return "";
    if (typeof v === "string") return v;
    if (typeof v === "number") return String(v);
    if (typeof v === "object" && v !== null) {
      const o = v as Record<string, unknown>;
      if (typeof o.url === "string" && o.url) return o.url;
      if (typeof o.file === "string" && o.file) return o.file;
      return "";
    }
    return "";
  };

  const sep = "  •  ";
  const metaItems: { display: string; url?: string }[] = [];
  if (metaValue(data.user.email)) metaItems.push({ display: metaValue(data.user.email) });
  if (metaValue(data.user.location)) metaItems.push({ display: metaValue(data.user.location) });
  if (metaValue(data.user.timezone)) metaItems.push({ display: metaValue(data.user.timezone) });
  const linkedinUrl = metaValue(data.user.linkedin_url);
  if (linkedinUrl) metaItems.push({ display: "LinkedIn", url: linkedinUrl.startsWith("http") ? linkedinUrl : undefined });
  const portfolioUrl = metaValue(data.user.portfolio);
  if (portfolioUrl) metaItems.push({ display: "Profile", url: portfolioUrl.startsWith("http") ? portfolioUrl : undefined });

  if (metaItems.length) {
    let x = PAGE.m;
    const lineY = y;
    metaItems.forEach((item, idx) => {
      if (idx > 0) {
        pdf.text(sep, x, lineY);
        x += pdf.getTextWidth(sep);
      }
      if (item.url) {
        pdf.textWithLink(item.display, x, lineY, { url: item.url });
      } else {
        pdf.text(item.display, x, lineY);
      }
      x += pdf.getTextWidth(item.display);
    });
    y += 8;
  }

  pdf.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
  pdf.line(PAGE.m, y, PAGE.w - PAGE.m, y);
  y += 8;

  /* ======================================================
     STATS
  ===================================================== */

  if (data.velricStats || data.stats) {
    pdf.setFontSize(FONT.small);
    setColor(pdf, COLORS.muted);
    const statParts = [];
    if (data.velricStats) {
      statParts.push(`Velric Score: ${data.velricStats.averageVelricScore ?? "—"}`);
      statParts.push(`Missions: ${data.velricStats.missionsCompleted ?? "—"}`);
    }
    if (data.stats?.profileViews != null) statParts.push(`Profile Views: ${data.stats.profileViews}`);
    if (data.stats?.profileComplete != null) statParts.push(`Profile Complete: ${data.stats.profileComplete ? "Yes" : "No"}`);
    if (data.user.verification_status) statParts.push(`Verification: ${String(data.user.verification_status).toUpperCase()}`);
    if (statParts.length) {
      pdf.text(statParts.join("  •  "), PAGE.m, y);
      y += 6;
    }
  }

  /* ======================================================
     SUMMARY
  ===================================================== */

  section("Executive Summary");
  text(
    data.user.bio ||
      data.user.experience_summary ||
      data.surveyData?.experience_summary
  );

  /* ======================================================
     BACKGROUND
  ===================================================== */

  section("Background");
  textKeyValue("Education", data.user.education_level || data.surveyData?.education_level || "—");
  textKeyValue("Industry", data.user.industry || data.surveyData?.industry || "—");
  textKeyValue("Level", data.user.level || data.surveyData?.level || "—");
  const gradYear = data.surveyData?.year_of_graduation;
  if (gradYear != null && gradYear !== "") {
    textKeyValue("Graduation Year", String(gradYear));
  }
  const learningPref = data.user.learning_preference || data.surveyData?.learning_preference;
  if (learningPref) {
    textKeyValue("Learning Preference", learningPref);
  }

  /* ======================================================
     SKILLS (Domain & Clusters)
  ===================================================== */

  section("Skills");
  const industry = data.user.industry || data.surveyData?.industry;
  const missionFocusArr = toArray(data.user.mission_focus ?? data.surveyData?.mission_focus);
  const strengthAreasArr = toArray(data.user.strength_areas ?? data.surveyData?.strength_areas);
  const domain =
    missionFocusArr[0] ||
    (typeof industry === "string" ? industry : undefined);
  const clustersSet = new Set<string>();
  if (industry) clustersSet.add(industry);
  missionFocusArr.forEach((m) => clustersSet.add(m));
  strengthAreasArr.forEach((s) => clustersSet.add(s));
  const clusters = Array.from(clustersSet);

  if (domain) {
    textKeyValue("Domain", domain);
    y += 2;
  }
  if (clusters.length) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(FONT.small);
    setColor(pdf, COLORS.secondary);
    const pillHeight = 6;
    const pillPaddingH = 6;
    const rowGap = 2;
    let x = PAGE.m;
    clusters.forEach((label) => {
      const w = pdf.getTextWidth(label) + pillPaddingH * 2;
      if (x + w > PAGE.w - PAGE.m) {
        x = PAGE.m;
        y += pillHeight + rowGap;
      }
      pdf.roundedRect(x, y - 4, w, pillHeight, 2, 2);
      pdf.text(label, x + pillPaddingH, y);
      x += w + 4;
    });
    y += pillHeight + 6;
  }
  if (!domain && !clusters.length) {
    text("No domain or clusters specified");
  }

  /* ======================================================
     AVAILABILITY & LOGISTICS
  ===================================================== */

  const joiningAvail = data.surveyData?.joining_availability;
  const interviewAvail = data.surveyData?.interview_availability;
  const logistics = data.surveyData?.logistics_preferences;
  if (joiningAvail || interviewAvail || logistics) {
    section("Availability & Logistics");
    if (joiningAvail) {
      textKeyValue("Joining Availability", joiningAvail);
    }
    if (interviewAvail) {
      if (interviewAvail.timezone) {
        textKeyValue("Interview Timezone", interviewAvail.timezone);
      }
      const slotsStr = formatTimeSlots(interviewAvail.timeSlots);
      if (slotsStr) {
        textKeyValue("Preferred Slots", slotsStr);
      }
    }
    if (logistics) {
      if (logistics.current_region) {
        textKeyValue("Region", logistics.current_region);
      }
      if (logistics.legal_authorized_work) {
        textKeyValue("Legally authorized to work in country", logistics.legal_authorized_work);
      }
      const sponsor = logistics.requires_sponsorship ?? logistics.sponsorship_consideration;
      if (sponsor !== undefined && sponsor !== null) {
        textKeyValue("Requires sponsorship", String(sponsor));
      }
      if (logistics.relocation_openness) {
        const relLabel =
          logistics.relocation_openness === "within_country"
            ? "Yes, within country"
            : logistics.relocation_openness === "internationally"
              ? "Yes, internationally"
              : logistics.relocation_openness;
        textKeyValue("Open to relocation", relLabel);
      }
      const workPref =
        logistics.work_preference ||
        (logistics.remote_work_international === "yes" ? "Remote/Open" : logistics.remote_work_international === "no" ? "On-site" : null);
      if (workPref) {
        const workLabel =
          workPref === "on_site" ? "On-site" : workPref === "open_to_all" ? "Open to all" : workPref;
        textKeyValue("Work preference", String(workLabel));
      }
      if (Array.isArray(logistics.legal_work_regions) && logistics.legal_work_regions.length > 0) {
        textKeyValue("Legal Work Regions", logistics.legal_work_regions.join(", "));
      }
    }
  }

  /* ======================================================
     EXPERIENCE
  ===================================================== */

  if (data.user.work_experience?.length) {
    section("Professional Experience");

    data.user.work_experience.forEach((exp: any) => {
      pageBreak(25);
      pdf.setFont("helvetica", "bold");
      setColor(pdf, COLORS.primary);
      pdf.text(exp.title || "Role", PAGE.m, y);

      setColor(pdf, COLORS.muted);
      pdf.text(
        `${formatDate(exp.start_date)} – ${exp.end_date ? formatDate(exp.end_date) : "Present"}`,
        PAGE.w - PAGE.m,
        y,
        { align: "right" }
      );
      y += 5;

      if (exp.company) {
        setColor(pdf, COLORS.secondary);
        pdf.text(exp.company, PAGE.m, y);
        y += 5;
      }

      text(exp.description);
      y += 3;
    });
  }

  /* ======================================================
     PREFERENCES
  ===================================================== */

  section("Mission Focus & Strengths");
  const missionFocus = toArray(data.user.mission_focus ?? data.surveyData?.mission_focus);
  if (missionFocus.length) {
    text(missionFocus.join(", "));
  }
  const subareas = toArray(data.surveyData?.mission_subareas);
  if (subareas.length) {
    textKeyValue("Sub-areas / Specializations", subareas.join(", "));
  }
  const strengths = toArray(data.user.strength_areas ?? data.surveyData?.strength_areas);
  if (strengths.length) {
    textKeyValue("Strength Areas", strengths.join(", "));
  }
  if (!missionFocus.length && !subareas.length && !strengths.length) {
    text("No mission focus or strengths specified");
  }

  /* ======================================================
     INTERVIEWS (TABLE)
  ===================================================== */

  section("Interview History");

  if (data.interviews?.length) {
    const cols = ["Type", "Date", "Time", "Status", "Recruiter / Company"];
    const gap = 1;
    const colWidths = [28, 28, 22, 28, width - (28 + 28 + 22 + 28) - 4 * gap];
    const rowHeight = 8;
    const headerY = y;

    // Header row: dark text
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(FONT.small);
    setColor(pdf, COLORS.primary);
    let x = PAGE.m;
    cols.forEach((col, idx) => {
      pdf.text(col, x + 2, headerY + 5);
      x += colWidths[idx] + 1;
    });
    y = headerY + rowHeight;

    // Header underline
    pdf.setDrawColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
    pdf.setLineWidth(0.4);
    pdf.line(PAGE.m, y, PAGE.w - PAGE.m, y);
    y += 4;

    // Data rows
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(FONT.small);
    const formatInterviewDate = (d?: string) =>
      d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
    const formatInterviewTime = (i: any) => {
      const t = i.start_time || i.preferred_time;
      if (t) return String(t).substring(0, 5);
      return "—";
    };

    data.interviews.forEach((i) => {
      pageBreak(rowHeight + 4);
      const status = (i.interview_status ?? i.status) ?? "—";
      const statusColor =
        status === "completed"
          ? COLORS.success
          : status === "rejected"
          ? COLORS.danger
          : COLORS.secondary;

      const recruiterStr = [i.recruiter_name, i.recruiter_company].filter(Boolean).join(" • ") || "—";
      const cells = [
        i.interview_type || "—",
        formatInterviewDate(i.preferred_date),
        formatInterviewTime(i),
        String(status).toUpperCase(),
        recruiterStr,
      ];

      x = PAGE.m;
      cells.forEach((cell, idx) => {
        const w = colWidths[idx];
        const cellText = pdf.splitTextToSize(cell, Math.max(w - 4, 10));
        const firstLine = cellText[0] || "";
        setColor(pdf, idx === 3 ? statusColor : COLORS.secondary);
        pdf.text(firstLine, x + 2, y + 4);
        x += w + 1;
      });
      y += rowHeight;
    });
    y += 4;
  } else {
    text("No interview history available");
  }

  /* ======================================================
     FOOTER
  ===================================================== */

  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setFontSize(8);
    setColor(pdf, COLORS.muted);
    pdf.text(`Page ${i} of ${pages}`, PAGE.w - PAGE.m, PAGE.h - 8, {
      align: "right",
    });
  }

  return pdf.output("blob");
}

/* ======================================================
   DOWNLOAD (BACKWARD COMPATIBLE)
====================================================== */

export function downloadProfilePDF(
  data: ProfileData,
  name = "candidate"
) {
  const blob = generateProfilePDF(data);
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `velric-profile-${name}.pdf`;
  a.click();

  URL.revokeObjectURL(url);
}
