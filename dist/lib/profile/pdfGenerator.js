"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateProfilePDF = generateProfilePDF;
exports.downloadProfilePDF = downloadProfilePDF;
const jspdf_1 = __importDefault(require("jspdf"));
/* ======================================================
   LAYOUT & THEME
====================================================== */
const PAGE = {
    w: 210,
    h: 297,
    m: 16,
};
const COLORS = {
    primary: [15, 23, 42],
    secondary: [71, 85, 105],
    muted: [100, 116, 139],
    accent: [79, 70, 229],
    border: [226, 232, 240],
    success: [22, 163, 74],
    danger: [239, 68, 68],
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
const toArray = (v) => !v ? [] : Array.isArray(v) ? v : [v];
const formatTimeSlots = (slots) => {
    if (!slots?.length)
        return "";
    const first = slots[0];
    if (typeof first === "string")
        return slots.join(", ");
    return slots
        .map((s) => (s.day ? `${s.day}: ${(s.slots || []).join(", ")}` : (s.slots || []).join(", ")))
        .filter(Boolean)
        .join("; ");
};
const formatDate = (d) => d ? new Date(d).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "";
const setColor = (pdf, c) => pdf.setTextColor(c[0], c[1], c[2]);
/* ======================================================
   PDF GENERATOR
====================================================== */
function generateProfilePDF(data) {
    const pdf = new jspdf_1.default("p", "mm", "a4");
    let y = PAGE.m;
    const width = PAGE.w - PAGE.m * 2;
    const pageBreak = (h = 10) => {
        if (y + h > PAGE.h - PAGE.m) {
            pdf.addPage();
            y = PAGE.m;
        }
    };
    const section = (title) => {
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
    const text = (t, bold = false) => {
        if (!t)
            return;
        pdf.setFont("helvetica", bold ? "bold" : "normal");
        pdf.setFontSize(FONT.body);
        setColor(pdf, COLORS.secondary);
        const lines = pdf.splitTextToSize(t, width);
        lines.forEach((l) => {
            pageBreak(6);
            pdf.text(l, PAGE.m, y);
            y += 5;
        });
    };
    const textKeyValue = (key, value) => {
        if (value == null || value === "")
            return;
        pageBreak(6);
        pdf.setFontSize(FONT.body);
        setColor(pdf, COLORS.secondary);
        pdf.setFont("helvetica", "bold");
        pdf.text(`${key}: `, PAGE.m, y);
        const keyW = pdf.getTextWidth(`${key}: `);
        pdf.setFont("helvetica", "normal");
        const valueLines = pdf.splitTextToSize(value, width - keyW);
        valueLines.forEach((l, i) => {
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
    const metaValue = (v) => {
        if (v == null)
            return "";
        if (typeof v === "string")
            return v;
        if (typeof v === "number")
            return String(v);
        if (typeof v === "object" && v !== null) {
            const o = v;
            if (typeof o.url === "string" && o.url)
                return o.url;
            if (typeof o.file === "string" && o.file)
                return o.file;
            return "";
        }
        return "";
    };
    const sep = "  •  ";
    const metaItems = [];
    if (metaValue(data.user.email))
        metaItems.push({ display: metaValue(data.user.email) });
    if (metaValue(data.user.location))
        metaItems.push({ display: metaValue(data.user.location) });
    if (metaValue(data.user.timezone))
        metaItems.push({ display: metaValue(data.user.timezone) });
    const linkedinUrl = metaValue(data.user.linkedin_url);
    if (linkedinUrl)
        metaItems.push({ display: "LinkedIn", url: linkedinUrl.startsWith("http") ? linkedinUrl : undefined });
    const portfolioUrl = metaValue(data.user.portfolio);
    if (portfolioUrl)
        metaItems.push({ display: "Profile", url: portfolioUrl.startsWith("http") ? portfolioUrl : undefined });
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
            }
            else {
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
        if (data.stats?.profileViews != null)
            statParts.push(`Profile Views: ${data.stats.profileViews}`);
        if (data.stats?.profileComplete != null)
            statParts.push(`Profile Complete: ${data.stats.profileComplete ? "Yes" : "No"}`);
        if (data.user.verification_status)
            statParts.push(`Verification: ${String(data.user.verification_status).toUpperCase()}`);
        if (statParts.length) {
            pdf.text(statParts.join("  •  "), PAGE.m, y);
            y += 6;
        }
    }
    /* ======================================================
       SUMMARY
    ===================================================== */
    section("Executive Summary");
    text(data.user.bio ||
        data.user.experience_summary ||
        data.surveyData?.experience_summary);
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
    const domain = missionFocusArr[0] ||
        (typeof industry === "string" ? industry : undefined);
    const clustersSet = new Set();
    if (industry)
        clustersSet.add(industry);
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
            if (logistics.remote_work_international !== undefined && logistics.remote_work_international !== null) {
                textKeyValue("Remote/International", String(logistics.remote_work_international));
            }
            if (logistics.sponsorship_consideration !== undefined && logistics.sponsorship_consideration !== null) {
                textKeyValue("Sponsorship Consideration", String(logistics.sponsorship_consideration));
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
        data.user.work_experience.forEach((exp) => {
            pageBreak(25);
            pdf.setFont("helvetica", "bold");
            setColor(pdf, COLORS.primary);
            pdf.text(exp.title || "Role", PAGE.m, y);
            setColor(pdf, COLORS.muted);
            pdf.text(`${formatDate(exp.start_date)} – ${exp.end_date ? formatDate(exp.end_date) : "Present"}`, PAGE.w - PAGE.m, y, { align: "right" });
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
        const formatInterviewDate = (d) => d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
        const formatInterviewTime = (i) => {
            const t = i.start_time || i.preferred_time;
            if (t)
                return String(t).substring(0, 5);
            return "—";
        };
        data.interviews.forEach((i) => {
            pageBreak(rowHeight + 4);
            const status = (i.interview_status ?? i.status) ?? "—";
            const statusColor = status === "completed"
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
    }
    else {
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
function downloadProfilePDF(data, name = "candidate") {
    const blob = generateProfilePDF(data);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `velric-profile-${name}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
}
