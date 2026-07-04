import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import type { CandidateStatus } from "@/lib/status/stateMachine";
import type { CandidateRowData, RoleGroup } from "@/types/recruiterRoles";
import { useRecruiterRoles } from "@/hooks/useRecruiterRoles";
import { useSnackbar } from "@/hooks/useSnackbar";
import { DeptTabs } from "./DeptTabs";
import { RoleRow } from "./RoleRow";
import { CandidatePanel } from "./CandidatePanel";

/**
 * Recruiter dashboard v2 container: department tabs → collapsible role rows →
 * candidate tables → slide-in candidate panel. Active department persists in
 * the URL (?dept=) per spec.
 */
export function RecruiterRolesView() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { departments, totalApplicants, loading, error, changeStatus } =
    useRecruiterRoles();

  const [activeDeptId, setActiveDeptId] = useState<string | null>(null);
  const [selected, setSelected] = useState<{
    candidate: CandidateRowData;
    role: RoleGroup;
  } | null>(null);

  // Resolve active department: URL param → first department.
  useEffect(() => {
    if (departments.length === 0) return;
    const urlDept = typeof router.query.dept === "string" ? router.query.dept : null;
    const valid = departments.some((d) => d.id === (urlDept ?? activeDeptId));
    if (!valid || !activeDeptId) {
      const next =
        urlDept && departments.some((d) => d.id === urlDept)
          ? urlDept
          : departments[0].id;
      setActiveDeptId(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [departments, router.query.dept]);

  const activeDept = useMemo(
    () => departments.find((d) => d.id === activeDeptId) ?? departments[0] ?? null,
    [departments, activeDeptId]
  );

  function selectDept(id: string) {
    setActiveDeptId(id);
    router.replace(
      { pathname: router.pathname, query: { ...router.query, dept: id } },
      undefined,
      { shallow: true }
    );
  }

  // Keep the selected candidate's row data fresh after optimistic updates.
  const selectedCandidate = useMemo(() => {
    if (!selected) return null;
    for (const dept of departments) {
      for (const role of dept.roles) {
        if (role.id !== selected.role.id) continue;
        const found = role.candidates.find((c) => c.id === selected.candidate.id);
        if (found) return { candidate: found, role };
      }
    }
    return selected;
  }, [selected, departments]);

  const shortlistRank = useMemo(() => {
    if (!selectedCandidate) return null;
    const index = selectedCandidate.role.candidates.findIndex(
      (c) => c.id === selectedCandidate.candidate.id
    );
    return index >= 0 ? index + 1 : null;
  }, [selectedCandidate]);

  async function handleChangeStatus(
    candidate: CandidateRowData,
    role: RoleGroup,
    status: CandidateStatus
  ) {
    const result = await changeStatus(candidate.id, role.id, status, candidate.status);
    if (result.ok) {
      showSnackbar(
        status === "rejected"
          ? `${candidate.name} rejected — role-specific missions cancelled`
          : `${candidate.name} moved forward`,
        "success"
      );
    } else {
      showSnackbar(result.error || "Status change failed", "error");
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-9 w-72 animate-pulse rounded-pill bg-line/60" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-card bg-line/60" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <p className="rounded-card border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
        {error}
      </p>
    );
  }

  if (departments.length === 0) {
    return (
      <div className="rounded-card border border-line bg-white p-8 text-center">
        <p className="text-sm font-medium text-ink">No roles with applicants yet</p>
        <p className="mt-1 text-sm text-ink-soft">
          Candidates appear here once they apply to one of your job postings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink">Recruiter Dashboard</h1>
          <p className="mt-0.5 text-sm text-ink-soft">
            {totalApplicants} total applicant{totalApplicants === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      <DeptTabs
        departments={departments}
        activeId={activeDept?.id ?? ""}
        onChange={selectDept}
      />

      <div className="space-y-3">
        {activeDept?.roles.map((role) => (
          <RoleRow
            key={role.id}
            role={role}
            departmentName={activeDept.name}
            onSelectCandidate={(candidate, r) => setSelected({ candidate, role: r })}
            selectedCandidateId={selectedCandidate?.candidate.id ?? null}
          />
        ))}
      </div>

      <CandidatePanel
        candidate={selectedCandidate?.candidate ?? null}
        role={selectedCandidate?.role ?? null}
        departmentName={activeDept?.name ?? null}
        shortlistRank={shortlistRank}
        open={selected != null}
        onClose={() => setSelected(null)}
        onChangeStatus={handleChangeStatus}
      />
    </div>
  );
}
