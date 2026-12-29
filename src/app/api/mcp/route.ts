import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import {
  addItemsToRequest,
  createRequest,
  getRequestById,
  getStorageMode,
  listRequests,
  updateItem,
} from "@/lib/db";
import { getBaseUrlFromRequest } from "@/lib/url";
import { createItemInputSchema, itemTypeSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, mcp-session-id, mcp-protocol-version, Last-Event-ID",
  "Access-Control-Expose-Headers": "mcp-session-id, mcp-protocol-version",
};

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

function buildMcpServer(baseUrl: string): McpServer {
  const server = new McpServer(
    {
      name: "duedesk",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // 1. Create a new client document & onboarding request portal
  server.tool(
    "create_request",
    "Create a new live client document & onboarding portal in DueDesk. Returns both the Owner Edit URL and the private Client Portal URL (no login needed for clients).",
    {
      title: z.string().min(2).max(160).describe("Clear title, e.g. 'Monthly GST Filing & Bookkeeping — Jan 2027'"),
      description: z.string().max(1000).optional().describe("Short welcome message shown at the top of the client portal."),
      clientName: z.string().min(1).max(120).describe("Primary client contact name."),
      clientEmail: z.string().max(160).optional().describe("Client email address (optional)."),
      firmName: z.string().max(120).optional().describe("Your firm or agency name shown on the client portal."),
      dueDate: z.string().nullable().optional().describe("Optional due date in YYYY-MM-DD format."),
      items: z
        .array(
          z.object({
            section: z.string().min(1).max(80).default("General").describe("Group heading, e.g. 'Bank & Statements', 'Company Info', 'Sign-off'."),
            title: z.string().min(1).max(160).describe("Short, clear item name."),
            instructions: z.string().max(800).default("").describe("Plain-English instructions so the client submits the right thing on the first try."),
            itemType: itemTypeSchema.default("file").describe("One of: file, text, url, confirm."),
            required: z.boolean().default(true),
          })
        )
        .min(1)
        .max(40)
        .describe("Structured checklist of items to collect from the client."),
    },
    async (args) => {
      const created = await createRequest(
        {
          title: args.title,
          description: args.description ?? "",
          clientName: args.clientName,
          clientEmail: args.clientEmail ?? "",
          firmName: args.firmName || "Your Team",
          dueDate: args.dueDate ?? null,
          status: "sent",
          createdVia: "Claude MCP",
          items: args.items,
        },
        "Claude MCP"
      );

      const ownerEditUrl = `${baseUrl}/requests/${created.id}`;
      const clientPortalUrl = `${baseUrl}/p/${created.shareToken}`;

      const summary = [
        `Created DueDesk portal: "${created.title}"`,
        `Client: ${created.clientName}${created.clientEmail ? ` (${created.clientEmail})` : ""}`,
        `Items created: ${created.items.length}`,
        created.dueDate ? `Due date: ${created.dueDate}` : `Due date: Not set`,
        ``,
        `Owner Edit & Review URL: ${ownerEditUrl}`,
        `Client Portal URL (share directly, no login): ${clientPortalUrl}`,
      ].join("\n");

      return {
        content: [{ type: "text", text: summary }],
        structuredContent: {
          id: created.id,
          shareToken: created.shareToken,
          title: created.title,
          itemCount: created.items.length,
          ownerEditUrl,
          clientPortalUrl,
        },
      };
    }
  );

  // 2. List all active client request portals
  server.tool(
    "list_requests",
    "List all DueDesk client portals with completion progress, pending counts, rejected counts, and overdue flags. Useful for answering 'Which clients are still missing items?'.",
    {},
    async () => {
      const requests = await listRequests();
      const rows = requests.map((r) => ({
        id: r.id,
        title: r.title,
        clientName: r.clientName,
        firmName: r.firmName,
        status: r.status,
        dueDate: r.dueDate,
        isOverdue: r.stats.isOverdue,
        progress: `${r.stats.completedCount}/${r.stats.total} submitted (${r.stats.approved} approved, ${r.stats.rejected} rejected, ${r.stats.pending} pending)`,
        ownerEditUrl: `${baseUrl}/requests/${r.id}`,
        clientPortalUrl: `${baseUrl}/p/${r.shareToken}`,
      }));

      return {
        content: [
          {
            type: "text",
            text:
              rows.length === 0
                ? "No client requests exist yet."
                : rows
                    .map(
                      (r) =>
                        `• [${r.id}] ${r.title} (${r.clientName}) — ${r.progress}${r.isOverdue ? " [OVERDUE]" : ""}\n  Edit: ${r.ownerEditUrl}\n  Client: ${r.clientPortalUrl}`
                    )
                    .join("\n\n"),
          },
        ],
        structuredContent: { requests: rows },
      };
    }
  );

  // 3. Get full details of a single client portal
  server.tool(
    "get_request",
    "Fetch full status of a DueDesk request portal, including every item, client responses, owner feedback notes, and portal URLs.",
    {
      requestId: z.string().min(1).describe("The request ID returned by list_requests or create_request."),
    },
    async ({ requestId }) => {
      const request = await getRequestById(requestId);
      if (!request) {
        return {
          isError: true,
          content: [{ type: "text", text: `Request "${requestId}" not found.` }],
        };
      }

      const ownerEditUrl = `${baseUrl}/requests/${request.id}`;
      const clientPortalUrl = `${baseUrl}/p/${request.shareToken}`;
      const itemLines = request.items.map(
        (i, idx) =>
          `${idx + 1}. [${i.id}] (${i.status.toUpperCase()}) ${i.title} [${i.section}, ${i.itemType}${i.required ? ", required" : ", optional"}]${i.clientResponse ? `\n   Client: ${i.clientResponse}` : ""}${i.ownerFeedback ? `\n   Feedback: ${i.ownerFeedback}` : ""}`
      );

      return {
        content: [
          {
            type: "text",
            text: [
              `${request.title} — ${request.clientName} (${request.status})`,
              `Due: ${request.dueDate ?? "Not set"} | Progress: ${request.stats.completedCount}/${request.stats.total}`,
              `Owner URL: ${ownerEditUrl}`,
              `Client URL: ${clientPortalUrl}`,
              ``,
              ...itemLines,
            ].join("\n"),
          },
        ],
        structuredContent: {
          id: request.id,
          title: request.title,
          clientName: request.clientName,
          status: request.status,
          dueDate: request.dueDate,
          ownerEditUrl,
          clientPortalUrl,
          items: request.items.map((i) => ({
            id: i.id,
            section: i.section,
            title: i.title,
            instructions: i.instructions,
            itemType: i.itemType,
            required: i.required,
            status: i.status,
            clientResponse: i.clientResponse,
            ownerFeedback: i.ownerFeedback,
          })),
        },
      };
    }
  );

  // 4. Add new checklist items to an existing live request
  server.tool(
    "add_items",
    "Append one or more new checklist items to an existing live DueDesk client portal.",
    {
      requestId: z.string().min(1).describe("Target request ID."),
      items: z.array(createItemInputSchema).min(1).max(20).describe("New items to add to the portal."),
    },
    async ({ requestId, items }) => {
      const updated = await addItemsToRequest(requestId, items, "Claude MCP");
      if (!updated) {
        return {
          isError: true,
          content: [{ type: "text", text: `Request "${requestId}" not found.` }],
        };
      }
      const ownerEditUrl = `${baseUrl}/requests/${updated.id}`;
      const clientPortalUrl = `${baseUrl}/p/${updated.shareToken}`;
      return {
        content: [
          {
            type: "text",
            text: `Added ${items.length} item(s) to "${updated.title}". Total items now: ${updated.items.length}.\nOwner URL: ${ownerEditUrl}\nClient URL: ${clientPortalUrl}`,
          },
        ],
        structuredContent: {
          id: updated.id,
          itemCount: updated.items.length,
          ownerEditUrl,
          clientPortalUrl,
        },
      };
    }
  );

  // 5. Update an existing checklist item's wording/instructions
  server.tool(
    "update_request_item",
    "Edit the title, section, instructions, input type, or required flag of an existing item in a DueDesk portal.",
    {
      itemId: z.string().min(1).describe("The item ID from get_request."),
      section: z.string().min(1).max(80).optional(),
      title: z.string().min(1).max(160).optional(),
      instructions: z.string().max(800).optional(),
      itemType: itemTypeSchema.optional(),
      required: z.boolean().optional(),
    },
    async ({ itemId, ...patch }) => {
      const result = await updateItem(itemId, patch, "Claude MCP");
      if (!result) {
        return {
          isError: true,
          content: [{ type: "text", text: `Item "${itemId}" not found.` }],
        };
      }
      return {
        content: [
          {
            type: "text",
            text: `Updated item "${result.item.title}" in "${result.request.title}".\nOwner URL: ${baseUrl}/requests/${result.request.id}`,
          },
        ],
      };
    }
  );

  return server;
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: Request) {
  const baseUrl = getBaseUrlFromRequest(req);
  const server = buildMcpServer(baseUrl);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(req);
    return withCors(response);
  } catch (err) {
    console.error("MCP POST error:", err);
    return withCors(
      new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          error: { code: -32603, message: "Internal MCP server error" },
          id: null,
        }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      )
    );
  } finally {
    // Wait a tick? handleRequest already resolves with full Response in JSON mode.
    void server.close().catch(() => {});
  }
}

export async function GET(req: Request) {
  const accept = req.headers.get("accept") || "";
  if (accept.includes("text/event-stream")) {
    // Stateless Streamable HTTP server returns 405 for standalone SSE GET per MCP spec
    return withCors(
      new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          error: { code: -32000, message: "SSE streaming GET not enabled on stateless MCP endpoint; use POST." },
          id: null,
        }),
        { status: 405, headers: { "Content-Type": "application/json", Allow: "POST, OPTIONS" } }
      )
    );
  }

  const baseUrl = getBaseUrlFromRequest(req);
  return withCors(
    new Response(
      JSON.stringify(
        {
          name: "DueDesk Remote MCP Server",
          version: "1.0.0",
          transport: "streamable-http (stateless, JSON response)",
          endpoint: `${baseUrl}/api/mcp`,
          aiInside: false,
          inferenceCostUsd: 0,
          storage: getStorageMode(),
          tools: [
            "create_request",
            "list_requests",
            "get_request",
            "add_items",
            "update_request_item",
          ],
          setupUrl: `${baseUrl}/connect`,
        },
        null,
        2
      ),
      { status: 200, headers: { "Content-Type": "application/json" } }
    )
  );
}

export async function DELETE() {
  return withCors(
    new Response(JSON.stringify({ ok: true, stateless: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  );
}
