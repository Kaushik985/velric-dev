import Head from "next/head";
import { ReactElement } from "react";
import { motion } from "framer-motion";
import { Settings as SettingsIcon, Briefcase, Video } from "lucide-react";
import { ProtectedDashboardRoute } from "@/components/auth/ProtectedRoute";
import RecruiterDashboardLayout from "@/components/layouts/RecruiterDashboardLayout";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { ZoomConnectionButton } from "@/components/recruiter/ZoomConnectionButton";
import { NextPageWithLayout } from "../_app";

function SettingsPageContent() {
  return (
    <>
      <Head>
        <title>Settings | Velric Recruiter</title>
        <meta
          name="description"
          content="Manage your recruiter account settings"
        />
      </Head>

      <div className="text-white">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          {/* Breadcrumb */}
          <div className="mb-4">
            <Breadcrumb
              items={[
                { label: 'Recruiter Dashboard', href: '/recruiter-dashboard', icon: <Briefcase strokeWidth={1.1} className="w-5 h-5" /> },
                { label: 'Settings' },
              ]}
            />
          </div>

          <h1 className="text-3xl font-serif font-[400] text-white mb-2">Settings</h1>
          <p className="text-gray-400">
            Manage your recruiter account and preferences
          </p>
        </motion.div>

        {/* Zoom Integration Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-6"
        >
          <h2 className="text-xl font-semibold text-white mb-4">Integrations</h2>
          <ZoomConnectionButton />
        </motion.div>

        {/* Other Settings Placeholder */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white/5 border border-white/10 rounded-xl p-8 text-center"
        >
          <SettingsIcon className="w-16 h-16 text-purple-400 mx-auto mb-4 opacity-50" />
          <h2 className="text-2xl font-semibold mb-2">More Settings</h2>
          <p className="text-gray-400">
            Additional settings coming soon
          </p>
        </motion.div>
      </div>
    </>
  );
}

const SettingsPage: NextPageWithLayout = () => {
  return (
    <ProtectedDashboardRoute>
      <SettingsPageContent />
    </ProtectedDashboardRoute>
  );
};

SettingsPage.getLayout = function getLayout(page: ReactElement) {
  return <RecruiterDashboardLayout activeTab="settings">{page}</RecruiterDashboardLayout>;
};

export default SettingsPage;

