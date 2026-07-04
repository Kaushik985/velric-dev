/**
 * Unit tests for the candidate status workflow (P0 §4) and the recruiter
 * dashboard row helpers (P0 §1): state-machine legality, candidate-facing
 * copy completeness, top-skill extraction from loosely-shaped resume JSON,
 * and score conversion/banding.
 */

import {
  CANDIDATE_STATUSES,
  CandidateStatus,
  STATUS_LABELS,
  canTransition,
  isCandidateStatus,
  isTerminal,
  nextStatus,
  transitionError,
} from "../lib/status/stateMachine";
import {
  CANDIDATE_STATUS_MESSAGES,
  generateDecisionInboxMessage,
  inboxMessageForStatus,
} from "../lib/status/statusMessages";
import {
  extractTopSkills,
  scoreBand,
  toDisplayScore,
} from "../utils/candidateRowUtils";

describe("stateMachine", () => {
  it("allows the full forward pipeline in order", () => {
    const forward: CandidateStatus[] = [
      "new_applicant",
      "under_review",
      "mission_assigned",
      "mission_completed",
      "moved_to_interview",
      "offer",
    ];
    for (let i = 0; i < forward.length - 1; i++) {
      expect(canTransition(forward[i], forward[i + 1])).toBe(true);
    }
  });

  it("allows skipping stages forward but never moving backwards", () => {
    expect(canTransition("new_applicant", "moved_to_interview")).toBe(true);
    expect(canTransition("under_review", "offer")).toBe(true);
    expect(canTransition("moved_to_interview", "under_review")).toBe(false);
    expect(canTransition("mission_completed", "mission_assigned")).toBe(false);
  });

  it("allows rejection from every non-terminal state and never from terminal states", () => {
    for (const status of CANDIDATE_STATUSES) {
      if (isTerminal(status)) {
        expect(canTransition(status, "rejected")).toBe(false);
      } else {
        expect(canTransition(status, "rejected")).toBe(true);
      }
    }
  });

  it("blocks self-transitions and any move out of terminal states", () => {
    expect(canTransition("under_review", "under_review")).toBe(false);
    expect(canTransition("rejected", "under_review")).toBe(false);
    expect(canTransition("offer", "moved_to_interview")).toBe(false);
  });

  it("accepts any status when there is no progress row yet", () => {
    expect(canTransition(null, "mission_assigned")).toBe(true);
    expect(canTransition(undefined, "rejected")).toBe(true);
  });

  it("nextStatus walks the pipeline and stops at the end / terminal states", () => {
    expect(nextStatus("new_applicant")).toBe("under_review");
    expect(nextStatus("mission_completed")).toBe("moved_to_interview");
    expect(nextStatus("moved_to_interview")).toBe("offer");
    expect(nextStatus("offer")).toBeNull();
    expect(nextStatus("rejected")).toBeNull();
  });

  it("explains illegal transitions with the human-readable labels", () => {
    expect(transitionError("moved_to_interview", "under_review")).toContain(
      "backwards"
    );
    expect(transitionError("rejected", "offer")).toContain("terminal");
    expect(transitionError("under_review", "under_review")).toContain("already");
    expect(transitionError("under_review", "moved_to_interview")).toBeNull();
  });

  it("isCandidateStatus guards unknown values", () => {
    expect(isCandidateStatus("mission_assigned")).toBe(true);
    expect(isCandidateStatus("in-progress")).toBe(false);
    expect(isCandidateStatus(null)).toBe(false);
  });
});

describe("statusMessages", () => {
  it("has candidate-facing copy and a label for every status", () => {
    for (const status of CANDIDATE_STATUSES) {
      expect(CANDIDATE_STATUS_MESSAGES[status]).toBeTruthy();
      expect(STATUS_LABELS[status]).toBeTruthy();
    }
  });

  it("renders the product-doc copy for the key statuses", () => {
    expect(CANDIDATE_STATUS_MESSAGES.new_applicant).toBe(
      "Your application has been received."
    );
    expect(CANDIDATE_STATUS_MESSAGES.under_review).toBe(
      "Your profile is under review."
    );
    expect(CANDIDATE_STATUS_MESSAGES.moved_to_interview).toBe(
      "You've been moved to the interview stage."
    );
    expect(CANDIDATE_STATUS_MESSAGES.mission_assigned).toBe(
      "Your next step is to complete the assigned assessment."
    );
    expect(CANDIDATE_STATUS_MESSAGES.rejected).toBe(
      "This role is no longer moving forward."
    );
  });

  it("does not notify on the initial new_applicant write, notifies on the rest", () => {
    expect(inboxMessageForStatus("new_applicant", {})).toBeNull();
    for (const status of CANDIDATE_STATUSES.filter((s) => s !== "new_applicant")) {
      const msg = inboxMessageForStatus(status, {
        candidateName: "Ana",
        jobTitle: "Data Analyst",
      });
      expect(msg).not.toBeNull();
      expect(msg!.title.length).toBeGreaterThan(0);
      expect(msg!.message).toContain("Ana");
    }
  });

  it("includes the humanized rejection reason", () => {
    const msg = inboxMessageForStatus("rejected", {
      candidateName: "Ana",
      reason: "skills-mismatch",
    });
    expect(msg!.message).toContain("Skills Mismatch");
  });

  it("keeps the decision-artifact copy (offer terms) intact", () => {
    const offer = generateDecisionInboxMessage(
      "offer",
      { jobTitle: "Data Analyst", salary: "$90k", startDate: "2026-08-01" },
      "Rita Recruiter",
      "Ana"
    );
    expect(offer.title).toContain("Data Analyst");
    expect(offer.message).toContain("$90k");
    expect(offer.message).toContain("Rita Recruiter");
  });
});

describe("extractTopSkills", () => {
  it("extracts from a plain string array", () => {
    expect(
      extractTopSkills({ skills: ["Python", "SQL", "Excel", "R"] }, null)
    ).toEqual(["Python", "SQL", "Excel"]);
  });

  it("extracts from object arrays with name/skill keys", () => {
    expect(
      extractTopSkills(
        { skills: [{ name: "Go" }, { skill: "Rust" }, { title: "C++" }] },
        null
      )
    ).toEqual(["Go", "Rust", "C++"]);
  });

  it("extracts from category-grouped skill objects", () => {
    expect(
      extractTopSkills(
        { skills: { technical: ["React", "Node"], soft: ["Communication"] } },
        null
      )
    ).toEqual(["React", "Node", "Communication"]);
  });

  it("parses stringified JSON and falls back to survey strengths", () => {
    expect(extractTopSkills('{"skills":["Figma"]}', ["Research", "Ops"])).toEqual([
      "Figma",
      "Research",
      "Ops",
    ]);
    expect(extractTopSkills(null, ["A", "B", "C", "D"])).toEqual(["A", "B", "C"]);
  });

  it("dedupes, trims, and survives garbage input", () => {
    expect(
      extractTopSkills({ skills: [" SQL ", "SQL", 42, null, {}] }, null)
    ).toEqual(["SQL"]);
    expect(extractTopSkills("not-json", null)).toEqual([]);
    expect(extractTopSkills(undefined, undefined)).toEqual([]);
  });
});

describe("score display", () => {
  it("converts the canonical 0–10 score to 0–100 display", () => {
    expect(toDisplayScore(7.5)).toBe(75);
    expect(toDisplayScore(10)).toBe(100);
    expect(toDisplayScore(0)).toBe(0);
    expect(toDisplayScore(null)).toBe(0);
    expect(toDisplayScore(12)).toBe(100); // clamped
    expect(toDisplayScore(-1)).toBe(0); // clamped
  });

  it("applies the spec color bands (green ≥85, yellow 70–84, red <70)", () => {
    expect(scoreBand(92)).toBe("high");
    expect(scoreBand(85)).toBe("high");
    expect(scoreBand(84)).toBe("mid");
    expect(scoreBand(70)).toBe("mid");
    expect(scoreBand(69)).toBe("low");
    expect(scoreBand(0)).toBe("low");
  });
});
