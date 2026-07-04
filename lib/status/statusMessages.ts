/**
 * All candidate-facing status copy in one place:
 *  - short status-tab messages rendered in the candidate app per pipeline status
 *  - inbox notification title/message generated when a status changes
 *  - decision-specific inbox copy (offer / rejection / second interview), moved
 *    here from pages/api/recruiter/candidate-decision.ts so there is exactly one
 *    copy of each message in the codebase.
 */

import { CandidateStatus } from "./stateMachine";

/** Short line shown on the candidate status tab for each pipeline position. */
export const CANDIDATE_STATUS_MESSAGES: Record<CandidateStatus, string> = {
  new_applicant: "Your application has been received.",
  under_review: "Your profile is under review.",
  mission_assigned:
    "Your next step is to complete the assigned assessment.",
  mission_completed:
    "Your assessment has been submitted. The team is reviewing your results.",
  moved_to_interview: "You've been moved to the interview stage.",
  offer: "Congratulations — you have received an offer!",
  rejected: "This role is no longer moving forward.",
};

export interface StatusMessageContext {
  candidateName?: string | null;
  recruiterName?: string | null;
  jobTitle?: string | null;
  reason?: string | null;
}

/**
 * Inbox notification for a pipeline status change. Returns null for statuses
 * that should not notify (e.g. the initial new_applicant write).
 */
export function inboxMessageForStatus(
  status: CandidateStatus,
  ctx: StatusMessageContext
): { title: string; message: string } | null {
  const name = ctx.candidateName || "there";
  const role = ctx.jobTitle ? ` for ${ctx.jobTitle}` : "";

  switch (status) {
    case "new_applicant":
      return null;
    case "under_review":
      return {
        title: "Your application is under review",
        message: `Hi ${name},\n\nYour application${role} is now being reviewed. We'll keep you posted on next steps.`,
      };
    case "mission_assigned":
      return {
        title: "Next step: complete your assessment",
        message: `Hi ${name},\n\nYou've been assigned an assessment${role}. Completing it is your next step in the process — head to your Missions tab to get started.`,
      };
    case "mission_completed":
      return {
        title: "Assessment received",
        message: `Hi ${name},\n\nYour assessment${role} has been received and is being reviewed. We'll update you on next steps soon.`,
      };
    case "moved_to_interview":
      return {
        title: "You've been moved to the interview stage",
        message: `Hi ${name},\n\nGood news — you've been moved to the interview stage${role}. Watch your status tab for scheduling details.`,
      };
    case "offer":
      return {
        title: "🎉 You have an offer",
        message: `Hi ${name},\n\nCongratulations! You have received an offer${role}. Check your inbox for the details.`,
      };
    case "rejected": {
      const reasonText = ctx.reason ? `\n\n**Reason:** ${humanizeReason(ctx.reason)}` : "";
      return {
        title: "Application Update",
        message: `Hi ${name},\n\nThank you for your interest${role}. After careful consideration, the team has decided to move forward with other candidates at this time.${reasonText}\n\nWe appreciate the time you invested and wish you the best in your job search.`,
      };
    }
  }
}

function humanizeReason(reason: string): string {
  return reason.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

/* ---------------------------------------------------------------------------
 * Decision-artifact inbox copy (offer terms / rejection with feedback / second
 * interview). Previously duplicated in candidate-decision.ts and
 * interview/[requestId]/feedback.ts.
 * ------------------------------------------------------------------------- */

export interface DecisionMessageData {
  jobTitle?: string;
  salary?: string;
  startDate?: string;
  offerDetails?: string;
  rejectionReason?: string;
  feedback?: string;
  interviewDate?: string;
  interviewTime?: string;
  interviewType?: string;
  interviewNotes?: string;
}

export function generateDecisionInboxMessage(
  type: "offer" | "reject" | "second-interview",
  data: DecisionMessageData,
  recruiterName: string,
  candidateName: string
): { title: string; message: string } {
  const name = candidateName || "there";

  if (type === "offer") {
    return {
      title: `🎉 Job Offer: ${data.jobTitle}`,
      message: `Hi ${name},\n\nGreat news! ${recruiterName} has extended a job offer for the position of ${data.jobTitle}.\n\n**Salary:** ${data.salary}\n**Start Date:** ${data.startDate}\n\n${data.offerDetails ? `**Details:**\n${data.offerDetails}\n\n` : ""}Please review the offer and respond at your earliest convenience.\n\nCongratulations!`,
    };
  }
  if (type === "reject") {
    const reasonText = data.rejectionReason
      ? `\n\n**Reason:** ${humanizeReason(data.rejectionReason)}`
      : "";
    const feedbackText = data.feedback ? `\n\n**Feedback:**\n${data.feedback}` : "";
    return {
      title: `Application Update`,
      message: `Hi ${name},\n\nThank you for your interest in the position. After careful consideration, ${recruiterName} has decided to move forward with other candidates at this time.${reasonText}${feedbackText}\n\nWe appreciate the time you invested in the interview process and wish you the best in your job search.`,
    };
  }
  if (type === "second-interview") {
    return {
      title: `📅 Second Interview Request`,
      message: `Hi ${name},\n\n${recruiterName} would like to schedule a second interview with you!\n\n**Date:** ${data.interviewDate}\n**Time:** ${data.interviewTime}\n**Type:** ${data.interviewType}\n\n${data.interviewNotes ? `**Notes:**\n${data.interviewNotes}\n\n` : ""}Please confirm your availability.\n\nLooking forward to speaking with you!`,
    };
  }
  return { title: "New Message", message: "You have a new message from a recruiter." };
}
