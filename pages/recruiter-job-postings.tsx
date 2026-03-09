"use client";

import Head from "next/head";
import { ReactElement } from "react";
import { motion } from "framer-motion";
import { Briefcase } from "lucide-react";
import { ProtectedDashboardRoute } from "../components/auth/ProtectedRoute";
import { AccessCodeGuard } from "../components/recruiter/AccessCodeGuard";
import RecruiterDashboardLayout from "../components/layouts/RecruiterDashboardLayout";
import Breadcrumb from "../components/ui/Breadcrumb";
import JobPostingsList from "../components/recruiter/JobPostingsList";
import { NextPageWithLayout } from "./_app";

function JobPostingsPageContent() {
  return (
    <>
      <Head>
        <title>Hiring Roles | Velric</title>
        <meta
          name="description"
          content="Manage your hiring roles for candidate matching"
        />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        {/* Breadcrumb */}
        <div className="mb-4">
          <Breadcrumb
            items={[
              { label: 'Hiring Roles', icon: <Briefcase strokeWidth={1.1} className="w-5 h-5" /> },
            ]}
          />
        </div>

        {/* Job Postings List */}
        <JobPostingsList />
      </motion.div>
    </>
  );
}

const JobPostingsPage: NextPageWithLayout = () => {
  return (
    <ProtectedDashboardRoute>
      <AccessCodeGuard>
        <JobPostingsPageContent />
      </AccessCodeGuard>
    </ProtectedDashboardRoute>
  );
};

JobPostingsPage.getLayout = function getLayout(page: ReactElement) {
  return <RecruiterDashboardLayout activeTab="job-postings">{page}</RecruiterDashboardLayout>;
};

export default JobPostingsPage;
