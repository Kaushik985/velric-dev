import Head from "next/head";
import { useState, useEffect, ReactElement } from "react";
import { useRouter } from "next/router";
import RecruiterDashboardLayout from "@/components/layouts/RecruiterDashboardLayout";
import CompanyMessaging from "@/components/recruiter/CompanyMessaging";
import { ProtectedDashboardRoute } from "@/components/auth/ProtectedRoute";
import { NextPageWithLayout } from "./_app";
import { usePermissions } from "@/hooks/usePermissions";

function MessagingContent() {
  const router = useRouter();
  const { can } = usePermissions();
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    const userData = localStorage.getItem("velric_user");
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        setUserId(parsedUser.id);
        setUserName(parsedUser.name);
        
        // Check if user has permission to send messages
        if (can('messaging', 'send')) {
          setHasAccess(true);
        } else {
          // Redirect viewers to dashboard
          router.push('/recruiter-dashboard');
        }
      } catch (error) {
        console.error("Error parsing user data:", error);
      }
    }
  }, [can, router]);

  if (!userId || !userName || !hasAccess) {
    return null;
  }

  return (
    <>
      <Head>
        <title>Company Chat | Velric Recruiter</title>
      </Head>
      <div className="h-[calc(100vh-112px)] w-full">
        <CompanyMessaging userId={userId} userName={userName} />
      </div>
    </>
  );
}

const MessagingPage: NextPageWithLayout = () => {
  return <MessagingContent />;
};

MessagingPage.getLayout = (page: ReactElement) => (
  <ProtectedDashboardRoute>
    <RecruiterDashboardLayout activeTab="messaging">{page}</RecruiterDashboardLayout>
  </ProtectedDashboardRoute>
);

export default MessagingPage;
