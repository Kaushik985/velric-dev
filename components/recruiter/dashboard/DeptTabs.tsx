import type { DepartmentGroup } from "@/types/recruiterRoles";

interface DeptTabsProps {
  departments: DepartmentGroup[];
  activeId: string;
  onChange: (id: string) => void;
}

/** Pill-style department tabs with applicant-count badges (spec §Department Tabs). */
export function DeptTabs({ departments, activeId, onChange }: DeptTabsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {departments.map((dept) => {
        const active = dept.id === activeId;
        return (
          <button
            key={dept.id}
            type="button"
            onClick={() => onChange(dept.id)}
            className={`flex items-center gap-2 rounded-pill border px-4 py-2 text-sm font-medium transition-colors ${
              active
                ? "border-purple-primary bg-purple-primary text-white"
                : "border-line bg-white text-ink-soft hover:border-purple-light hover:text-purple-primary"
            }`}
          >
            {dept.name}
            <span
              className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                active ? "bg-white/20 text-white" : "bg-purple-pale text-purple-primary"
              }`}
            >
              {dept.totalApplicants}
            </span>
          </button>
        );
      })}
    </div>
  );
}
