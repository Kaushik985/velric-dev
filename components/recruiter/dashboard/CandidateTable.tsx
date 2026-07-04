import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { CandidateRowData } from "@/types/recruiterRoles";
import { InitialsAvatar, ScoreCell, SkillChips, StatusPill } from "./atoms";

const PAGE_SIZE = 10;

interface CandidateTableProps {
  candidates: CandidateRowData[];
  onSelect: (candidate: CandidateRowData) => void;
  selectedId?: string | null;
}

/**
 * Flat candidate rows (spec §Candidate Table): avatar | name | skills | score |
 * status | action. Paginated with "Load N more" — never all rows at once.
 */
export function CandidateTable({
  candidates,
  onSelect,
  selectedId,
}: CandidateTableProps) {
  const [visible, setVisible] = useState(PAGE_SIZE);

  if (candidates.length === 0) {
    return (
      <div className="px-4 py-8 text-center text-sm text-ink-faint">
        No applicants for this role yet.
      </div>
    );
  }

  const shown = candidates.slice(0, visible);
  const remaining = candidates.length - visible;

  return (
    <div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            <th className="px-4 py-2 text-xs font-medium text-ink-faint">Candidate</th>
            <th className="px-4 py-2 text-xs font-medium text-ink-faint">Skills</th>
            <th className="w-28 px-4 py-2 text-xs font-medium text-ink-faint">Score</th>
            <th className="w-40 px-4 py-2 text-xs font-medium text-ink-faint">Status</th>
            <th className="w-32 px-4 py-2 text-right text-xs font-medium text-ink-faint">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((candidate) => (
            <tr
              key={candidate.id}
              onClick={() => onSelect(candidate)}
              className={`cursor-pointer border-b border-line transition-colors last:border-b-0 hover:bg-purple-bg ${
                selectedId === candidate.id ? "bg-purple-bg" : ""
              }`}
            >
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <InitialsAvatar name={candidate.name} />
                  <span className="text-[13px] font-semibold text-ink">
                    {candidate.name}
                  </span>
                </div>
              </td>
              <td className="px-4 py-2.5">
                <SkillChips skills={candidate.topSkills} />
              </td>
              <td className="px-4 py-2.5">
                <ScoreCell score={candidate.score} />
              </td>
              <td className="px-4 py-2.5">
                <StatusPill status={candidate.status} />
              </td>
              <td className="px-4 py-2.5 text-right">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(candidate);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-purple-primary transition-colors hover:bg-purple-pale"
                >
                  View Profile
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {remaining > 0 && (
        <div className="border-t border-line px-4 py-2 text-center">
          <button
            type="button"
            onClick={() => setVisible((v) => v + PAGE_SIZE)}
            className="text-xs font-medium text-purple-primary transition-colors hover:text-purple-light"
          >
            Load {Math.min(remaining, PAGE_SIZE)} more ↓
          </button>
        </div>
      )}
    </div>
  );
}
