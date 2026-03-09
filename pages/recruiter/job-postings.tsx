import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import RecruiterDashboardLayout from "@/components/layouts/RecruiterDashboardLayout";
import JobPostingsList from "@/components/recruiter/JobPostingsList";

export default function JobPostingsPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check authentication
    const userDataString = localStorage.getItem("velric_user");
    if (!userDataString) {
      router.push("/login");
      return;
    }

    try {
      const userData = JSON.parse(userDataString);
      const isRecruiter = Boolean(userData.isRecruiter || userData.is_recruiter);

      if (!isRecruiter) {
        router.push("/user-dashboard");
        return;
      }

      setIsLoading(false);
    } catch (error) {
      console.error("Error parsing user data:", error);
      router.push("/login");
    }
  }, [router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0D0D0D]">
        <div className="text-white">Loading...</div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Hiring Roles | Velric</title>
        <meta name="description" content="Manage your hiring roles" />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <RecruiterDashboardLayout>
        <JobPostingsList />
      </RecruiterDashboardLayout>
    </>
  );
}
