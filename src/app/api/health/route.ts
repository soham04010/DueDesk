import { NextResponse } from "next/server";
import { getStorageMode, listRequests } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const requests = await listRequests();
  return NextResponse.json({
    ok: true,
    service: "DueDesk",
    aiInside: false,
    inferenceCostUsd: 0,
    storage: getStorageMode(),
    requestsCount: requests.length,
    timestamp: new Date().toISOString(),
  });
}
