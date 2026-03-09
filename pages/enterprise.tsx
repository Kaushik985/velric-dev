import React from "react";
import EnterpriseHero from "@/components/enterprise/hero";
import EnterpriseCards from "@/components/enterprise/enterprise-cards";
import Navbar from "@/components/v2/navbar";

export default function Enterprise() {
  return (
    <div className="relative w-full">
      <Navbar />
      <EnterpriseHero />
      <EnterpriseCards />
    </div>
  );
}

