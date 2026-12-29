import { Suspense } from "react";
import { listRequests } from "@/lib/db";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const requests = await listRequests();
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f8fafc]" />}>
      <DashboardClient initialRequests={requests} />
    </Suspense>
  );
}
