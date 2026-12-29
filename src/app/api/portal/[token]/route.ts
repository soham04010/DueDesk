import { NextResponse } from "next/server";
import { getRequestByToken } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const request = await getRequestByToken(token);
  if (!request) {
    return NextResponse.json({ error: "Portal link not found" }, { status: 404 });
  }
  // Return client-facing portal data without exposing internal activity actors other than Client/Owner
  return NextResponse.json({
    portal: {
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
    },
  });
}
