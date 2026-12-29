import { NextResponse } from "next/server";
import { z } from "zod";
import { addItemsToRequest, reorderItems } from "@/lib/db";
import { createItemInputSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const itemsArray = Array.isArray(body?.items) ? body.items : [body];
    const parsed = z.array(createItemInputSchema).min(1).max(30).safeParse(itemsArray);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid item payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const updated = await addItemsToRequest(id, parsed.data, "Owner");
    if (!updated) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }
    return NextResponse.json({ request: updated }, { status: 201 });
  } catch (err) {
    console.error("POST /api/requests/[id]/items error:", err);
    return NextResponse.json({ error: "Failed to add items" }, { status: 500 });
  }
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = z.object({ orderedItemIds: z.array(z.string().min(1)).min(1) }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reorder payload" }, { status: 400 });
    }
    const updated = await reorderItems(id, parsed.data.orderedItemIds);
    if (!updated) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }
    return NextResponse.json({ request: updated });
  } catch (err) {
    console.error("PUT /api/requests/[id]/items error:", err);
    return NextResponse.json({ error: "Failed to reorder items" }, { status: 500 });
  }
}
