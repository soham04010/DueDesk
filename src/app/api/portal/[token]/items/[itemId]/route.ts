import { NextResponse } from "next/server";
import { submitClientItem } from "@/lib/db";
import { clientSubmitItemSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string; itemId: string }> }
) {
  try {
    const { token, itemId } = await context.params;
    const body = await req.json();
    const parsed = clientSubmitItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid submission payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const updated = await submitClientItem(token, itemId, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Portal or item not found" }, { status: 404 });
    }
    return NextResponse.json({
      portal: {
        id: updated.id,
        shareToken: updated.shareToken,
        title: updated.title,
        description: updated.description,
        clientName: updated.clientName,
        firmName: updated.firmName,
        dueDate: updated.dueDate,
        status: updated.status,
        items: updated.items,
        stats: updated.stats,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (err) {
    console.error("POST /api/portal/[token]/items/[itemId] error:", err);
    return NextResponse.json({ error: "Failed to save submission" }, { status: 500 });
  }
}
