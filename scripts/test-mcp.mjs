// End-to-end smoke test for DueDesk's remote Streamable HTTP MCP server.
// Usage: node scripts/test-mcp.mjs [http://localhost:3000/api/mcp]

const endpoint = process.argv[2] || "http://localhost:3000/api/mcp";

async function rpc(method, params, id = 1) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on ${method}: ${text}`);
  }
  return JSON.parse(text);
}

async function run() {
  console.log("Testing MCP endpoint:", endpoint);

  // 1. Initialize
  const init = await rpc("initialize", {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "duedesk-smoke-test", version: "1.0.0" },
  }, 1);
  console.log("1. initialize OK:", init.result?.serverInfo);

  // 2. List tools
  const tools = await rpc("tools/list", {}, 2);
  const names = tools.result?.tools?.map((t) => t.name) ?? [];
  console.log("2. tools/list OK:", names);

  // 3. List requests
  const listRes = await rpc("tools/call", { name: "list_requests", arguments: {} }, 3);
  console.log("3. list_requests OK:", listRes.result?.structuredContent?.requests?.length, "request(s)");

  // 4. Create request via MCP
  const createRes = await rpc("tools/call", {
    name: "create_request",
    arguments: {
      title: "Smoke Test — Audit Prep",
      description: "Created automatically by scripts/test-mcp.mjs",
      clientName: "Test Client",
      clientEmail: "test@example.com",
      firmName: "DueDesk QA",
      dueDate: "2027-01-15",
      items: [
        { section: "Documents", title: "FY26 Trial Balance PDF", instructions: "Export full PDF", itemType: "file", required: true },
        { section: "Confirmations", title: "Confirm closing stock count", instructions: "Tick once verified", itemType: "confirm", required: true },
      ],
    },
  }, 4);
  const created = createRes.result?.structuredContent;
  console.log("4. create_request OK:", created);

  // 5. Add item via MCP
  const addRes = await rpc("tools/call", {
    name: "add_items",
    arguments: {
      requestId: created.id,
      items: [
        { section: "Tax", title: "GST annual summary link", instructions: "Paste Drive link", itemType: "url", required: false },
      ],
    },
  }, 5);
  console.log("5. add_items OK:", addRes.result?.structuredContent);

  // 6. Get request via MCP
  const getRes = await rpc("tools/call", {
    name: "get_request",
    arguments: { requestId: created.id },
  }, 6);
  console.log("6. get_request OK:", getRes.result?.structuredContent?.items?.length, "items");

  console.log("\nALL MCP TESTS PASSED! Clean up test ID if desired:", created.id);
}

run().catch((err) => {
  console.error("MCP test FAILED:", err);
  process.exit(1);
});
