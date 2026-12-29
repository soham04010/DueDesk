"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  FolderCheck,
  Link2,
  PartyPopper,
  Upload,
} from "lucide-react";
import type { RequestItem, RequestStats, RequestStatus } from "@/lib/types";
import { formatShortDate } from "@/lib/url";
import { ItemStatusBadge } from "./Badges";

export interface PublicPortalData {
  id: string;
  shareToken: string;
  title: string;
  description: string;
  clientName: string;
  firmName: string;
  dueDate: string | null;
  status: RequestStatus;
  items: RequestItem[];
  stats: RequestStats;
  updatedAt: string;
}

export function ClientPortalClient({ initialPortal }: { initialPortal: PublicPortalData }) {
  const [portal, setPortal] = useState<PublicPortalData>(initialPortal);
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const item of initialPortal.items) {
      init[item.id] = item.clientResponse ?? "";
    }
    return init;
  });
  const [files, setFiles] = useState<
    Record<string, { fileName: string; fileMime: string; fileSize: number; fileDataUrl: string }>
  >({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [justSavedId, setJustSavedId] = useState<string | null>(null);

  const sections = useMemo(() => {
    const groups = new Map<string, RequestItem[]>();
    for (const item of portal.items) {
      const list = groups.get(item.section) ?? [];
      list.push(item);
      groups.set(item.section, list);
    }
    return Array.from(groups.entries());
  }, [portal.items]);

  const allRequiredSubmitted = useMemo(() => {
    const reqItems = portal.items.filter((i) => i.required);
    return reqItems.length > 0 && reqItems.every((i) => i.status === "submitted" || i.status === "approved");
  }, [portal.items]);

  function handleFilePick(itemId: string, file: File | null) {
    if (!file) return;
    if (file.size > 2_000_000) {
      setErrors((prev) => ({ ...prev, [itemId]: "Please choose a file under 2 MB for this demo portal." }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    const reader = new FileReader();
    reader.onload = () => {
      setFiles((prev) => ({
        ...prev,
        [itemId]: {
          fileName: file.name,
          fileMime: file.type || "application/octet-stream",
          fileSize: file.size,
          fileDataUrl: String(reader.result ?? ""),
        },
      }));
    };
    reader.readAsDataURL(file);
  }

  async function submitItem(item: RequestItem, confirmOverride?: string) {
    setErrors((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    const responseText = (confirmOverride ?? drafts[item.id] ?? "").trim();
    const pickedFile = files[item.id];

    if (item.itemType === "file" && !pickedFile && !item.fileName && !responseText) {
      setErrors((prev) => ({ ...prev, [item.id]: "Please upload a file or add a short note/link." }));
      return;
    }
    if ((item.itemType === "text" || item.itemType === "url") && !responseText) {
      setErrors((prev) => ({
        ...prev,
        [item.id]: item.itemType === "url" ? "Please paste a valid link." : "Please enter your answer.",
      }));
      return;
    }

    setSubmittingId(item.id);
    try {
      const res = await fetch(`/api/portal/${portal.shareToken}/items/${item.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientResponse: responseText || (pickedFile ? `Uploaded ${pickedFile.fileName}` : "Confirmed"),
          fileName: pickedFile?.fileName ?? null,
          fileMime: pickedFile?.fileMime ?? null,
          fileSize: pickedFile?.fileSize ?? null,
          fileDataUrl: pickedFile?.fileDataUrl ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrors((prev) => ({ ...prev, [item.id]: data.error || "Could not save item." }));
      } else {
        setPortal(data.portal);
        setJustSavedId(item.id);
        setTimeout(() => setJustSavedId((cur) => (cur === item.id ? null : cur)), 2200);
      }
    } catch {
      setErrors((prev) => ({ ...prev, [item.id]: "Network error — please try again." }));
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-16">
      {/* Clean branded top bar (no owner nav!) */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white">
              <FolderCheck className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold text-slate-900">{portal.firmName}</span>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
            Secure client link · No login needed
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-8 sm:px-6">
        {/* Welcome / Progress header */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Prepared for <strong className="text-slate-800">{portal.clientName}</strong></span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Due {formatShortDate(portal.dueDate)}
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {portal.title}
          </h1>

          {portal.description && (
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{portal.description}</p>
          )}

          {/* Live progress bar */}
          <div className="mt-5 rounded-xl bg-slate-50 p-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
              <span className="tabular-nums text-slate-700">
                {portal.stats.completedCount} of {portal.stats.total} items submitted
                <span className="text-emerald-700"> ({portal.stats.approved} approved)</span>
              </span>
              <span className="tabular-nums text-indigo-600">{portal.stats.progressPercent}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
              <div className="flex h-full">
                <div
                  className="bg-emerald-500 transition-all duration-300"
                  style={{
                    width: `${portal.stats.total ? (portal.stats.approved / portal.stats.total) * 100 : 0}%`,
                  }}
                />
                <div
                  className="bg-indigo-500 transition-all duration-300"
                  style={{
                    width: `${portal.stats.total ? (portal.stats.submitted / portal.stats.total) * 100 : 0}%`,
                  }}
                />
                <div
                  className="bg-amber-400 transition-all duration-300"
                  style={{
                    width: `${portal.stats.total ? (portal.stats.rejected / portal.stats.total) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {allRequiredSubmitted && portal.stats.rejected === 0 && (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <PartyPopper className="h-5 w-5 shrink-0 text-emerald-600" />
              <span>
                <strong>All required items submitted!</strong> {portal.firmName} has been notified and can review everything right away.
              </span>
            </div>
          )}
        </div>

        {/* Grouped Checklist */}
        <div className="mt-6 space-y-6">
          {sections.map(([sectionName, sectionItems]) => (
            <section key={sectionName}>
              <h2 className="mb-3 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {sectionName}
              </h2>

              <div className="space-y-3">
                {sectionItems.map((item) => {
                  const pickedFile = files[item.id];
                  const isApproved = item.status === "approved";
                  const isRejected = item.status === "rejected";
                  const isSubmitted = item.status === "submitted";

                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border bg-white p-5 transition ${
                        isRejected
                          ? "border-amber-300 ring-1 ring-amber-200"
                          : isApproved
                            ? "border-emerald-200"
                            : "border-slate-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[15px] font-semibold text-slate-900">
                              {item.title}
                            </h3>
                            {!item.required && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                                Optional
                              </span>
                            )}
                          </div>
                          {item.instructions && (
                            <p className="mt-1 text-xs leading-relaxed text-slate-600">
                              {item.instructions}
                            </p>
                          )}
                        </div>
                        <ItemStatusBadge status={item.status} />
                      </div>

                      {/* Owner feedback alert when rejected */}
                      {isRejected && item.ownerFeedback && (
                        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                          <div>
                            <strong className="font-semibold">{portal.firmName} asked for an update: </strong>
                            {item.ownerFeedback}
                          </div>
                        </div>
                      )}

                      {isApproved ? (
                        <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          <div>
                            <span className="font-medium">Approved</span>
                            {item.fileName && <span> · {item.fileName}</span>}
                            {item.clientResponse && !item.fileName && <span> · {item.clientResponse}</span>}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-4 space-y-3">
                          {item.itemType === "file" && (
                            <div className="space-y-2.5">
                              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
                                <Upload className="h-5 w-5 text-slate-400" />
                                <span className="mt-1.5 text-xs font-medium text-slate-700">
                                  {pickedFile
                                    ? `Selected: ${pickedFile.fileName} (${Math.round(pickedFile.fileSize / 1024)} KB)`
                                    : item.fileName
                                      ? `Replace file (current: ${item.fileName})`
                                      : "Click to upload PDF, image, CSV, or DOC (max 2 MB)"}
                                </span>
                                <input
                                  type="file"
                                  className="hidden"
                                  onChange={(e) => handleFilePick(item.id, e.target.files?.[0] ?? null)}
                                />
                              </label>
                              <input
                                value={drafts[item.id] ?? ""}
                                onChange={(e) => setDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                                placeholder="Optional note (e.g. 'Includes both savings & current accounts')"
                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                              />
                            </div>
                          )}

                          {item.itemType === "text" && (
                            <textarea
                              value={drafts[item.id] ?? ""}
                              onChange={(e) => setDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                              rows={3}
                              placeholder="Type your response here..."
                              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                            />
                          )}

                          {item.itemType === "url" && (
                            <div className="relative">
                              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                              <input
                                type="url"
                                value={drafts[item.id] ?? ""}
                                onChange={(e) => setDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                                placeholder="https://drive.google.com/..."
                                className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                              />
                            </div>
                          )}

                          {item.itemType === "confirm" && (
                            <button
                              type="button"
                              onClick={() => submitItem(item, "Confirmed by client")}
                              disabled={submittingId === item.id}
                              className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                            >
                              <CheckSquare className="h-4 w-4" />
                              {isSubmitted ? "Confirmed — click to re-confirm" : "I confirm this is complete"}
                            </button>
                          )}

                          {errors[item.id] && (
                            <p className="text-xs font-medium text-rose-600">{errors[item.id]}</p>
                          )}

                          {item.itemType !== "confirm" && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-400">
                                {justSavedId === item.id
                                  ? "Saved! Your team can see this now."
                                  : isSubmitted
                                    ? "Submitted — you can still update this before review."
                                    : "Your progress saves automatically when you submit."}
                              </span>
                              <button
                                type="button"
                                onClick={() => submitItem(item)}
                                disabled={submittingId === item.id}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-600 disabled:opacity-60 cursor-pointer"
                              >
                                {submittingId === item.id
                                  ? "Saving..."
                                  : isRejected
                                    ? "Re-submit item"
                                    : isSubmitted
                                      ? "Update submission"
                                      : "Submit item"}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <footer className="mt-10 text-center text-[11px] text-slate-400">
          Powered by <strong className="text-slate-500">DueDesk</strong> · Bookmark this link to return anytime.
        </footer>
      </main>
    </div>
  );
}
