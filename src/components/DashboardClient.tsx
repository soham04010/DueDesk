"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FolderOpen,
  PlugZap,
  Search,
  Trash2,
} from "lucide-react";
import type { RequestDetail, RequestStatus, RequestSummary } from "@/lib/types";
import { formatRelativeTime, formatShortDate } from "@/lib/url";
import { Navbar } from "./Navbar";
import { ActorBadge, RequestStatusBadge } from "./Badges";
import { NewRequestModal } from "./NewRequestModal";

interface DashboardClientProps {
  initialRequests: RequestSummary[];
}

export function DashboardClient({ initialRequests }: DashboardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [requests, setRequests] = useState<RequestSummary[]>(initialRequests);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RequestStatus | "overdue">("all");
  const [showNew, setShowNew] = useState(searchParams.get("new") === "1");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get("new") === "1") setShowNew(true);
  }, [searchParams]);

  const kpis = useMemo(() => {
    const active = requests.filter((r) => r.status !== "completed").length;
    const itemsPending = requests.reduce((sum, r) => sum + r.stats.pending, 0);
    const itemsRejected = requests.reduce((sum, r) => sum + r.stats.rejected, 0);
    const needsReview = requests.reduce((sum, r) => sum + r.stats.submitted, 0);
    const fromClaude = requests.filter((r) => r.createdVia === "Claude MCP").length;
    return { active, itemsPending, itemsRejected, needsReview, fromClaude };
  }, [requests]);

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      if (statusFilter === "overdue" && !r.stats.isOverdue) return false;
      if (statusFilter !== "all" && statusFilter !== "overdue" && r.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.clientName.toLowerCase().includes(q) ||
          r.firmName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [requests, search, statusFilter]);

  async function refresh() {
    const res = await fetch("/api/requests", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRequests(data.requests);
    }
  }

  async function copyClientLink(req: RequestSummary) {
    const url = `${window.location.origin}/p/${req.shareToken}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(req.id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  async function handleDelete(req: RequestSummary) {
    if (!confirm(`Delete "${req.title}" for ${req.clientName}?`)) return;
    const res = await fetch(`/api/requests/${req.id}`, { method: "DELETE" });
    if (res.ok) {
      setRequests((prev) => prev.filter((r) => r.id !== req.id));
    }
  }

  function handleCreated(created: RequestDetail) {
    setShowNew(false);
    router.push(`/requests/${created.id}`);
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <Navbar onNewRequest={() => setShowNew(true)} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Top intro strip */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Client Portals
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Stop chasing documents over WhatsApp & email. Let Claude draft the checklist — DueDesk collects, tracks, and gets it approved.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={refresh}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Refresh
            </button>
            <Link
              href="/connect"
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
            >
              <PlugZap className="h-3.5 w-3.5" />
              Create via Claude MCP
            </Link>
          </div>
        </div>

        {/* KPI row */}
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              Active portals
              <FolderOpen className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
              {kpis.active}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {kpis.fromClaude} created via Claude MCP
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              Ready to review
              <CheckCircle2 className="h-4 w-4 text-indigo-500" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-indigo-600">
              {kpis.needsReview}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Submitted items waiting for sign-off
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              Waiting on clients
              <Clock className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
              {kpis.itemsPending}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Pending items across portals
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              Flagged for fix
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-amber-600">
              {kpis.itemsRejected}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Returned with feedback note
            </div>
          </div>
        </div>

        {/* Search & filters */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client or request..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", "All"],
                ["sent", "Waiting"],
                ["in_review", "In review"],
                ["completed", "Completed"],
                ["overdue", "Overdue"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setStatusFilter(val)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                  statusFilter === val
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Requests list */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm font-medium text-slate-900">No client portals match</p>
            <p className="mt-1 text-xs text-slate-500">
              Create one manually or connect Claude to push a checklist straight into DueDesk.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((req) => (
              <div
                key={req.id}
                className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-sm"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/requests/${req.id}`}
                        className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {req.title}
                      </Link>
                      <RequestStatusBadge status={req.status} isOverdue={req.stats.isOverdue} />
                      <ActorBadge actor={req.createdVia} />
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{req.clientName}</span>
                      <span>{req.firmName}</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Due {formatShortDate(req.dueDate)}
                      </span>
                      <span>Updated {formatRelativeTime(req.updatedAt)}</span>
                    </div>

                    {/* Progress bar */}
                    <div className="mt-3.5 max-w-md">
                      <div className="mb-1 flex items-center justify-between text-[11px] font-medium">
                        <span className="tabular-nums text-slate-700">
                          {req.stats.completedCount} of {req.stats.total} submitted ·{" "}
                          <span className="text-emerald-700">{req.stats.approved} approved</span>
                          {req.stats.rejected > 0 && (
                            <span className="text-amber-700"> · {req.stats.rejected} needs fix</span>
                          )}
                        </span>
                        <span className="tabular-nums text-slate-500">{req.stats.progressPercent}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="flex h-full">
                          <div
                            className="bg-emerald-500 transition-all"
                            style={{
                              width: `${req.stats.total ? (req.stats.approved / req.stats.total) * 100 : 0}%`,
                            }}
                          />
                          <div
                            className="bg-indigo-500 transition-all"
                            style={{
                              width: `${req.stats.total ? (req.stats.submitted / req.stats.total) * 100 : 0}%`,
                            }}
                          />
                          <div
                            className="bg-amber-400 transition-all"
                            style={{
                              width: `${req.stats.total ? (req.stats.rejected / req.stats.total) * 100 : 0}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick actions */}
                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    <button
                      onClick={() => copyClientLink(req)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {copiedId === req.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedId === req.id ? "Copied" : "Client link"}
                    </button>

                    <Link
                      href={`/p/${req.shareToken}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      title="Preview what your client sees"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Client view
                    </Link>

                    <Link
                      href={`/requests/${req.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-600"
                    >
                      Edit & review
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>

                    <button
                      onClick={() => handleDelete(req)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Delete request"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Minimal Claude MCP Callout Footer */}
        <div className="mt-8 rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/80 via-white to-slate-50 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Zero AI inside DueDesk — connect your own Claude plan
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Paste a messy client email or call transcript into Claude. It calls our remote MCP endpoint and builds the live client portal for you in seconds.
              </p>
            </div>
            <Link
              href="/connect"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-indigo-700"
            >
              <PlugZap className="h-3.5 w-3.5" />
              Get MCP link
            </Link>
          </div>
        </div>
      </main>

      {showNew && <NewRequestModal onClose={() => setShowNew(false)} onCreated={handleCreated} />}
    </div>
  );
}
