import { headers } from "next/headers";
import { getStorageMode } from "@/lib/db";
import { ConnectClient } from "@/components/ConnectClient";

export const dynamic = "force-dynamic";

export default async function ConnectPage() {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  let baseUrl = envUrl ? envUrl.replace(/\/+$/, "") : "";

  if (!baseUrl) {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
    const proto = h.get("x-forwarded-proto") || (host.includes("localhost") || host.startsWith("127.") ? "http" : "https");
    baseUrl = `${proto}://${host}`;
  }

  return <ConnectClient mcpUrl={`${baseUrl}/api/mcp`} storageMode={getStorageMode()} />;
}
