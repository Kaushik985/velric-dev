import React from "react";
import Head from "next/head";
import LegalPageLayout from "@/components/legal/LegalPageLayout";
import { termsOfUse } from "@/data/legal/termsOfUse";

export default function TermsOfUsePage() {
  return (
    <>
      <Head>
        <title>Terms of Use | Velric</title>
        <meta name="description" content="Velric Terms of Use. By accessing or using Velric, you agree to these terms." />
      </Head>
      <LegalPageLayout
      title={termsOfUse.title}
      lastUpdated={termsOfUse.lastUpdated}
      sections={termsOfUse.sections}
    />
    </>
  );
}
