import { notFound } from "next/navigation";
import { getRequestByToken } from "@/lib/db";
import { ClientPortalClient } from "@/components/ClientPortalClient";

export const dynamic = "force-dynamic";

export default async function PublicPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const request = await getRequestByToken(token);
  if (!request) {
    notFound();
  }

  return (
    <ClientPortalClient
      initialPortal={{
        id: request.id,
        shareToken: request.shareToken,
        title: request.title,
        description: request.description,
        clientName: request.clientName,
        firmName: request.firmName,
        dueDate: request.dueDate,
        status: request.status,
        items: request.items,
        stats: request.stats,
        updatedAt: request.updatedAt,
      }}
    />
  );
}
