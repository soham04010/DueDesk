import { NextResponse } from "next/server";
import { deleteItem, updateItem } from "@/lib/db";
import { updateItemInputSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, context: { params: Promise<{ itemId: string }> }) {
  try {
    const { itemId } = await context.params;
    const body = await req.json();
    const parsed = updateItemInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid item update", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const result = await updateItem(itemId, parsed.data, "Owner");
    if (!result) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("PATCH /api/items/[itemId] error:", err);
    return NextResponse.json({ error: "Failed to update item" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await context.params;
  const request = await deleteItem(itemId, "Owner");
  if (!request) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }
  return NextResponse.json({ request });
}
