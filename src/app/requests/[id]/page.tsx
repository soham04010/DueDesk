import { notFound } from "next/navigation";
import { getRequestById } from "@/lib/db";
import { RequestEditorClient } from "@/components/RequestEditorClient";

export const dynamic = "force-dynamic";

export default async function RequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const request = await getRequestById(id);
  if (!request) {
    notFound();
  }
  return <RequestEditorClient initialRequest={request} />;
}
