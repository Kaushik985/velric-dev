import React from "react";
import Head from "next/head";
import LegalPageLayout from "@/components/legal/LegalPageLayout";
import { privacyPolicy } from "@/data/legal/privacyPolicy";

export default function PrivacyPolicyPage() {
  return (
    <>
      <Head>
        <title>Privacy Policy | Velric</title>
        <meta name="description" content="Velric Privacy Policy. How we collect, use, and protect your information." />
      </Head>
      <LegalPageLayout
      title={privacyPolicy.title}
      lastUpdated={privacyPolicy.lastUpdated}
      dateLabel="Effective Date"
      sections={privacyPolicy.sections}
    />
    </>
  );
}
