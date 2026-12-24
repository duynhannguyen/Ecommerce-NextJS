import { DashBoardNav } from "@/components/navigation/dashboard-nav";
import { dashboardLinks } from "@/lib/dashboard-links";
import { auth } from "@/server/auth";
import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = { robots: { index: false } };

const DashBoardLayout = async ({ children }: { children: React.ReactNode }) => {
  const session = await auth();

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-4 py-4 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
      <DashBoardNav links={dashboardLinks(session?.user.role)} />
      <div className="min-w-0">{children}</div>
    </div>
  );
};

export default DashBoardLayout;
