import { useEffect, ReactElement } from "react";
import { useRouter } from "next/router";
import DashboardLayout from "@/components/layouts/DashboardLayout";
import { ProtectedDashboardRoute } from "../components/auth/ProtectedRoute";
import { NextPageWithLayout } from "./_app";

/**
 * Settings has been consolidated into Profile. Redirect /settings -> /profile.
 */
function SettingsRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/profile");
  }, [router]);

  return null;
}

const SettingsPage: NextPageWithLayout = SettingsRedirect;

SettingsPage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="profile">{page}</DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default SettingsPage;

export async function getServerSideProps() {
  return {
    redirect: {
      destination: "/profile",
      permanent: true,
    },
  };
}
