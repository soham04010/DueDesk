import { NextResponse } from "next/server";
import { createRequest, listRequests } from "@/lib/db";
import { createRequestInputSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const requests = await listRequests();
  return NextResponse.json({ requests });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createRequestInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const actor = parsed.data.createdVia === "Claude MCP" ? "Claude MCP" : "Owner";
    const created = await createRequest(parsed.data, actor);
    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/requests error:", err);
    return NextResponse.json({ error: "Failed to create request" }, { status: 500 });
  }
}
