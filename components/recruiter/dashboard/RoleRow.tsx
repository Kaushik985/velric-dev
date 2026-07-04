import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { CandidateRowData, RoleGroup } from "@/types/recruiterRoles";
import { CandidateTable } from "./CandidateTable";
import { scoreTextClass } from "./atoms";

interface RoleRowProps {
  role: RoleGroup;
  departmentName: string;
  defaultOpen?: boolean;
  onSelectCandidate: (candidate: CandidateRowData, role: RoleGroup) => void;
  selectedCandidateId?: string | null;
}

/** Collapsible role card (spec §Role Row): chevron, title, dept tag, counts. */
export function RoleRow({
  role,
  departmentName,
  defaultOpen = true,
  onSelectCandidate,
  selectedCandidateId,
}: RoleRowProps) {
  const [open, setOpen] = useState(defaultOpen);

  const avgScore =
    role.candidates.length > 0
      ? Math.round(
          role.candidates.reduce((sum, c) => sum + c.score, 0) /
            role.candidates.length
        )
      : 0;

  return (
    <div className="overflow-hidden rounded-card border border-line bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-page"
      >
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-ink-faint transition-transform ${
            open ? "" : "-rotate-90"
          }`}
        />

        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-ink">{role.title}</div>
          <div className="text-xs text-ink-faint">{departmentName}</div>
        </div>

        {role.candidates.length > 0 && (
          <div className="hidden text-right sm:block">
            <div
              className={`text-sm font-semibold tabular-nums ${scoreTextClass(avgScore)}`}
            >
              {avgScore}
            </div>
            <div className="text-xs text-ink-faint">avg score</div>
          </div>
        )}

        <div className="text-right">
          <div className="text-sm font-semibold tabular-nums text-ink">
            {role.totalApplicants}
          </div>
          <div className="text-xs text-ink-faint">applicants</div>
        </div>
      </button>

      {open && (
        <div className="border-t border-line">
          <CandidateTable
            candidates={role.candidates}
            onSelect={(candidate) => onSelectCandidate(candidate, role)}
            selectedId={selectedCandidateId}
          />
        </div>
      )}
    </div>
  );
}
