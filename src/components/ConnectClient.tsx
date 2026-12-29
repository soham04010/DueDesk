"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, PlugZap, ShieldCheck, Terminal, Wrench } from "lucide-react";
import { Navbar } from "./Navbar";

const SAMPLE_PROMPTS = [
  {
    label: "1. Turn a messy email into a live client portal",
    prompt: `Use DueDesk to create a client document request portal for "BrightPeak Foods" (contact: Vikram Rao, vikram@brightpeak.in) for their annual audit & GST reconciliation, due in 7 days. Include 6 crisp items grouped into "Bank & Cards", "Invoices", and "Sign-off" with plain-English instructions (mix of file uploads, a Drive URL, text note, and a final confirmation). Give me both the Owner Edit link and Client Portal link.`,
  },
  {
    label: "2. Ask Claude who is holding up onboarding",
    prompt: `Check my DueDesk portals using list_requests and tell me which clients still have pending or rejected items and who I should chase first today.`,
  },
  {
    label: "3. Add a forgotten document to an existing portal",
    prompt: `Look up my BrightPeak Foods request in DueDesk and add one more required file upload item under "Sign-off" called "Signed board resolution for FY26 audit".`,
  },
];

const TOOLS = [
  {
    name: "create_request",
    desc: "Creates a new live client portal with sectioned checklist items. Returns both Owner Edit URL and Client Portal URL.",
  },
  {
    name: "list_requests",
    desc: "Lists all portals with completion counts, rejected counts, and overdue flags.",
  },
  {
    name: "get_request",
    desc: "Fetches every item, client response, and owner feedback note for one portal.",
  },
  {
    name: "add_items",
    desc: "Appends new checklist items to an existing live portal.",
  },
  {
    name: "update_request_item",
    desc: "Updates wording, instructions, section, input type, or required flag of any item.",
  },
];

export function ConnectClient({ mcpUrl, storageMode }: { mcpUrl: string; storageMode: string }) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const claudeDesktopJson = JSON.stringify(
    {
      mcpServers: {
        duedesk: {
          command: "npx",
          args: ["-y", "mcp-remote", mcpUrl],
        },
      },
    },
    null,
    2
  );

  async function copy(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-16">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Client Portals
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              <PlugZap className="h-3.5 w-3.5" />
              Remote Streamable HTTP MCP
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              0 AI keys · $0 inference cost
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
            Connect DueDesk to Claude in 30 seconds
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Your own Claude plan reads messy emails, transcripts, and notes — DueDesk stores the checklist, serves your client a permanent link, and tracks approvals.
          </p>

          {/* MCP URL Box */}
          <div className="mt-6 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-700">
              Your Remote MCP Endpoint URL
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <code className="flex-1 truncate rounded-lg border border-indigo-200 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900">
                {mcpUrl}
              </code>
              <button
                onClick={() => copy("mcp-url", mcpUrl)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
              >
                {copiedKey === "mcp-url" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === "mcp-url" ? "Copied URL!" : "Copy MCP URL"}
              </button>
            </div>
          </div>

          {/* Setup steps */}
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Option A — Claude.ai (Web / Desktop Connectors)
              </div>
              <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                <li>1. Open <strong>Claude → Settings → Connectors</strong>.</li>
                <li>2. Click <strong>Add custom connector</strong>.</li>
                <li>3. Name it <strong>DueDesk</strong> and paste the URL above.</li>
                <li>4. No OAuth or API key needed — save and start chatting!</li>
              </ol>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Option B — Claude Desktop config JSON
                </div>
                <button
                  onClick={() => copy("json", claudeDesktopJson)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
                >
                  {copiedKey === "json" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === "json" ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="mt-2.5 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
                {claudeDesktopJson}
              </pre>
            </div>
          </div>

          {/* Copy-paste prompts */}
          <div className="mt-8">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Terminal className="h-4 w-4 text-indigo-600" />
              Try these 3 prompts in Claude
            </h2>
            <div className="mt-3 space-y-3">
              {SAMPLE_PROMPTS.map((item) => (
                <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">{item.label}</span>
                    <button
                      onClick={() => copy(item.label, item.prompt)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      {copiedKey === item.label ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      {copiedKey === item.label ? "Copied" : "Copy prompt"}
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.prompt}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Exposed tools table */}
          <div className="mt-8">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Wrench className="h-4 w-4 text-slate-500" />
              Exposed MCP Tools (5)
            </h2>
            <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
              {TOOLS.map((t) => (
                <div key={t.name} className="flex flex-col gap-1 bg-white px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
                  <code className="w-44 shrink-0 font-mono text-xs font-semibold text-indigo-700">
                    {t.name}
                  </code>
                  <span className="text-xs text-slate-600">{t.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Zero AI guarantee */}
          <div className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs leading-relaxed text-emerald-900">
            <strong>Architecture check:</strong> Storage mode is currently{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">{storageMode}</code>.
            DueDesk has <strong>zero</strong> OpenAI, Anthropic, or Gemini dependencies, <strong>zero</strong> API keys, and <strong>$0</strong> AI cost per customer. Check{" "}
            <Link href="/api/health" className="underline">
              /api/health
            </Link>{" "}
            or{" "}
            <Link href="/api/mcp" className="underline">
              /api/mcp
            </Link>{" "}
            anytime.
          </div>
        </div>
      </main>
    </div>
  );
}
