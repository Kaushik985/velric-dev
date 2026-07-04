import { Inter } from "next/font/google";
import { ProtectedDashboardRoute } from "@/components/auth/ProtectedRoute";
import RecruiterDashboardLayout from "@/components/layouts/RecruiterDashboardLayout";
import { RecruiterRolesView } from "@/components/recruiter/dashboard/RecruiterRolesView";

const inter = Inter({ subsets: ["latin"], display: "swap" });

/**
 * Recruiter dashboard v2 (P0 §1): light-theme department → role → candidate
 * hierarchy with slide-in candidate profile panel (§2), PDF download (§3), and
 * status workflow actions (§4).
 */
export default function RecruiterPipelinePage() {
  return (
    <ProtectedDashboardRoute>
      <div className={inter.className}>
        <RecruiterDashboardLayout activeTab="pipeline" variant="light">
          <RecruiterRolesView />
        </RecruiterDashboardLayout>
      </div>
    </ProtectedDashboardRoute>
  );
}
